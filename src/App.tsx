import { useCallback, useEffect, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  Brain,
  CheckSquare,
  FileText,
  LogOut,
  Menu,
  MessageSquare,
  Moon,
  SlidersHorizontal,
  Sun,
  X,
} from 'lucide-react';
import { AuthGate } from './components/AuthGate';
import { AgentSettingsView } from './components/AgentSettingsView';
import { ChatWorkspace } from './components/ChatWorkspace';
import { ErrorBoundary } from './components/ErrorBoundary';
import { MemoryVaultView } from './components/MemoryVaultView';
import { NotesVaultView } from './components/NotesVaultView';
import { TasksWorkspaceView } from './components/TasksWorkspaceView';
import {
  BLUEPRINT_LIMITS,
  clampText,
  computePersonalStats,
  formatMutationSummary,
  sanitizeMemoryInput,
  sanitizeNoteInput,
  sanitizeProfileSettings,
  sanitizeTaskInput,
} from './domain/agentLogic';
import type {
  AgentMutation,
  AgentProfile,
  ChatMessage,
  Conversation,
  DialectStyle,
  MemoryCategory,
  NoteFolder,
  PersonalMemory,
  PersonalNote,
  PersonalTask,
  TaskPriority,
  TaskStatus,
  ToneStyle,
} from './domain/types';
import { auth, signInWithGoogle, signOutAccount } from './lib/firebase';
import {
  appendChatMessage,
  applyAgentMutationsToFirestore,
  createConversation,
  createMemory,
  createNote,
  createTask,
  ensureUserProfile,
  removeConversation,
  removeMemory,
  removeNote,
  removeTask,
  subscribeConversations,
  subscribeMemories,
  subscribeMessages,
  subscribeNotes,
  subscribeTasks,
  updateMemory,
  updateNote,
  updateTaskStatus,
  updateUserAgentSettings,
} from './lib/firestoreStore';
import {
  applyAgentMutationsToPreview,
  loadPreviewState,
  makePreviewId,
  savePreviewState,
  type PreviewState,
} from './lib/previewStore';

type ActiveSection = 'chat' | 'memories' | 'tasks' | 'notes' | 'settings';

const NAV_ITEMS: Array<{
  id: ActiveSection;
  label: string;
  icon: typeof MessageSquare;
}> = [
  { id: 'chat', label: 'المحادثة والوكيل', icon: MessageSquare },
  { id: 'memories', label: 'الذاكرة الشخصية', icon: Brain },
  { id: 'tasks', label: 'المهام والأهداف', icon: CheckSquare },
  { id: 'notes', label: 'المفكرة الخاصة', icon: FileText },
  { id: 'settings', label: 'تخصيص الوكيل', icon: SlidersHorizontal },
];

const SECTION_TITLES: Record<ActiveSection, string> = {
  chat: 'المحادثة والوكيل',
  memories: 'الذاكرة الشخصية',
  tasks: 'المهام والأهداف',
  notes: 'المفكرة الخاصة',
  settings: 'تخصيص الوكيل',
};

