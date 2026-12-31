import React from 'react';
import { Flame, Trophy, CalendarCheck2, Activity } from 'lucide-react';

export default function AnalyticsRow({ stats, palette }) {
  const cards = [
    {
      label: 'Current Streak',
      value: `${stats.currentStreak}d`,
      sub: 'Consecutive days',
      icon: Flame,
      highlight: true,
    },
    {
      label: 'Longest Streak',
      value: `${stats.longestStreak}d`,
      sub: '2027 personal best',
      icon: Trophy,
      highlight: false,
    },
    {
      label: 'Total Active Days',
      value: `${stats.totalActiveDays}`,
      sub: 'Out of 365 days',
      icon: CalendarCheck2,
      highlight: false,
    },
    {
      label: 'Consistency',
      value: `${stats.consistencyPct.toFixed(1)}%`,
      sub: 'Active rate',
      icon: Activity,
      highlight: false,
    },
  ];

  return (
    <section className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
      {cards.map((card) => {
        const Icon = card.icon;
        return (
          <div
            key={card.label}
            className="rounded-2xl border border-slate-800/90 bg-[#111827] p-4 sm:p-5 transition-colors hover:border-slate-700/90"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-slate-400">{card.label}</span>
              <Icon
                className="h-4 w-4"
                style={{ color: card.highlight ? palette.accentBright : '#64748b' }}
              />
            </div>
            <div
              className="mt-2 font-mono text-2xl sm:text-3xl font-bold tracking-tight tabular-nums"
              style={{ color: card.highlight ? palette.accentBright : '#f8fafc' }}
            >
              {card.value}
            </div>
            <div className="mt-1 font-mono text-[11px] text-slate-500">{card.sub}</div>
          </div>
        );
      })}
    </section>
  );
}
