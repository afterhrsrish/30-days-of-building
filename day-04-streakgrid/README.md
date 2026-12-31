# StreakGrid — 2027 Consistency & Habit Heatmap

**Day 4** of [30 Days of Building](../README.md).  
A sleek, dark-mode **2027 Consistency & Habit Heatmap** built with React, Vite, and Tailwind CSS. Track daily habits across all 365 days of 2027, inspect live streak analytics, and export shareable high-resolution PNG summary cards — 100% locally in your browser.

---

## Features

- **Live 2027 Year Progress Header** — Real-time date, clock, days remaining in 2027, and live percentage progress bar.
- **Multi-Habit Switcher** — Create, switch between, and delete habits (e.g. *30 Days of Building*, *Daily Coding*, *Workout*) with selectable accent palettes (**Emerald**, **Cyan**, **Violet**, **Amber**).
- **Interactive 365-Day Heatmap** — GitHub-style 52-week grid for 2027 with month labels, hover tooltips, a **Check In Today** hero button, and click-to-cycle intensity (`0`–`4`).
- **Live Analytics Row** — Auto-calculates **Current Streak**, **Longest Streak**, **Total Active Days**, and **Consistency %**.
- **1-Click Demo & Reset** — Instantly preview a realistic full-year streak with **Load Demo Streak** or clear with **Reset**.
- **Export Shareable PNG Card** — Generates a crisp, 2x Retina dark-mode PNG summary card via the native HTML5 Canvas API (100% offline, zero CORS issues).
- **100% Local Persistence + JSON Backup** — Automatically saves everything in `localStorage` with one-click JSON Export and Import.

---

## Run Locally

```bash
cd day-04-streakgrid
npm install
npm run dev
```

Open the local URL printed by Vite (usually `http://localhost:5173`).

To create a production build:

```bash
npm run build
```

---

## Deploy to Vercel

StreakGrid is a static React + Vite app with `vercel.json` pre-configured:

1. Push this repository to GitHub.
2. Go to [vercel.com](https://vercel.com) → **Add New Project** → import your repository.
3. Set **Root Directory** to `day-04-streakgrid`.
4. Keep the default Vite settings (`npm run build`, output directory `dist`) and click **Deploy**.
