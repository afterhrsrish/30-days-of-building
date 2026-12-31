import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  Download,
  FileDown,
  FileUp,
  RotateCcw,
  Sparkles,
} from 'lucide-react';
import YearProgressHeader from './components/YearProgressHeader';
import HabitSwitcher from './components/HabitSwitcher';
import HeatmapGrid from './components/HeatmapGrid';
import AnalyticsRow from './components/AnalyticsRow';
import { DEFAULT_HABITS, PALETTES } from './utils/palettes';
import {
  calculateStats,
  generateDemoEntries,
  get2027Progress,
} from './utils/calendar2027';
import { exportHabitCardPng } from './utils/exportPng';

const STORAGE_KEY = 'streakgrid_2027_v1';

function loadInitialState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed.habits) && parsed.habits.length > 0) {
        return {
          habits: parsed.habits,
          activeHabitId: parsed.activeHabitId || parsed.habits[0].id,
        };
      }
    }
  } catch {
    // Fallback to defaults if storage is unavailable or corrupted
  }
  return {
    habits: DEFAULT_HABITS,
    activeHabitId: DEFAULT_HABITS[0].id,
  };
}

export default function App() {
  const [state, setState] = useState(loadInitialState);
  const [now, setNow] = useState(() => new Date());
  const [toast, setToast] = useState(null);
  const fileInputRef = useRef(null);
  const toastTimerRef = useRef(null);

  // Live 1-second clock for 2027 Year Progress
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  // Persist to localStorage on every change
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore storage quota errors
    }
  }, [state]);

  const showToast = (message) => {
    setToast(message);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setToast(null), 2800);
  };

  const progress = useMemo(() => get2027Progress(now), [now]);

  const activeHabit = useMemo(
    () => state.habits.find((h) => h.id === state.activeHabitId) || state.habits[0],
    [state]
  );

  const palette = PALETTES[activeHabit?.palette] || PALETTES.emerald;

  const stats = useMemo(
    () => calculateStats(activeHabit?.entries || {}, progress.todayKey, progress.dayOfYear),
    [activeHabit, progress.todayKey, progress.dayOfYear]
  );

  const todayIntensity = activeHabit?.entries?.[progress.todayKey] || 0;

  const updateActiveHabitEntries = (updater) => {
    setState((prev) => ({
      ...prev,
      habits: prev.habits.map((h) =>
        h.id === activeHabit.id ? { ...h, entries: updater(h.entries || {}) } : h
      ),
    }));
  };

  const handleCheckInToday = () => {
    updateActiveHabitEntries((entries) => {
      const current = entries[progress.todayKey] || 0;
      const next = current === 0 ? 4 : current;
      if (current > 0) {
        const copy = { ...entries };
        delete copy[progress.todayKey];
        showToast(`Cleared check-in for ${progress.todayKey}`);
        return copy;
      }
      showToast(`Checked in for ${progress.todayKey}!`);
      return { ...entries, [progress.todayKey]: next };
    });
  };

  const handleCycleDay = (dateKey) => {
    updateActiveHabitEntries((entries) => {
      const current = entries[dateKey] || 0;
      const next = (current + 1) % 5;
      const copy = { ...entries };
      if (next === 0) {
        delete copy[dateKey];
      } else {
        copy[dateKey] = next;
      }
      return copy;
    });
  };

  const handleSelectHabit = (id) => {
    setState((prev) => ({ ...prev, activeHabitId: id }));
  };

  const handleCreateHabit = (name, paletteId) => {
    const newHabit = {
      id: `habit-${Date.now()}`,
      name,
      palette: paletteId,
      entries: {},
      createdAt: new Date().toISOString(),
    };
    setState((prev) => ({
      habits: [...prev.habits, newHabit],
      activeHabitId: newHabit.id,
    }));
    showToast(`Created "${name}"`);
  };

  const handleDeleteHabit = (id) => {
    setState((prev) => {
      if (prev.habits.length <= 1) return prev;
      const remaining = prev.habits.filter((h) => h.id !== id);
      const nextActive = prev.activeHabitId === id ? remaining[0].id : prev.activeHabitId;
      return { habits: remaining, activeHabitId: nextActive };
    });
    showToast('Habit deleted');
  };

  const handleChangePalette = (habitId, paletteId) => {
    setState((prev) => ({
      ...prev,
      habits: prev.habits.map((h) => (h.id === habitId ? { ...h, palette: paletteId } : h)),
    }));
  };

  const handleLoadDemo = () => {
    const seed = state.habits.findIndex((h) => h.id === activeHabit.id) + 1;
    const demoEntries = generateDemoEntries(seed);
    updateActiveHabitEntries(() => demoEntries);
    showToast(`Loaded 2027 demo streak for "${activeHabit.name}"`);
  };

  const handleResetHabit = () => {
    updateActiveHabitEntries(() => ({}));
    showToast(`Reset check-ins for "${activeHabit.name}"`);
  };

  const handleExportPng = () => {
    exportHabitCardPng(activeHabit, stats);
    showToast('Downloaded PNG summary card');
  };

  const handleExportJson = () => {
    const payload = {
      version: 1,
      exportedAt: new Date().toISOString(),
      ...state,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `streakgrid-2027-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('Exported JSON backup');
  };

  const handleImportJson = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const parsed = JSON.parse(event.target.result);
        if (!Array.isArray(parsed.habits) || parsed.habits.length === 0) {
          showToast('Invalid backup file format');
          return;
        }
        setState({
          habits: parsed.habits,
          activeHabitId: parsed.activeHabitId || parsed.habits[0].id,
        });
        showToast(`Restored ${parsed.habits.length} habit(s) from backup`);
      } catch {
        showToast('Could not parse JSON backup');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  return (
    <div className="min-h-screen bg-[#090d16] text-slate-100">
      <div className="mx-auto flex max-w-6xl flex-col gap-5 px-4 py-6 sm:px-6 sm:py-8">
        {/* Live 2027 Year Progress Header */}
        <YearProgressHeader progress={progress} palette={palette} />

        {/* Multi-Habit Switcher */}
        <HabitSwitcher
          habits={state.habits}
          activeHabitId={activeHabit.id}
          onSelectHabit={handleSelectHabit}
          onCreateHabit={handleCreateHabit}
          onDeleteHabit={handleDeleteHabit}
          onChangePalette={handleChangePalette}
        />

        {/* Hero Action Bar: Check In Today + Demo / Reset / Export PNG */}
        <section className="flex flex-col gap-3 rounded-2xl border border-slate-800/90 bg-[#111827] p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={handleCheckInToday}
              className={`flex items-center gap-2.5 rounded-xl px-5 py-3 text-sm font-semibold transition-all cursor-pointer shadow-lg ${
                todayIntensity > 0
                  ? 'border border-slate-700 bg-slate-800/90 text-slate-100 hover:bg-slate-800'
                  : `${palette.buttonClass}`
              }`}
              style={
                todayIntensity === 0
                  ? { boxShadow: `0 6px 24px -6px ${palette.accent}70` }
                  : undefined
              }
            >
              <CheckCircle2
                className="h-4.5 w-4.5"
                style={todayIntensity > 0 ? { color: palette.accentBright } : undefined}
              />
              <span>
                {todayIntensity > 0 ? 'Checked In Today' : 'Check In Today'}
              </span>
            </button>

            <div className="hidden sm:block text-xs text-slate-400">
              <div className="font-medium text-slate-200">{activeHabit.name}</div>
              <div className="font-mono text-[11px] text-slate-500">
                Today: {progress.todayKey}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleLoadDemo}
              className="flex items-center gap-1.5 rounded-xl border border-slate-700/80 bg-[#0b1120] px-3.5 py-2 text-xs font-medium text-slate-200 hover:border-slate-600 hover:bg-slate-800/70 transition-colors cursor-pointer"
            >
              <Sparkles className="h-3.5 w-3.5" style={{ color: palette.accentBright }} />
              <span>Load Demo Streak</span>
            </button>

            <button
              type="button"
              onClick={handleResetHabit}
              className="flex items-center gap-1.5 rounded-xl border border-slate-800 bg-[#0b1120] px-3.5 py-2 text-xs font-medium text-slate-400 hover:border-slate-700 hover:text-slate-200 transition-colors cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Reset</span>
            </button>

            <button
              type="button"
              onClick={handleExportPng}
              className="flex items-center gap-1.5 rounded-xl border border-slate-700/80 bg-[#0b1120] px-3.5 py-2 text-xs font-medium text-slate-200 hover:border-slate-600 hover:bg-slate-800/70 transition-colors cursor-pointer"
            >
              <Download className="h-3.5 w-3.5" style={{ color: palette.accentBright }} />
              <span>Export PNG Card</span>
            </button>
          </div>
        </section>

        {/* Live Analytics Row */}
        <AnalyticsRow stats={stats} palette={palette} />

        {/* Interactive 365-Day Heatmap */}
        <HeatmapGrid
          entries={activeHabit.entries}
          palette={palette}
          todayKey={progress.todayKey}
          onCycleDay={handleCycleDay}
        />

        {/* Footer: Local Persistence & JSON Backup */}
        <footer className="flex flex-col gap-3 rounded-2xl border border-slate-800/70 bg-[#111827]/70 px-5 py-4 text-xs text-slate-400 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2">
            <span className="inline-block h-2 w-2 rounded-full bg-emerald-400/80" />
            <span>
              100% local persistence via <code className="font-mono text-slate-300">localStorage</code> — zero login required
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleExportJson}
              className="flex items-center gap-1.5 rounded-lg border border-slate-800 bg-[#0b1120] px-3 py-1.5 font-medium text-slate-300 hover:border-slate-700 hover:text-white transition-colors cursor-pointer"
            >
              <FileDown className="h-3.5 w-3.5" />
              <span>Export JSON</span>
            </button>

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="flex items-center gap-1.5 rounded-lg border border-slate-800 bg-[#0b1120] px-3 py-1.5 font-medium text-slate-300 hover:border-slate-700 hover:text-white transition-colors cursor-pointer"
            >
              <FileUp className="h-3.5 w-3.5" />
              <span>Import JSON</span>
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="application/json"
              onChange={handleImportJson}
              className="hidden"
            />
          </div>
        </footer>
      </div>

      {/* Subtle Toast Feedback */}
      {toast && (
        <div className="fixed bottom-5 right-5 z-50 rounded-xl border border-slate-700 bg-[#111827]/95 px-4 py-2.5 font-mono text-xs text-slate-100 shadow-2xl backdrop-blur-md">
          {toast}
        </div>
      )}
    </div>
  );
}
