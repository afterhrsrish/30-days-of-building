export const PALETTES = {
  emerald: {
    id: 'emerald',
    name: 'Emerald',
    accent: '#10b981',
    accentBright: '#34d399',
    levels: ['#161f30', '#064e3b', '#047857', '#10b981', '#34d399'],
    ringClass: 'ring-emerald-500/40',
    badgeClass: 'bg-emerald-500/10 text-emerald-400 border-emerald-500/25',
    buttonClass: 'bg-emerald-500 hover:bg-emerald-400 text-slate-950',
    dotClass: 'bg-emerald-400',
  },
  cyan: {
    id: 'cyan',
    name: 'Cyan',
    accent: '#06b6d4',
    accentBright: '#22d3ee',
    levels: ['#161f30', '#164e63', '#0e7490', '#06b6d4', '#22d3ee'],
    ringClass: 'ring-cyan-500/40',
    badgeClass: 'bg-cyan-500/10 text-cyan-400 border-cyan-500/25',
    buttonClass: 'bg-cyan-500 hover:bg-cyan-400 text-slate-950',
    dotClass: 'bg-cyan-400',
  },
  violet: {
    id: 'violet',
    name: 'Violet',
    accent: '#8b5cf6',
    accentBright: '#a78bfa',
    levels: ['#161f30', '#4c1d95', '#6d28d9', '#8b5cf6', '#a78bfa'],
    ringClass: 'ring-violet-500/40',
    badgeClass: 'bg-violet-500/10 text-violet-400 border-violet-500/25',
    buttonClass: 'bg-violet-500 hover:bg-violet-400 text-slate-950',
    dotClass: 'bg-violet-400',
  },
  amber: {
    id: 'amber',
    name: 'Amber',
    accent: '#f59e0b',
    accentBright: '#fbbf24',
    levels: ['#161f30', '#78350f', '#b45309', '#f59e0b', '#fbbf24'],
    ringClass: 'ring-amber-500/40',
    badgeClass: 'bg-amber-500/10 text-amber-400 border-amber-500/25',
    buttonClass: 'bg-amber-500 hover:bg-amber-400 text-slate-950',
    dotClass: 'bg-amber-400',
  },
};

export const PALETTE_LIST = Object.values(PALETTES);

export const INTENSITY_LABELS = [
  'No activity',
  'Light (1)',
  'Steady (2)',
  'Strong (3)',
  'Peak (4)',
];

export const DEFAULT_HABITS = [
  {
    id: 'habit-building',
    name: '30 Days of Building',
    palette: 'emerald',
    entries: {},
    createdAt: '2027-01-01T00:00:00.000Z',
  },
  {
    id: 'habit-coding',
    name: 'Daily Coding',
    palette: 'cyan',
    entries: {},
    createdAt: '2027-01-01T00:00:00.000Z',
  },
  {
    id: 'habit-workout',
    name: 'Workout',
    palette: 'violet',
    entries: {},
    createdAt: '2027-01-01T00:00:00.000Z',
  },
];
