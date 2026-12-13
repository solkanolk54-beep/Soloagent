import type {
  AgentMutation,
  AgentProfile,
  DialectStyle,
  MemoryCategory,
  NoteFolder,
  PersonalMemory,
  PersonalNote,
  PersonalStats,
  PersonalTask,
  TaskPriority,
  TaskStatus,
  ToneStyle,
} from './types';

export const BLUEPRINT_LIMITS = {
  displayNameMax: 100,
  emailMax: 200,
  agentNameMax: 50,
  preferredCallNameMax: 60,
  customInstructionsMax: 1500,
  memoryFactMax: 600,
  taskTitleMax: 200,
  taskNotesMax: 1000,
  taskCategoryMax: 50,
  taskDueDateMax: 20,
  noteTitleMax: 160,
  noteContentMax: 8000,
  conversationTitleMax: 140,
  conversationPreviewMax: 240,
  messageContentMax: 12000,
  actionsSummaryMax: 600,
} as const;

export const VALID_TONES: readonly ToneStyle[] = ['direct', 'analytical', 'warm', 'formal'];
export const VALID_DIALECTS: readonly DialectStyle[] = ['msa', 'gulf', 'egyptian', 'bilingual'];
export const VALID_MEMORY_CATEGORIES: readonly MemoryCategory[] = [
  'identity',
  'work',
  'health',
  'relationships',
  'rules',
];
export const VALID_TASK_PRIORITIES: readonly TaskPriority[] = ['high', 'medium', 'low'];
export const VALID_TASK_STATUSES: readonly TaskStatus[] = ['pending', 'in_progress', 'done'];
export const VALID_NOTE_FOLDERS: readonly NoteFolder[] = ['ideas', 'work', 'personal', 'daily'];

export const TONE_LABELS: Record<ToneStyle, string> = {
  direct: 'مباشر ومختصر',
  analytical: 'تحليلي ومنظم',
  warm: 'ودي ومشجع',
  formal: 'رسمي ومهني',
};

export const DIALECT_LABELS: Record<DialectStyle, string> = {
  msa: 'العربية الفصحى المبسطة',
  gulf: 'أسلوب خليجي لطيف',
  egyptian: 'أسلوب مصري ودود',
  bilingual: 'عربي مع مصطلحات إنجليزية عند الحاجة',
};

export const MEMORY_CATEGORY_LABELS: Record<MemoryCategory, string> = {
  identity: 'هويتي وتفضيلاتي',
  work: 'العمل والدراسة',
  health: 'الصحة والعادات',
  relationships: 'العلاقات والمواعيد',
  rules: 'قواعد خاصة للوكيل',
};

export const TASK_PRIORITY_LABELS: Record<TaskPriority, string> = {
  high: 'عالية',
  medium: 'متوسطة',
  low: 'منخفضة',
};

export const TASK_STATUS_LABELS: Record<TaskStatus, string> = {
  pending: 'قيد الانتظار',
  in_progress: 'قيد التنفيذ',
  done: 'مكتملة',
};

export const NOTE_FOLDER_LABELS: Record<NoteFolder, string> = {
  ideas: 'أفكار',
  work: 'عمل',
  personal: 'شخصي',
  daily: 'يوميات',
};

export function clampText(value: unknown, maxLength: number): string {
  if (typeof value !== 'string') return '';
  return value.trim().slice(0, maxLength);
}

export function sanitizeMemoryInput(input: {
  fact: unknown;
  category?: unknown;
  source?: unknown;
}): { ok: true; data: { fact: string; category: MemoryCategory; source: 'manual' | 'agent' } } | { ok: false; error: string } {
  const fact = clampText(input.fact, BLUEPRINT_LIMITS.memoryFactMax);
  if (!fact) {
    return { ok: false, error: 'نص الذاكرة مطلوب ولا يمكن أن يكون فارغًا.' };
  }
  const category = VALID_MEMORY_CATEGORIES.includes(input.category as MemoryCategory)
    ? (input.category as MemoryCategory)
    : 'identity';
  const source = input.source === 'agent' ? 'agent' : 'manual';
  return { ok: true, data: { fact, category, source } };
}

