import {
  GoogleGenAI,
  ThinkingLevel,
  Type,
  type Content,
  type FunctionDeclaration,
  type Part,
} from '@google/genai';
import {
  BLUEPRINT_LIMITS,
  buildPersonalAgentSystemPrompt,
  clampText,
  validateToolMutation,
} from '../domain/agentLogic';
import type {
  AgentMutation,
  AgentProfile,
  PersonalMemory,
  PersonalNote,
  PersonalTask,
} from '../domain/types';

const PRIMARY_MODEL = 'gemini-3.5-flash-lite';
const FALLBACK_MODELS = [PRIMARY_MODEL, 'gemini-4-hydrogen'] as const;

const agentFunctionDeclarations: FunctionDeclaration[] = [
  {
    name: 'save_personal_memory',
    description:
      'Save an important long-term fact, preference, habit, or personal rule about the user into their private memory vault.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        fact: {
          type: Type.STRING,
          description: 'Concise Arabic statement of the personal fact or preference to remember.',
        },
        category: {
          type: Type.STRING,
          description: 'Category: identity, work, health, relationships, or rules.',
        },
      },
      required: ['fact', 'category'],
    },
  },
  {
    name: 'create_personal_task',
    description: 'Create a new personal task, reminder, or goal for the user.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        title: {
          type: Type.STRING,
          description: 'Clear, concise task title in Arabic.',
        },
        notes: {
          type: Type.STRING,
          description: 'Optional extra details for the task.',
        },
        priority: {
          type: Type.STRING,
          description: 'Priority level: high, medium, or low.',
        },
        category: {
          type: Type.STRING,
          description: 'Short category label like عمل, صحة, شخصي, عائلة.',
        },
        dueDate: {
          type: Type.STRING,
          description: 'Optional due date in YYYY-MM-DD format.',
        },
      },
      required: ['title'],
    },
  },
  {
    name: 'update_task_status',
    description: 'Update the status of an existing user task when they finish or start working on it.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        taskTitleQuery: {
          type: Type.STRING,
          description: 'Part or full title of the task to update.',
        },
        status: {
          type: Type.STRING,
          description: 'New status: pending, in_progress, or done.',
        },
      },
      required: ['taskTitleQuery', 'status'],
    },
  },
  {
    name: 'create_personal_note',
    description: 'Save a private note, idea, journal reflection, or draft for the user.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        title: {
          type: Type.STRING,
          description: 'Title of the note.',
        },
        content: {
          type: Type.STRING,
          description: 'Full content of the note.',
        },
        folder: {
          type: Type.STRING,
          description: 'Folder name: ideas, work, personal, or daily.',
        },
      },
      required: ['title', 'content'],
    },
  },
];

export function hasConfiguredGeminiKey(env: Record<string, string | undefined> = process.env): boolean {
  const apiKey = env.GEMINI_API_KEY?.trim();
  return Boolean(apiKey && apiKey !== 'MY_GEMINI_API_KEY');
}

