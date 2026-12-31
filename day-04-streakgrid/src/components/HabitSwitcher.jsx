import React, { useState } from 'react';
import { Plus, Trash2, Check, X } from 'lucide-react';
import { PALETTES, PALETTE_LIST } from '../utils/palettes';

export default function HabitSwitcher({
  habits,
  activeHabitId,
  onSelectHabit,
  onCreateHabit,
  onDeleteHabit,
  onChangePalette,
}) {
  const [isAdding, setIsAdding] = useState(false);
  const [newName, setNewName] = useState('');
  const [newPalette, setNewPalette] = useState('emerald');

  const activeHabit = habits.find((h) => h.id === activeHabitId) || habits[0];

  const handleSubmit = (e) => {
    e.preventDefault();
    const trimmed = newName.trim();
    if (!trimmed) return;
    onCreateHabit(trimmed, newPalette);
    setNewName('');
    setNewPalette('emerald');
    setIsAdding(false);
  };

  return (
    <section className="rounded-2xl border border-slate-800/90 bg-[#111827] p-4 sm:p-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-2">
          {habits.map((habit) => {
            const p = PALETTES[habit.palette] || PALETTES.emerald;
            const isActive = habit.id === activeHabitId;
            return (
              <div key={habit.id} className="group relative flex items-center">
                <button
                  type="button"
                  onClick={() => onSelectHabit(habit.id)}
                  className={`flex items-center gap-2 rounded-xl border px-3.5 py-2 text-sm font-medium transition-all cursor-pointer ${
                    isActive
                      ? 'border-slate-600 bg-slate-800/90 text-white shadow-sm'
                      : 'border-slate-800 bg-[#0b1120] text-slate-400 hover:border-slate-700 hover:text-slate-200'
                  }`}
                >
                  <span
                    className="h-2.5 w-2.5 rounded-full shrink-0"
                    style={{ backgroundColor: p.accentBright }}
                  />
                  <span className="truncate max-w-[160px] sm:max-w-[200px]">{habit.name}</span>
                  {habits.length > 1 && isActive && (
                    <span
                      role="button"
                      tabIndex={0}
                      title={`Delete ${habit.name}`}
                      onClick={(e) => {
                        e.stopPropagation();
                        onDeleteHabit(habit.id);
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.stopPropagation();
                          onDeleteHabit(habit.id);
                        }
                      }}
                      className="ml-1 rounded-md p-0.5 text-slate-400 hover:bg-rose-500/20 hover:text-rose-400 transition-colors"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </span>
                  )}
                </button>
              </div>
            );
          })}

          {!isAdding && (
            <button
              type="button"
              onClick={() => setIsAdding(true)}
              className="flex items-center gap-1.5 rounded-xl border border-dashed border-slate-700 bg-transparent px-3 py-2 text-sm font-medium text-slate-400 hover:border-slate-500 hover:text-slate-200 transition-colors cursor-pointer"
            >
              <Plus className="h-4 w-4" />
              <span>New Habit</span>
            </button>
          )}
        </div>

        {/* Accent Color Selector for Active Habit */}
        {activeHabit && (
          <div className="flex items-center gap-2 self-start sm:self-auto">
            <span className="text-xs font-medium text-slate-400 mr-1">Accent:</span>
            <div className="flex items-center gap-1.5 rounded-xl border border-slate-800 bg-[#0b1120] p-1.5">
              {PALETTE_LIST.map((p) => {
                const selected = activeHabit.palette === p.id;
                return (
                  <button
                    key={p.id}
                    type="button"
                    title={p.name}
                    onClick={() => onChangePalette(activeHabit.id, p.id)}
                    className={`flex h-6 w-6 items-center justify-center rounded-lg transition-all cursor-pointer ${
                      selected ? 'ring-2 ring-white/80 scale-105' : 'opacity-65 hover:opacity-100'
                    }`}
                    style={{ backgroundColor: p.accent }}
                  >
                    {selected && <Check className="h-3.5 w-3.5 text-slate-950 stroke-[3]" />}
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* Inline Create Habit Form */}
      {isAdding && (
        <form
          onSubmit={handleSubmit}
          className="mt-4 flex flex-col gap-3 rounded-xl border border-slate-800 bg-[#0b1120] p-3.5 sm:flex-row sm:items-center"
        >
          <input
            type="text"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            placeholder="Habit name (e.g. Read 20 Pages)"
            maxLength={40}
            autoFocus
            className="flex-1 rounded-lg border border-slate-700/80 bg-[#111827] px-3 py-2 text-sm text-slate-100 placeholder-slate-500 focus:border-slate-500 focus:outline-none"
          />

          <div className="flex items-center gap-2">
            <div className="flex items-center gap-1.5 rounded-lg border border-slate-800 bg-[#111827] px-2 py-1.5">
              {PALETTE_LIST.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  title={p.name}
                  onClick={() => setNewPalette(p.id)}
                  className={`h-5 w-5 rounded-md transition-transform cursor-pointer ${
                    newPalette === p.id ? 'ring-2 ring-white scale-110' : 'opacity-60 hover:opacity-100'
                  }`}
                  style={{ backgroundColor: p.accent }}
                />
              ))}
            </div>

            <button
              type="submit"
              className="rounded-lg bg-slate-100 px-3.5 py-2 text-xs font-semibold text-slate-950 hover:bg-white transition-colors cursor-pointer"
            >
              Add Habit
            </button>
            <button
              type="button"
              onClick={() => {
                setIsAdding(false);
                setNewName('');
              }}
              className="rounded-lg border border-slate-700 p-2 text-slate-400 hover:text-slate-200 transition-colors cursor-pointer"
              aria-label="Cancel"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </form>
      )}
    </section>
  );
}