export function sanitizeTaskInput(input: {
  title: unknown;
  notes?: unknown;
  priority?: unknown;
  status?: unknown;
  category?: unknown;
  dueDate?: unknown;
}): {
  ok: true;
  data: {
    title: string;
    notes: string;
    priority: TaskPriority;
    status: TaskStatus;
    category: string;
    dueDate: string;
  };
} | { ok: false; error: string } {
  const title = clampText(input.title, BLUEPRINT_LIMITS.taskTitleMax);
  if (!title) {
    return { ok: false, error: 'عنوان المهمة مطلوب.' };
  }
  const notes = clampText(input.notes ?? '', BLUEPRINT_LIMITS.taskNotesMax);
  const priority = VALID_TASK_PRIORITIES.includes(input.priority as TaskPriority)
    ? (input.priority as TaskPriority)
    : 'medium';
  const status = VALID_TASK_STATUSES.includes(input.status as TaskStatus)
    ? (input.status as TaskStatus)
    : 'pending';
  const category = clampText(input.category ?? 'شخصي', BLUEPRINT_LIMITS.taskCategoryMax) || 'شخصي';
  const dueDate = clampText(input.dueDate ?? '', BLUEPRINT_LIMITS.taskDueDateMax);

  return {
    ok: true,
    data: { title, notes, priority, status, category, dueDate },
  };
}

export function sanitizeNoteInput(input: {
  title: unknown;
  content?: unknown;
  folder?: unknown;
  pinned?: unknown;
}): {
  ok: true;
  data: {
    title: string;
    content: string;
    folder: NoteFolder;
    pinned: boolean;
  };
} | { ok: false; error: string } {
  const title = clampText(input.title, BLUEPRINT_LIMITS.noteTitleMax);
  if (!title) {
    return { ok: false, error: 'عنوان الملاحظة مطلوب.' };
  }
  const content = clampText(input.content ?? '', BLUEPRINT_LIMITS.noteContentMax);
  const folder = VALID_NOTE_FOLDERS.includes(input.folder as NoteFolder)
    ? (input.folder as NoteFolder)
    : 'personal';
  const pinned = Boolean(input.pinned);
  return {
    ok: true,
    data: { title, content, folder, pinned },
  };
}

export function sanitizeProfileSettings(input: {
  agentName: unknown;
  preferredCallName?: unknown;
  tone?: unknown;
  dialect?: unknown;
  customInstructions?: unknown;
}): {
  ok: true;
  data: {
    agentName: string;
    preferredCallName: string;
    tone: ToneStyle;
    dialect: DialectStyle;
    customInstructions: string;
  };
} | { ok: false; error: string } {
  const agentName = clampText(input.agentName, BLUEPRINT_LIMITS.agentNameMax);
  if (!agentName) {
    return { ok: false, error: 'اسم الوكيل مطلوب.' };
  }
  const preferredCallName = clampText(
    input.preferredCallName ?? '',
    BLUEPRINT_LIMITS.preferredCallNameMax,
  );
  const tone = VALID_TONES.includes(input.tone as ToneStyle)
    ? (input.tone as ToneStyle)
    : 'direct';
  const dialect = VALID_DIALECTS.includes(input.dialect as DialectStyle)
    ? (input.dialect as DialectStyle)
    : 'msa';
  const customInstructions = clampText(
    input.customInstructions ?? '',
    BLUEPRINT_LIMITS.customInstructionsMax,
  );

  return {
    ok: true,
    data: { agentName, preferredCallName, tone, dialect, customInstructions },
  };
}

