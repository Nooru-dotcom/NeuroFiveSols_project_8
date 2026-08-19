// ---------------------------------------------------------------------------
// Mock sales data generator — Ember & Oak Roasting Co.
// Deterministic (seeded) so the dashboard shows consistent numbers on every
// server restart. In a real deployment, replace `buildDataset()` with a
// query against your actual orders table / warehouse.
// ---------------------------------------------------------------------------

// Small seeded PRNG (mulberry32) so the "random" data is reproducible.
function mulberry32(seed) {
  return function () {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rand = mulberry32(20260820);

const CATEGORIES = [
  {
    name: 'Whole Bean',
    basePrice: 18,
    weekdayWeight: [1.0, 0.95, 0.95, 1.0, 1.1, 1.35, 1.25], // Sun..Sat
    products: ['Ethiopia Yirgacheffe', 'Colombia Huila', 'Sumatra Mandheling', 'House Blend Dark Roast'],
  },
  {
    name: 'Ground Coffee',
    basePrice: 15,
    weekdayWeight: [1.05, 1.1, 1.05, 1.0, 1.0, 1.15, 1.1],
    products: ['Breakfast Blend', 'Decaf House', 'Espresso Grind'],
  },
  {
    name: 'Cold Brew Concentrate',
    basePrice: 13,
    weekdayWeight: [1.2, 0.85, 0.85, 0.9, 1.0, 1.3, 1.4],
    products: ['Original Cold Brew', 'Vanilla Oat Cold Brew'],
  },
  {
    name: 'Subscriptions',
    basePrice: 32,
    weekdayWeight: [0.9, 1.15, 1.1, 1.0, 0.95, 0.9, 0.85],
    products: ['Monthly Discovery Box', 'Bi-Weekly Single Origin'],
  },
  {
    name: 'Merch & Gear',
    basePrice: 24,
    weekdayWeight: [1.0, 0.8, 0.8, 0.85, 0.95, 1.3, 1.3],
    products: ['Ceramic Pour-Over', 'Roastery Mug', 'Canvas Tote'],
  },
];

const DAYS = 400; // ~13 months of history

function seasonalMultiplier(date) {
  // Coffee sales tick up in cooler months (Oct-Feb) for a northern-hemisphere
  // roastery, and cold brew (handled separately) rises in summer.
  const month = date.getMonth(); // 0=Jan
  const coolSeason = [9, 10, 11, 0, 1].includes(month);
  return coolSeason ? 1.18 : 1.0;
}

function buildDataset() {
  const rows = [];
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  for (let i = DAYS - 1; i >= 0; i--) {
    const date = new Date(today);
    date.setDate(date.getDate() - i);
    const dow = date.getDay(); // 0 = Sunday
    const iso = date.toISOString().slice(0, 10);

    // Slow overall growth trend across the window + occasional promo spikes
    const dayIndex = DAYS - 1 - i;
    const growth = 1 + (dayIndex / DAYS) * 0.35;
    const isPromo = rand() < 0.035; // ~3.5% of days have a site-wide promo
    const promoBoost = isPromo ? 1.6 + rand() * 0.5 : 1.0;

    for (const cat of CATEGORIES) {
      const catSeasonal = cat.name === 'Cold Brew Concentrate'
        ? (([5, 6, 7].includes(date.getMonth())) ? 1.5 : 0.85) // summer boost
        : seasonalMultiplier(date);

      const baseUnits = 6 + rand() * 10;
      const dayFactor = cat.weekdayWeight[dow];
      const noise = 0.75 + rand() * 0.5;

      const totalUnitsForCat = Math.max(
        0,
        Math.round(baseUnits * dayFactor * catSeasonal * growth * promoBoost * noise)
      );

      // Distribute units across this category's products with a bit of
      // randomness so top-products vary meaningfully.
      let remaining = totalUnitsForCat;
      cat.products.forEach((product, idx) => {
        const isLast = idx === cat.products.length - 1;
        const share = isLast ? remaining : Math.round(totalUnitsForCat * (0.15 + rand() * 0.35));
        const units = isLast ? remaining : Math.min(remaining, share);
        remaining -= units;
        if (units <= 0) return;
        const priceJitter = 0.9 + rand() * 0.25;
        const unitPrice = +(cat.basePrice * priceJitter).toFixed(2);
        rows.push({
          date: iso,
          category: cat.name,
          product,
          units,
          revenue: +(units * unitPrice).toFixed(2),
        });
      });
    }
  }
  return rows;
}

const DATASET = buildDataset();
const CATEGORY_NAMES = CATEGORIES.map((c) => c.name);

module.exports = { DATASET, CATEGORY_NAMES };