function AppContent() {
  const [authReady, setAuthReady] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [isPreviewMode, setIsPreviewMode] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    const params = new URLSearchParams(window.location.search);
    return params.get('autostart') === '1' || params.get('preview') === '1';
  });
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const [darkMode, setDarkMode] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return localStorage.getItem('personal_agent_theme') === 'dark';
  });

  const [activeSection, setActiveSection] = useState<ActiveSection>('chat');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [profile, setProfile] = useState<AgentProfile | null>(null);
  const [memories, setMemories] = useState<PersonalMemory[]>([]);
  const [tasks, setTasks] = useState<PersonalTask[]>([]);
  const [notes, setNotes] = useState<PersonalNote[]>([]);
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [activeConversationId, setActiveConversationId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);

  const [previewState, setPreviewState] = useState<PreviewState | null>(null);

  const [chatSending, setChatSending] = useState(false);
  const [chatError, setChatError] = useState<string | null>(null);
  const [prefillPrompt, setPrefillPrompt] = useState<string | null>(null);

  useEffect(() => {
    const root = document.documentElement;
    if (darkMode) {
      root.classList.add('dark');
      localStorage.setItem('personal_agent_theme', 'dark');
    } else {
      root.classList.remove('dark');
      localStorage.setItem('personal_agent_theme', 'light');
    }
  }, [darkMode]);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (user) => {
      setFirebaseUser(user);
      setAuthReady(true);
    });
    return unsub;
  }, []);

  useEffect(() => {
    if (!isPreviewMode || firebaseUser) return;
    const loaded = loadPreviewState();
    setPreviewState(loaded);
    setProfile(loaded.profile);
    setMemories(loaded.memories);
    setTasks(loaded.tasks);
    setNotes(loaded.notes);
    setConversations(loaded.conversations);
    const firstConvId = loaded.conversations[0]?.id ?? null;
    setActiveConversationId((prev) => {
      const targetId = prev ?? firstConvId;
      setMessages(targetId ? loaded.messagesByConv[targetId] ?? [] : []);
      return targetId;
    });
  }, [isPreviewMode, firebaseUser]);

  useEffect(() => {
    if (!isPreviewMode || firebaseUser || !previewState) return;
    savePreviewState(previewState);
    setProfile(previewState.profile);
    setMemories(previewState.memories);
    setTasks(previewState.tasks);
    setNotes(previewState.notes);
    setConversations(previewState.conversations);
    if (activeConversationId) {
      setMessages(previewState.messagesByConv[activeConversationId] ?? []);
    } else {
      setMessages([]);
    }
  }, [previewState, isPreviewMode, firebaseUser, activeConversationId]);

  useEffect(() => {
    if (!authReady || !firebaseUser) return;
    let cancelled = false;
    let unsubs: Array<() => void> = [];

    (async () => {
      try {
        const ensured = await ensureUserProfile(firebaseUser);
        if (cancelled) return;
        setProfile(ensured);
        setIsPreviewMode(false);

        const uid = firebaseUser.uid;
        unsubs = [
          subscribeMemories(uid, setMemories),
          subscribeTasks(uid, setTasks),
          subscribeNotes(uid, setNotes),
          subscribeConversations(uid, (convs) => {
            setConversations(convs);
            setActiveConversationId((prev) => {
              if (prev && convs.some((c) => c.id === prev)) return prev;
              return convs[0]?.id ?? null;
            });
          }),
        ];
      } catch (err) {
        if (!cancelled) {
          setAuthError(
            err instanceof Error ? err.message : 'تعذر تحميل ملفك الشخصي من قاعدة البيانات.',
          );
        }
      }
    })();

    return () => {
      cancelled = true;
      unsubs.forEach((u) => u());
    };
  }, [authReady, firebaseUser]);

  useEffect(() => {
    if (!firebaseUser || !activeConversationId) {
      if (!isPreviewMode) setMessages([]);
      return;
    }
    const unsub = subscribeMessages(firebaseUser.uid, activeConversationId, setMessages);
    return unsub;
  }, [firebaseUser, activeConversationId, isPreviewMode]);

  const handleSignInGoogle = async () => {
    setAuthError(null);
    setAuthLoading(true);
    try {
      await signInWithGoogle();
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (!msg.includes('popup-closed-by-user')) {
        setAuthError('تعذر إتمام تسجيل الدخول عبر Google. حاول مرة أخرى أو استخدم وضع المعاينة المحلية.');
      }
    } finally {
      setAuthLoading(false);
    }
  };

  const handleEnterPreview = () => {
    setAuthError(null);
    setIsPreviewMode(true);
  };

  const handleSignOut = async () => {
    if (firebaseUser) {
      await signOutAccount();
    }
    setIsPreviewMode(false);
    setProfile(null);
    setMemories([]);
    setTasks([]);
    setNotes([]);
    setConversations([]);
    setMessages([]);
    setActiveConversationId(null);
  };

  const handleCreateConversation = useCallback(async () => {
    if (firebaseUser) {
      const id = await createConversation(firebaseUser.uid, 'محادثة جديدة');
      setActiveConversationId(id);
      return;
    }
    if (isPreviewMode && previewState) {
      const now = new Date().toISOString();
      const id = makePreviewId('conv');
      const newConv: Conversation = {
        id,
        ownerId: previewState.profile.uid,
        title: 'محادثة جديدة',
        lastMessagePreview: '',
        messageCount: 0,
        createdAt: now,
        updatedAt: now,
      };
      setPreviewState({
        ...previewState,
        conversations: [newConv, ...previewState.conversations],
        messagesByConv: {
          ...previewState.messagesByConv,
          [id]: [],
        },
      });
      setActiveConversationId(id);
    }
  }, [firebaseUser, isPreviewMode, previewState]);

  const handleDeleteConversation = useCallback(
    async (convId: string) => {
      if (firebaseUser) {
        await removeConversation(firebaseUser.uid, convId);
        if (activeConversationId === convId) {
          const remaining = conversations.filter((c) => c.id !== convId);
          setActiveConversationId(remaining[0]?.id ?? null);
        }
        return;
      }
      if (isPreviewMode && previewState) {
        const remaining = previewState.conversations.filter((c) => c.id !== convId);
        const nextMap = { ...previewState.messagesByConv };
        delete nextMap[convId];
        setPreviewState({
          ...previewState,
          conversations: remaining,
          messagesByConv: nextMap,
        });
        if (activeConversationId === convId) {
          setActiveConversationId(remaining[0]?.id ?? null);
        }
      }
    },
    [firebaseUser, activeConversationId, conversations, isPreviewMode, previewState],
  );

  const handleSendMessage = useCallback(
    async (rawText: string) => {
      if (!profile) return;
      const text = clampText(rawText, BLUEPRINT_LIMITS.messageContentMax);
      if (!text) return;

      setChatError(null);
      setChatSending(true);

      let targetConvId = activeConversationId;
      const isFirstMessage = messages.length === 0;
      const autoTitle = clampText(text, 48) || 'محادثة جديدة';

      try {
        if (firebaseUser) {
          if (!targetConvId) {
            targetConvId = await createConversation(firebaseUser.uid, autoTitle);
            setActiveConversationId(targetConvId);
          }
          await appendChatMessage(firebaseUser.uid, targetConvId, {
            role: 'user',
            content: text,
            updateTitleIfFirst: isFirstMessage ? autoTitle : undefined,
          });
        } else if (isPreviewMode && previewState) {
          const now = new Date().toISOString();
          if (!targetConvId) {
            targetConvId = makePreviewId('conv');
            setActiveConversationId(targetConvId);
          }
          const userMsg: ChatMessage = {
            id: makePreviewId('msg'),
            ownerId: profile.uid,
            conversationId: targetConvId,
            role: 'user',
            content: text,
            actionsSummary: '',
            createdAt: now,
          };
          const existingConv = previewState.conversations.find((c) => c.id === targetConvId);
          const updatedConv: Conversation = existingConv
            ? {
                ...existingConv,
                title: isFirstMessage ? autoTitle : existingConv.title,
                lastMessagePreview: clampText(text, BLUEPRINT_LIMITS.conversationPreviewMax),
                messageCount: existingConv.messageCount + 1,
                updatedAt: now,
              }
            : {
                id: targetConvId,
                ownerId: profile.uid,
                title: autoTitle,
                lastMessagePreview: clampText(text, BLUEPRINT_LIMITS.conversationPreviewMax),
                messageCount: 1,
                createdAt: now,
                updatedAt: now,
              };

          const convList = existingConv
            ? previewState.conversations.map((c) => (c.id === targetConvId ? updatedConv : c))
            : [updatedConv, ...previewState.conversations];

          const prevMsgs = previewState.messagesByConv[targetConvId] ?? [];
          setPreviewState((curr) =>
            curr
              ? {
                  ...curr,
                  conversations: convList,
                  messagesByConv: {
                    ...curr.messagesByConv,
                    [targetConvId!]: [...prevMsgs, userMsg],
                  },
                }
              : curr,
          );
        }

        const response = await fetch('/api/agent/chat', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            message: text,
            history: messages.slice(-12).map((m) => ({ role: m.role, content: m.content })),
            context: {
              profile,
              memories: memories.map((m) => ({ fact: m.fact, category: m.category })),
              tasks: tasks.map((t) => ({
                title: t.title,
                priority: t.priority,
                status: t.status,
                dueDate: t.dueDate,
                category: t.category,
              })),
              notes: notes.map((n) => ({
                title: n.title,
                folder: n.folder,
                pinned: n.pinned,
                content: n.content,
              })),
            },
          }),
        });

        const payload = (await response.json()) as {
          reply?: string;
          mutations?: AgentMutation[];
          error?: string;
        };

        if (!response.ok) {
          throw new Error(payload.error || 'تعذر الحصول على رد من الوكيل.');
        }

        const replyText = payload.reply?.trim() || 'تم استلام رسالتك.';
        const mutations = Array.isArray(payload.mutations) ? payload.mutations : [];
        const actionsSummary = formatMutationSummary(mutations);

        if (firebaseUser && targetConvId) {
          if (mutations.length > 0) {
            await applyAgentMutationsToFirestore(firebaseUser.uid, mutations, tasks);
          }
          await appendChatMessage(firebaseUser.uid, targetConvId, {
            role: 'assistant',
            content: replyText,
            actionsSummary,
          });
        } else if (isPreviewMode && targetConvId) {
          const now = new Date().toISOString();
          setPreviewState((curr) => {
            if (!curr) return curr;
            const withMutations = applyAgentMutationsToPreview(curr, mutations);
            const assistantMsg: ChatMessage = {
              id: makePreviewId('msg'),
              ownerId: curr.profile.uid,
              conversationId: targetConvId!,
              role: 'assistant',
              content: replyText,
              actionsSummary,
              createdAt: now,
            };
            const prevMsgs = withMutations.messagesByConv[targetConvId!] ?? [];
            const updatedConvs = withMutations.conversations.map((c) =>
              c.id === targetConvId
                ? {
                    ...c,
                    lastMessagePreview: clampText(replyText, BLUEPRINT_LIMITS.conversationPreviewMax),
                    messageCount: prevMsgs.length + 1,
                    updatedAt: now,
                  }
                : c,
            );
            return {
              ...withMutations,
              conversations: updatedConvs,
              messagesByConv: {
                ...withMutations.messagesByConv,
                [targetConvId!]: [...prevMsgs, assistantMsg],
              },
            };
          });
        }
      } catch (err) {
        setChatError(err instanceof Error ? err.message : 'حدث خطأ أثناء الاتصال بالوكيل.');
      } finally {
        setChatSending(false);
      }
    },
    [
      profile,
      activeConversationId,
      messages,
      firebaseUser,
      isPreviewMode,
      previewState,
      memories,
      tasks,
      notes,
    ],
  );

  const handleCreateMemory = async (input: { fact: string; category: MemoryCategory }) => {
    if (firebaseUser) {
      await createMemory(firebaseUser.uid, { ...input, source: 'manual' });
      return;
    }
    if (isPreviewMode && previewState) {
      const parsed = sanitizeMemoryInput({ ...input, source: 'manual' });
      if (!parsed.ok) throw new Error(parsed.error);
      const now = new Date().toISOString();
      setPreviewState({
        ...previewState,
        memories: [
          {
            id: makePreviewId('mem'),
            ownerId: previewState.profile.uid,
            ...parsed.data,
            createdAt: now,
            updatedAt: now,
          },
          ...previewState.memories,
        ],
      });
    }
  };

  const handleUpdateMemory = async (
    id: string,
    input: { fact: string; category: MemoryCategory },
  ) => {
    if (firebaseUser) {
      await updateMemory(firebaseUser.uid, id, input);
      return;
    }
    if (isPreviewMode && previewState) {
      const parsed = sanitizeMemoryInput({ ...input, source: 'manual' });
      if (!parsed.ok) throw new Error(parsed.error);
      const now = new Date().toISOString();
      setPreviewState({
        ...previewState,
        memories: previewState.memories.map((m) =>
          m.id === id ? { ...m, fact: parsed.data.fact, category: parsed.data.category, updatedAt: now } : m,
        ),
      });
    }
  };

  const handleDeleteMemory = async (id: string) => {
    if (firebaseUser) {
      await removeMemory(firebaseUser.uid, id);
      return;
    }
    if (isPreviewMode && previewState) {
      setPreviewState({
        ...previewState,
        memories: previewState.memories.filter((m) => m.id !== id),
      });
    }
  };

  const handleCreateTask = async (input: {
    title: string;
    notes: string;
    priority: TaskPriority;
    category: string;
    dueDate: string;
  }) => {
    if (firebaseUser) {
      await createTask(firebaseUser.uid, { ...input, status: 'pending' });
      return;
    }
    if (isPreviewMode && previewState) {
      const parsed = sanitizeTaskInput({ ...input, status: 'pending' });
      if (!parsed.ok) throw new Error(parsed.error);
      const now = new Date().toISOString();
      setPreviewState({
        ...previewState,
        tasks: [
          {
            id: makePreviewId('task'),
            ownerId: previewState.profile.uid,
            ...parsed.data,
            createdAt: now,
            updatedAt: now,
          },
          ...previewState.tasks,
        ],
      });
    }
  };

  const handleUpdateTaskStatus = async (id: string, status: TaskStatus) => {
    if (firebaseUser) {
      await updateTaskStatus(firebaseUser.uid, id, status);
      return;
    }
    if (isPreviewMode && previewState) {
      const now = new Date().toISOString();
      setPreviewState({
        ...previewState,
        tasks: previewState.tasks.map((t) => (t.id === id ? { ...t, status, updatedAt: now } : t)),
      });
    }
  };

  const handleDeleteTask = async (id: string) => {
    if (firebaseUser) {
      await removeTask(firebaseUser.uid, id);
      return;
    }
    if (isPreviewMode && previewState) {
      setPreviewState({
        ...previewState,
        tasks: previewState.tasks.filter((t) => t.id !== id),
      });
    }
  };

  const handleCreateNote = async (input: {
    title: string;
    content: string;
    folder: NoteFolder;
    pinned: boolean;
  }): Promise<string> => {
    if (firebaseUser) {
      return createNote(firebaseUser.uid, input);
    }
    if (isPreviewMode && previewState) {
      const parsed = sanitizeNoteInput(input);
      if (!parsed.ok) throw new Error(parsed.error);
      const now = new Date().toISOString();
      const id = makePreviewId('note');
      setPreviewState({
        ...previewState,
        notes: [
          {
            id,
            ownerId: previewState.profile.uid,
            ...parsed.data,
            createdAt: now,
            updatedAt: now,
          },
          ...previewState.notes,
        ],
      });
      return id;
    }
    return '';
  };

  const handleUpdateNote = async (
    id: string,
    input: { title: string; content: string; folder: NoteFolder; pinned: boolean },
  ) => {
    if (firebaseUser) {
      await updateNote(firebaseUser.uid, id, input);
      return;
    }
    if (isPreviewMode && previewState) {
      const parsed = sanitizeNoteInput(input);
      if (!parsed.ok) throw new Error(parsed.error);
      const now = new Date().toISOString();
      setPreviewState({
        ...previewState,
        notes: previewState.notes.map((n) =>
          n.id === id ? { ...n, ...parsed.data, updatedAt: now } : n,
        ),
      });
    }
  };

  const handleDeleteNote = async (id: string) => {
    if (firebaseUser) {
      await removeNote(firebaseUser.uid, id);
      return;
    }
    if (isPreviewMode && previewState) {
      setPreviewState({
        ...previewState,
        notes: previewState.notes.filter((n) => n.id !== id),
      });
    }
  };

  const handleSaveSettings = async (input: {
    agentName: string;
    preferredCallName: string;
    tone: ToneStyle;
    dialect: DialectStyle;
    customInstructions: string;
  }) => {
    const parsed = sanitizeProfileSettings(input);
    if (!parsed.ok) throw new Error(parsed.error);
    if (firebaseUser) {
      await updateUserAgentSettings(firebaseUser.uid, parsed.data);
      setProfile((prev) => (prev ? { ...prev, ...parsed.data } : prev));
      return;
    }
    if (isPreviewMode && previewState) {
      const now = new Date().toISOString();
      setPreviewState({
        ...previewState,
        profile: {
          ...previewState.profile,
          ...parsed.data,
          updatedAt: now,
        },
      });
    }
  };

  const handleAskAgentAboutNote = (note: PersonalNote) => {
    setPrefillPrompt(`راجع ملاحظتي بعنوان "${note.title}" وساعدني في تلخيصها واقتراح خطوات عملية:\n${note.content}`);
    setActiveSection('chat');
  };

  if (!authReady && !isPreviewMode) {
    return (
      <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex items-center justify-center text-sm text-slate-600 dark:text-slate-400">
        جاري تهيئة مساحتك الخاصة...
      </div>
    );
  }

  if (!firebaseUser && !isPreviewMode) {
    return (
      <AuthGate
        onSignInGoogle={() => void handleSignInGoogle()}
        onEnterPreview={handleEnterPreview}
        loading={authLoading}
        error={authError}
      />
    );
  }

  if (!profile) {
    return (
      <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex items-center justify-center text-sm text-slate-600 dark:text-slate-400">
        جاري تحميل ملفك الشخصي...
      </div>
    );
  }

  const stats = computePersonalStats(memories, tasks, notes);
  const openTasksTotal = stats.pendingTasksCount + stats.inProgressTasksCount;

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex">
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-30 bg-black/40 lg:hidden"
          onClick={() => setMobileMenuOpen(false)}
          aria-hidden="true"
        />
      )}

      <aside
        aria-label="التنقل الرئيسي"
        className={`fixed lg:static inset-y-0 right-0 z-40 w-[264px] bg-white dark:bg-slate-900 border-l border-slate-200 dark:border-slate-800 flex flex-col justify-between transition-transform duration-200 lg:translate-x-0 ${
          mobileMenuOpen ? 'translate-x-0' : 'translate-x-full'
        }`}
      >
        <div className="p-5 space-y-6">
          <div className="flex items-center justify-between gap-2">
            <span className="text-lg font-bold tracking-tight text-slate-900 dark:text-white whitespace-nowrap shrink-0">
              مَقام
            </span>
            <button
              type="button"
              aria-label="إغلاق القائمة"
              onClick={() => setMobileMenuOpen(false)}
              className="p-1.5 text-slate-500 hover:text-slate-900 dark:hover:text-white lg:hidden"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <nav className="space-y-1">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive = activeSection === item.id;
              const badgeCount =
                item.id === 'memories'
                  ? stats.memoriesCount
                  : item.id === 'tasks'
                    ? openTasksTotal
                    : item.id === 'notes'
                      ? stats.notesCount
                      : null;

              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setActiveSection(item.id);
                    setMobileMenuOpen(false);
                  }}
                  className={`w-full flex items-center justify-between gap-3 px-3.5 py-2.5 text-sm font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                    isActive
                      ? 'bg-teal-700 text-white'
                      : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  <span className="flex items-center gap-2.5">
                    <Icon className="w-4 h-4 shrink-0" />
                    <span>{item.label}</span>
                  </span>
                  {badgeCount !== null && (
                    <span
                      className={`text-xs tabular-nums ${
                        isActive ? 'text-teal-100' : 'text-slate-500 dark:text-slate-400'
                      }`}
                    >
                      {badgeCount}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        <div className="p-5 border-t border-slate-200 dark:border-slate-800 space-y-3">
          <div className="space-y-0.5">
            <p className="text-sm font-medium text-slate-900 dark:text-white truncate">
              {profile.displayName}
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
              {isPreviewMode ? 'معاينة محلية بدون مزامنة' : profile.email}
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setDarkMode(!darkMode)}
              aria-label={darkMode ? 'التبديل إلى الوضع النهاري' : 'التبديل إلى الوضع الليلي'}
              className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              {darkMode ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
              <span>{darkMode ? 'نهاري' : 'ليلي'}</span>
            </button>

            <button
              type="button"
              onClick={() => void handleSignOut()}
              aria-label="تسجيل الخروج"
              className="inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-red-50 hover:text-red-700 dark:hover:bg-red-950/50 dark:hover:text-red-300 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>خروج</span>
            </button>
          </div>
        </div>
      </aside>

      <div className="flex-1 flex flex-col min-w-0">
        <header className="bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 px-5 sm:px-8 py-4 flex items-center justify-between gap-6">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              aria-label="فتح قائمة التنقل"
              onClick={() => setMobileMenuOpen(true)}
              className="p-2 -mr-2 text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white lg:hidden"
            >
              <Menu className="w-5 h-5" />
            </button>
            <h1 className="text-base sm:text-lg font-semibold text-slate-900 dark:text-white truncate">
              {SECTION_TITLES[activeSection]}
            </h1>
          </div>

          <div className="hidden md:flex items-center gap-5 text-xs text-slate-500 dark:text-slate-400">
            <button
              type="button"
              onClick={() => setActiveSection('chat')}
              className="hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              المحادثة
            </button>
            <button
              type="button"
              onClick={() => setActiveSection('memories')}
              className="hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              الذاكرة
            </button>
            <button
              type="button"
              onClick={() => setActiveSection('tasks')}
              className="hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              المهام
            </button>
            <button
              type="button"
              onClick={() => setActiveSection('notes')}
              className="hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              المفكرة
            </button>
          </div>

          <button
            type="button"
            onClick={() => {
              setActiveSection('chat');
              void handleCreateConversation();
            }}
            className="px-4 py-2 text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            محادثة جديدة
          </button>
        </header>

        <main className="flex-1 p-5 sm:p-7 max-w-7xl w-full mx-auto">
          {activeSection === 'chat' && (
            <ChatWorkspace
              agentName={profile.agentName}
              preferredCallName={profile.preferredCallName}
              conversations={conversations}
              activeConversationId={activeConversationId}
              messages={messages}
              sending={chatSending}
              error={chatError}
              prefillPrompt={prefillPrompt}
              onConsumePrefill={() => setPrefillPrompt(null)}
              onSelectConversation={setActiveConversationId}
              onCreateConversation={handleCreateConversation}
              onDeleteConversation={handleDeleteConversation}
              onSendMessage={handleSendMessage}
            />
          )}

          {activeSection === 'memories' && (
            <MemoryVaultView
              memories={memories}
              onCreateMemory={handleCreateMemory}
              onUpdateMemory={handleUpdateMemory}
              onDeleteMemory={handleDeleteMemory}
            />
          )}

          {activeSection === 'tasks' && (
            <TasksWorkspaceView
              tasks={tasks}
              onCreateTask={handleCreateTask}
              onUpdateTaskStatus={handleUpdateTaskStatus}
              onDeleteTask={handleDeleteTask}
            />
          )}

          {activeSection === 'notes' && (
            <NotesVaultView
              notes={notes}
              onCreateNote={handleCreateNote}
              onUpdateNote={handleUpdateNote}
              onDeleteNote={handleDeleteNote}
              onAskAgentAboutNote={handleAskAgentAboutNote}
            />
          )}

          {activeSection === 'settings' && (
            <AgentSettingsView
              profile={profile}
              memories={memories}
              tasks={tasks}
              notes={notes}
              isPreviewMode={isPreviewMode}
              onSaveSettings={handleSaveSettings}
            />
          )}
        </main>
      </div>
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AppContent />
    </ErrorBoundary>
  );
}