export function buildPersonalAgentSystemPrompt(params: {
  profile: Partial<AgentProfile>;
  memories: Array<Pick<PersonalMemory, 'fact' | 'category'>>;
  tasks: Array<Pick<PersonalTask, 'title' | 'priority' | 'status' | 'dueDate' | 'category'>>;
  notes: Array<Pick<PersonalNote, 'title' | 'folder' | 'pinned' | 'content'>>;
  currentIsoDate?: string;
}): string {
  const { profile, memories, tasks, notes, currentIsoDate } = params;
  const agentName = clampText(profile.agentName || 'soloagent', BLUEPRINT_LIMITS.agentNameMax) || 'soloagent';
  const callName = clampText(profile.preferredCallName || profile.displayName || 'صديقي', BLUEPRINT_LIMITS.preferredCallNameMax);
  const tone = VALID_TONES.includes(profile.tone as ToneStyle) ? (profile.tone as ToneStyle) : 'direct';
  const dialect = VALID_DIALECTS.includes(profile.dialect as DialectStyle) ? (profile.dialect as DialectStyle) : 'msa';
  const customInstructions = clampText(profile.customInstructions || '', BLUEPRINT_LIMITS.customInstructionsMax);

  const memoryLines = memories
    .slice(0, 40)
    .map((m) => `- [${MEMORY_CATEGORY_LABELS[m.category] || m.category}] ${m.fact}`)
    .join('\n');

  const activeTasks = tasks.filter((t) => t.status !== 'done').slice(0, 25);
  const taskLines = activeTasks
    .map((t) => {
      const due = t.dueDate ? ` | الموعد: ${t.dueDate}` : '';
      return `- (${TASK_PRIORITY_LABELS[t.priority]} / ${TASK_STATUS_LABELS[t.status]}) ${t.title} [${t.category}]${due}`;
    })
    .join('\n');

  const pinnedAndRecentNotes = [...notes]
    .sort((a, b) => Number(b.pinned) - Number(a.pinned))
    .slice(0, 10)
    .map((n) => `- ${n.pinned ? '[مثبتة] ' : ''}${n.title} (${NOTE_FOLDER_LABELS[n.folder]}): ${n.content.slice(0, 140)}`)
    .join('\n');

  const sections: string[] = [
    `أنت "${agentName}"، وكيل ذكاء اصطناعي شخصي خاص بالمستخدم "${callName}" فقط. مهمتك مساعدته في كل شؤونه الشخصية واليومية والعملية بسرية وتنظيم ووضوح.`,
    `التاريخ والوقت المرجعي: ${currentIsoDate || new Date().toISOString()}`,
    `أسلوب التواصل المطلوب: ${TONE_LABELS[tone]}.`,
    `اللغة واللهجة: ${DIALECT_LABELS[dialect]}.`,
  ];

  if (customInstructions) {
    sections.push(`تعليمات المستخدم الدائمة (التزم بها بدقة):\n${customInstructions}`);
  }

  sections.push(
    memoryLines
      ? `الذاكرة الشخصية المحفوظة عن المستخدم:\n${memoryLines}`
      : 'الذاكرة الشخصية: لا توجد حقائق محفوظة بعد.',
  );

  sections.push(
    taskLines
      ? `المهام النشطة الحالية:\n${taskLines}`
      : 'المهام النشطة: لا توجد مهام مفتوحة حاليًا.',
  );

  if (pinnedAndRecentNotes) {
    sections.push(`ملخص الملاحظات الخاصة:\n${pinnedAndRecentNotes}`);
  }

  sections.push(
    `قواعد استخدام الأدوات:\n` +
      `1. إذا ذكر المستخدم معلومة شخصية مهمة أو تفضيلاً دائمًا (مثل نظام يومه، عمله، أهدافه، قواعد يحبها)، استدعِ أداة save_personal_memory لحفظها دون مبالغة.\n` +
      `2. إذا طلب إضافة مهمة أو تذكير أو خطوة عمل، استدعِ create_personal_task.\n` +
      `3. إذا أخبرك أنه أنجز مهمة أو بدأ بها، استدعِ update_task_status.\n` +
      `4. إذا طلب حفظ فكرة أو ملخص أو مسودة في المفكرة، استدعِ create_personal_note.\n` +
      `5. كن صادقًا ودقيقًا؛ لا تخترع مواعيد أو مهام لم يذكرها المستخدم أو لم تُحفظ في بياناته.`,
  );

  return sections.join('\n\n');
}

