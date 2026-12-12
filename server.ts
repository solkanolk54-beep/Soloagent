import 'dotenv/config';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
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
} from './src/domain/agentLogic';
import type {
  AgentMutation,
  AgentProfile,
  PersonalMemory,
  PersonalNote,
  PersonalTask,
} from './src/domain/types';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const MODEL_NAME = 'gemini-4-hydrogen';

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

function createGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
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

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  app.post('/api/agent/chat', async (req, res) => {
    try {
      const body = req.body as {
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
        res.status(400).json({ error: 'يرجى كتابة رسالتك قبل الإرسال.' });
        return;
      }

      const ai = createGeminiClient();
      if (!ai) {
        res.status(503).json({
          error: 'يرجى التحقق من إعداد GEMINI_API_KEY في لوحة Settings > Secrets لتفعيل ردود الوكيل الذكي.',
          code: 'MISSING_API_KEY',
        });
        return;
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

      for (let round = 0; round < 3; round++) {
        const response = await ai.models.generateContent({
          model: MODEL_NAME,
          contents,
          config: {
            systemInstruction,
            thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
            tools: [{ functionDeclarations: agentFunctionDeclarations }],
          },
        });

        const candidateContent = response.candidates?.[0]?.content;
        const functionCalls = response.functionCalls ?? [];

        if (functionCalls.length === 0) {
          replyText = (response.text ?? '').trim();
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

      res.json({
        reply: replyText,
        mutations,
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      console.error('Gemini Agent Error:', message);

      if (message.includes('API_KEY_INVALID') || message.includes('PERMISSION_DENIED') || message.includes('403')) {
        res.status(403).json({
          error: 'تعذر التحقق من صلاحية مفتاح Gemini API. يرجى مراجعة الإعدادات في Settings > Secrets.',
        });
        return;
      }
      if (message.includes('RESOURCE_EXHAUSTED') || message.includes('429')) {
        res.status(429).json({
          error: 'تم تجاوز حد الاستخدام المؤقت للخدمة. حاول مرة أخرى بعد قليل أو راجع إعدادات الحساب في Settings > Secrets.',
        });
        return;
      }
      res.status(500).json({
        error: 'حدث خطأ أثناء معالجة طلبك. يرجى المحاولة مرة أخرى.',
      });
    }
  });

  if (process.env.NODE_ENV === 'production') {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Personal Agent server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
