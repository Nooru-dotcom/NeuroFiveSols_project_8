(() => {
  const API = ''; // same-origin

  const CATEGORY_COLORS = {
    'Whole Bean': '#8FB996',
    'Ground Coffee': '#D8A24A',
    'Cold Brew Concentrate': '#7C97A8',
    'Subscriptions': '#C1785A',
    'Merch & Gear': '#9A7BA0',
  };
  const FALLBACK_COLORS = ['#8FB996', '#D8A24A', '#7C97A8', '#C1785A', '#9A7BA0', '#B7A16A'];

  const state = {
    bounds: { min: null, max: null },
    start: null,
    end: null,
    category: 'all',
    activePreset: 'all',
  };

  let revenueChart, categoryChart, productsChart;

  const $ = (id) => document.getElementById(id);

  const fmtMoney = (n) =>
    '$' + Number(n).toLocaleString('en-US', { minimumFractionDigits: 0, maximumFractionDigits: 0 });
  const fmtMoney2 = (n) =>
    '$' + Number(n).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const fmtInt = (n) => Number(n).toLocaleString('en-US');
  const fmtDateLabel = (iso) => {
    const d = new Date(iso + 'T00:00:00');
    return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  };

  async function fetchJSON(path, params) {
    const url = new URL(path, window.location.origin);
    Object.entries(params).forEach(([k, v]) => {
      if (v !== null && v !== undefined && v !== '') url.searchParams.set(k, v);
    });
    const res = await fetch(url.toString());
    if (!res.ok) throw new Error(`Request failed: ${path}`);
    return res.json();
  }

  function currentFilterParams() {
    return { start: state.start, end: state.end, category: state.category };
  }

  // -------------------------------------------------------------------
  // Init
  // -------------------------------------------------------------------

  async function init() {
    const meta = await fetchJSON('/api/meta', {});
    state.bounds = meta.bounds;

    const select = $('categorySelect');
    meta.categories.forEach((c) => {
      const opt = document.createElement('option');
      opt.value = c;
      opt.textContent = c;
      select.appendChild(opt);
    });

    $('asOf').textContent = `Data through ${fmtDateLabel(meta.bounds.max)}`;
    $('startDate').min = meta.bounds.min;
    $('startDate').max = meta.bounds.max;
    $('endDate').min = meta.bounds.min;
    $('endDate').max = meta.bounds.max;

    applyPreset('all', { skipInputSync: false });

    document.querySelectorAll('.preset').forEach((btn) => {
      btn.addEventListener('click', () => applyPreset(btn.dataset.range));
    });

    $('startDate').addEventListener('change', onManualDateChange);
    $('endDate').addEventListener('change', onManualDateChange);
    select.addEventListener('change', () => {
      state.category = select.value;
      refresh();
    });

    initCharts();
    await refresh();
  }

  function onManualDateChange() {
    const s = $('startDate').value;
    const e = $('endDate').value;
    if (!s || !e) return;
    state.start = s;
    state.end = e;
    state.activePreset = null;
    setActivePresetButton(null);
    refresh();
  }

  function setActivePresetButton(range) {
    document.querySelectorAll('.preset').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.range === range);
    });
  }

  function applyPreset(range) {
    const max = state.bounds.max;
    let start;
    const end = max;

    if (range === 'all') {
      start = state.bounds.min;
    } else if (range === 'ytd') {
      const year = max.slice(0, 4);
      start = `${year}-01-01`;
      if (start < state.bounds.min) start = state.bounds.min;
    } else {
      const days = parseInt(range, 10);
      const d = new Date(max + 'T00:00:00');
      d.setDate(d.getDate() - (days - 1));
      start = d.toISOString().slice(0, 10);
      if (start < state.bounds.min) start = state.bounds.min;
    }

    state.start = start;
    state.end = end;
    state.activePreset = range;
    $('startDate').value = start;
    $('endDate').value = end;
    setActivePresetButton(range);
    refresh();
  }

  // -------------------------------------------------------------------
  // Chart setup
  // -------------------------------------------------------------------

  function chartDefaults() {
    Chart.defaults.font.family = "'Work Sans', sans-serif";
    Chart.defaults.color = '#A6957D';
  }

  function initCharts() {
    chartDefaults();

    const revCtx = $('revenueChart').getContext('2d');
    const gradient = revCtx.createLinearGradient(0, 0, 0, 260);
    gradient.addColorStop(0, 'rgba(143, 185, 150, 0.35)');
    gradient.addColorStop(1, 'rgba(143, 185, 150, 0.02)');

    revenueChart = new Chart(revCtx, {
      type: 'line',
      data: {
        labels: [],
        datasets: [{
          label: 'Revenue',
          data: [],
          borderColor: '#8FB996',
          backgroundColor: gradient,
          fill: true,
          tension: 0.35,
          pointRadius: 0,
          pointHoverRadius: 4,
          pointHoverBackgroundColor: '#8FB996',
          borderWidth: 2,
        }],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        interaction: { mode: 'index', intersect: false },
        plugins: {
          legend: { display: false },
          tooltip: {
            backgroundColor: '#241B15',
            borderColor: '#3A2C20',
            borderWidth: 1,
            titleColor: '#EFE3C8',
            bodyColor: '#EFE3C8',
            padding: 10,
            callbacks: {
              label: (ctx) => ' ' + fmtMoney2(ctx.parsed.y),
            },
          },
        },
        scales: {
          x: {
            grid: { display: false },
            ticks: { maxRotation: 0, autoSkipPadding: 16, font: { size: 11 } },
          },
          y: {
            grid: { color: 'rgba(58,44,32,0.6)' },
            ticks: {
              font: { size: 11 },
              callback: (v) => fmtMoney(v),
            },
          },
        },
      },
    });

    categoryChart = new Chart($('categoryChart').getContext('2d'), {
      type: 'doughnut',
      data: { labels: [], datasets: [{ data: [], backgroundColor: [], borderColor: '#241B15', borderWidth: 2 }] },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        cutout: '68%',
        plugins: {
          legend: { display: false },
          tooltip: {
            backgroundColor: '#241B15',
            borderColor: '#3A2C20',
            borderWidth: 1,
            titleColor: '#EFE3C8',
            bodyColor: '#EFE3C8',
            padding: 10,
            callbacks: {
              label: (ctx) => ` ${ctx.label}: ${fmtMoney(ctx.parsed)}`,
            },
          },
        },
      },
    });

    productsChart = new Chart($('productsChart').getContext('2d'), {
      type: 'bar',
      data: { labels: [], datasets: [{ label: 'Revenue', data: [], backgroundColor: [], borderRadius: 5, maxBarThickness: 34 }] },
      options: {
        indexAxis: 'y',
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { display: false },
          tooltip: {
            backgroundColor: '#241B15',
            borderColor: '#3A2C20',
            borderWidth: 1,
            titleColor: '#EFE3C8',
            bodyColor: '#EFE3C8',
            padding: 10,
            callbacks: {
              label: (ctx) => ' ' + fmtMoney2(ctx.parsed.x),
            },
          },
        },
        scales: {
          x: {
            grid: { color: 'rgba(58,44,32,0.6)' },
            ticks: { callback: (v) => fmtMoney(v), font: { size: 11 } },
          },
          y: {
            grid: { display: false },
            ticks: { font: { size: 12 } },
          },
        },
      },
    });
  }

  // -------------------------------------------------------------------
  // Data refresh
  // -------------------------------------------------------------------

  async function refresh() {
    const params = currentFilterParams();

    const [summary, timeseries, breakdown, topProducts] = await Promise.all([
      fetchJSON('/api/summary', params),
      fetchJSON('/api/timeseries', params),
      fetchJSON('/api/category-breakdown', params),
      fetchJSON('/api/top-products', params),
    ]);

    renderStats(summary);
    renderRevenueChart(timeseries);
    renderCategoryChart(breakdown);
    renderTopProducts(topProducts);

    const hasData = summary.orders > 0;
    $('emptyState').hidden = hasData;
    document.querySelector('.charts').style.display = hasData ? '' : 'none';
    document.querySelector('.stats').style.display = hasData ? '' : 'none';
  }

  function renderStats(summary) {
    $('statRevenue').textContent = fmtMoney(summary.revenue);
    $('statOrders').textContent = fmtInt(summary.orders);
    $('statAOV').textContent = fmtMoney2(summary.avgOrderValue);
    $('statUnits').textContent = fmtInt(summary.units);

    const deltaEl = $('statRevenueDelta');
    if (summary.revenueChangePct === null) {
      deltaEl.textContent = 'no prior period to compare';
      deltaEl.className = 'stat-delta muted';
    } else {
      const pct = summary.revenueChangePct;
      const arrow = pct >= 0 ? '▲' : '▼';
      deltaEl.textContent = `${arrow} ${Math.abs(pct)}% vs. previous period`;
      deltaEl.className = 'stat-delta ' + (pct >= 0 ? '' : 'negative');
    }
  }

  function renderRevenueChart(series) {
    revenueChart.data.labels = series.map((d) => fmtDateLabel(d.date));
    revenueChart.data.datasets[0].data = series.map((d) => d.revenue);
    revenueChart.update();

    const days = series.length;
    $('revenueChartSub').textContent = days
      ? `Daily revenue across ${days} day${days === 1 ? '' : 's'}`
      : 'No data in range';
  }

  function renderCategoryChart(breakdown) {
    const labels = breakdown.map((b) => b.category);
    const values = breakdown.map((b) => b.revenue);
    const colors = labels.map((l, i) => CATEGORY_COLORS[l] || FALLBACK_COLORS[i % FALLBACK_COLORS.length]);

    categoryChart.data.labels = labels;
    categoryChart.data.datasets[0].data = values;
    categoryChart.data.datasets[0].backgroundColor = colors;
    categoryChart.update();

    const total = values.reduce((a, b) => a + b, 0);
    const legend = $('categoryLegend');
    legend.innerHTML = '';
    breakdown
      .slice()
      .sort((a, b) => b.revenue - a.revenue)
      .forEach((b) => {
        const li = document.createElement('li');
        const pct = total ? ((b.revenue / total) * 100).toFixed(0) : 0;
        li.innerHTML = `
          <span class="lname"><span class="swatch" style="background:${CATEGORY_COLORS[b.category] || '#8FB996'}"></span>${b.category}</span>
          <span class="lval">${pct}%</span>
        `;
        legend.appendChild(li);
      });
  }

  function renderTopProducts(top) {
    const sorted = top.slice().sort((a, b) => a.revenue - b.revenue); // ascending for horizontal bar (best on top)
    productsChart.data.labels = sorted.map((p) => p.product);
    productsChart.data.datasets[0].data = sorted.map((p) => p.revenue);
    productsChart.data.datasets[0].backgroundColor = sorted.map(
      (p) => CATEGORY_COLORS[p.category] || '#8FB996'
    );
    productsChart.update();

    $('topProductsSub').textContent = top.length
      ? `Top ${top.length} product${top.length === 1 ? '' : 's'} by revenue, current filters`
      : 'No products in range';
  }

  init().catch((err) => {
    console.error(err);
    $('asOf').textContent = 'Failed to load dashboard data — is the server running?';
  });
})();
