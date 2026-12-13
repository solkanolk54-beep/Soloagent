import { useEffect, useState, type FormEvent } from 'react';
import { Download, Save, Shield } from 'lucide-react';
import {
  BLUEPRINT_LIMITS,
  DIALECT_LABELS,
  TONE_LABELS,
  VALID_DIALECTS,
  VALID_TONES,
} from '../domain/agentLogic';
import type {
  AgentProfile,
  DialectStyle,
  PersonalMemory,
  PersonalNote,
  PersonalTask,
  ToneStyle,
} from '../domain/types';

interface AgentSettingsViewProps {
  profile: AgentProfile;
  memories: PersonalMemory[];
  tasks: PersonalTask[];
  notes: PersonalNote[];
  isPreviewMode: boolean;
  onSaveSettings: (input: {
    agentName: string;
    preferredCallName: string;
    tone: ToneStyle;
    dialect: DialectStyle;
    customInstructions: string;
  }) => Promise<void>;
}

export function AgentSettingsView({
  profile,
  memories,
  tasks,
  notes,
  isPreviewMode,
  onSaveSettings,
}: AgentSettingsViewProps) {
  const [agentName, setAgentName] = useState(profile.agentName);
  const [preferredCallName, setPreferredCallName] = useState(profile.preferredCallName);
  const [tone, setTone] = useState<ToneStyle>(profile.tone);
  const [dialect, setDialect] = useState<DialectStyle>(profile.dialect);
  const [customInstructions, setCustomInstructions] = useState(profile.customInstructions);
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setAgentName(profile.agentName);
    setPreferredCallName(profile.preferredCallName);
    setTone(profile.tone);
    setDialect(profile.dialect);
    setCustomInstructions(profile.customInstructions);
  }, [profile]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!agentName.trim()) {
      setError('اسم الوكيل مطلوب.');
      return;
    }
    setError(null);
    setSavedNotice(null);
    setSaving(true);
    try {
      await onSaveSettings({
        agentName: agentName.trim(),
        preferredCallName: preferredCallName.trim(),
        tone,
        dialect,
        customInstructions: customInstructions.trim(),
      });
      setSavedNotice('تم تحديث شخصية الوكيل وقواعده الخاصة بك.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر حفظ الإعدادات.');
    } finally {
      setSaving(false);
    }
  };

  const handleExportJson = () => {
    const bundle = {
      exportedAt: new Date().toISOString(),
      profile,
      memories,
      tasks,
      notes,
    };
    const blob = new Blob([JSON.stringify(bundle, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `my-personal-agent-backup-${new Date().toISOString().slice(0, 10)}.json`;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
      <section className="lg:col-span-8 bg-white dark:bg-[#12151b] border border-stone-200/90 dark:border-white/[0.08] rounded-2xl p-6">
        <div className="pb-4 border-b border-stone-100 dark:border-white/[0.06] mb-5">
          <h2 className="text-base font-semibold text-stone-900 dark:text-white">
            تخصيص شخصية الوكيل وأسلوبه
          </h2>
          <p className="text-xs text-stone-500 dark:text-stone-400 mt-1">
            حدّد كيف يخاطبك الوكيل والقواعد الثابتة التي يلتزم بها في كل محادثة.
          </p>
        </div>

        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="settings-agent-name" className="block text-xs font-medium text-stone-700 dark:text-stone-300 mb-1.5">
                اسم الوكيل
              </label>
              <input
                id="settings-agent-name"
                type="text"
                value={agentName}
                onChange={(e) => setAgentName(e.target.value)}
                maxLength={BLUEPRINT_LIMITS.agentNameMax}
                className="w-full rounded-xl border border-stone-200 dark:border-white/[0.1] bg-[#fafaf8] dark:bg-[#0b0d10] px-3.5 py-2.5 text-sm text-stone-900 dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-emerald-700/25 focus:border-emerald-700"
              />
            </div>

            <div>
              <label htmlFor="settings-call-name" className="block text-xs font-medium text-stone-700 dark:text-stone-300 mb-1.5">
                الاسم الذي يناديك به
              </label>
              <input
                id="settings-call-name"
                type="text"
                value={preferredCallName}
                onChange={(e) => setPreferredCallName(e.target.value)}
                maxLength={BLUEPRINT_LIMITS.preferredCallNameMax}
                placeholder="مثال: أحمد / أبو محمد"
                className="w-full rounded-xl border border-stone-200 dark:border-white/[0.1] bg-[#fafaf8] dark:bg-[#0b0d10] px-3.5 py-2.5 text-sm text-stone-900 dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-emerald-700/25 focus:border-emerald-700"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="settings-tone-select" className="block text-xs font-medium text-stone-700 dark:text-stone-300 mb-1.5">
                أسلوب الردود
              </label>
              <select
                id="settings-tone-select"
                value={tone}
                onChange={(e) => setTone(e.target.value as ToneStyle)}
                className="w-full rounded-xl border border-stone-200 dark:border-white/[0.1] bg-[#fafaf8] dark:bg-[#0b0d10] px-3 py-2.5 text-sm text-stone-900 dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-emerald-700/25 focus:border-emerald-700"
              >
                {VALID_TONES.map((t) => (
                  <option key={t} value={t}>
                    {TONE_LABELS[t]}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="settings-dialect-select" className="block text-xs font-medium text-stone-700 dark:text-stone-300 mb-1.5">
                اللغة واللهجة
              </label>
              <select
                id="settings-dialect-select"
                value={dialect}
                onChange={(e) => setDialect(e.target.value as DialectStyle)}
                className="w-full rounded-xl border border-stone-200 dark:border-white/[0.1] bg-[#fafaf8] dark:bg-[#0b0d10] px-3 py-2.5 text-sm text-stone-900 dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-emerald-700/25 focus:border-emerald-700"
              >
                {VALID_DIALECTS.map((d) => (
                  <option key={d} value={d}>
                    {DIALECT_LABELS[d]}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label htmlFor="settings-custom-instructions" className="block text-xs font-medium text-stone-700 dark:text-stone-300 mb-1.5">
              تعليمات دائمة للوكيل
            </label>
            <textarea
              id="settings-custom-instructions"
              rows={5}
              value={customInstructions}
              onChange={(e) => setCustomInstructions(e.target.value)}
              maxLength={BLUEPRINT_LIMITS.customInstructionsMax}
              placeholder="مثال: لخّص الردود في نقاط قصيرة، اقترح خطوة عملية في نهاية كل إجابة، واحسب أوقات مهامي مع فترات راحة."
              className="w-full rounded-xl border border-stone-200 dark:border-white/[0.1] bg-[#fafaf8] dark:bg-[#0b0d10] px-3.5 py-3 text-sm text-stone-900 dark:text-stone-100 leading-relaxed focus:outline-none focus:ring-2 focus:ring-emerald-700/25 focus:border-emerald-700"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
            <div>
              {error && (
                <p role="alert" className="text-xs text-red-600 dark:text-red-400">
                  {error}
                </p>
              )}
              {savedNotice && !error && (
                <p className="text-xs text-emerald-700 dark:text-emerald-400">{savedNotice}</p>
              )}
            </div>

            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-emerald-800 hover:bg-emerald-900 dark:bg-emerald-700 dark:hover:bg-emerald-600 disabled:opacity-50 rounded-xl transition-colors whitespace-nowrap shrink-0"
            >
              <Save className="w-4 h-4" />
              <span>{saving ? 'جاري الحفظ...' : 'حفظ التخصيص'}</span>
            </button>
          </div>
        </form>
      </section>

      <aside className="lg:col-span-4 space-y-5">
        <div className="bg-white dark:bg-[#12151b] border border-stone-200/90 dark:border-white/[0.08] rounded-2xl p-5 space-y-3">
          <div className="flex items-center gap-2 text-stone-900 dark:text-white">
            <Shield className="w-4 h-4 text-emerald-700 dark:text-emerald-400" />
            <h3 className="text-sm font-semibold">الخصوصية وملكية البيانات</h3>
          </div>
          <p className="text-xs text-stone-600 dark:text-stone-400 leading-relaxed">
            {isPreviewMode
              ? 'أنت تستخدم وضع المعاينة المحلية حاليًا؛ جميع التعديلات محفوظة في متصفحك فقط.'
              : `جميع سجلاتك مربوطة بحسابك (${profile.email}) ومعزولة بقواعد أمان تمنع وصول أي مستخدم آخر إليها.`}
          </p>
          <div className="pt-3 border-t border-stone-100 dark:border-white/[0.06] space-y-2 text-xs text-stone-600 dark:text-stone-400 tabular-nums">
            <div className="flex justify-between">
              <span>الذاكرة المحفوظة</span>
              <span className="font-medium text-stone-900 dark:text-white">{memories.length}</span>
            </div>
            <div className="flex justify-between">
              <span>المهام المسجلة</span>
              <span className="font-medium text-stone-900 dark:text-white">{tasks.length}</span>
            </div>
            <div className="flex justify-between">
              <span>الملاحظات الخاصة</span>
              <span className="font-medium text-stone-900 dark:text-white">{notes.length}</span>
            </div>
          </div>
        </div>

        <div className="bg-white dark:bg-[#12151b] border border-stone-200/90 dark:border-white/[0.08] rounded-2xl p-5 space-y-3">
          <h3 className="text-sm font-semibold text-stone-900 dark:text-white">نسخة احتياطية</h3>
          <p className="text-xs text-stone-600 dark:text-stone-400 leading-relaxed">
            يمكنك تنزيل نسخة كاملة من ذاكرتك ومهامك وملاحظاتك بصيغة JSON في أي وقت.
          </p>
          <button
            type="button"
            onClick={handleExportJson}
            className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-medium text-stone-700 dark:text-stone-200 bg-stone-100 dark:bg-white/[0.06] hover:bg-stone-200/80 dark:hover:bg-white/[0.1] rounded-xl transition-colors whitespace-nowrap shrink-0"
          >
            <Download className="w-4 h-4" />
            <span>تصدير بياناتي (JSON)</span>
          </button>
        </div>
      </aside>
    </div>
  );
}
