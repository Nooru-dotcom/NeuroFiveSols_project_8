const express = require('express');
const cors = require('cors');
const path = require('path');
const { DATASET, CATEGORY_NAMES } = require('./data');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.static(path.join(__dirname, '..', 'public')));

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function parseFilters(query) {
  const { start, end, category } = query;
  return {
    start: start || null,
    end: end || null,
    category: category && category !== 'all' ? category : null,
  };
}

function filterRows({ start, end, category }) {
  return DATASET.filter((row) => {
    if (start && row.date < start) return false;
    if (end && row.date > end) return false;
    if (category && row.category !== category) return false;
    return true;
  });
}

function datasetBounds() {
  const dates = DATASET.map((r) => r.date);
  return { min: dates.reduce((a, b) => (a < b ? a : b)), max: dates.reduce((a, b) => (a > b ? a : b)) };
}

function previousPeriod(start, end) {
  if (!start || !end) return { start: null, end: null };
  const s = new Date(start);
  const e = new Date(end);
  const spanMs = e - s;
  const prevEnd = new Date(s.getTime() - 24 * 3600 * 1000);
  const prevStart = new Date(prevEnd.getTime() - spanMs);
  return {
    start: prevStart.toISOString().slice(0, 10),
    end: prevEnd.toISOString().slice(0, 10),
  };
}

// ---------------------------------------------------------------------------
// Routes
// ---------------------------------------------------------------------------

app.get('/api/meta', (req, res) => {
  res.json({ categories: CATEGORY_NAMES, bounds: datasetBounds() });
});

app.get('/api/summary', (req, res) => {
  const filters = parseFilters(req.query);
  const rows = filterRows(filters);

  const revenue = rows.reduce((sum, r) => sum + r.revenue, 0);
  const units = rows.reduce((sum, r) => sum + r.units, 0);
  const orders = rows.length; // one "line" per order-ish for this mock dataset
  const avgOrderValue = orders ? revenue / orders : 0;

  // Compare against the immediately preceding period of equal length
  const { start: pStart, end: pEnd } = previousPeriod(filters.start, filters.end);
  const prevRows = filterRows({ start: pStart, end: pEnd, category: filters.category });
  const prevRevenue = prevRows.reduce((sum, r) => sum + r.revenue, 0);
  const revenueChangePct = prevRevenue > 0 ? ((revenue - prevRevenue) / prevRevenue) * 100 : null;

  res.json({
    revenue: +revenue.toFixed(2),
    units,
    orders,
    avgOrderValue: +avgOrderValue.toFixed(2),
    revenueChangePct: revenueChangePct === null ? null : +revenueChangePct.toFixed(1),
  });
});

app.get('/api/timeseries', (req, res) => {
  const filters = parseFilters(req.query);
  const rows = filterRows(filters);

  const byDate = new Map();
  for (const r of rows) {
    byDate.set(r.date, (byDate.get(r.date) || 0) + r.revenue);
  }
  const series = Array.from(byDate.entries())
    .sort(([a], [b]) => (a < b ? -1 : 1))
    .map(([date, revenue]) => ({ date, revenue: +revenue.toFixed(2) }));

  res.json(series);
});

app.get('/api/category-breakdown', (req, res) => {
  // Deliberately ignores the category filter (breakdown should show all
  // categories) but respects the date range so the pie updates with dates.
  const filters = parseFilters(req.query);
  const rows = filterRows({ start: filters.start, end: filters.end, category: null });

  const byCategory = new Map();
  for (const r of rows) {
    byCategory.set(r.category, (byCategory.get(r.category) || 0) + r.revenue);
  }
  const breakdown = CATEGORY_NAMES
    .map((name) => ({ category: name, revenue: +(byCategory.get(name) || 0).toFixed(2) }))
    .filter((c) => c.revenue > 0);

  res.json(breakdown);
});

app.get('/api/top-products', (req, res) => {
  const filters = parseFilters(req.query);
  const rows = filterRows(filters);

  const byProduct = new Map();
  for (const r of rows) {
    const key = r.product;
    const cur = byProduct.get(key) || { product: key, category: r.category, revenue: 0, units: 0 };
    cur.revenue += r.revenue;
    cur.units += r.units;
    byProduct.set(key, cur);
  }

  const top = Array.from(byProduct.values())
    .map((p) => ({ ...p, revenue: +p.revenue.toFixed(2) }))
    .sort((a, b) => b.revenue - a.revenue)
    .slice(0, 8);

  res.json(top);
});

app.listen(PORT, () => {
  console.log(`Ember & Oak dashboard server running at http://localhost:${PORT}`);
});
