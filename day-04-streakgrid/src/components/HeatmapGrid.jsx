import React, { useState } from 'react';
import { GRID_2027 } from '../utils/calendar2027';
import { INTENSITY_LABELS } from '../utils/palettes';

const WEEKDAY_LABELS = [
  { row: 1, label: 'Mon' },
  { row: 3, label: 'Wed' },
  { row: 5, label: 'Fri' },
];

export default function HeatmapGrid({ entries, palette, todayKey, onCycleDay }) {
  const [hovered, setHovered] = useState(null);

  const { weeks, monthLabels } = GRID_2027;

  return (
    <section className="rounded-2xl border border-slate-800/90 bg-[#111827] p-5 sm:p-6">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-slate-100">
            2027 Activity Heatmap
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Click any day to cycle intensity (0–4)
          </p>
        </div>

        {/* Interactive Hover Readout / Legend */}
        <div className="flex items-center gap-4">
          {hovered ? (
            <div className="hidden sm:flex items-center gap-2 rounded-lg border border-slate-800 bg-[#0b1120] px-3 py-1.5 font-mono text-xs">
              <span className="text-slate-300">{hovered.label}</span>
              <span className="text-slate-600">·</span>
              <span style={{ color: hovered.intensity > 0 ? palette.accentBright : '#94a3b8' }}>
                {INTENSITY_LABELS[hovered.intensity]}
              </span>
            </div>
          ) : null}

          <div className="flex items-center gap-1.5 text-xs text-slate-400">
            <span>Less</span>
            {palette.levels.map((color, idx) => (
              <span
                key={idx}
                className="h-3 w-3 rounded-[3px] border border-white/5"
                style={{ backgroundColor: color }}
                title={INTENSITY_LABELS[idx]}
              />
            ))}
            <span>More</span>
          </div>
        </div>
      </div>

      {/* Scrollable Heatmap Wrapper */}
      <div className="heatmap-scroll overflow-x-auto pb-2">
        <div className="inline-block min-w-full">
          <div className="relative flex flex-col gap-1.5">
            {/* Month Labels */}
            <div className="relative ml-9 h-4 text-[11px] font-mono text-slate-400">
              {monthLabels.map((m) => (
                <span
                  key={m.label}
                  className="absolute top-0"
                  style={{ left: `${m.weekIndex * 16}px` }}
                >
                  {m.label}
                </span>
              ))}
            </div>

            {/* Grid Body */}
            <div className="flex items-start gap-2">
              {/* Day-of-week Labels */}
              <div className="relative w-7 shrink-0 h-[108px] font-mono text-[10px] text-slate-500">
                {WEEKDAY_LABELS.map((d) => (
                  <span
                    key={d.label}
                    className="absolute left-0 leading-none"
                    style={{ top: `${d.row * 16 + 2}px` }}
                  >
                    {d.label}
                  </span>
                ))}
              </div>

              {/* 53 Week Columns */}
              <div className="flex gap-[3px]">
                {weeks.map((week, wIdx) => (
                  <div key={wIdx} className="flex flex-col gap-[3px]">
                    {week.map((day, dIdx) => {
                      if (!day) {
                        return <div key={`empty-${wIdx}-${dIdx}`} className="h-[13px] w-[13px]" />;
                      }

                      const intensity = entries?.[day.dateKey] || 0;
                      const isToday = day.dateKey === todayKey;
                      const bgColor = palette.levels[intensity] || palette.levels[0];

                      return (
                        <button
                          key={day.dateKey}
                          type="button"
                          onClick={() => onCycleDay(day.dateKey)}
                          onMouseEnter={() => setHovered({ ...day, intensity })}
                          onMouseLeave={() => setHovered(null)}
                          onFocus={() => setHovered({ ...day, intensity })}
                          onBlur={() => setHovered(null)}
                          aria-label={`${day.label}: ${INTENSITY_LABELS[intensity]}`}
                          className={`h-[13px] w-[13px] rounded-[3px] transition-transform duration-100 hover:scale-125 hover:z-10 focus:outline-none cursor-pointer ${
                            isToday ? 'ring-1 ring-white/90 ring-offset-1 ring-offset-[#111827]' : ''
                          }`}
                          style={{ backgroundColor: bgColor }}
                        />
                      );
                    })}
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Mobile Tooltip Readout */}
      <div className="mt-2 flex sm:hidden items-center justify-between rounded-lg border border-slate-800/80 bg-[#0b1120] px-3 py-1.5 font-mono text-xs min-h-[32px]">
        {hovered ? (
          <>
            <span className="text-slate-300">{hovered.label}</span>
            <span style={{ color: hovered.intensity > 0 ? palette.accentBright : '#94a3b8' }}>
              {INTENSITY_LABELS[hovered.intensity]}
            </span>
          </>
        ) : (
          <span className="text-slate-500">Tap any square to log or cycle intensity</span>
        )}
      </div>
    </section>
  );
}
