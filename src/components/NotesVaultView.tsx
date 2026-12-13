import { useEffect, useState, type FormEvent } from 'react';
import { MessageSquare, Pin, Plus, Save, Search, Trash2 } from 'lucide-react';
import {
  BLUEPRINT_LIMITS,
  NOTE_FOLDER_LABELS,
  VALID_NOTE_FOLDERS,
  filterNotes,
} from '../domain/agentLogic';
import type { NoteFolder, PersonalNote } from '../domain/types';

interface NotesVaultViewProps {
  notes: PersonalNote[];
  onCreateNote: (input: {
    title: string;
    content: string;
    folder: NoteFolder;
    pinned: boolean;
  }) => Promise<string>;
  onUpdateNote: (
    id: string,
    input: { title: string; content: string; folder: NoteFolder; pinned: boolean },
  ) => Promise<void>;
  onDeleteNote: (id: string) => Promise<void>;
  onAskAgentAboutNote: (note: PersonalNote) => void;
}

export function NotesVaultView({
  notes,
  onCreateNote,
  onUpdateNote,
  onDeleteNote,
  onAskAgentAboutNote,
}: NotesVaultViewProps) {
  const [search, setSearch] = useState('');
  const [folderFilter, setFolderFilter] = useState<NoteFolder | 'all'>('all');
  const [selectedId, setSelectedId] = useState<string | null>(notes[0]?.id ?? null);

  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [folder, setFolder] = useState<NoteFolder>('personal');
  const [pinned, setPinned] = useState(false);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const filtered = filterNotes(notes, search, folderFilter);
  const activeNote = notes.find((n) => n.id === selectedId) ?? null;

  useEffect(() => {
    if (activeNote) {
      setTitle(activeNote.title);
      setContent(activeNote.content);
      setFolder(activeNote.folder);
      setPinned(activeNote.pinned);
    }
  }, [activeNote?.id, activeNote?.updatedAt]);

  const handleStartNew = () => {
    setSelectedId(null);
    setTitle('');
    setContent('');
    setFolder('personal');
    setPinned(false);
    setFeedback(null);
    setError(null);
  };

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    const trimmedTitle = title.trim();
    if (!trimmedTitle) {
      setError('يرجى إدخال عنوان الملاحظة.');
      return;
    }
    setError(null);
    setSaving(true);
    try {
      if (activeNote) {
        await onUpdateNote(activeNote.id, {
          title: trimmedTitle,
          content: content.trim(),
          folder,
          pinned,
        });
        setFeedback('تم حفظ التعديلات.');
      } else {
        const newId = await onCreateNote({
          title: trimmedTitle,
          content: content.trim(),
          folder,
          pinned,
        });
        setSelectedId(newId);
        setFeedback('تم إنشاء الملاحظة.');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر حفظ الملاحظة.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    await onDeleteNote(id);
    if (selectedId === id) {
      handleStartNew();
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 min-h-[580px]">
      <section className="lg:col-span-4 bg-white dark:bg-[#12151b] border border-stone-200/90 dark:border-white/[0.08] rounded-2xl p-4 flex flex-col gap-3.5">
        <div className="flex items-center justify-between gap-2 pb-2 border-b border-stone-100 dark:border-white/[0.06]">
          <h2 className="text-sm font-semibold text-stone-900 dark:text-white">المفكرة الخاصة</h2>
          <button
            type="button"
            onClick={handleStartNew}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-emerald-800 hover:bg-emerald-900 dark:bg-emerald-700 dark:hover:bg-emerald-600 rounded-xl transition-colors whitespace-nowrap shrink-0"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>ملاحظة جديدة</span>
          </button>
        </div>

        <div className="relative">
          <Search className="w-4 h-4 text-stone-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <label htmlFor="notes-search" className="sr-only">
            ابحث في الملاحظات
          </label>
          <input
            id="notes-search"
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="ابحث في ملاحظاتك..."
            className="w-full rounded-xl border border-stone-200 dark:border-white/[0.1] bg-[#fafaf8] dark:bg-[#0b0d10] pr-9 pl-3 py-2 text-xs text-stone-900 dark:text-stone-100 placeholder:text-stone-400 focus:outline-none focus:ring-2 focus:ring-emerald-700/25 focus:border-emerald-700"
          />
        </div>

        <div className="flex flex-wrap items-center gap-1 p-1 bg-stone-100/90 dark:bg-[#0b0d10] border border-stone-200/60 dark:border-white/[0.06] rounded-xl">
          <button
            type="button"
            onClick={() => setFolderFilter('all')}
            className={`px-2.5 py-1 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 ${
              folderFilter === 'all'
                ? 'bg-white dark:bg-[#1a1f28] text-stone-900 dark:text-white shadow-sm'
                : 'text-stone-600 dark:text-stone-400 hover:text-stone-900 dark:hover:text-white'
            }`}
          >
            الكل
          </button>
          {VALID_NOTE_FOLDERS.map((f) => (
            <button
              key={f}
              type="button"
              onClick={() => setFolderFilter(f)}
              className={`px-2.5 py-1 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                folderFilter === f
                  ? 'bg-white dark:bg-[#1a1f28] text-stone-900 dark:text-white shadow-sm'
                  : 'text-stone-600 dark:text-stone-400 hover:text-stone-900 dark:hover:text-white'
              }`}
            >
              {NOTE_FOLDER_LABELS[f]}
            </button>
          ))}
        </div>

        <div className="flex-1 overflow-y-auto space-y-1">
          {filtered.length === 0 ? (
            <p className="text-xs text-stone-500 dark:text-stone-400 py-8 text-center">
              لا توجد ملاحظات مطابقة.
            </p>
          ) : (
            filtered.map((note) => (
              <div
                key={note.id}
                className={`py-2.5 px-3 rounded-xl transition-colors ${
                  note.id === selectedId
                    ? 'bg-stone-100 dark:bg-white/[0.08]'
                    : 'hover:bg-stone-50 dark:hover:bg-white/[0.04]'
                }`}
              >
                <button
                  type="button"
                  onClick={() => {
                    setSelectedId(note.id);
                    setFeedback(null);
                    setError(null);
                  }}
                  className="w-full text-right space-y-1"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-medium text-stone-900 dark:text-white truncate">
                      {note.title}
                    </span>
                    {note.pinned && <Pin className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400 shrink-0" />}
                  </div>
                  <div className="text-xs text-stone-500 dark:text-stone-400 flex items-center gap-1.5">
                    <span>{NOTE_FOLDER_LABELS[note.folder]}</span>
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums">
                      {new Date(note.updatedAt).toLocaleDateString('ar-SA')}
                    </span>
                  </div>
                </button>
              </div>
            ))
          )}
        </div>
      </section>

      <section className="lg:col-span-8 bg-white dark:bg-[#12151b] border border-stone-200/90 dark:border-white/[0.08] rounded-2xl p-5 sm:p-6 flex flex-col">
        <form onSubmit={(e) => void handleSave(e)} className="flex-1 flex flex-col gap-4">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-stone-100 dark:border-white/[0.06]">
            <h2 className="text-base font-semibold text-stone-900 dark:text-white">
              {activeNote ? 'تحرير الملاحظة' : 'إنشاء ملاحظة جديدة'}
            </h2>
            <div className="flex flex-wrap items-center gap-2">
              {activeNote && (
                <>
                  <button
                    type="button"
                    onClick={() => onAskAgentAboutNote(activeNote)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-emerald-800 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/60 hover:bg-emerald-100 dark:hover:bg-emerald-900/60 rounded-xl transition-colors whitespace-nowrap shrink-0"
                  >
                    <MessageSquare className="w-3.5 h-3.5" />
                    <span>ناقشها مع الوكيل</span>
                  </button>
                  <button
                    type="button"
                    aria-label="حذف الملاحظة الحالية"
                    onClick={() => void handleDelete(activeNote.id)}
                    className="p-2 text-stone-500 hover:text-red-600 dark:text-stone-400 dark:hover:text-red-400 rounded-xl hover:bg-stone-100 dark:hover:bg-white/[0.06] transition-colors"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
            <div className="sm:col-span-7">
              <label htmlFor="note-title-input" className="block text-xs font-medium text-stone-700 dark:text-stone-300 mb-1.5">
                العنوان
              </label>
              <input
                id="note-title-input"
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                maxLength={BLUEPRINT_LIMITS.noteTitleMax}
                placeholder="عنوان الملاحظة..."
                className="w-full rounded-xl border border-stone-200 dark:border-white/[0.1] bg-[#fafaf8] dark:bg-[#0b0d10] px-3.5 py-2 text-sm text-stone-900 dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-emerald-700/25 focus:border-emerald-700"
              />
            </div>

            <div className="sm:col-span-3">
              <label htmlFor="note-folder-select" className="block text-xs font-medium text-stone-700 dark:text-stone-300 mb-1.5">
                المجلد
              </label>
              <select
                id="note-folder-select"
                value={folder}
                onChange={(e) => setFolder(e.target.value as NoteFolder)}
                className="w-full rounded-xl border border-stone-200 dark:border-white/[0.1] bg-[#fafaf8] dark:bg-[#0b0d10] px-3 py-2 text-sm text-stone-900 dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-emerald-700/25 focus:border-emerald-700"
              >
                {VALID_NOTE_FOLDERS.map((f) => (
                  <option key={f} value={f}>
                    {NOTE_FOLDER_LABELS[f]}
                  </option>
                ))}
              </select>
            </div>

            <div className="sm:col-span-2 flex items-end">
              <button
                type="button"
                onClick={() => setPinned(!pinned)}
                aria-pressed={pinned}
                className={`w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium rounded-xl border transition-colors whitespace-nowrap shrink-0 ${
                  pinned
                    ? 'bg-emerald-50 dark:bg-emerald-950/60 border-emerald-700/60 text-emerald-800 dark:text-emerald-300'
                    : 'bg-[#fafaf8] dark:bg-[#0b0d10] border-stone-200 dark:border-white/[0.1] text-stone-700 dark:text-stone-300'
                }`}
              >
                <Pin className="w-3.5 h-3.5" />
                <span>{pinned ? 'مثبتة' : 'تثبيت'}</span>
              </button>
            </div>
          </div>

          <div className="flex-1 flex flex-col">
            <label htmlFor="note-content-input" className="block text-xs font-medium text-stone-700 dark:text-stone-300 mb-1.5">
              المحتوى
            </label>
            <textarea
              id="note-content-input"
              value={content}
              onChange={(e) => setContent(e.target.value)}
              maxLength={BLUEPRINT_LIMITS.noteContentMax}
              rows={11}
              placeholder="اكتب أفكارك أو ملخصاتك الخاصة هنا..."
              className="w-full flex-1 rounded-xl border border-stone-200 dark:border-white/[0.1] bg-[#fafaf8] dark:bg-[#0b0d10] px-3.5 py-3 text-sm text-stone-900 dark:text-stone-100 leading-relaxed focus:outline-none focus:ring-2 focus:ring-emerald-700/25 focus:border-emerald-700"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
            <div>
              {error && (
                <p role="alert" className="text-xs text-red-600 dark:text-red-400">
                  {error}
                </p>
              )}
              {feedback && !error && (
                <p className="text-xs text-emerald-700 dark:text-emerald-400">{feedback}</p>
              )}
            </div>

            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-emerald-800 hover:bg-emerald-900 dark:bg-emerald-700 dark:hover:bg-emerald-600 disabled:opacity-50 rounded-xl transition-colors whitespace-nowrap shrink-0"
            >
              <Save className="w-4 h-4" />
              <span>{saving ? 'جاري الحفظ...' : 'حفظ الملاحظة'}</span>
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}
