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
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
          <p className="text-xs text-slate-500 dark:text-slate-400">إجمالي المهام</p>
          <p className="text-2xl font-bold text-slate-900 dark:text-white tabular-nums mt-1">
            {tasks.length}
          </p>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
          <p className="text-xs text-slate-500 dark:text-slate-400">قيد التنفيذ</p>
          <p className="text-2xl font-bold text-amber-600 dark:text-amber-400 tabular-nums mt-1">
            {stats.inProgressTasksCount}
          </p>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
          <p className="text-xs text-slate-500 dark:text-slate-400">قيد الانتظار</p>
          <p className="text-2xl font-bold text-slate-900 dark:text-white tabular-nums mt-1">
            {stats.pendingTasksCount}
          </p>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
          <p className="text-xs text-slate-500 dark:text-slate-400">مكتملة</p>
          <p className="text-2xl font-bold text-emerald-600 dark:text-emerald-400 tabular-nums mt-1">
            {stats.completedTasksCount}
          </p>
        </div>
      </div>

      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
        <h2 className="text-base font-semibold text-slate-900 dark:text-white">
          إضافة مهمة أو هدف جديد
        </h2>

        <form onSubmit={(e) => void handleSubmit(e)} className="grid grid-cols-1 md:grid-cols-12 gap-3">
          <div className="md:col-span-5">
            <label htmlFor="task-title-input" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              عنوان المهمة
            </label>
            <input
              id="task-title-input"
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              maxLength={BLUEPRINT_LIMITS.taskTitleMax}
              placeholder="مثال: تجهيز خطة الشهر القادم"
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-teal-600"
            />
          </div>

          <div className="md:col-span-2">
            <label htmlFor="task-priority-select" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              الأولوية
            </label>
            <select
              id="task-priority-select"
              value={priority}
              onChange={(e) => setPriority(e.target.value as TaskPriority)}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-600"
            >
              {VALID_TASK_PRIORITIES.map((p) => (
                <option key={p} value={p}>
                  {TASK_PRIORITY_LABELS[p]}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-2">
            <label htmlFor="task-category-input" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              المجال
            </label>
            <input
              id="task-category-input"
              type="text"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              maxLength={BLUEPRINT_LIMITS.taskCategoryMax}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-600"
            />
          </div>

          <div className="md:col-span-2">
            <label htmlFor="task-due-input" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              الموعد
            </label>
            <input
              id="task-due-input"
              type="date"
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 tabular-nums focus:outline-none focus:ring-2 focus:ring-teal-600"
            />
          </div>

          <div className="md:col-span-1 flex items-end">
            <button
              type="submit"
              disabled={submitting}
              className="w-full inline-flex items-center justify-center gap-1 px-3 py-2 text-sm font-medium text-white bg-teal-700 hover:bg-teal-800 disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap shrink-0"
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
              className="w-full rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 px-3.5 py-2 text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-teal-600"
            />
          </div>
        </form>

        {formError && (
          <p role="alert" className="text-xs text-red-600 dark:text-red-400">
            {formError}
          </p>
        )}
      </section>

      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg">
              {(['all', 'pending', 'in_progress', 'done'] as const).map((statusKey) => (
                <button
                  key={statusKey}
                  type="button"
                  onClick={() => setStatusFilter(statusKey)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                    statusFilter === statusKey
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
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
              className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-1.5 text-xs text-slate-900 dark:text-slate-100"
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
            <Search className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <label htmlFor="tasks-search-input" className="sr-only">
              بحث في المهام
            </label>
            <input
              id="tasks-search-input"
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="ابحث في مهامك..."
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 pr-9 pl-3 py-1.5 text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-teal-600"
            />
          </div>
        </div>

        {filteredTasks.length === 0 ? (
          <div className="py-10 text-center space-y-2">
            <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
              لا توجد مهام مطابقة للتصفية الحالية
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              أضف مهمتك الأولى أعلاه أو اطلب من الوكيل تنظيم مهامك من المحادثة.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {filteredTasks.map((task) => {
              const isDone = task.status === 'done';
              const isProgress = task.status === 'in_progress';
              return (
                <div
                  key={task.id}
                  className="py-3.5 flex items-start justify-between gap-3"
                >
                  <div className="flex items-start gap-3 min-w-0">
                    <button
                      type="button"
                      aria-label={`تغيير حالة مهمة ${task.title}`}
                      onClick={() => void onUpdateTaskStatus(task.id, NEXT_STATUS[task.status])}
                      className="mt-0.5 text-slate-500 hover:text-teal-700 dark:text-slate-400 dark:hover:text-teal-400 transition-colors shrink-0"
                    >
                      {isDone ? (
                        <CheckCircle2 className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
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
                            ? 'line-through text-slate-400 dark:text-slate-500'
                            : 'text-slate-900 dark:text-slate-100'
                        }`}
                      >
                        {task.title}
                      </p>
                      {task.notes && (
                        <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                          {task.notes}
                        </p>
                      )}
                      <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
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
                    className="p-2 text-slate-400 hover:text-red-600 dark:hover:text-red-400 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors shrink-0"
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
