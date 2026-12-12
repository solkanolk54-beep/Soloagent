import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from 'react';
import { CheckCircle2, MessageSquarePlus, Send, Trash2 } from 'lucide-react';
import type { ChatMessage, Conversation } from '../domain/types';
import { MarkdownMessage } from './MarkdownMessage';

interface ChatWorkspaceProps {
  agentName: string;
  preferredCallName: string;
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
}

const QUICK_PROMPTS = [
  'رتب لي أولويات يومي بناءً على مهامي الحالية',
  'احفظ في ذاكرتك أنني أفضل العمل الهادئ صباحًا',
  'أضف لي مهمة جديدة: مراجعة مصروفاتي الأسبوعية غدًا بأولوية عالية',
  'لخّص لي كيف يمكنك مساعدتي في حياتي اليومية',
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

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 h-full lg:min-h-[600px]">
      <section
        aria-label="سجل المحادثات"
        className="lg:col-span-3 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 flex flex-col gap-3 max-h-[170px] lg:max-h-[calc(100vh-170px)]"
      >
        <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-100 dark:border-slate-800">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-white">المحادثات الخاصة</h2>
          <button
            type="button"
            onClick={() => void onCreateConversation()}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-teal-800 dark:text-teal-300 bg-teal-50 dark:bg-teal-950/60 hover:bg-teal-100 dark:hover:bg-teal-900/60 rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            <MessageSquarePlus className="w-3.5 h-3.5" />
            <span>جديدة</span>
          </button>
        </div>

        <div className="flex-1 overflow-y-auto space-y-1.5">
          {conversations.length === 0 ? (
            <p className="text-xs text-slate-500 dark:text-slate-400 py-4 text-center">
              لا توجد محادثات محفوظة بعد. ابدأ بكتابة رسالتك.
            </p>
          ) : (
            conversations.map((conv) => {
              const isActive = conv.id === activeConversationId;
              return (
                <div
                  key={conv.id}
                  className={`group flex items-center justify-between gap-2 rounded-lg p-2.5 transition-colors ${
                    isActive
                      ? 'bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-white'
                      : 'hover:bg-slate-50 dark:hover:bg-slate-800/50 text-slate-700 dark:text-slate-300'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => onSelectConversation(conv.id)}
                    className="flex-1 text-right min-w-0"
                  >
                    <div className="text-sm font-medium truncate">{conv.title}</div>
                    <div className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">
                      {conv.lastMessagePreview || 'محادثة فارغة'}
                    </div>
                  </button>
                  <button
                    type="button"
                    aria-label={`حذف محادثة ${conv.title}`}
                    onClick={() => void onDeleteConversation(conv.id)}
                    className="p-1.5 text-slate-400 hover:text-red-600 dark:hover:text-red-400 opacity-70 group-hover:opacity-100 transition-colors shrink-0"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              );
            })
          )}
        </div>
      </section>

      <section
        aria-label="مساحة الحوار مع الوكيل"
        className="lg:col-span-9 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl flex flex-col min-h-[460px] lg:min-h-[540px] lg:max-h-[calc(100vh-170px)]"
      >
        <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-white">{agentName}</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              وكيلك الشخصي · متصل بذاكرتك ومهامك وملاحظاتك الخاصة
            </p>
          </div>
          <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums whitespace-nowrap shrink-0">
            {messages.length} رسالة
          </span>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-5 space-y-5">
          {messages.length === 0 ? (
            <div className="py-10 max-w-xl mx-auto text-center space-y-5">
              <div className="space-y-2">
                <h3 className="text-lg font-semibold text-slate-900 dark:text-white">
                  أهلاً {preferredCallName || 'بك'}، كيف أساعدك اليوم؟
                </h3>
                <p className="text-sm text-slate-600 dark:text-slate-400">
                  يمكنني حفظ تفضيلاتك في الذاكرة، إنشاء مهامك وتحديثها، وتدوين ملاحظاتك الخاصة مباشرة من هنا.
                </p>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-right">
                {QUICK_PROMPTS.map((prompt) => (
                  <button
                    key={prompt}
                    type="button"
                    onClick={() => void onSendMessage(prompt)}
                    className="p-3 text-xs font-medium text-slate-700 dark:text-slate-200 bg-slate-50 dark:bg-slate-800/70 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-right transition-colors leading-relaxed"
                  >
                    {prompt}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            messages.map((msg) => {
              const isUser = msg.role === 'user';
              return (
                <div
                  key={msg.id}
                  className={`flex flex-col ${isUser ? 'items-start' : 'items-end'}`}
                >
                  <div
                    className={`max-w-[88%] sm:max-w-[78%] rounded-xl px-4 py-3 ${
                      isUser
                        ? 'bg-teal-700 text-white'
                        : 'bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100'
                    }`}
                  >
                    <div
                      className={`text-xs mb-1.5 flex items-center gap-2 ${
                        isUser ? 'text-teal-100' : 'text-slate-500 dark:text-slate-400'
                      }`}
                    >
                      <span className="font-medium">{isUser ? preferredCallName || 'أنت' : agentName}</span>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">{formatTimeLabel(msg.createdAt)}</span>
                    </div>

                    {isUser ? (
                      <p className="text-sm leading-relaxed whitespace-pre-wrap">{msg.content}</p>
                    ) : (
                      <MarkdownMessage content={msg.content} />
                    )}

                    {msg.actionsSummary && (
                      <div className="mt-3 pt-2.5 border-t border-slate-200 dark:border-slate-700 flex items-start gap-2 text-xs text-teal-800 dark:text-teal-300">
                        <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                        <span>{msg.actionsSummary}</span>
                      </div>
                    )}
                  </div>
                </div>
              );
            })
          )}

          {sending && (
            <div className="flex items-end flex-col">
              <div className="bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-xl px-4 py-3 text-sm text-slate-600 dark:text-slate-300">
                يقوم {agentName} بالتفكير وتنفيذ المطلوب...
              </div>
            </div>
          )}

          <div ref={endRef} />
        </div>

        <div className="p-4 border-t border-slate-200 dark:border-slate-800 space-y-2.5">
          {error && (
            <div
              role="alert"
              className="px-3.5 py-2.5 text-xs text-red-700 dark:text-red-300 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 rounded-lg"
            >
              {error}
            </div>
          )}

          <form onSubmit={(e) => void handleSubmit(e)} className="flex items-end gap-2.5">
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
                className="w-full resize-none rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-teal-600"
              />
            </div>
            <button
              type="submit"
              disabled={sending || !input.trim()}
              aria-label="إرسال الرسالة"
              className="inline-flex items-center justify-center gap-2 px-4 py-3 text-sm font-medium text-white bg-teal-700 hover:bg-teal-800 disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              <Send className="w-4 h-4" />
              <span>إرسال</span>
            </button>
          </form>
        </div>
      </section>
    </div>
  );
}