export function validateToolMutation(
  toolName: string,
  args: Record<string, unknown>,
): AgentMutation | null {
  if (toolName === 'save_personal_memory') {
    const parsed = sanitizeMemoryInput({
      fact: args.fact,
      category: args.category,
      source: 'agent',
    });
    if (!parsed.ok) return null;
    return {
      type: 'save_memory',
      fact: parsed.data.fact,
      category: parsed.data.category,
    };
  }

  if (toolName === 'create_personal_task') {
    const parsed = sanitizeTaskInput({
      title: args.title,
      notes: args.notes,
      priority: args.priority,
      status: 'pending',
      category: args.category,
      dueDate: args.dueDate,
    });
    if (!parsed.ok) return null;
    return {
      type: 'create_task',
      title: parsed.data.title,
      notes: parsed.data.notes,
      priority: parsed.data.priority,
      category: parsed.data.category,
      dueDate: parsed.data.dueDate,
    };
  }

  if (toolName === 'update_task_status') {
    const taskTitleQuery = clampText(args.taskTitleQuery, BLUEPRINT_LIMITS.taskTitleMax);
    const status = VALID_TASK_STATUSES.includes(args.status as TaskStatus)
      ? (args.status as TaskStatus)
      : 'done';
    if (!taskTitleQuery) return null;
    return {
      type: 'update_task_status',
      taskTitleQuery,
      status,
    };
  }

  if (toolName === 'create_personal_note') {
    const parsed = sanitizeNoteInput({
      title: args.title,
      content: args.content,
      folder: args.folder,
      pinned: false,
    });
    if (!parsed.ok) return null;
    return {
      type: 'create_note',
      title: parsed.data.title,
      content: parsed.data.content,
      folder: parsed.data.folder,
    };
  }

  return null;
}

export function filterAndSortTasks(
  tasks: PersonalTask[],
  options: {
    statusFilter?: TaskStatus | 'all';
    priorityFilter?: TaskPriority | 'all';
    search?: string;
  },
): PersonalTask[] {
  const queryText = (options.search || '').trim().toLowerCase();
  const priorityOrder: Record<TaskPriority, number> = { high: 0, medium: 1, low: 2 };
  const statusOrder: Record<TaskStatus, number> = { in_progress: 0, pending: 1, done: 2 };

  return tasks
    .filter((task) => {
      if (options.statusFilter && options.statusFilter !== 'all' && task.status !== options.statusFilter) {
        return false;
      }
      if (options.priorityFilter && options.priorityFilter !== 'all' && task.priority !== options.priorityFilter) {
        return false;
      }
      if (queryText) {
        const hay = `${task.title} ${task.notes} ${task.category}`.toLowerCase();
        if (!hay.includes(queryText)) return false;
      }
      return true;
    })
    .sort((a, b) => {
      const sDiff = statusOrder[a.status] - statusOrder[b.status];
      if (sDiff !== 0) return sDiff;
      const pDiff = priorityOrder[a.priority] - priorityOrder[b.priority];
      if (pDiff !== 0) return pDiff;
      return (b.updatedAt || '').localeCompare(a.updatedAt || '');
    });
}

export function filterMemories(
  memories: PersonalMemory[],
  search: string,
  category: MemoryCategory | 'all',
): PersonalMemory[] {
  const q = search.trim().toLowerCase();
  return memories.filter((m) => {
    if (category !== 'all' && m.category !== category) return false;
    if (q && !m.fact.toLowerCase().includes(q)) return false;
    return true;
  });
}

export function filterNotes(
  notes: PersonalNote[],
  search: string,
  folder: NoteFolder | 'all',
): PersonalNote[] {
  const q = search.trim().toLowerCase();
  return [...notes]
    .filter((n) => {
      if (folder !== 'all' && n.folder !== folder) return false;
      if (q && !`${n.title} ${n.content}`.toLowerCase().includes(q)) return false;
      return true;
    })
    .sort((a, b) => {
      if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
      return (b.updatedAt || '').localeCompare(a.updatedAt || '');
    });
}

export function computePersonalStats(
  memories: PersonalMemory[],
  tasks: PersonalTask[],
  notes: PersonalNote[],
): PersonalStats {
  return {
    memoriesCount: memories.length,
    pendingTasksCount: tasks.filter((t) => t.status === 'pending').length,
    inProgressTasksCount: tasks.filter((t) => t.status === 'in_progress').length,
    completedTasksCount: tasks.filter((t) => t.status === 'done').length,
    notesCount: notes.length,
    pinnedNotesCount: notes.filter((n) => n.pinned).length,
  };
}

