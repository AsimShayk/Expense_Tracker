// Everything Chart.js: creating the charts, feeding them data, theming and resizing.
(function (App) {
    'use strict';

    const { WEEKDAYS, MONTHS_LONG } = App.constants;
    const { byId, cssVar, money, moneyAxis } = App.utils;
    const { parseISO } = App.dateUtils;

    const charts = {}; // trend | weekday

    // ---- shared option builders (functions, so each chart gets its own fresh objects) ----------
    const barTooltip = () => ({
        callbacks: { label: (c) => `${c.dataset.label}: ${money(c.parsed.y)}` },
    });
    const yAxis = (stacked) => ({
        stacked,
        beginAtZero: true,
        ticks: { callback: moneyAxis },
    });
    const xAxis = (stacked) => ({ stacked, grid: { display: false } });

    // Lowest part of a day's column (as a share of the plot height) that always triggers the
    // tooltip, so short bars and days with no entries are easy to hover.
    const HOVER_ZONE = 0.25;

    // Hover mode for the dashboard chart. For each day / month column (as wide as its bars) the
    // tooltip appears when the pointer is
    //   - over the bar, however tall it is, or
    //   - anywhere in the bottom quarter of the plot, even if the bar is shorter than that or the
    //     day has no entries at all.
    // Everywhere else shows nothing, and so do days / months that are still in the future. The
    // tooltip lists everything for that day (every category with spending, plus the running
    // average and the total).
    Chart.Interaction.modes.overBar = (chart, event, options, useFinalPosition) => {
        const average = chart.$average;
        const bars = chart.getSortedVisibleDatasetMetas().filter((meta) => meta.type === 'bar');
        if (!average || !bars.length) return [];

        const { x, y } = Chart.helpers.getRelativePosition(event, chart);
        const { top, bottom } = chart.chartArea;
        if (y > bottom) return [];

        // Which column is the pointer in? Every bar dataset has an element for every day, even at 0.
        const index = bars[0].data.findIndex((bar) => {
            const props = bar.getProps(['x', 'width'], useFinalPosition);
            return Math.abs(x - props.x) <= props.width / 2;
        });
        if (index === -1 || average.isFuture[index]) return [];

        // Top edge of this day's stack (the baseline when nothing was spent), or the top of the
        // bottom-quarter zone if that is higher up: whichever the pointer must be below.
        const barTop = Math.min(
            ...bars.map((meta) => meta.data[index].getProps(['y'], useFinalPosition).y),
        );
        if (y < Math.min(barTop, bottom - (bottom - top) * HOVER_ZONE)) return [];

        return chart
            .getSortedVisibleDatasetMetas()
            .filter((meta) => meta.data[index] && !meta.data[index].skip)
            .map((meta) => ({ element: meta.data[index], datasetIndex: meta.index, index }));
    };

    const create = (canvasId, config) => new Chart(byId(canvasId).getContext('2d'), config);

    // Chart text / grid colours follow the active light/dark theme. Chart.js resolves them when a
    // chart is created, which is why a theme switch rebuilds the charts.
    const applyTheme = () => {
        Chart.defaults.color = cssVar('--text-muted');
        Chart.defaults.borderColor = cssVar('--border');
        Chart.defaults.font.family = cssVar('--font');
    };

    // Dashboard chart: one stacked bar per day (or month), split by category, with the running
    // average drawn over it as a dashed line. Every bar is styled identically.
    const createDashboardCharts = () => {
        charts.trend = create('trendChart', {
            type: 'bar',
            data: { labels: [], datasets: [] },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                interaction: { mode: 'overBar', intersect: true },
                plugins: {
                    legend: { display: false },
                    tooltip: {
                        // Skip categories with nothing spent that day
                        filter: (item) => item.dataset.type === 'line' || item.parsed.y > 0,
                        callbacks: {
                            title: (items) => {
                                const meta = items.length && items[0].chart.$average;
                                if (!meta) return '';
                                const bucket = meta.buckets[items[0].dataIndex];
                                const d = parseISO(bucket.from);
                                return bucket.from === bucket.to
                                    ? d.toLocaleDateString('en-US', {
                                          weekday: 'short',
                                          month: 'short',
                                          day: 'numeric',
                                          year: 'numeric',
                                      })
                                    : `${MONTHS_LONG[d.getMonth()]} ${d.getFullYear()}`;
                            },
                            label: (c) => `${c.dataset.label}: ${money(c.parsed.y)}`,
                            footer: (items) => {
                                const meta = items.length && items[0].chart.$average;
                                return meta
                                    ? `Total: ${money(meta.totals[items[0].dataIndex])}`
                                    : '';
                            },
                        },
                    },
                },
                scales: {
                    x: { ...xAxis(true), ticks: { autoSkip: true, maxRotation: 0 } },
                    y: yAxis(true),
                },
            },
        });
    };

    const createReportCharts = () => {
        // Spend by weekday
        charts.weekday = create('weekdayChart', {
            type: 'bar',
            data: {
                labels: [...WEEKDAYS],
                datasets: [
                    {
                        label: 'Spent',
                        data: [],
                        backgroundColor: cssVar('--text-muted'),
                        borderRadius: 6,
                    },
                ],
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: { legend: { display: false }, tooltip: barTooltip() },
                scales: { x: xAxis(false), y: yAxis(false) },
            },
        });
    };

    const build = () => {
        applyTheme();
        createDashboardCharts();
        createReportCharts();
    };

    const init = () => {
        build();
    };

    // Destroys and recreates every chart so they pick up the active theme's colours.
    const rebuild = () => {
        Object.values(charts).forEach((chart) => chart.destroy());
        build();
    };

    // Charts drawn while their page was display:none have 0 size, so callers re-measure after
    // showing a page or changing content that moves things around.
    const resizeAll = () => {
        Object.values(charts).forEach((chart) => chart.resize());
    };

    // One stacked dataset per category, in category order.
    const stackedDatasets = (categories, series) =>
        Object.keys(categories).map((k) => ({
            label: categories[k].name,
            backgroundColor: categories[k].color,
            hoverBackgroundColor: categories[k].color, // no hover tint: every bar stays identical
            borderRadius: 4,
            order: 1, // the average line (order 0) is drawn on top of every bar
            data: series[k],
        }));

    // `average` comes from expenseData.aggregateAverage over the same buckets as `series`.
    const updateTrend = (categories, buckets, series, average) => {
        const chart = charts.trend;
        const line = cssVar('--text');
        chart.$average = average; // the tooltip reads dates, counts and totals from here
        chart.data.labels = buckets.map((b) => b.label);
        chart.data.datasets = [
            ...stackedDatasets(categories, series),
            {
                type: 'line',
                label: 'Running average',
                data: average.averages,
                borderColor: line,
                backgroundColor: line,
                borderWidth: 1.5,
                borderDash: [6, 4],
                pointRadius: 2.5,
                pointHoverRadius: 5,
                tension: 0,
                spanGaps: true,
                order: 0,
            },
        ];
        chart.update();
    };

    // `totals`: spend per weekday, Monday first.
    const updateWeekday = (totals) => {
        charts.weekday.data.datasets[0].data = totals;
        charts.weekday.update();
    };

    App.charts = {
        init,
        rebuild,
        resizeAll,
        updateTrend,
        updateWeekday,
    };
})((window.ExpenseTracker = window.ExpenseTracker || {}));
