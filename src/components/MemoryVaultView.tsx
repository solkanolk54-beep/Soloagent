import { useState, type FormEvent } from 'react';
import { Pencil, Plus, Search, Trash2, Check, X } from 'lucide-react';
import {
  BLUEPRINT_LIMITS,
  MEMORY_CATEGORY_LABELS,
  VALID_MEMORY_CATEGORIES,
  filterMemories,
} from '../domain/agentLogic';
import type { MemoryCategory, PersonalMemory } from '../domain/types';

interface MemoryVaultViewProps {
  memories: PersonalMemory[];
  onCreateMemory: (input: { fact: string; category: MemoryCategory }) => Promise<void>;
  onUpdateMemory: (id: string, input: { fact: string; category: MemoryCategory }) => Promise<void>;
  onDeleteMemory: (id: string) => Promise<void>;
}

export function MemoryVaultView({
  memories,
  onCreateMemory,
  onUpdateMemory,
  onDeleteMemory,
}: MemoryVaultViewProps) {
  const [fact, setFact] = useState('');
  const [category, setCategory] = useState<MemoryCategory>('identity');
  const [search, setSearch] = useState('');
  const [filterCat, setFilterCat] = useState<MemoryCategory | 'all'>('all');
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editFact, setEditFact] = useState('');
  const [editCategory, setEditCategory] = useState<MemoryCategory>('identity');

  const filtered = filterMemories(memories, search, filterCat);

  const handleAdd = async (e: FormEvent) => {
    e.preventDefault();
    const trimmed = fact.trim();
    if (!trimmed) {
      setFormError('يرجى كتابة المعلومة أو التفضيل الشخصي أولاً.');
      return;
    }
    setFormError(null);
    setSubmitting(true);
    try {
      await onCreateMemory({ fact: trimmed, category });
      setFact('');
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'تعذر حفظ الذاكرة.');
    } finally {
      setSubmitting(false);
    }
  };

  const startEdit = (mem: PersonalMemory) => {
    setEditingId(mem.id);
    setEditFact(mem.fact);
    setEditCategory(mem.category);
  };

  const handleSaveEdit = async (id: string) => {
    const trimmed = editFact.trim();
    if (!trimmed) return;
    await onUpdateMemory(id, { fact: trimmed, category: editCategory });
    setEditingId(null);
  };

  return (
    <div className="space-y-6">
      <section className="bg-white dark:bg-[#12151b] border border-stone-200/90 dark:border-white/[0.08] rounded-2xl p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-semibold text-stone-900 dark:text-white">
              إضافة معلومة إلى الذاكرة الشخصية
            </h2>
            <p className="text-xs text-stone-500 dark:text-stone-400 mt-0.5">
              يسترجع الوكيل هذه الحقائق تلقائيًا في كل محادثة ليتصرف وفق أسلوبك وتفاصيل حياتك.
            </p>
          </div>
          <span className="text-xs text-stone-500 dark:text-stone-400 tabular-nums">
            {memories.length} عنصر محفوظ
          </span>
        </div>

        <form onSubmit={(e) => void handleAdd(e)} className="grid grid-cols-1 md:grid-cols-12 gap-3">
          <div className="md:col-span-7">
            <label htmlFor="memory-fact-input" className="block text-xs font-medium text-stone-700 dark:text-stone-300 mb-1.5">
              المعلومة أو التفضيل الشخصي
            </label>
            <input
              id="memory-fact-input"
              type="text"
              value={fact}
              onChange={(e) => setFact(e.target.value)}
              maxLength={BLUEPRINT_LIMITS.memoryFactMax}
              placeholder="مثال: أفضّل جدولة الاجتماعات بعد الساعة 11 صباحًا"
              className="w-full rounded-xl border border-stone-200 dark:border-white/[0.1] bg-[#fafaf8] dark:bg-[#0b0d10] px-3.5 py-2.5 text-sm text-stone-900 dark:text-stone-100 placeholder:text-stone-400 focus:outline-none focus:ring-2 focus:ring-emerald-700/25 focus:border-emerald-700"
            />
          </div>

          <div className="md:col-span-3">
            <label htmlFor="memory-category-select" className="block text-xs font-medium text-stone-700 dark:text-stone-300 mb-1.5">
              التصنيف
            </label>
            <select
              id="memory-category-select"
              value={category}
              onChange={(e) => setCategory(e.target.value as MemoryCategory)}
              className="w-full rounded-xl border border-stone-200 dark:border-white/[0.1] bg-[#fafaf8] dark:bg-[#0b0d10] px-3 py-2.5 text-sm text-stone-900 dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-emerald-700/25 focus:border-emerald-700"
            >
              {VALID_MEMORY_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {MEMORY_CATEGORY_LABELS[cat]}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-2 flex items-end">
            <button
              type="submit"
              disabled={submitting}
              className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2.5 text-sm font-medium text-white bg-emerald-800 hover:bg-emerald-900 dark:bg-emerald-700 dark:hover:bg-emerald-600 disabled:opacity-50 rounded-xl transition-colors whitespace-nowrap shrink-0"
            >
              <Plus className="w-4 h-4" />
              <span>حفظ</span>
            </button>
          </div>
        </form>

        {formError && (
          <p role="alert" className="text-xs text-red-600 dark:text-red-400">
            {formError}
          </p>
        )}
      </section>

      <section className="bg-white dark:bg-[#12151b] border border-stone-200/90 dark:border-white/[0.08] rounded-2xl p-5 sm:p-6 space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1 p-1 bg-stone-100/90 dark:bg-[#0b0d10] border border-stone-200/60 dark:border-white/[0.06] rounded-xl">
            <button
              type="button"
              onClick={() => setFilterCat('all')}
              className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                filterCat === 'all'
                  ? 'bg-white dark:bg-[#1a1f28] text-stone-900 dark:text-white shadow-sm'
                  : 'text-stone-600 dark:text-stone-400 hover:text-stone-900 dark:hover:text-white'
              }`}
            >
              الكل
            </button>
            {VALID_MEMORY_CATEGORIES.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setFilterCat(cat)}
                className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                  filterCat === cat
                    ? 'bg-white dark:bg-[#1a1f28] text-stone-900 dark:text-white shadow-sm'
                    : 'text-stone-600 dark:text-stone-400 hover:text-stone-900 dark:hover:text-white'
                }`}
              >
                {MEMORY_CATEGORY_LABELS[cat]}
              </button>
            ))}
          </div>

          <div className="relative w-full md:w-64">
            <Search className="w-4 h-4 text-stone-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <label htmlFor="memory-search-input" className="sr-only">
              ابحث في الذاكرة
            </label>
            <input
              id="memory-search-input"
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="ابحث في الذاكرة..."
              className="w-full rounded-xl border border-stone-200 dark:border-white/[0.1] bg-[#fafaf8] dark:bg-[#0b0d10] pr-9 pl-3 py-2 text-xs text-stone-900 dark:text-stone-100 placeholder:text-stone-400 focus:outline-none focus:ring-2 focus:ring-emerald-700/25 focus:border-emerald-700"
            />
          </div>
        </div>

        {filtered.length === 0 ? (
          <div className="py-12 text-center space-y-2">
            <p className="text-sm font-medium text-stone-700 dark:text-stone-300">
              لا توجد عناصر ذاكرة مطابقة
            </p>
            <p className="text-xs text-stone-500 dark:text-stone-400">
              أضف معلومة شخصية من النموذج أعلاه أو اطلب من الوكيل حفظ تفضيلك من المحادثة.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-stone-100 dark:divide-white/[0.06]">
            {filtered.map((mem) => (
              <div key={mem.id} className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                {editingId === mem.id ? (
                  <div className="flex-1 flex flex-col sm:flex-row gap-2">
                    <input
                      type="text"
                      value={editFact}
                      onChange={(e) => setEditFact(e.target.value)}
                      maxLength={BLUEPRINT_LIMITS.memoryFactMax}
                      aria-label="تعديل نص الذاكرة"
                      className="flex-1 rounded-xl border border-stone-200 dark:border-white/[0.1] bg-[#fafaf8] dark:bg-[#0b0d10] px-3 py-1.5 text-sm text-stone-900 dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-emerald-700/25"
                    />
                    <select
                      value={editCategory}
                      onChange={(e) => setEditCategory(e.target.value as MemoryCategory)}
                      aria-label="تعديل تصنيف الذاكرة"
                      className="rounded-xl border border-stone-200 dark:border-white/[0.1] bg-[#fafaf8] dark:bg-[#0b0d10] px-2.5 py-1.5 text-xs text-stone-900 dark:text-stone-100"
                    >
                      {VALID_MEMORY_CATEGORIES.map((cat) => (
                        <option key={cat} value={cat}>
                          {MEMORY_CATEGORY_LABELS[cat]}
                        </option>
                      ))}
                    </select>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        aria-label="حفظ التعديل"
                        onClick={() => void handleSaveEdit(mem.id)}
                        className="p-2 text-white bg-emerald-800 hover:bg-emerald-900 dark:bg-emerald-700 rounded-xl"
                      >
                        <Check className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        aria-label="إلغاء التعديل"
                        onClick={() => setEditingId(null)}
                        className="p-2 text-stone-600 dark:text-stone-300 bg-stone-100 dark:bg-white/[0.06] rounded-xl"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ) : (
                  <>
                    <div className="space-y-1 min-w-0">
                      <p className="text-sm text-stone-900 dark:text-stone-100 leading-relaxed">
                        {mem.fact}
                      </p>
                      <div className="flex items-center gap-2 text-xs text-stone-500 dark:text-stone-400">
                        <span>{MEMORY_CATEGORY_LABELS[mem.category]}</span>
                        <span aria-hidden="true">·</span>
                        <span>{mem.source === 'agent' ? 'حفظها الوكيل' : 'إضافة يدوية'}</span>
                        <span aria-hidden="true">·</span>
                        <span className="tabular-nums">
                          {new Date(mem.updatedAt).toLocaleDateString('ar-SA')}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        aria-label={`تعديل ذاكرة: ${mem.fact}`}
                        onClick={() => startEdit(mem)}
                        className="p-2 text-stone-500 hover:text-stone-900 dark:text-stone-400 dark:hover:text-white rounded-xl hover:bg-stone-100 dark:hover:bg-white/[0.06] transition-colors"
                      >
                        <Pencil className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        aria-label={`حذف ذاكرة: ${mem.fact}`}
                        onClick={() => void onDeleteMemory(mem.id)}
                        className="p-2 text-stone-500 hover:text-red-600 dark:text-stone-400 dark:hover:text-red-400 rounded-xl hover:bg-stone-100 dark:hover:bg-white/[0.06] transition-colors"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </>
                )}
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
