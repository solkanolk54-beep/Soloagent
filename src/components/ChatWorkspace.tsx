import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from 'react';
import { motion } from 'motion/react';
import { CheckCircle2, CornerDownLeft, MessageSquarePlus, Send, Trash2 } from 'lucide-react';
import type { ChatMessage, Conversation, PersonalStats } from '../domain/types';
import { AgentEmblem } from './BrandMark';
import { MarkdownMessage } from './MarkdownMessage';

interface ChatWorkspaceProps {
  agentName: string;
  preferredCallName: string;
  stats: PersonalStats;
  conversations: Conversation[];
  activeConversationId: string | null;
  messages: ChatMessage[];
  sending: boolean;
  error: string | null;
  prefillPrompt: string | null;
  onConsumePrefill: () => void;
  onSelectConversation: (id: string) => void;
  onCreateConversation: () => Promise<void>;
  onDeleteConversation: (id: string) => Promise<void>;
  onSendMessage: (text: string) => Promise<void>;
  onNavigateSection: (section: 'memories' | 'tasks' | 'notes') => void;
}

const QUICK_PROMPTS = [
  {
    title: 'تخطيط اليوم',
    text: 'رتب لي أولويات يومي بناءً على مهامي الحالية',
  },
  {
    title: 'تحديث الذاكرة',
    text: 'احفظ في ذاكرتك أنني أفضل العمل الهادئ صباحًا',
  },
  {
    title: 'مهمة جديدة',
    text: 'أضف لي مهمة جديدة: مراجعة مصروفاتي الأسبوعية غدًا بأولوية عالية',
  },
  {
    title: 'مساعدة شاملة',
    text: 'لخّص لي كيف يمكنك مساعدتي في حياتي اليومية',
  },
];

function formatTimeLabel(iso: string): string {
  try {
    const date = new Date(iso);
    return date.toLocaleTimeString('ar-SA', { hour: '2-digit', minute: '2-digit' });
  } catch {
    return '';
  }
}

