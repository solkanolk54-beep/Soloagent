import { useState, type FormEvent } from 'react';
import { CheckCircle2, Circle, Clock, Plus, Search, Trash2 } from 'lucide-react';
import {
  BLUEPRINT_LIMITS,
  TASK_PRIORITY_LABELS,
  TASK_STATUS_LABELS,
  VALID_TASK_PRIORITIES,
  computePersonalStats,
  filterAndSortTasks,
} from '../domain/agentLogic';
import type { PersonalTask, TaskPriority, TaskStatus } from '../domain/types';

interface TasksWorkspaceViewProps {
  tasks: PersonalTask[];
  onCreateTask: (input: {
    title: string;
    notes: string;
    priority: TaskPriority;
    category: string;
    dueDate: string;
  }) => Promise<void>;
  onUpdateTaskStatus: (id: string, status: TaskStatus) => Promise<void>;
  onDeleteTask: (id: string) => Promise<void>;
}

const NEXT_STATUS: Record<TaskStatus, TaskStatus> = {
  pending: 'in_progress',
  in_progress: 'done',
  done: 'pending',
};

export function TasksWorkspaceView({
  tasks,
  onCreateTask,
  onUpdateTaskStatus,
  onDeleteTask,
}: TasksWorkspaceViewProps) {
  const [title, setTitle] = useState('');
  const [notes, setNotes] = useState('');
  const [priority, setPriority] = useState<TaskPriority>('medium');
  const [category, setCategory] = useState('شخصي');
  const [dueDate, setDueDate] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const [statusFilter, setStatusFilter] = useState<TaskStatus | 'all'>('all');
  const [priorityFilter, setPriorityFilter] = useState<TaskPriority | 'all'>('all');
  const [search, setSearch] = useState('');

  const stats = computePersonalStats([], tasks, []);
  const filteredTasks = filterAndSortTasks(tasks, { statusFilter, priorityFilter, search });

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const trimmed = title.trim();
    if (!trimmed) {
      setFormError('عنوان المهمة مطلوب.');
      return;
    }
    setFormError(null);
    setSubmitting(true);
    try {
      await onCreateTask({
        title: trimmed,
        notes: notes.trim(),
        priority,
        category: category.trim() || 'شخصي',
        dueDate: dueDate.trim(),
      });
      setTitle('');
      setNotes('');
      setDueDate('');
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'تعذر إضافة المهمة.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white dark:bg-[#12151b] border border-stone-200/90 dark:border-white/[0.08] rounded-2xl p-4 sm:p-5">
          <p className="text-xs text-stone-500 dark:text-stone-400">إجمالي المهام</p>
          <p className="text-2xl font-bold text-stone-900 dark:text-white tabular-nums mt-1.5">
            {tasks.length}
          </p>
        </div>
        <div className="bg-white dark:bg-[#12151b] border border-stone-200/90 dark:border-white/[0.08] rounded-2xl p-4 sm:p-5">
          <p className="text-xs text-stone-500 dark:text-stone-400">قيد التنفيذ</p>
          <p className="text-2xl font-bold text-amber-600 dark:text-amber-400 tabular-nums mt-1.5">
            {stats.inProgressTasksCount}
          </p>
        </div>
        <div className="bg-white dark:bg-[#12151b] border border-stone-200/90 dark:border-white/[0.08] rounded-2xl p-4 sm:p-5">
          <p className="text-xs text-stone-500 dark:text-stone-400">قيد الانتظار</p>
          <p className="text-2xl font-bold text-stone-900 dark:text-white tabular-nums mt-1.5">
            {stats.pendingTasksCount}
          </p>
        </div>
        <div className="bg-white dark:bg-[#12151b] border border-stone-200/90 dark:border-white/[0.08] rounded-2xl p-4 sm:p-5">
          <p className="text-xs text-stone-500 dark:text-stone-400">مكتملة</p>
          <p className="text-2xl font-bold text-emerald-700 dark:text-emerald-400 tabular-nums mt-1.5">
            {stats.completedTasksCount}
          </p>
        </div>
      </div>

      <section className="bg-white dark:bg-[#12151b] border border-stone-200/90 dark:border-white/[0.08] rounded-2xl p-5 sm:p-6 space-y-4">
        <h2 className="text-base font-semibold text-stone-900 dark:text-white">
          إضافة مهمة أو هدف جديد
        </h2>

        <form onSubmit={(e) => void handleSubmit(e)} className="grid grid-cols-1 md:grid-cols-12 gap-3">
          <div className="md:col-span-5">
            <label htmlFor="task-title-input" className="block text-xs font-medium text-stone-700 dark:text-stone-300 mb-1.5">
              عنوان المهمة
            </label>
            <input
              id="task-title-input"
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              maxLength={BLUEPRINT_LIMITS.taskTitleMax}
              placeholder="مثال: تجهيز خطة الشهر القادم"
              className="w-full rounded-xl border border-stone-200 dark:border-white/[0.1] bg-[#fafaf8] dark:bg-[#0b0d10] px-3.5 py-2 text-sm text-stone-900 dark:text-stone-100 placeholder:text-stone-400 focus:outline-none focus:ring-2 focus:ring-emerald-700/25 focus:border-emerald-700"
            />
          </div>

          <div className="md:col-span-2">
            <label htmlFor="task-priority-select" className="block text-xs font-medium text-stone-700 dark:text-stone-300 mb-1.5">
              الأولوية
            </label>
            <select
              id="task-priority-select"
              value={priority}
              onChange={(e) => setPriority(e.target.value as TaskPriority)}
              className="w-full rounded-xl border border-stone-200 dark:border-white/[0.1] bg-[#fafaf8] dark:bg-[#0b0d10] px-3 py-2 text-sm text-stone-900 dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-emerald-700/25 focus:border-emerald-700"
            >
              {VALID_TASK_PRIORITIES.map((p) => (
                <option key={p} value={p}>
                  {TASK_PRIORITY_LABELS[p]}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-2">
            <label htmlFor="task-category-input" className="block text-xs font-medium text-stone-700 dark:text-stone-300 mb-1.5">
              المجال
            </label>
            <input
              id="task-category-input"
              type="text"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              maxLength={BLUEPRINT_LIMITS.taskCategoryMax}
              className="w-full rounded-xl border border-stone-200 dark:border-white/[0.1] bg-[#fafaf8] dark:bg-[#0b0d10] px-3 py-2 text-sm text-stone-900 dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-emerald-700/25 focus:border-emerald-700"
            />
          </div>

          <div className="md:col-span-2">
            <label htmlFor="task-due-input" className="block text-xs font-medium text-stone-700 dark:text-stone-300 mb-1.5">
              الموعد
            </label>
            <input
              id="task-due-input"
              type="date"
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
              className="w-full rounded-xl border border-stone-200 dark:border-white/[0.1] bg-[#fafaf8] dark:bg-[#0b0d10] px-3 py-2 text-sm text-stone-900 dark:text-stone-100 tabular-nums focus:outline-none focus:ring-2 focus:ring-emerald-700/25 focus:border-emerald-700"
            />
          </div>

          <div className="md:col-span-1 flex items-end">
            <button
              type="submit"
              disabled={submitting}
              className="w-full inline-flex items-center justify-center gap-1 px-3 py-2 text-sm font-medium text-white bg-emerald-800 hover:bg-emerald-900 dark:bg-emerald-700 dark:hover:bg-emerald-600 disabled:opacity-50 rounded-xl transition-colors whitespace-nowrap shrink-0"
            >
              <Plus className="w-4 h-4" />
              <span>إضافة</span>
            </button>
          </div>

          <div className="md:col-span-12">
            <label htmlFor="task-notes-input" className="sr-only">
              تفاصيل إضافية
            </label>
            <input
              id="task-notes-input"
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              maxLength={BLUEPRINT_LIMITS.taskNotesMax}
              placeholder="ملاحظات أو تفاصيل اختيارية للمهمة..."
              className="w-full rounded-xl border border-stone-200/80 dark:border-white/[0.08] bg-[#fafaf8] dark:bg-[#0b0d10] px-3.5 py-2 text-xs text-stone-900 dark:text-stone-100 placeholder:text-stone-400 focus:outline-none focus:ring-2 focus:ring-emerald-700/25 focus:border-emerald-700"
            />
          </div>
        </form>

        {formError && (
          <p role="alert" className="text-xs text-red-600 dark:text-red-400">
            {formError}
          </p>
        )}
      </section>

      <section className="bg-white dark:bg-[#12151b] border border-stone-200/90 dark:border-white/[0.08] rounded-2xl p-5 sm:p-6 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1 p-1 bg-stone-100/90 dark:bg-[#0b0d10] border border-stone-200/60 dark:border-white/[0.06] rounded-xl">
              {(['all', 'pending', 'in_progress', 'done'] as const).map((statusKey) => (
                <button
                  key={statusKey}
                  type="button"
                  onClick={() => setStatusFilter(statusKey)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                    statusFilter === statusKey
                      ? 'bg-white dark:bg-[#1a1f28] text-stone-900 dark:text-white shadow-sm'
                      : 'text-stone-600 dark:text-stone-400 hover:text-stone-900 dark:hover:text-white'
                  }`}
                >
                  {statusKey === 'all' ? 'الكل' : TASK_STATUS_LABELS[statusKey]}
                </button>
              ))}
            </div>

            <select
              aria-label="تصفية حسب الأولوية"
              value={priorityFilter}
              onChange={(e) => setPriorityFilter(e.target.value as TaskPriority | 'all')}
              className="rounded-xl border border-stone-200 dark:border-white/[0.1] bg-[#fafaf8] dark:bg-[#0b0d10] px-3 py-1.5 text-xs text-stone-900 dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-emerald-700/25"
            >
              <option value="all">كل الأولويات</option>
              {VALID_TASK_PRIORITIES.map((p) => (
                <option key={p} value={p}>
                  أولوية {TASK_PRIORITY_LABELS[p]}
                </option>
              ))}
            </select>
          </div>

          <div className="relative w-full lg:w-64">
            <Search className="w-4 h-4 text-stone-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <label htmlFor="tasks-search-input" className="sr-only">
              بحث في المهام
            </label>
            <input
              id="tasks-search-input"
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="ابحث في مهامك..."
              className="w-full rounded-xl border border-stone-200 dark:border-white/[0.1] bg-[#fafaf8] dark:bg-[#0b0d10] pr-9 pl-3 py-1.5 text-xs text-stone-900 dark:text-stone-100 placeholder:text-stone-400 focus:outline-none focus:ring-2 focus:ring-emerald-700/25 focus:border-emerald-700"
            />
          </div>
        </div>

        {filteredTasks.length === 0 ? (
          <div className="py-12 text-center space-y-2">
            <p className="text-sm font-medium text-stone-700 dark:text-stone-300">
              لا توجد مهام مطابقة للتصفية الحالية
            </p>
            <p className="text-xs text-stone-500 dark:text-stone-400">
              أضف مهمتك الأولى أعلاه أو اطلب من الوكيل تنظيم مهامك من المحادثة.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-stone-100 dark:divide-white/[0.06]">
            {filteredTasks.map((task) => {
              const isDone = task.status === 'done';
              const isProgress = task.status === 'in_progress';
              return (
                <div
                  key={task.id}
                  className="py-4 flex items-start justify-between gap-3"
                >
                  <div className="flex items-start gap-3 min-w-0">
                    <button
                      type="button"
                      aria-label={`تغيير حالة مهمة ${task.title}`}
                      onClick={() => void onUpdateTaskStatus(task.id, NEXT_STATUS[task.status])}
                      className="mt-0.5 text-stone-500 hover:text-emerald-800 dark:text-stone-400 dark:hover:text-emerald-400 transition-colors shrink-0"
                    >
                      {isDone ? (
                        <CheckCircle2 className="w-5 h-5 text-emerald-700 dark:text-emerald-400" />
                      ) : isProgress ? (
                        <Clock className="w-5 h-5 text-amber-600 dark:text-amber-400" />
                      ) : (
                        <Circle className="w-5 h-5" />
                      )}
                    </button>

                    <div className="min-w-0 space-y-1">
                      <p
                        className={`text-sm font-medium ${
                          isDone
                            ? 'line-through text-stone-400 dark:text-stone-500'
                            : 'text-stone-900 dark:text-stone-100'
                        }`}
                      >
                        {task.title}
                      </p>
                      {task.notes && (
                        <p className="text-xs text-stone-600 dark:text-stone-400 leading-relaxed">
                          {task.notes}
                        </p>
                      )}
                      <div className="flex flex-wrap items-center gap-2 text-xs text-stone-500 dark:text-stone-400">
                        <span
                          className={
                            task.priority === 'high'
                              ? 'text-red-600 dark:text-red-400 font-medium'
                              : task.priority === 'medium'
                                ? 'text-amber-700 dark:text-amber-400'
                                : ''
                          }
                        >
                          أولوية {TASK_PRIORITY_LABELS[task.priority]}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{TASK_STATUS_LABELS[task.status]}</span>
                        <span aria-hidden="true">·</span>
                        <span>{task.category}</span>
                        {task.dueDate && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="tabular-nums">{task.dueDate}</span>
                          </>
                        )}
                      </div>
                    </div>
                  </div>

                  <button
                    type="button"
                    aria-label={`حذف مهمة ${task.title}`}
                    onClick={() => void onDeleteTask(task.id)}
                    className="p-2 text-stone-400 hover:text-red-600 dark:hover:text-red-400 rounded-xl hover:bg-stone-100 dark:hover:bg-white/[0.06] transition-colors shrink-0"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
