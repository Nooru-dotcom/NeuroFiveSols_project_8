# Ember & Oak — Roast Log Dashboard

A sales analytics dashboard for a fictional small-batch coffee roastery, built to satisfy the
"Dashboard with Data Visualization" task: a Node/Express backend that aggregates sales data
server-side, and a vanilla JS + Chart.js frontend with interactive date-range and category
filters.

## What's included

- **3 chart types**: a revenue-over-time line chart, a revenue-by-category donut chart, and a
  top-products horizontal bar chart — plus 4 stat cards (revenue, orders, avg. order value,
  units sold) with period-over-period delta.
- **Server-side aggregation**: `/server/data.js` generates a deterministic, seeded 400-day mock
  order dataset (so it looks the same on every restart); `/server/server.js` filters and
  aggregates it on request. The frontend never does its own math — it just renders what the API
  returns.
- **Interactive filters**: date-range presets (7D / 30D / 90D / YTD / All time), manual date
  pickers, and a category dropdown. Every filter change re-fetches all four endpoints and
  updates all three charts + the stat cards together.
- **Responsive layout**: 4-column stat grid → 2-column → 1-column; 2-column chart grid →
  1-column; chart heights and filter bar wrap for phone widths. Test by resizing the browser or
  opening dev tools' device toolbar.

## Project structure

```
roast-metrics/
├── package.json
├── server/
│   ├── server.js      # Express app + REST endpoints
│   └── data.js         # Seeded mock dataset + generator
└── public/
    ├── index.html       # Dashboard markup
    ├── style.css        # "Roast log" visual design (see design notes below)
    └── app.js           # Fetches API data, drives Chart.js, wires up filters
```

## Run it locally

```bash
npm install
npm start
```

Then open **http://localhost:3000**. The server serves both the API and the static frontend
from the same origin, so there's nothing else to configure.

## API reference

All endpoints accept optional query params `start` (YYYY-MM-DD), `end` (YYYY-MM-DD), and
`category` (exact category name, or omit/`all` for every category).

| Endpoint | Returns |
|---|---|
| `GET /api/meta` | List of category names + the full dataset's min/max date, used to power the filter UI |
| `GET /api/summary` | `{ revenue, orders, units, avgOrderValue, revenueChangePct }` for the filtered range, compared against the immediately preceding period of equal length |
| `GET /api/timeseries` | `[{ date, revenue }]` — daily revenue for the filtered range |
| `GET /api/category-breakdown` | `[{ category, revenue }]` — always all categories, respects date range only (so the donut chart still makes sense if you're also filtering the other charts by one category) |
| `GET /api/top-products` | `[{ product, category, revenue, units }]` — top 8 by revenue for the filtered range |

## Design notes

The visual direction is a "roast batch log" — deep roast-brown background, a sage-green
"unroasted bean" accent instead of a default warm/terracotta palette, a serif display face
(Fraunces) for numbers and headings, and a monospace face (IBM Plex Mono) for filters and data
labels to read like ticket/label print. Stat cards carry a small dashed "LOT 0#" tag as the
one recurring signature motif.

## Deploying it (so you have a live URL to submit)

Pick whichever you're most comfortable with — this is a plain Node/Express app with no database,
so it deploys almost anywhere that runs Node:

1. **Render / Railway / Fly.io** (easiest): push this folder to a GitHub repo, connect the repo,
   set the start command to `npm start`, and the port to `process.env.PORT` (already wired up).
2. **Vercel**: works as a Node server via their Node runtime, or adapt `server.js` into a
   serverless function if you prefer.
3. **GitHub Pages**: won't work alone since it can't run the Express backend — you'd need to
   deploy the backend separately (option 1) and point the frontend at it, or just submit the
   GitHub repo URL itself since the task accepts a GitHub link.

## For your submission

1. Push this folder to a GitHub repo (or deploy it live) and grab the URL.
2. Record a short screen capture: show the stat cards / charts on load, then click through the
   date presets (7D → 30D → YTD) and switch the category dropdown, showing all three charts and
   the stat cards updating live. Resize the window (or use device toolbar) once to show the
   responsive behavior.
3. Post the video to LinkedIn, then paste your GitHub/live URL into the task's submission field.
