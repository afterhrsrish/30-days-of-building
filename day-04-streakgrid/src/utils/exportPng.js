import { GRID_2027 } from './calendar2027';
import { PALETTES } from './palettes';

function roundRectPath(ctx, x, y, width, height, radius) {
  const r = Math.min(radius, width / 2, height / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + width, y, x + width, y + height, r);
  ctx.arcTo(x + width, y + height, x, y + height, r);
  ctx.arcTo(x, y + height, x, y, r);
  ctx.arcTo(x, y, x + width, y, r);
  ctx.closePath();
}

/**
 * Renders a high-resolution (2x Retina) 1200x630 dark-mode PNG summary card
 * using the native HTML5 Canvas API and triggers a download.
 */
export function exportHabitCardPng(habit, stats) {
  const width = 1200;
  const height = 630;
  const scale = 2;

  const canvas = document.createElement('canvas');
  canvas.width = width * scale;
  canvas.height = height * scale;

  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  ctx.scale(scale, scale);

  const palette = PALETTES[habit.palette] || PALETTES.emerald;

  // 1. Blue-hour background
  ctx.fillStyle = '#090d16';
  ctx.fillRect(0, 0, width, height);

  // Subtle top-right accent glow
  const glow = ctx.createRadialGradient(width - 140, 90, 20, width - 140, 90, 420);
  glow.addColorStop(0, `${palette.accent}24`);
  glow.addColorStop(1, 'rgba(9, 13, 22, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, width, height);

  // 2. Main card container
  const pad = 40;
  roundRectPath(ctx, pad, pad, width - pad * 2, height - pad * 2, 24);
  ctx.fillStyle = '#111827';
  ctx.fill();
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = '#1e293b';
  ctx.stroke();

  // 3. Header row
  const innerX = pad + 44;
  const innerRight = width - pad - 44;

  // Brand dot + label
  ctx.beginPath();
  ctx.arc(innerX + 8, pad + 56, 7, 0, Math.PI * 2);
  ctx.fillStyle = palette.accentBright;
  ctx.fill();

  ctx.fillStyle = '#94a3b8';
  ctx.font = '600 14px "JetBrains Mono", ui-monospace, monospace';
  ctx.fillText('STREAKGRID · 2027 CONSISTENCY', innerX + 26, pad + 61);

  // 2027 pill badge on top right
  const badgeW = 84;
  const badgeH = 32;
  roundRectPath(ctx, innerRight - badgeW, pad + 40, badgeW, badgeH, 999);
  ctx.fillStyle = `${palette.accent}1f`;
  ctx.fill();
  ctx.strokeStyle = `${palette.accent}55`;
  ctx.lineWidth = 1;
  ctx.stroke();

  ctx.fillStyle = palette.accentBright;
  ctx.font = '700 14px "JetBrains Mono", ui-monospace, monospace';
  ctx.textAlign = 'center';
  ctx.fillText('2027', innerRight - badgeW / 2, pad + 61);
  ctx.textAlign = 'left';

  // Habit title
  ctx.fillStyle = '#f8fafc';
  ctx.font = '700 36px "Inter", -apple-system, BlinkMacSystemFont, sans-serif';
  const maxTitleWidth = innerRight - innerX - 110;
  let title = habit.name || 'Untitled Habit';
  while (ctx.measureText(title).width > maxTitleWidth && title.length > 3) {
    title = title.slice(0, -4) + '...';
  }
  ctx.fillText(title, innerX, pad + 114);

  // 4. Heatmap container
  const mapBoxX = innerX;
  const mapBoxY = pad + 146;
  const mapBoxW = innerRight - innerX;
  const mapBoxH = 224;

  roundRectPath(ctx, mapBoxX, mapBoxY, mapBoxW, mapBoxH, 16);
  ctx.fillStyle = '#0b1120';
  ctx.fill();
  ctx.strokeStyle = '#1e293b';
  ctx.lineWidth = 1;
  ctx.stroke();

  // Draw month labels & 53x7 cells
  const weeks = GRID_2027.weeks;
  const numWeeks = weeks.length;
  const gridPadX = 24;
  const gridPadTop = 44;
  const availableW = mapBoxW - gridPadX * 2;
  const gap = 4;
  const cellSize = Math.floor((availableW - gap * (numWeeks - 1)) / numWeeks);
  const gridWidth = numWeeks * cellSize + (numWeeks - 1) * gap;
  const startX = mapBoxX + Math.floor((mapBoxW - gridWidth) / 2);
  const startY = mapBoxY + gridPadTop;

  ctx.fillStyle = '#64748b';
  ctx.font = '500 11px "JetBrains Mono", ui-monospace, monospace';
  GRID_2027.monthLabels.forEach(({ weekIndex, label }) => {
    const lx = startX + weekIndex * (cellSize + gap);
    ctx.fillText(label, lx, mapBoxY + 28);
  });

  weeks.forEach((week, wIdx) => {
    week.forEach((day, dIdx) => {
      if (!day) return;
      const intensity = habit.entries?.[day.dateKey] || 0;
      const cx = startX + wIdx * (cellSize + gap);
      const cy = startY + dIdx * (cellSize + gap);

      roundRectPath(ctx, cx, cy, cellSize, cellSize, 3);
      ctx.fillStyle = palette.levels[intensity] || palette.levels[0];
      ctx.fill();
    });
  });

  // 5. Stats row
  const statY = mapBoxY + mapBoxH + 28;
  const statGap = 16;
  const statW = (mapBoxW - statGap * 3) / 4;
  const statH = 104;

  const statItems = [
    { label: 'CURRENT STREAK', value: `${stats.currentStreak}d` },
    { label: 'LONGEST STREAK', value: `${stats.longestStreak}d` },
    { label: 'ACTIVE DAYS', value: `${stats.totalActiveDays}` },
    { label: 'CONSISTENCY', value: `${stats.consistencyPct.toFixed(1)}%` },
  ];

  statItems.forEach((item, idx) => {
    const sx = innerX + idx * (statW + statGap);
    roundRectPath(ctx, sx, statY, statW, statH, 14);
    ctx.fillStyle = '#0b1120';
    ctx.fill();
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.fillStyle = '#64748b';
    ctx.font = '600 11px "JetBrains Mono", ui-monospace, monospace';
    ctx.fillText(item.label, sx + 20, statY + 34);

    ctx.fillStyle = idx === 0 ? palette.accentBright : '#f8fafc';
    ctx.font = '700 32px "JetBrains Mono", ui-monospace, monospace';
    ctx.fillText(item.value, sx + 20, statY + 78);
  });

  // 6. Footer
  ctx.fillStyle = '#475569';
  ctx.font = '500 12px "JetBrains Mono", ui-monospace, monospace';
  ctx.fillText('100% LOCAL · ZERO LOGIN · STREAKGRID.APP', innerX, height - pad - 20);

  const exportStamp = new Date().toISOString().slice(0, 10);
  ctx.textAlign = 'right';
  ctx.fillText(`EXPORTED ${exportStamp}`, innerRight, height - pad - 20);
  ctx.textAlign = 'left';

  // Trigger download
  const slug = (habit.name || 'habit')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '') || 'habit';

  const link = document.createElement('a');
  link.download = `streakgrid-2027-${slug}.png`;
  link.href = canvas.toDataURL('image/png');
  link.click();
}
