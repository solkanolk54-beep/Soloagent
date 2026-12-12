import type {
  AgentMutation,
  AgentProfile,
  ChatMessage,
  Conversation,
  PersonalMemory,
  PersonalNote,
  PersonalTask,
} from '../domain/types';

export interface PreviewState {
  profile: AgentProfile;
  memories: PersonalMemory[];
  tasks: PersonalTask[];
  notes: PersonalNote[];
  conversations: Conversation[];
  messagesByConv: Record<string, ChatMessage[]>;
}

const STORAGE_KEY = 'personal_agent_preview_v2';

export function makePreviewId(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

export function createDefaultPreviewState(): PreviewState {
  const now = new Date().toISOString();
  const convId = 'conv_welcome';
  return {
    profile: {
      uid: 'preview_user',
      displayName: 'المستخدم الشخصي',
      email: 'preview@local.app',
      agentName: 'soloagent',
      preferredCallName: 'صديقي',
      tone: 'direct',
      dialect: 'msa',
      customInstructions: 'رتب أولوياتي بوضوح واقترح خطوات عملية قابلة للتنفيذ.',
      createdAt: now,
      updatedAt: now,
    },
    memories: [
      {
        id: 'mem_1',
        ownerId: 'preview_user',
        fact: 'أفضل إنجاز الأعمال العميقة في الفترة الصباحية قبل الظهر.',
        category: 'work',
        source: 'manual',
        createdAt: now,
        updatedAt: now,
      },
      {
        id: 'mem_2',
        ownerId: 'preview_user',
        fact: 'أحب الردود المباشرة والمنظمة على شكل نقاط قصيرة.',
        category: 'rules',
        source: 'manual',
        createdAt: now,
        updatedAt: now,
      },
      {
        id: 'mem_3',
        ownerId: 'preview_user',
        fact: 'أخصص 30 دقيقة للمشي يوميًا بعد العصر.',
        category: 'health',
        source: 'manual',
        createdAt: now,
        updatedAt: now,
      },
    ],
    tasks: [
      {
        id: 'task_1',
        ownerId: 'preview_user',
        title: 'مراجعة أهداف الأسبوع وترتيب الأولويات',
        notes: 'التركيز على أهم 3 مهام ذات أثر مباشر.',
        priority: 'high',
        status: 'in_progress',
        category: 'عمل',
        dueDate: new Date().toISOString().slice(0, 10),
        createdAt: now,
        updatedAt: now,
      },
      {
        id: 'task_2',
        ownerId: 'preview_user',
        title: 'تنظيم المصروفات الشهرية الشخصية',
        notes: 'تحديث جدول الميزانية ومراجعة الاشتراكات.',
        priority: 'medium',
        status: 'pending',
        category: 'شخصي',
        dueDate: '',
        createdAt: now,
        updatedAt: now,
      },
      {
        id: 'task_3',
        ownerId: 'preview_user',
        title: 'جلسة قراءة 20 صفحة قبل النوم',
        notes: '',
        priority: 'low',
        status: 'done',
        category: 'عادات',
        dueDate: '',
        createdAt: now,
        updatedAt: now,
      },
    ],
    notes: [
      {
        id: 'note_1',
        ownerId: 'preview_user',
        title: 'مرتكزات خطتي الشخصية هذا الشهر',
        content:
          '1. الحفاظ على وقت تركيز صباحي ثابت لمدة ساعتين.\n2. تقليل المشتتات أثناء العمل.\n3. تدوين ملخص سريع في نهاية كل يوم.',
        folder: 'personal',
        pinned: true,
        createdAt: now,
        updatedAt: now,
      },
      {
        id: 'note_2',
        ownerId: 'preview_user',
        title: 'أفكار مشاريع جانبية',
        content: 'تطوير أداة أتمتة شخصية لمتابعة المهام والالتزامات العائلية.',
        folder: 'ideas',
        pinned: false,
        createdAt: now,
        updatedAt: now,
      },
    ],
    conversations: [
      {
        id: convId,
        ownerId: 'preview_user',
        title: 'جلسة التنظيم اليومي',
        lastMessagePreview: 'مرحبًا! أنا soloagent، وكيلك الشخصي الخاص بك وحدك.',
        messageCount: 1,
        createdAt: now,
        updatedAt: now,
      },
    ],
    messagesByConv: {
      [convId]: [
        {
          id: 'msg_welcome',
          ownerId: 'preview_user',
          conversationId: convId,
          role: 'assistant',
          content:
            'مرحبًا بك! أنا **soloagent**، وكيلك الشخصي المخصص لك وحدك.\n\nأستطيع مساعدتك في ترتيب يومك، حفظ تفضيلاتك في الذاكرة الشخصية، إضافة مهامك ومتابعتها، وتدوين ملاحظاتك الخاصة. أخبرني بما يشغلك الآن وسنبدأ معًا.',
          actionsSummary: '',
          createdAt: now,
        },
      ],
    },
  };
}

export function loadPreviewState(): PreviewState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const initial = createDefaultPreviewState();
      localStorage.setItem(STORAGE_KEY, JSON.stringify(initial));
      return initial;
    }
    return JSON.parse(raw) as PreviewState;
  } catch {
    return createDefaultPreviewState();
  }
}

export function savePreviewState(state: PreviewState): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors
  }
}

export function applyAgentMutationsToPreview(
  state: PreviewState,
  mutations: AgentMutation[],
): PreviewState {
  if (!mutations.length) return state;
  const now = new Date().toISOString();
  let nextMemories = [...state.memories];
  let nextTasks = [...state.tasks];
  let nextNotes = [...state.notes];

  for (const m of mutations) {
    if (m.type === 'save_memory') {
      nextMemories = [
        {
          id: makePreviewId('mem'),
          ownerId: state.profile.uid,
          fact: m.fact,
          category: m.category,
          source: 'agent',
          createdAt: now,
          updatedAt: now,
        },
        ...nextMemories,
      ];
    } else if (m.type === 'create_task') {
      nextTasks = [
        {
          id: makePreviewId('task'),
          ownerId: state.profile.uid,
          title: m.title,
          notes: m.notes,
          priority: m.priority,
          status: 'pending',
          category: m.category,
          dueDate: m.dueDate,
          createdAt: now,
          updatedAt: now,
        },
        ...nextTasks,
      ];
    } else if (m.type === 'update_task_status') {
      const q = m.taskTitleQuery.toLowerCase();
      nextTasks = nextTasks.map((t) =>
        t.title.toLowerCase().includes(q) ? { ...t, status: m.status, updatedAt: now } : t,
      );
    } else if (m.type === 'create_note') {
      nextNotes = [
        {
          id: makePreviewId('note'),
          ownerId: state.profile.uid,
          title: m.title,
          content: m.content,
          folder: m.folder,
          pinned: false,
          createdAt: now,
          updatedAt: now,
        },
        ...nextNotes,
      ];
    }
  }

  return {
    ...state,
    memories: nextMemories,
    tasks: nextTasks,
    notes: nextNotes,
  };
}
