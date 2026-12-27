import { useState } from 'react';
import { Pencil, Plus, Search, Trash2, Check, X } from 'lucide-react';
import {
  ACCENT_THEMES,
  LIMITS,
  type AccentColor,
  type MemoryCategory,
  type MemoryItem,
} from '../types';

interface MemoryPanelProps {
  memories: MemoryItem[];
  accentColor: AccentColor;
  onAdd: (content: string, category: MemoryCategory) => Promise<void>;
  onUpdate: (id: string, content: string, category: MemoryCategory) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
}

const CATEGORIES: { id: MemoryCategory | 'all'; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'personal', label: 'Personal' },
  { id: 'preference', label: 'Preference' },
  { id: 'goal', label: 'Goal' },
  { id: 'routine', label: 'Routine' },
  { id: 'work', label: 'Work' },
  { id: 'other', label: 'Other' },
];

export function MemoryPanel({
  memories,
  accentColor,
  onAdd,
  onUpdate,
  onDelete,
}: MemoryPanelProps) {
  const theme = ACCENT_THEMES[accentColor];
  const [content, setContent] = useState('');
  const [category, setCategory] = useState<MemoryCategory>('personal');
  const [filter, setFilter] = useState<MemoryCategory | 'all'>('all');
  const [query, setQuery] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editContent, setEditContent] = useState('');
  const [editCategory, setEditCategory] = useState<MemoryCategory>('personal');
  const [saving, setSaving] = useState(false);

  const filtered = memories.filter((item) => {
    const matchesCat = filter === 'all' || item.category === filter;
    const matchesQuery =
      !query.trim() || item.content.toLowerCase().includes(query.trim().toLowerCase());
    return matchesCat && matchesQuery;
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = content.trim();
    if (!trimmed || saving) return;
    setSaving(true);
    try {
      await onAdd(trimmed.slice(0, LIMITS.MEMORY_CONTENT_MAX), category);
      setContent('');
    } finally {
      setSaving(false);
    }
  };

  const startEdit = (item: MemoryItem) => {
    setEditingId(item.id);
    setEditContent(item.content);
    setEditCategory(item.category);
  };

  const commitEdit = async (id: string) => {
    const trimmed = editContent.trim();
    if (!trimmed) return;
    await onUpdate(id, trimmed.slice(0, LIMITS.MEMORY_CONTENT_MAX), editCategory);
    setEditingId(null);
  };

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-8 space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-slate-800/80 pb-5">
        <div className="space-y-1">
          <h2 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight text-slate-100">
            Memory Vault
          </h2>
          <p className="text-sm text-slate-400">
            JARVIS uses these saved facts in every reply. Add manually or say &ldquo;याद रखना...&rdquo; while speaking.
          </p>
        </div>
        <div className="text-xs font-mono tabular-nums text-slate-400 whitespace-nowrap">
          {memories.length} saved
        </div>
      </div>

      {/* Add new memory */}
      <form
        onSubmit={handleSubmit}
        className="bg-[#0a101b] border border-slate-800/90 rounded-xl p-5 space-y-4"
      >
        <div className="flex flex-col sm:flex-row gap-3">
          <input
            type="text"
            value={content}
            maxLength={LIMITS.MEMORY_CONTENT_MAX}
            onChange={(e) => setContent(e.target.value)}
            placeholder="Example: मुझे सुबह 6 बजे वर्कआउट करना पसंद है / My favorite drink is black coffee"
            className="flex-1 bg-[#050911] border border-slate-800 rounded-lg px-4 py-2.5 text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-cyan-400/60"
          />
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value as MemoryCategory)}
            aria-label="Memory category"
            className="bg-[#050911] border border-slate-800 rounded-lg px-3.5 py-2.5 text-sm text-slate-200 focus:outline-none focus:border-cyan-400/60"
          >
            {CATEGORIES.filter((c) => c.id !== 'all').map((cat) => (
              <option key={cat.id} value={cat.id}>
                {cat.label}
              </option>
            ))}
          </select>
          <button
            type="submit"
            data-sfx="custom"
            disabled={!content.trim() || saving}
            style={{
              backgroundColor: theme.softBg,
              borderColor: theme.border,
              color: theme.text,
            }}
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg border text-sm font-medium transition-opacity hover:opacity-90 disabled:opacity-40 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Save Memory
          </button>
        </div>
      </form>

      {/* Filter & search */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-1 p-1 bg-[#0a101b] border border-slate-800/80 rounded-lg overflow-x-auto">
          {CATEGORIES.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => setFilter(cat.id)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                filter === cat.id
                  ? 'bg-slate-800 text-slate-100'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              {cat.label}
            </button>
          ))}
        </div>

        <div className="relative w-full md:w-64">
          <Search className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search memories..."
            className="w-full bg-[#0a101b] border border-slate-800/80 rounded-lg pl-9 pr-3 py-2 text-sm text-slate-200 placeholder:text-slate-500 focus:outline-none focus:border-cyan-400/50"
          />
        </div>
      </div>

      {/* Memory list */}
      {filtered.length === 0 ? (
        <div className="border border-dashed border-slate-800 rounded-xl p-10 text-center space-y-2">
          <p className="text-sm font-medium text-slate-300">No memories found</p>
          <p className="text-xs text-slate-500">
            Tell JARVIS about your goals, routine, or preferences and they will appear here.
          </p>
        </div>
      ) : (
        <div className="divide-y divide-slate-800/80 border-t border-b border-slate-800/80">
          {filtered.map((item) => (
            <div key={item.id} className="py-4 flex items-start justify-between gap-4">
              {editingId === item.id ? (
                <div className="flex-1 flex flex-col sm:flex-row gap-2">
                  <input
                    type="text"
                    value={editContent}
                    maxLength={LIMITS.MEMORY_CONTENT_MAX}
                    onChange={(e) => setEditContent(e.target.value)}
                    className="flex-1 bg-[#0a101b] border border-slate-700 rounded-lg px-3 py-2 text-sm text-slate-100 focus:outline-none focus:border-cyan-400/60"
                  />
                  <select
                    value={editCategory}
                    onChange={(e) => setEditCategory(e.target.value as MemoryCategory)}
                    className="bg-[#0a101b] border border-slate-700 rounded-lg px-3 py-2 text-sm text-slate-200"
                  >
                    {CATEGORIES.filter((c) => c.id !== 'all').map((cat) => (
                      <option key={cat.id} value={cat.id}>
                        {cat.label}
                      </option>
                    ))}
                  </select>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => void commitEdit(item.id)}
                      aria-label="Save edit"
                      className="p-2 rounded-lg bg-cyan-500/20 text-cyan-200 hover:bg-cyan-500/30 cursor-pointer"
                    >
                      <Check className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditingId(null)}
                      aria-label="Cancel edit"
                      className="p-2 rounded-lg bg-slate-800 text-slate-300 hover:bg-slate-700 cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ) : (
                <>
                  <div className="space-y-1 min-w-0">
                    <p className="text-sm sm:text-base text-slate-100 leading-relaxed break-words">
                      {item.content}
                    </p>
                    <div className="flex items-center gap-2 text-xs text-slate-500 font-mono">
                      <span className="capitalize">{item.category}</span>
                      <span aria-hidden="true">·</span>
                      <span>{item.source === 'voice_auto' ? 'Auto-saved' : 'Manual'}</span>
                    </div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => startEdit(item)}
                      aria-label="Edit memory"
                      className="p-2 rounded-lg text-slate-400 hover:text-slate-100 hover:bg-slate-800/80 transition-colors cursor-pointer"
                    >
                      <Pencil className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      data-sfx="custom"
                      onClick={() => void onDelete(item.id)}
                      aria-label="Delete memory"
                      className="p-2 rounded-lg text-slate-400 hover:text-rose-400 hover:bg-rose-500/10 transition-colors cursor-pointer"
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
    </div>
  );
}