export function ChatWorkspace({
  agentName,
  preferredCallName,
  stats,
  conversations,
  activeConversationId,
  messages,
  sending,
  error,
  prefillPrompt,
  onConsumePrefill,
  onSelectConversation,
  onCreateConversation,
  onDeleteConversation,
  onSendMessage,
  onNavigateSection,
}: ChatWorkspaceProps) {
  const [input, setInput] = useState('');
  const endRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (prefillPrompt) {
      setInput(prefillPrompt);
      onConsumePrefill();
    }
  }, [prefillPrompt, onConsumePrefill]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length, sending]);

  const handleSubmit = async (e?: FormEvent) => {
    if (e) e.preventDefault();
    const trimmed = input.trim();
    if (!trimmed || sending) return;
    setInput('');
    await onSendMessage(trimmed);
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      void handleSubmit();
    }
  };

  const openTasks = stats.pendingTasksCount + stats.inProgressTasksCount;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 h-full lg:min-h-[620px]">
      <section
        aria-label="سجل المحادثات"
        className="lg:col-span-3 bg-white dark:bg-[#12151b] border border-stone-200/90 dark:border-white/[0.08] rounded-2xl p-3.5 lg:p-4 flex flex-col justify-between gap-2.5 lg:gap-4 max-h-[224px] lg:max-h-[calc(100vh-156px)] overflow-hidden"
      >
        <div className="flex flex-col gap-2.5 lg:gap-3 min-h-0 flex-1 overflow-hidden">
          <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-stone-100 dark:border-white/[0.06]">
            <h2 className="text-sm font-semibold text-stone-900 dark:text-white">المحادثات</h2>
            <button
              type="button"
              onClick={() => void onCreateConversation()}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-emerald-800 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/60 hover:bg-emerald-100 dark:hover:bg-emerald-900/60 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              <MessageSquarePlus className="w-3.5 h-3.5" />
              <span>جديدة</span>
            </button>
          </div>

          <div className="flex-1 overflow-y-auto space-y-1.5">
            {conversations.length === 0 ? (
              <p className="text-xs text-stone-500 dark:text-stone-400 py-4 text-center">
                لا توجد محادثات بعد.
              </p>
            ) : (
              conversations.map((conv) => {
                const isActive = conv.id === activeConversationId;
                return (
                  <div
                    key={conv.id}
                    className={`group flex items-center justify-between gap-2 rounded-xl p-2.5 transition-colors ${
                      isActive
                        ? 'bg-stone-100 dark:bg-white/[0.08] text-stone-900 dark:text-white'
                        : 'hover:bg-stone-50 dark:hover:bg-white/[0.04] text-stone-700 dark:text-stone-300'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => onSelectConversation(conv.id)}
                      className="flex-1 text-right min-w-0"
                    >
                      <div className="text-sm font-medium truncate">{conv.title}</div>
                      <div className="text-xs text-stone-500 dark:text-stone-400 truncate mt-0.5">
                        {conv.lastMessagePreview || 'محادثة فارغة'}
                      </div>
                    </button>
                    <button
                      type="button"
                      aria-label={`حذف محادثة ${conv.title}`}
                      onClick={() => void onDeleteConversation(conv.id)}
                      className="p-1.5 text-stone-400 hover:text-red-600 dark:hover:text-red-400 opacity-70 group-hover:opacity-100 transition-colors shrink-0"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                );
              })
            )}
          </div>
        </div>

        <div className="hidden lg:block pt-3 border-t border-stone-100 dark:border-white/[0.06] space-y-2">
          <p className="text-xs font-medium text-stone-500 dark:text-stone-400">
            سياق الوكيل النشط
          </p>
          <div className="space-y-1.5 text-xs tabular-nums">
            <button
              type="button"
              onClick={() => onNavigateSection('memories')}
              className="w-full flex items-center justify-between text-stone-700 dark:text-stone-300 hover:text-emerald-800 dark:hover:text-emerald-300 py-1 transition-colors"
            >
              <span>الذاكرة الشخصية</span>
              <span className="font-semibold text-stone-900 dark:text-white">{stats.memoriesCount}</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigateSection('tasks')}
              className="w-full flex items-center justify-between text-stone-700 dark:text-stone-300 hover:text-emerald-800 dark:hover:text-emerald-300 py-1 transition-colors"
            >
              <span>المهام المفتوحة</span>
              <span className="font-semibold text-stone-900 dark:text-white">{openTasks}</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigateSection('notes')}
              className="w-full flex items-center justify-between text-stone-700 dark:text-stone-300 hover:text-emerald-800 dark:hover:text-emerald-300 py-1 transition-colors"
            >
              <span>الملاحظات الخاصة</span>
              <span className="font-semibold text-stone-900 dark:text-white">{stats.notesCount}</span>
            </button>
          </div>
        </div>
      </section>

      <section
        aria-label="مساحة الحوار مع الوكيل"
        className="lg:col-span-9 bg-white dark:bg-[#12151b] border border-stone-200/90 dark:border-white/[0.08] rounded-2xl flex flex-col min-h-[480px] lg:min-h-[560px] lg:max-h-[calc(100vh-156px)] overflow-hidden"
      >
        <div className="px-5 py-3.5 border-b border-stone-100 dark:border-white/[0.06] flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <AgentEmblem name={agentName} size="md" />
            <div className="min-w-0">
              <h2 className="text-base font-semibold text-stone-900 dark:text-white truncate">
                {agentName}
              </h2>
              <p className="text-xs text-stone-500 dark:text-stone-400 truncate">
                وكيلك الشخصي · متصل بذاكرتك ومهامك وملاحظاتك الخاصة
              </p>
            </div>
          </div>
          <span className="text-xs text-stone-500 dark:text-stone-400 tabular-nums whitespace-nowrap shrink-0">
            {messages.length} رسالة
          </span>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-6 space-y-5">
          {messages.length === 0 ? (
            <div className="py-8 max-w-2xl mx-auto text-center space-y-6">
              <div className="flex flex-col items-center space-y-3">
                <AgentEmblem name={agentName} size="lg" />
                <h3 className="text-xl font-semibold text-stone-900 dark:text-white">
                  أهلاً {preferredCallName || 'بك'}، أنا {agentName}
                </h3>
                <p className="text-sm text-stone-600 dark:text-stone-400 max-w-md leading-relaxed">
                  مساحتك الخاصة لإدارة يومك، تذكّر تفاصيلك، وتنظيم أفكارك بهدوء وخصوصية تامة.
                </p>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-right">
                {QUICK_PROMPTS.map((item) => (
                  <button
                    key={item.title}
                    type="button"
                    onClick={() => void onSendMessage(item.text)}
                    className="group p-4 bg-stone-50/80 dark:bg-white/[0.03] hover:bg-stone-100 dark:hover:bg-white/[0.06] border border-stone-200/80 dark:border-white/[0.08] rounded-xl text-right transition-all hover:-translate-y-0.5 space-y-1"
                  >
                    <div className="text-xs font-semibold text-emerald-800 dark:text-emerald-400">
                      {item.title}
                    </div>
                    <div className="text-xs text-stone-700 dark:text-stone-300 leading-relaxed">
                      {item.text}
                    </div>
                  </button>
                ))}
              </div>
            </div>
          ) : (
            messages.map((msg) => {
              const isUser = msg.role === 'user';
              return (
                <motion.div
                  key={msg.id}
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
                  className={`flex flex-col ${isUser ? 'items-start' : 'items-end'}`}
                >
                  <div
                    className={`max-w-[90%] sm:max-w-[78%] rounded-2xl px-4 py-3.5 ${
                      isUser
                        ? 'bg-stone-900 dark:bg-emerald-800 text-white'
                        : 'bg-stone-50/90 dark:bg-white/[0.04] border border-stone-200/80 dark:border-white/[0.08] text-stone-900 dark:text-stone-100'
                    }`}
                  >
                    <div
                      className={`text-xs mb-1.5 flex items-center gap-2 ${
                        isUser ? 'text-stone-300 dark:text-emerald-100' : 'text-stone-500 dark:text-stone-400'
                      }`}
                    >
                      {!isUser && <AgentEmblem name={agentName} size="sm" />}
                      <span className="font-medium">
                        {isUser ? preferredCallName || 'أنت' : agentName}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">{formatTimeLabel(msg.createdAt)}</span>
                    </div>

                    {isUser ? (
                      <p className="text-sm leading-relaxed whitespace-pre-wrap">{msg.content}</p>
                    ) : (
                      <MarkdownMessage content={msg.content} />
                    )}

                    {msg.actionsSummary && (
                      <div className="mt-3 pt-2.5 border-t border-stone-200/80 dark:border-white/10 flex items-start gap-2 text-xs text-emerald-800 dark:text-emerald-300">
                        <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                        <span>{msg.actionsSummary}</span>
                      </div>
                    )}
                  </div>
                </motion.div>
              );
            })
          )}

          {sending && (
            <div className="flex items-end flex-col">
              <div className="bg-stone-50 dark:bg-white/[0.04] border border-stone-200/80 dark:border-white/[0.08] rounded-2xl px-4 py-3 text-sm text-stone-600 dark:text-stone-300">
                يقوم {agentName} بالمعالجة وتنفيذ المطلوب...
              </div>
            </div>
          )}

          <div ref={endRef} />
        </div>

        <div className="p-4 border-t border-stone-100 dark:border-white/[0.06] bg-stone-50/50 dark:bg-black/20 space-y-2.5">
          {error && (
            <div
              role="alert"
              className="px-3.5 py-2.5 text-xs text-red-700 dark:text-red-300 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 rounded-xl"
            >
              {error}
            </div>
          )}

          <form
            onSubmit={(e) => void handleSubmit(e)}
            className="flex items-end gap-2.5 bg-white dark:bg-[#171b22] border border-stone-200 dark:border-white/10 rounded-2xl p-2 focus-within:ring-2 focus-within:ring-emerald-700/25 focus-within:border-emerald-700 transition-all"
          >
            <div className="flex-1">
              <label htmlFor="agent-chat-input" className="sr-only">
                اكتب رسالتك إلى وكيلك الشخصي
              </label>
              <textarea
                id="agent-chat-input"
                rows={2}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder={`تحدث مع ${agentName} عن أي شيء يخصك...`}
                maxLength={12000}
                className="w-full resize-none bg-transparent px-3 py-2 text-sm text-stone-900 dark:text-stone-100 placeholder:text-stone-400 focus:outline-none"
              />
            </div>
            <div className="flex items-center gap-2 shrink-0 pb-1 pl-1">
              <span className="hidden sm:inline-flex items-center gap-1 text-[11px] text-stone-400">
                <CornerDownLeft className="w-3 h-3" />
                <span>Enter</span>
              </span>
              <button
                type="submit"
                disabled={sending || !input.trim()}
                aria-label="إرسال الرسالة"
                className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold text-white bg-emerald-800 hover:bg-emerald-900 dark:bg-emerald-700 dark:hover:bg-emerald-600 disabled:opacity-45 rounded-xl transition-all active:scale-[0.98] whitespace-nowrap shrink-0"
              >
                <Send className="w-3.5 h-3.5" />
                <span>إرسال</span>
              </button>
            </div>
          </form>
        </div>
      </section>
    </div>
  );
}
