const YEAR = 2027;
const MONTH_NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const FULL_MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];
const DAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export function formatDateKey(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function formatReadableDate(dateKey) {
  const [y, m, d] = dateKey.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  const dayName = DAY_NAMES[dt.getDay()];
  const monthName = MONTH_NAMES[m - 1];
  return `${dayName}, ${monthName} ${d}, ${y}`;
}

/**
 * Generates all 365 days of 2027 organized into GitHub-style week columns (Sun..Sat).
 * Returns { weeks, monthLabels, allDays }.
 */
export function build2027Grid() {
  const start = new Date(YEAR, 0, 1);
  const end = new Date(YEAR, 11, 31);
  const allDays = [];
  const weeks = [];
  const monthLabels = [];

  // Pad leading days before Jan 1, 2027 (Jan 1, 2027 is Friday -> index 5)
  let currentWeek = new Array(start.getDay()).fill(null);
  let lastLabeledMonth = -1;

  const cursor = new Date(start);
  while (cursor <= end) {
    const dateKey = formatDateKey(cursor);
    const month = cursor.getMonth();
    const dayOfMonth = cursor.getDate();

    const cell = {
      dateKey,
      month,
      dayOfMonth,
      dayOfWeek: cursor.getDay(),
      label: formatReadableDate(dateKey),
    };

    allDays.push(cell);
    currentWeek.push(cell);

    if (dayOfMonth === 1 && month !== lastLabeledMonth) {
      monthLabels.push({
        weekIndex: weeks.length,
        label: MONTH_NAMES[month],
      });
      lastLabeledMonth = month;
    }

    if (currentWeek.length === 7) {
      weeks.push(currentWeek);
      currentWeek = [];
    }

    cursor.setDate(cursor.getDate() + 1);
  }

  if (currentWeek.length > 0) {
    while (currentWeek.length < 7) {
      currentWeek.push(null);
    }
    weeks.push(currentWeek);
  }

  return { weeks, monthLabels, allDays };
}

export const GRID_2027 = build2027Grid();

/**
 * Computes live 2027 year progress metrics based on current local time.
 */
export function get2027Progress(now = new Date()) {
  const startOf2027 = new Date(2027, 0, 1, 0, 0, 0, 0);
  const startOf2028 = new Date(2028, 0, 1, 0, 0, 0, 0);
  const totalMs = startOf2028.getTime() - startOf2027.getTime();
  const elapsedMs = Math.max(0, Math.min(totalMs, now.getTime() - startOf2027.getTime()));
  const percentage = (elapsedMs / totalMs) * 100;

  const todayMidnight = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  let dayOfYear = 1;
  let daysRemaining = 364;
  let todayKey = '2027-01-01';

  if (now.getFullYear() === 2027) {
    dayOfYear = Math.floor((todayMidnight.getTime() - startOf2027.getTime()) / 86400000) + 1;
    daysRemaining = 365 - dayOfYear;
    todayKey = formatDateKey(now);
  } else if (now.getFullYear() > 2027) {
    dayOfYear = 365;
    daysRemaining = 0;
    todayKey = '2027-12-31';
  } else {
    dayOfYear = 0;
    daysRemaining = 365;
    todayKey = '2027-01-01';
  }

  const formattedDate = `${DAY_NAMES[now.getDay()].toUpperCase()} · ${FULL_MONTH_NAMES[now.getMonth()].toUpperCase()} ${String(now.getDate()).padStart(2, '0')}, ${now.getFullYear()}`;
  const formattedTime = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });

  return {
    percentage,
    dayOfYear,
    daysRemaining,
    todayKey,
    formattedDate,
    formattedTime,
    is2027: now.getFullYear() === 2027,
  };
}

/**
 * Computes streak & consistency analytics for a habit's entries map.
 */
export function calculateStats(entries = {}, todayKey = '2027-01-01', dayOfYear = 1) {
  const days = GRID_2027.allDays;
  let totalActiveDays = 0;
  let longestStreak = 0;
  let running = 0;

  for (const day of days) {
    const val = entries[day.dateKey] || 0;
    if (val > 0) {
      totalActiveDays += 1;
      running += 1;
      if (running > longestStreak) longestStreak = running;
    } else {
      running = 0;
    }
  }

  // Current streak: consecutive active days ending at todayKey,
  // or ending at yesterday if today isn't checked in yet.
  const todayIndex = days.findIndex((d) => d.dateKey === todayKey);
  let currentStreak = 0;
  if (todayIndex !== -1) {
    let idx = todayIndex;
    if (!(entries[days[idx].dateKey] > 0) && idx > 0 && entries[days[idx - 1].dateKey] > 0) {
      idx -= 1;
    }
    while (idx >= 0 && (entries[days[idx].dateKey] || 0) > 0) {
      currentStreak += 1;
      idx -= 1;
    }
  }

  const denominator = Math.max(1, dayOfYear || totalActiveDays || 1);
  // If demo data covers beyond today's date, scale consistency against total 365 days if active days > dayOfYear
  const effectiveDenominator = totalActiveDays > denominator ? 365 : denominator;
  const consistencyPct = Math.min(100, (totalActiveDays / effectiveDenominator) * 100);

  return {
    currentStreak,
    longestStreak,
    totalActiveDays,
    consistencyPct,
  };
}

/**
 * Generates a realistic 2027 demo streak pattern so visitors can immediately
 * preview a full 52-week heatmap.
 */
export function generateDemoEntries(seedOffset = 0) {
  const entries = {};
  const days = GRID_2027.allDays;

  days.forEach((day, index) => {
    // Deterministic pseudo-random wave for realistic clusters + rest days
    const wave = Math.sin((index + seedOffset * 17) * 0.19) + Math.cos((index + seedOffset * 7) * 0.07);
    const hash = ((index * 2654435761 + seedOffset * 97) >>> 0) % 100;

    // Keep the first ~21 days of January strong for an impressive start-of-year streak
    if (index < 21) {
      entries[day.dateKey] = ((index + seedOffset) % 3) + 2; // levels 2-4
      return;
    }

    if (wave > -0.45 && hash > 22) {
      const intensity = hash > 80 ? 4 : hash > 58 ? 3 : hash > 38 ? 2 : 1;
      entries[day.dateKey] = intensity;
    }
  });

  return entries;
}
