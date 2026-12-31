import React from 'react';
import { Calendar, Clock } from 'lucide-react';

export default function YearProgressHeader({ progress, palette }) {
  return (
    <header className="rounded-2xl border border-slate-800/90 bg-[#111827] p-5 sm:p-6 shadow-xl shadow-black/25">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2.5">
            <span
              className="inline-block h-2.5 w-2.5 rounded-full"
              style={{ backgroundColor: palette.accentBright, boxShadow: `0 0 12px ${palette.accent}` }}
            />
            <h1 className="text-xl sm:text-2xl font-semibold tracking-tight text-slate-50">
              StreakGrid
            </h1>
            <span className="rounded-full border border-slate-700/80 bg-slate-800/60 px-2.5 py-0.5 font-mono text-xs font-medium text-slate-300">
              2027
            </span>
          </div>
          <p className="mt-1 text-sm text-slate-400">
            Minimalist 365-day consistency &amp; habit heatmap
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 sm:justify-end">
          <div className="flex items-center gap-2 rounded-xl border border-slate-800 bg-[#0b1120] px-3 py-2">
            <Calendar className="h-3.5 w-3.5 text-slate-400" />
            <span className="font-mono text-xs font-medium text-slate-200">
              {progress.formattedDate}
            </span>
          </div>
          <div className="flex items-center gap-2 rounded-xl border border-slate-800 bg-[#0b1120] px-3 py-2">
            <Clock className="h-3.5 w-3.5 text-slate-400" />
            <span className="font-mono text-xs font-medium text-slate-300 tabular-nums">
              {progress.formattedTime}
            </span>
          </div>
        </div>
      </div>

      {/* Live 2027 Progress Bar */}
      <div className="mt-5 rounded-xl border border-slate-800/80 bg-[#0b1120] p-3.5 sm:p-4">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2">
            <span className="uppercase tracking-wider text-slate-400 font-medium">
              2027 Year Progress
            </span>
            <span className="text-slate-600">•</span>
            <span className="font-mono text-slate-300">
              Day {progress.dayOfYear} of 365
            </span>
          </div>
          <div className="flex items-center gap-3 font-mono">
            <span className="text-slate-400">
              <span className="text-slate-200 font-semibold">{progress.daysRemaining}</span> days left
            </span>
            <span
              className="font-semibold tabular-nums"
              style={{ color: palette.accentBright }}
            >
              {progress.percentage.toFixed(4)}%
            </span>
          </div>
        </div>

        <div className="mt-2.5 h-2 w-full overflow-hidden rounded-full bg-slate-800/90">
          <div
            className="h-full rounded-full transition-all duration-500 ease-out"
            style={{
              width: `${Math.max(0.5, progress.percentage)}%`,
              backgroundColor: palette.accentBright,
              boxShadow: `0 0 10px ${palette.accent}80`,
            }}
          />
        </div>
      </div>
    </header>
  );
}
