import { useState } from 'react';
import { Bell, CheckCircle2, Circle, Plus, Trash2 } from 'lucide-react';
import {
  ACCENT_THEMES,
  LIMITS,
  getTodayDateKey,
  type AccentColor,
  type PlanTask,
  type TaskKind,
  type TaskPriority,
} from '../types';

interface PlannerPanelProps {
  tasks: PlanTask[];
  accentColor: AccentColor;
  notificationPermission: NotificationPermission | 'unsupported';
  onRequestNotifications: () => void;
  onAdd: (task: {
    title: string;
    notes: string;
    kind: TaskKind;
    priority: TaskPriority;
    dateKey: string;
    scheduledTime: string;
  }) => Promise<void>;
  onToggle: (id: string, completed: boolean) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
}

export function PlannerPanel({
  tasks,
  accentColor,
  notificationPermission,
  onRequestNotifications,
  onAdd,
  onToggle,
  onDelete,
}: PlannerPanelProps) {
  const theme = ACCENT_THEMES[accentColor];
  const [title, setTitle] = useState('');
  const [notes, setNotes] = useState('');
  const [kind, setKind] = useState<TaskKind>('plan');
  const [priority, setPriority] = useState<TaskPriority>('medium');
  const [dateKey, setDateKey] = useState(getTodayDateKey());
  const [scheduledTime, setScheduledTime] = useState('');
  const [viewFilter, setViewFilter] = useState<'all' | 'plan' | 'reminder' | 'done'>('all');
  const [saving, setSaving] = useState(false);

  const sorted = [...tasks].sort((a, b) => {
    if (a.completed !== b.completed) return a.completed ? 1 : -1;
    const keyA = `${a.dateKey} ${a.scheduledTime || '99:99'}`;
    const keyB = `${b.dateKey} ${b.scheduledTime || '99:99'}`;
    return keyA.localeCompare(keyB);
  });

  const filtered = sorted.filter((task) => {
    if (viewFilter === 'plan') return task.kind === 'plan' && !task.completed;
    if (viewFilter === 'reminder') return task.kind === 'reminder' && !task.completed;
    if (viewFilter === 'done') return task.completed;
    return true;
  });

  const pendingCount = tasks.filter((t) => !t.completed).length;
  const doneCount = tasks.filter((t) => t.completed).length;
  const todayKey = getTodayDateKey();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = title.trim();
    if (!trimmed || saving) return;
    setSaving(true);
    try {
      await onAdd({
        title: trimmed.slice(0, LIMITS.TASK_TITLE_MAX),
        notes: notes.trim().slice(0, LIMITS.TASK_NOTES_MAX),
        kind,
        priority,
        dateKey: /^\d{4}-\d{2}-\d{2}$/.test(dateKey) ? dateKey : getTodayDateKey(),
        scheduledTime: /^([01]\d|2[0-3]):[0-5]\d$/.test(scheduledTime) ? scheduledTime : '',
      });
      setTitle('');
      setNotes('');
      setScheduledTime('');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-8 space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-slate-800/80 pb-5">
        <div className="space-y-1">
          <h2 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight text-slate-100">
            Daily Plan & Reminders
          </h2>
          <p className="text-sm text-slate-400">
            Manage tasks and timed alerts. Say &ldquo;सुबह 8 बजे मीटिंग का रिमाइंडर लगाओ&rdquo; to schedule by voice.
          </p>
        </div>

        <div className="flex items-center gap-4">
          <div className="text-xs font-mono tabular-nums text-slate-400 whitespace-nowrap">
            {pendingCount} pending · {doneCount} done
          </div>
          {notificationPermission === 'default' && (
            <button
              type="button"
              onClick={onRequestNotifications}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-700 text-xs text-slate-200 hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Bell className="w-3.5 h-3.5" />
              Enable Alerts
            </button>
          )}
        </div>
      </div>

      {/* Add form */}
      <form
        onSubmit={handleSubmit}
        className="bg-[#0a101b] border border-slate-800/90 rounded-xl p-5 space-y-4"
      >
        <div className="flex flex-col sm:flex-row gap-3">
          <input
            type="text"
            value={title}
            maxLength={LIMITS.TASK_TITLE_MAX}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Add task or reminder (e.g. Call client, Evening walk)"
            className="flex-1 bg-[#050911] border border-slate-800 rounded-lg px-4 py-2.5 text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-cyan-400/60"
          />
          <select
            value={kind}
            onChange={(e) => setKind(e.target.value as TaskKind)}
            aria-label="Entry type"
            className="bg-[#050911] border border-slate-800 rounded-lg px-3.5 py-2.5 text-sm text-slate-200"
          >
            <option value="plan">Daily Plan</option>
            <option value="reminder">Reminder</option>
          </select>
          <select
            value={priority}
            onChange={(e) => setPriority(e.target.value as TaskPriority)}
            aria-label="Priority"
            className="bg-[#050911] border border-slate-800 rounded-lg px-3.5 py-2.5 text-sm text-slate-200"
          >
            <option value="high">High</option>
            <option value="medium">Medium</option>
            <option value="low">Low</option>
          </select>
        </div>

        <div className="flex flex-col sm:flex-row gap-3">
          <input
            type="date"
            value={dateKey}
            onChange={(e) => setDateKey(e.target.value)}
            aria-label="Date"
            className="bg-[#050911] border border-slate-800 rounded-lg px-3.5 py-2 text-sm font-mono text-slate-200"
          />
          <input
            type="time"
            value={scheduledTime}
            onChange={(e) => setScheduledTime(e.target.value)}
            aria-label="Scheduled time"
            className="bg-[#050911] border border-slate-800 rounded-lg px-3.5 py-2 text-sm font-mono text-slate-200"
          />
          <input
            type="text"
            value={notes}
            maxLength={LIMITS.TASK_NOTES_MAX}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Optional note"
            className="flex-1 bg-[#050911] border border-slate-800 rounded-lg px-3.5 py-2 text-sm text-slate-200 placeholder:text-slate-500"
          />
          <button
            type="submit"
            data-sfx="custom"
            disabled={!title.trim() || saving}
            style={{
              backgroundColor: theme.softBg,
              borderColor: theme.border,
              color: theme.text,
            }}
            className="inline-flex items-center justify-center gap-2 px-5 py-2 rounded-lg border text-sm font-medium transition-opacity hover:opacity-90 disabled:opacity-40 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Add Entry
          </button>
        </div>
      </form>

      {/* Filter bar */}
      <div className="flex items-center gap-1 p-1 bg-[#0a101b] border border-slate-800/80 rounded-lg w-fit">
        {[
          { id: 'all', label: 'All' },
          { id: 'plan', label: 'Daily Plan' },
          { id: 'reminder', label: 'Reminders' },
          { id: 'done', label: 'Completed' },
        ].map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setViewFilter(tab.id as typeof viewFilter)}
            className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              viewFilter === tab.id
                ? 'bg-slate-800 text-slate-100'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Task list */}
      {filtered.length === 0 ? (
        <div className="border border-dashed border-slate-800 rounded-xl p-10 text-center space-y-2">
          <p className="text-sm font-medium text-slate-300">No items here</p>
          <p className="text-xs text-slate-500">
            Add your daily schedule above or ask JARVIS to set a reminder by voice.
          </p>
        </div>
      ) : (
        <div className="divide-y divide-slate-800/80 border-t border-b border-slate-800/80">
          {filtered.map((task) => {
            const isToday = task.dateKey === todayKey;
            return (
              <div key={task.id} className="py-4 flex items-start justify-between gap-4">
                <div className="flex items-start gap-3 min-w-0">
                  <button
                    type="button"
                    data-sfx="custom"
                    onClick={() => void onToggle(task.id, !task.completed)}
                    aria-label={task.completed ? 'Mark incomplete' : 'Mark complete'}
                    className="mt-0.5 text-slate-400 hover:text-cyan-300 transition-colors cursor-pointer shrink-0"
                  >
                    {task.completed ? (
                      <CheckCircle2 className="w-5 h-5" style={{ color: theme.primary }} />
                    ) : (
                      <Circle className="w-5 h-5" />
                    )}
                  </button>
                  <div className="space-y-1 min-w-0">
                    <p
                      className={`text-sm sm:text-base leading-snug break-words ${
                        task.completed ? 'line-through text-slate-500' : 'text-slate-100'
                      }`}
                    >
                      {task.title}
                    </p>
                    {task.notes && (
                      <p className="text-xs text-slate-400 leading-relaxed break-words">
                        {task.notes}
                      </p>
                    )}
                    <div className="flex flex-wrap items-center gap-2 text-xs font-mono tabular-nums text-slate-500">
                      <span className="capitalize">{task.kind}</span>
                      <span aria-hidden="true">·</span>
                      <span>{isToday ? 'Today' : task.dateKey}</span>
                      {task.scheduledTime && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span style={!task.completed ? { color: theme.text } : undefined}>
                            {task.scheduledTime}
                          </span>
                        </>
                      )}
                      <span aria-hidden="true">·</span>
                      <span
                        className={
                          task.priority === 'high' && !task.completed
                            ? 'text-amber-300 capitalize'
                            : 'capitalize'
                        }
                      >
                        {task.priority} priority
                      </span>
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  data-sfx="custom"
                  onClick={() => void onDelete(task.id)}
                  aria-label="Delete task"
                  className="p-2 rounded-lg text-slate-400 hover:text-rose-400 hover:bg-rose-500/10 transition-colors cursor-pointer shrink-0"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