function createGeminiClient(env: Record<string, string | undefined> = process.env): GoogleGenAI | null {
  const apiKey = env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function isQuotaError(message: string): boolean {
  return message.includes('RESOURCE_EXHAUSTED') || message.includes('"code":429') || message.includes(' 429 ');
}

function isDailyQuotaLimit(message: string): boolean {
  return (
    message.includes('GenerateRequestsPerDay') ||
    message.includes('free_tier_requests') ||
    /retryDelay["':\s]+\d{2,}s/.test(message)
  );
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

const DAILY_QUOTA_COOLDOWN_MS = 15 * 60 * 1000;
const modelCooldownUntil = new Map<string, number>();

async function generateWithFallback(
  ai: GoogleGenAI,
  params: {
    contents: Content[];
    systemInstruction: string;
    activeModelIndex: { value: number };
  },
) {
  let lastError: unknown;
  const now = Date.now();

  for (let idx = params.activeModelIndex.value; idx < FALLBACK_MODELS.length; idx++) {
    const model = FALLBACK_MODELS[idx];
    const cooldownTarget = modelCooldownUntil.get(model) ?? 0;
    if (cooldownTarget > now && idx < FALLBACK_MODELS.length - 1) {
      continue;
    }

    const thinkingLevel = model === 'gemini-3.5-flash-lite' ? ThinkingLevel.MINIMAL : ThinkingLevel.LOW;

    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const response = await ai.models.generateContent({
          model,
          contents: params.contents,
          config: {
            systemInstruction: params.systemInstruction,
            thinkingConfig: { thinkingLevel },
            tools: [{ functionDeclarations: agentFunctionDeclarations }],
          },
        });
        params.activeModelIndex.value = idx;
        return response;
      } catch (err) {
        lastError = err;
        const msg = err instanceof Error ? err.message : String(err);

        if (isQuotaError(msg)) {
          if (isDailyQuotaLimit(msg)) {
            modelCooldownUntil.set(model, Date.now() + DAILY_QUOTA_COOLDOWN_MS);
            break;
          }
          if (attempt === 0) {
            await sleep(1200);
            continue;
          }
          break;
        }

        if (msg.includes('UNAVAILABLE') || msg.includes('503')) {
          if (attempt === 0) {
            await sleep(800);
            continue;
          }
          break;
        }

        throw err;
      }
    }
  }

  throw lastError;
}

function executeToolInSnapshot(mutation: AgentMutation): Record<string, unknown> {
  switch (mutation.type) {
    case 'save_memory':
      return { saved: true, memory: mutation.fact, category: mutation.category };
    case 'create_task':
      return { created: true, title: mutation.title, priority: mutation.priority };
    case 'update_task_status':
      return { updated: true, taskTitleQuery: mutation.taskTitleQuery, status: mutation.status };
    case 'create_note':
      return { created: true, title: mutation.title, folder: mutation.folder };
  }
}

export interface AgentChatResponse {
  status: number;
  body: Record<string, unknown>;
}

export async function handleAgentChatRequest(
  rawBody: unknown,
  env: Record<string, string | undefined> = process.env,
): Promise<AgentChatResponse> {
  try {
    const body = (rawBody && typeof rawBody === 'object' ? rawBody : {}) as {
      message?: unknown;
      history?: unknown;
      context?: {
        profile?: Partial<AgentProfile>;
        memories?: Array<Pick<PersonalMemory, 'fact' | 'category'>>;
        tasks?: Array<Pick<PersonalTask, 'title' | 'priority' | 'status' | 'dueDate' | 'category'>>;
        notes?: Array<Pick<PersonalNote, 'title' | 'folder' | 'pinned' | 'content'>>;
      };
    };

    const userMessage = clampText(body?.message, BLUEPRINT_LIMITS.messageContentMax);
    if (!userMessage) {
      return {
        status: 400,
        body: { error: 'يرجى كتابة رسالتك قبل الإرسال.' },
      };
    }

    const ai = createGeminiClient(env);
    if (!ai) {
      return {
        status: 503,
        body: {
          error:
            'مفتاح GEMINI_API_KEY غير مُعدّ في متغيرات البيئة على الخادم. أضف GEMINI_API_KEY في إعدادات النشر (Vercel Environment Variables أو Secrets) لتفعيل ردود الوكيل.',
          code: 'MISSING_API_KEY',
        },
      };
    }

    const safeContext = {
      profile: body?.context?.profile ?? {},
      memories: Array.isArray(body?.context?.memories) ? body.context.memories.slice(0, 40) : [],
      tasks: Array.isArray(body?.context?.tasks) ? body.context.tasks.slice(0, 30) : [],
      notes: Array.isArray(body?.context?.notes) ? body.context.notes.slice(0, 15) : [],
    };

    const systemInstruction = buildPersonalAgentSystemPrompt({
      profile: safeContext.profile,
      memories: safeContext.memories,
      tasks: safeContext.tasks,
      notes: safeContext.notes,
    });

    const contents: Content[] = [];
    if (Array.isArray(body?.history)) {
      for (const entry of body.history.slice(-14)) {
        if (
          entry &&
          typeof entry === 'object' &&
          'role' in entry &&
          'content' in entry &&
          (entry.role === 'user' || entry.role === 'assistant')
        ) {
          const text = clampText((entry as { content: unknown }).content, BLUEPRINT_LIMITS.messageContentMax);
          if (text) {
            contents.push({
              role: entry.role === 'assistant' ? 'model' : 'user',
              parts: [{ text }],
            });
          }
        }
      }
    }

    contents.push({
      role: 'user',
      parts: [{ text: userMessage }],
    });

    const mutations: AgentMutation[] = [];
    let replyText = '';
    const activeModelIndex = { value: 0 };

    for (let round = 0; round < 2; round++) {
      const response = await generateWithFallback(ai, {
        contents,
        systemInstruction,
        activeModelIndex,
      });

      const candidateContent = response.candidates?.[0]?.content;
      const functionCalls = response.functionCalls ?? [];
      const candidateText = (response.text ?? '').trim();

      if (functionCalls.length === 0) {
        replyText = candidateText;
        break;
      }

      if (candidateContent) {
        contents.push(candidateContent);
      }

      const functionResponseParts: Part[] = [];
      for (const call of functionCalls) {
        const callName = call.name ?? '';
        const callArgs = (call.args ?? {}) as Record<string, unknown>;
        const mutation = validateToolMutation(callName, callArgs);
        if (mutation) {
          mutations.push(mutation);
        }
        const resultPayload = mutation
          ? executeToolInSnapshot(mutation)
          : { executed: false, reason: 'Invalid arguments' };

        functionResponseParts.push({
          functionResponse: {
            id: call.id,
            name: callName,
            response: resultPayload,
          },
        });
      }

      if (candidateText) {
        replyText = candidateText;
        break;
      }

      contents.push({
        role: 'user',
        parts: functionResponseParts,
      });
    }

    if (!replyText) {
      replyText =
        mutations.length > 0
          ? 'تم تنفيذ المطلوب وتحديث مساحتك الشخصية بنجاح.'
          : 'أنا هنا لمساعدتك. هل يمكنك توضيح طلبك بشكل أكثر تفصيلًا؟';
    }

    return {
      status: 200,
      body: {
        reply: replyText,
        mutations,
      },
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);

    if (message.includes('API_KEY_INVALID') || message.includes('PERMISSION_DENIED') || message.includes('403')) {
      console.warn('Gemini API authorization error:', message);
      return {
        status: 403,
        body: {
          error: 'تعذر التحقق من صلاحية مفتاح GEMINI_API_KEY. يرجى مراجعة المفتاح في إعدادات البيئة.',
        },
      };
    }
    if (isQuotaError(message)) {
      console.warn('Gemini API quota exhausted across configured models.');
      return {
        status: 429,
        body: {
          error:
            'تم بلوغ حد الاستخدام اليومي المجاني لواجهة Gemini API حاليًا. يمكنك الترقية إلى خطة مدفوعة أو المحاولة مجددًا لاحقًا.',
        },
      };
    }
    if (message.includes('NOT_FOUND') || message.includes('404')) {
      console.error('Gemini model not found error:', message);
      return {
        status: 502,
        body: {
          error: 'النموذج المحدد غير متاح حاليًا. يرجى المحاولة مرة أخرى.',
        },
      };
    }

    console.error('Gemini Agent Error:', message);
    return {
      status: 500,
      body: {
        error: 'حدث خطأ أثناء معالجة طلبك. يرجى المحاولة مرة أخرى.',
      },
    };
  }
}
