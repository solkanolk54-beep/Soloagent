import type { IncomingMessage, ServerResponse } from 'node:http';
import {
  GoogleGenAI,
  ThinkingLevel,
  Type,
  type Content,
  type FunctionDeclaration,
  type Part,
} from '@google/genai';

interface VercelApiRequest extends IncomingMessage {
  body?: unknown;
}

interface VercelApiResponse extends ServerResponse {
  status: (statusCode: number) => VercelApiResponse;
  json: (body: unknown) => void;
}

type MemoryCategory = 'identity' | 'work' | 'health' | 'relationships' | 'rules';
type TaskPriority = 'high' | 'medium' | 'low';
type TaskStatus = 'pending' | 'in_progress' | 'done';
type NoteFolder = 'ideas' | 'work' | 'personal' | 'daily';
type ToneStyle = 'direct' | 'analytical' | 'warm' | 'formal';
type DialectStyle = 'msa' | 'gulf' | 'egyptian' | 'bilingual';

type AgentMutation =
  | { type: 'save_memory'; fact: string; category: MemoryCategory }
  | { type: 'create_task'; title: string; notes: string; priority: TaskPriority; category: string; dueDate: string }
  | { type: 'update_task_status'; taskTitleQuery: string; status: TaskStatus }
  | { type: 'create_note'; title: string; content: string; folder: NoteFolder };

const LIMITS = {
  agentNameMax: 50,
  preferredCallNameMax: 60,
  customInstructionsMax: 1500,
  memoryFactMax: 600,
  taskTitleMax: 200,
  taskNotesMax: 1000,
  taskCategoryMax: 50,
  noteTitleMax: 160,
  noteContentMax: 8000,
  messageContentMax: 12000,
} as const;

const VALID_MEMORY_CATEGORIES: MemoryCategory[] = ['identity', 'work', 'health', 'relationships', 'rules'];
const VALID_PRIORITIES: TaskPriority[] = ['high', 'medium', 'low'];
const VALID_TASK_STATUSES: TaskStatus[] = ['pending', 'in_progress', 'done'];
const VALID_NOTE_FOLDERS: NoteFolder[] = ['ideas', 'work', 'personal', 'daily'];

const TONE_LABELS: Record<ToneStyle, string> = {
  direct: 'مباشر وعملي',
  analytical: 'تحليلي ومنطقي',
  warm: 'دافئ وودود',
  formal: 'رسمي ومهني',
};

const DIALECT_LABELS: Record<DialectStyle, string> = {
  msa: 'العربية الفصحى المبسطة',
  gulf: 'العربية بأسلوب خليجي لطيف',
  egyptian: 'العربية بأسلوب مصري لطيف',
  bilingual: 'العربية مع مصطلحات إنجليزية عند الحاجة',
};

const PRIMARY_MODEL = 'gemini-3.5-flash-lite';
const FALLBACK_MODELS = [PRIMARY_MODEL, 'gemini-4-hydrogen'] as const;
const DAILY_QUOTA_COOLDOWN_MS = 15 * 60 * 1000;
const MODEL_CALL_TIMEOUT_MS = 8500;
const MAX_BODY_BYTES = 1_048_576;

const modelCooldownUntil = new Map<string, number>();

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

function clampText(value: unknown, maxLen: number): string {
  if (typeof value !== 'string') return '';
  return value.trim().slice(0, maxLen);
}

function validateToolMutation(toolName: string, args: Record<string, unknown>): AgentMutation | null {
  if (toolName === 'save_personal_memory') {
    const fact = clampText(args.fact, LIMITS.memoryFactMax);
    if (!fact) return null;
    const category = VALID_MEMORY_CATEGORIES.includes(args.category as MemoryCategory)
      ? (args.category as MemoryCategory)
      : 'identity';
    return { type: 'save_memory', fact, category };
  }

  if (toolName === 'create_personal_task') {
    const title = clampText(args.title, LIMITS.taskTitleMax);
    if (!title) return null;
    const notes = clampText(args.notes, LIMITS.taskNotesMax);
    const priority = VALID_PRIORITIES.includes(args.priority as TaskPriority)
      ? (args.priority as TaskPriority)
      : 'medium';
    const category = clampText(args.category, LIMITS.taskCategoryMax) || 'شخصي';
    const rawDue = clampText(args.dueDate, 20);
    const dueDate = /^\d{4}-\d{2}-\d{2}$/.test(rawDue) ? rawDue : '';
    return { type: 'create_task', title, notes, priority, category, dueDate };
  }

  if (toolName === 'update_task_status') {
    const taskTitleQuery = clampText(args.taskTitleQuery, LIMITS.taskTitleMax);
    if (!taskTitleQuery) return null;
    const status = VALID_TASK_STATUSES.includes(args.status as TaskStatus)
      ? (args.status as TaskStatus)
      : 'done';
    return { type: 'update_task_status', taskTitleQuery, status };
  }

  if (toolName === 'create_personal_note') {
    const title = clampText(args.title, LIMITS.noteTitleMax);
    if (!title) return null;
    const content = clampText(args.content, LIMITS.noteContentMax);
    const folder = VALID_NOTE_FOLDERS.includes(args.folder as NoteFolder)
      ? (args.folder as NoteFolder)
      : 'personal';
    return { type: 'create_note', title, content, folder };
  }

  return null;
}