export function formatMutationSummary(mutations: AgentMutation[]): string {
  if (!mutations.length) return '';
  const labels = mutations.map((m) => {
    switch (m.type) {
      case 'save_memory':
        return `حفظ في الذاكرة: ${m.fact}`;
      case 'create_task':
        return `إضافة مهمة: ${m.title}`;
      case 'update_task_status':
        return `تحديث مهمة (${m.taskTitleQuery}) إلى ${TASK_STATUS_LABELS[m.status]}`;
      case 'create_note':
        return `حفظ ملاحظة: ${m.title}`;
    }
  });
  return labels.join(' · ').slice(0, BLUEPRINT_LIMITS.actionsSummaryMax);
}

export interface AuthErrorDetails {
  code: string;
  message: string;
  isUnauthorizedDomain: boolean;
  hostname?: string;
  projectId?: string;
}

export function formatFirebaseAuthError(
  error: unknown,
  hostname?: string,
  projectId?: string,
): AuthErrorDetails | null {
  const errObj = error && typeof error === 'object' ? (error as { code?: unknown; message?: unknown }) : {};
  const rawCode = typeof errObj.code === 'string' ? errObj.code : '';
  const rawMsg = error instanceof Error ? error.message : typeof errObj.message === 'string' ? errObj.message : String(error ?? '');

  const codeMatch = rawCode || rawMsg.match(/\((auth\/[a-z0-9-]+)\)/i)?.[1] || '';
  const code = codeMatch.toLowerCase();

  if (code === 'auth/popup-closed-by-user' || code === 'auth/user-cancelled') {
    return null;
  }

  const host = hostname?.trim();

  if (code === 'auth/unauthorized-domain' || rawMsg.includes('unauthorized-domain')) {
    const domainPart = host ? ` (${host})` : '';
    return {
      code: 'auth/unauthorized-domain',
      isUnauthorizedDomain: true,
      hostname: host,
      projectId,
      message: `النطاق الحالي${domainPart} غير مُصرّح به بعد في إعدادات Firebase Authentication. أضِف النطاق إلى قائمة Authorized domains في لوحة Firebase ليتمكّن المتصفح من إتمام تسجيل الدخول عبر Google.`,
    };
  }

  if (code === 'auth/popup-blocked' || rawMsg.includes('popup-blocked')) {
    return {
      code: 'auth/popup-blocked',
      isUnauthorizedDomain: false,
      message: 'حظر المتصفح نافذة تسجيل الدخول المنبثقة. اسمح بالنوافذ المنبثقة لهذا الموقع ثم أعد المحاولة.',
    };
  }

  if (code === 'auth/cancelled-popup-request') {
    return {
      code: 'auth/cancelled-popup-request',
      isUnauthorizedDomain: false,
      message: 'تم إلغاء طلب تسجيل الدخول السابق. اضغط على زر الدخول مرة واحدة وانتظر إتمام النافذة.',
    };
  }

  if (code === 'auth/operation-not-allowed') {
    return {
      code: 'auth/operation-not-allowed',
      isUnauthorizedDomain: false,
      message: 'مزود تسجيل الدخول عبر Google غير مفعّل في مشروع Firebase الحالي.',
    };
  }

  if (code === 'auth/network-request-failed') {
    return {
      code: 'auth/network-request-failed',
      isUnauthorizedDomain: false,
      message: 'تعذر الاتصال بخدمة المصادقة. تحقّق من اتصالك بالإنترنت ثم أعد المحاولة.',
    };
  }

  if (code === 'auth/web-storage-unsupported') {
    return {
      code: 'auth/web-storage-unsupported',
      isUnauthorizedDomain: false,
      message: 'المتصفح يعطّل تخزين الجلسات أو ملفات تعريف الارتباط اللازمة لتسجيل الدخول.',
    };
  }

  if (code === 'auth/too-many-requests') {
    return {
      code: 'auth/too-many-requests',
      isUnauthorizedDomain: false,
      message: 'محاولات دخول متكررة خلال وقت قصير. انتظر قليلًا ثم حاول مجددًا.',
    };
  }

  const codeSuffix = code ? ` (${code})` : '';
  return {
    code: code || 'auth/unknown',
    isUnauthorizedDomain: false,
    message: `تعذر إتمام تسجيل الدخول عبر Google${codeSuffix}. حاول مرة أخرى أو استخدم وضع المعاينة المحلية.`,
  };
}