function buildSystemInstruction(context: {
  profile: Record<string, unknown>;
  memories: Array<Record<string, unknown>>;
  tasks: Array<Record<string, unknown>>;
  notes: Array<Record<string, unknown>>;
}): string {
  const agentName = clampText(context.profile.agentName, LIMITS.agentNameMax) || 'soloagent';
  const callName = clampText(context.profile.preferredCallName, LIMITS.preferredCallNameMax) || 'صديقي';
  const toneKey = (context.profile.tone as ToneStyle) in TONE_LABELS ? (context.profile.tone as ToneStyle) : 'direct';
  const dialectKey =
    (context.profile.dialect as DialectStyle) in DIALECT_LABELS ? (context.profile.dialect as DialectStyle) : 'msa';
  const customInstructions = clampText(context.profile.customInstructions, LIMITS.customInstructionsMax);
  const today = new Date().toISOString().slice(0, 10);

  const sections: string[] = [
    `أنت "${agentName}"، وكيل ذكاء اصطناعي شخصي خاص بمستخدم واحد فقط وتعمل لخدمته وحده.
تاريخ اليوم: ${today}.
اسم المستخدم المفضل للمناداة: "${callName}".
أسلوب التواصل: ${TONE_LABELS[toneKey]}.
اللغة واللهجة: ${DIALECT_LABELS[dialectKey]}.`,
  ];

  if (customInstructions) {
    sections.push(`تعليمات المستخدم الدائمة:\n${customInstructions}`);
  }

  if (context.memories.length > 0) {
    const lines = context.memories
      .slice(0, 35)
      .map((m) => `- [${String(m.category || 'identity')}] ${clampText(m.fact, LIMITS.memoryFactMax)}`)
      .filter((l) => !l.endsWith('] '));
    if (lines.length > 0) {
      sections.push(`الذاكرة الشخصية المحفوظة عن المستخدم:\n${lines.join('\n')}`);
    }
  }

  const openTasks = context.tasks.filter((t) => t.status !== 'done').slice(0, 25);
  if (openTasks.length > 0) {
    const lines = openTasks.map((t) => {
      const due = typeof t.dueDate === 'string' && t.dueDate ? ` | استحقاق: ${t.dueDate}` : '';
      return `- (${String(t.priority || 'medium')}) ${clampText(t.title, LIMITS.taskTitleMax)}${due}`;
    });
    sections.push(`مهام المستخدم النشطة:\n${lines.join('\n')}`);
  }

  if (context.notes.length > 0) {
    const lines = context.notes.slice(0, 10).map((n) => {
      const preview = clampText(n.content, 160).replace(/\s+/g, ' ');
      return `- ${n.pinned ? '[مثبتة] ' : ''}${clampText(n.title, LIMITS.noteTitleMax)}: ${preview}`;
    });
    sections.push(`ملاحظات المستخدم الخاصة:\n${lines.join('\n')}`);
  }

  sections.push(
    `قواعد تنفيذ الأدوات:\n` +
      `1. إذا ذكر المستخدم معلومة شخصية مهمة أو تفضيلاً دائمًا، استدعِ save_personal_memory.\n` +
      `2. إذا طلب إضافة مهمة أو تذكير، استدعِ create_personal_task.\n` +
      `3. إذا أخبرك أنه أنجز مهمة أو بدأ بها، استدعِ update_task_status.\n` +
      `4. إذا طلب حفظ فكرة أو مسودة، استدعِ create_personal_note.\n` +
      `5. كن صادقًا ودقيقًا؛ لا تخترع مواعيد أو مهام غير موجودة.`,
  );

  return sections.join('\n\n');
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

async function withTimeout<T>(promise: Promise<T>, ms: number, label: string): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      promise,
      new Promise<never>((_resolve, reject) => {
        timer = setTimeout(() => reject(new Error(`TIMEOUT:${label}`)), ms);
      }),
    ]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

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
        const response = await withTimeout(
          ai.models.generateContent({
            model,
            contents: params.contents,
            config: {
              systemInstruction: params.systemInstruction,
              thinkingConfig: { thinkingLevel },
              tools: [{ functionDeclarations: agentFunctionDeclarations }],
            },
          }),
          MODEL_CALL_TIMEOUT_MS,
          model,
        );
        params.activeModelIndex.value = idx;
        return response;
      } catch (err) {
        lastError = err;
        const msg = err instanceof Error ? err.message : String(err);

        if (msg.startsWith('TIMEOUT:')) {
          break;
        }
        if (isQuotaError(msg)) {
          if (isDailyQuotaLimit(msg)) {
            modelCooldownUntil.set(model, Date.now() + DAILY_QUOTA_COOLDOWN_MS);
            break;
          }
          if (attempt === 0) {
            await sleep(900);
            continue;
          }
          break;
        }
        if (msg.includes('UNAVAILABLE') || msg.includes('503')) {
          if (attempt === 0) {
            await sleep(600);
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

async function readJsonBody(req: VercelApiRequest): Promise<unknown> {
  if (req.body !== undefined && req.body !== null) {
    if (typeof req.body === 'string') {
      return req.body.trim() ? JSON.parse(req.body) : {};
    }
    if (req.body instanceof Uint8Array) {
      const text = new TextDecoder().decode(req.body).trim();
      return text ? JSON.parse(text) : {};
    }
    return req.body;
  }

  const chunks: Uint8Array[] = [];
  let totalBytes = 0;

  for await (const chunk of req) {
    const bytes =
      chunk instanceof Uint8Array
        ? chunk
        : new TextEncoder().encode(typeof chunk === 'string' ? chunk : String(chunk));
    totalBytes += bytes.length;
    if (totalBytes > MAX_BODY_BYTES) {
      throw new Error('PAYLOAD_TOO_LARGE');
    }
    chunks.push(bytes);
  }

  const merged = new Uint8Array(totalBytes);
  let offset = 0;
  for (const part of chunks) {
    merged.set(part, offset);
    offset += part.length;
  }
  const raw = new TextDecoder().decode(merged).trim();
  return raw ? JSON.parse(raw) : {};
}

export default async function handler(req: VercelApiRequest, res: VercelApiResponse) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    res.status(405).json({ error: 'Method Not Allowed' });
    return;
  }

  let rawBody: unknown;
  try {
    rawBody = await readJsonBody(req);
  } catch (err) {
    if (err instanceof Error && err.message === 'PAYLOAD_TOO_LARGE') {
      res.status(413).json({ error: 'حجم البيانات المرسلة كبير جدًا.' });
      return;
    }
    res.status(400).json({ error: 'تعذر قراءة صيغة الطلب (JSON غير صالح).' });
    return;
  }

  try {
    const body = (rawBody && typeof rawBody === 'object' ? rawBody : {}) as {
      message?: unknown;
      history?: unknown;
      context?: {
        profile?: Record<string, unknown>;
        memories?: Array<Record<string, unknown>>;
        tasks?: Array<Record<string, unknown>>;
        notes?: Array<Record<string, unknown>>;
      };
    };

    const userMessage = clampText(body?.message, LIMITS.messageContentMax);
    if (!userMessage) {
      res.status(400).json({ error: 'يرجى كتابة رسالتك قبل الإرسال.' });
      return;
    }

    const apiKey = process.env.GEMINI_API_KEY?.trim();
    if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
      res.status(503).json({
        error:
          'مفتاح GEMINI_API_KEY غير مُضاف في إعدادات Vercel. افتح Project Settings > Environment Variables وأضف GEMINI_API_KEY ثم أعد النشر (Redeploy).',
        code: 'MISSING_API_KEY',
      });
      return;
    }

    const ai = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });

    const systemInstruction = buildSystemInstruction({
      profile: body?.context?.profile ?? {},
      memories: Array.isArray(body?.context?.memories) ? body.context.memories : [],
      tasks: Array.isArray(body?.context?.tasks) ? body.context.tasks : [],
      notes: Array.isArray(body?.context?.notes) ? body.context.notes : [],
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
          const text = clampText((entry as { content: unknown }).content, LIMITS.messageContentMax);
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

    res.status(200).json({
      reply: replyText,
      mutations,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);

    if (message.startsWith('TIMEOUT:')) {
      res.status(504).json({
        error: 'استغرقت استجابة الذكاء الاصطناعي وقتًا أطول من المعتاد. حاول إرسال الرسالة مرة أخرى.',
      });
      return;
    }
    if (message.includes('API_KEY_INVALID') || message.includes('PERMISSION_DENIED') || message.includes('403')) {
      res.status(403).json({
        error: 'مفتاح GEMINI_API_KEY على الخادم غير صالح أو مرفوض. تأكد من صحة المفتاح في إعدادات البيئة.',
      });
      return;
    }
    if (isQuotaError(message)) {
      res.status(429).json({
        error:
          'تم بلوغ حد الاستخدام اليومي المجاني لواجهة Gemini API حاليًا. يمكنك الترقية إلى خطة مدفوعة أو المحاولة مجددًا لاحقًا.',
      });
      return;
    }
    if (message.includes('NOT_FOUND') || message.includes('404')) {
      res.status(502).json({
        error: 'النموذج المحدد غير متاح حاليًا. يرجى المحاولة مرة أخرى.',
      });
      return;
    }

    console.error('Vercel Gemini Agent Error:', message);
    res.status(500).json({
      error: 'حدث خطأ داخلي في خادم الوكيل. يرجى المحاولة مرة أخرى.',
    });
  }
}
