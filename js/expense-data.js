// Pure data operations on expenses and categories: filtering, sorting, grouping, totals and the
// view-models the renderers consume. Nothing here touches the DOM or storage.
(function (App) {
    'use strict';

    const { PERIOD_LABELS } = App.constants;
    const {
        parseISO,
        localISO,
        startOfToday,
        daysBetween,
        getPeriodRange,
        getCustomRange,
        getPeriodBuckets,
    } = App.dateUtils;

    const categoryKeys = (categories) => Object.keys(categories);

    const sum = (list) => list.reduce((total, e) => total + e.amount, 0);

    // Change from `previous` to `current` as a percentage (callers check previous > 0 first).
    const percentChange = (current, previous) => ((current - previous) / previous) * 100;

    const expensesBetween = (expenses, from, to) =>
        expenses.filter((e) => e.date >= from && e.date <= to);

    const sortNewestFirst = (list) =>
        [...list].sort((a, b) => b.date.localeCompare(a.date) || b.id - a.id);

    // Expenses-page list: newest first, narrowed by note text and category ('all' = every category).
    const filterExpenses = (expenses, { search, category }) => {
        let list = sortNewestFirst(expenses);
        if (search) list = list.filter((e) => e.note.toLowerCase().includes(search));
        if (category !== 'all') list = list.filter((e) => e.category === category);
        return list;
    };

    const largestExpenses = (list, count) =>
        [...list]
            .sort((a, b) => b.amount - a.amount || b.date.localeCompare(a.date))
            .slice(0, count);

    // { [categoryId]: { amt, n } } with an entry for every category, spent or not.
    const totalsByCategory = (list, keys) => {
        const totals = {};
        keys.forEach((k) => {
            totals[k] = { amt: 0, n: 0 };
        });
        list.forEach((e) => {
            totals[e.category].amt += e.amount;
            totals[e.category].n += 1;
        });
        return totals;
    };

    const keysWithSpending = (totals, keys) => keys.filter((k) => totals[k].amt > 0);

    const sortByAmountDesc = (keys, totals) =>
        [...keys].sort((a, b) => totals[b].amt - totals[a].amt);

    const earliestDate = (list) =>
        list.reduce((min, e) => (e.date < min ? e.date : min), '9999-12-31');

    // ---- Dashboard ----------------------------------------------------------------------------

    // Everything the dashboard headline and category ranking show for the chosen period.
    // offset 0 = the current period, -1 = the one before, ...
    const summarizeDashboard = (
        expenses,
        categories,
        period,
        offset = 0,
        today = startOfToday(),
    ) => {
        const keys = categoryKeys(categories);
        const range = getPeriodRange(period, offset, today);
        const previousRange = getPeriodRange(period, offset - 1, today);
        const list = expensesBetween(expenses, range.from, range.to);
        const currentTotal = sum(list);
        const previousTotal = sum(expensesBetween(expenses, previousRange.from, previousRange.to));

        // Daily average = spent so far in the period / days elapsed in it, counted from the period's
        // first day (Monday for a week) through today. Days with no spending count as zero, so
        // 95 spent on Tuesday with nothing on Monday gives 95 / 2 = 47.5.
        // A finished period counts all of its days.
        const lastDay = offset === 0 ? today : parseISO(range.to);
        const days = Math.max(1, daysBetween(parseISO(range.from), lastDay) + 1);

        const totals = totalsByCategory(list, keys);
        const spendingKeys = keysWithSpending(totals, keys);
        return {
            labels: PERIOD_LABELS[period],
            list,
            currentTotal,
            previousTotal,
            changePercent: previousTotal > 0 ? percentChange(currentTotal, previousTotal) : null,
            days,
            dailyAverage: currentTotal / days,
            totals,
            spendingKeys, // category order, used by the donut
            rankedKeys: sortByAmountDesc(spendingKeys, totals), // biggest first, used by the legend
            spendingTotal: spendingKeys.reduce((total, k) => total + totals[k].amt, 0),
        };
    };

    // Total spent today (independent of the Week / Month / Year selector and the period arrows).
    const summarizeToday = (expenses, today = startOfToday()) => {
        const todayISO = localISO(today);
        const list = expensesBetween(expenses, todayISO, todayISO);
        return { total: sum(list), count: list.length };
    };

    // Index of the bucket containing `date`, or -1. Buckets don't overlap.
    const bucketIndex = (buckets, date) => buckets.findIndex((b) => date >= b.from && date <= b.to);

    // Stacked trend series: { buckets, series: { [categoryId]: number[] } } in a single pass over
    // the expenses (instead of categories x buckets x expenses).
    const aggregateTrend = (expenses, categories, period, today = startOfToday()) => {
        const buckets = getPeriodBuckets(period, today);
        const series = {};
        categoryKeys(categories).forEach((k) => {
            series[k] = new Array(buckets.length).fill(0);
        });
        expenses.forEach((e) => {
            const i = bucketIndex(buckets, e.date);
            if (i !== -1 && series[e.category]) series[e.category][i] += e.amount;
        });
        return { buckets, series };
    };

    // Running average for the average chart, over the same buckets as the trend chart. Each point
    // is the average spent per day from the start of the period up to and including that bucket:
    // on a Thursday of a weekly view it is (Mon + Tue + Wed + Thu) / 4; in the yearly view it is
    // the average per month from January up to that month. Days with no spending count as zero.
    // Buckets in the future have no point (null). Counting always starts at the period's first
    // day, so the latest point equals the dashboard's daily average.
    const aggregateAverage = (
        expenses,
        period,
        today = startOfToday(),
        todayISO = localISO(new Date()),
    ) => {
        const buckets = getPeriodBuckets(period, today);
        const totals = new Array(buckets.length).fill(0);
        const counts = new Array(buckets.length).fill(0);
        expenses.forEach((e) => {
            const i = bucketIndex(buckets, e.date);
            if (i === -1) return;
            totals[i] += e.amount;
            counts[i] += 1;
        });
        const isFuture = buckets.map((b) => b.from > todayISO);
        let running = 0;
        const days = [];
        const averages = buckets.map((b, i) => {
            days.push(i + 1);
            if (isFuture[i]) return null;
            running += totals[i];
            return running / (i + 1);
        });
        return { buckets, averages, totals, counts, days, isFuture };
    };

    // ---- Reports ------------------------------------------------------------------------------

    // Current and previous ranges for the report settings; both null while "custom" has no dates.
    const getReportRanges = (report, today = startOfToday()) => {
        if (report.period !== 'custom') {
            return {
                current: getPeriodRange(report.period, 0, today),
                previous: getPeriodRange(report.period, -1, today),
            };
        }
        if (!report.start || !report.end) return { current: null, previous: null };
        return {
            current: getCustomRange(report.start, report.end, 0),
            previous: getCustomRange(report.start, report.end, -1),
        };
    };

    // Everything the Reports category table, weekday chart and top-5 list show.
    const summarizeReport = (expenses, categories, report, today = startOfToday()) => {
        const keys = categoryKeys(categories);
        const { current: range, previous: previousRange } = getReportRanges(report, today);
        const list = range ? expensesBetween(expenses, range.from, range.to) : [];
        const previousList = previousRange
            ? expensesBetween(expenses, previousRange.from, previousRange.to)
            : [];
        const totals = totalsByCategory(list, keys);
        return {
            range,
            previousRange,
            list,
            total: sum(list),
            previousTotal: sum(previousList),
            totals,
            previousTotals: totalsByCategory(previousList, keys),
            rankedKeys: sortByAmountDesc(keys, totals), // every category, biggest first
            weekday: weekdayTotals(list),
            largest: largestExpenses(list, 5),
        };
    };

    // Spend per weekday, Monday first.
    const weekdayTotals = (list) => {
        const totals = [0, 0, 0, 0, 0, 0, 0];
        list.forEach((e) => {
            totals[(parseISO(e.date).getDay() + 6) % 7] += e.amount;
        });
        return totals;
    };

    // CSV text for the export, oldest first. Only the note is quoted (as before).
    const toCsv = (expenses, categories) => {
        const headers = ['Date', 'Category', 'Amount', 'Note'];
        const rows = [...expenses]
            .sort((a, b) => a.date.localeCompare(b.date))
            .map((e) => [
                e.date,
                categories[e.category].name,
                e.amount.toFixed(2),
                `"${e.note.replace(/"/g, '""')}"`,
            ]);
        return [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    };

    App.expenseData = {
        categoryKeys,
        sum,
        percentChange,
        sortNewestFirst,
        filterExpenses,
        largestExpenses,
        totalsByCategory,
        sortByAmountDesc,
        expensesBetween,
        summarizeDashboard,
        summarizeToday,
        aggregateTrend,
        aggregateAverage,
        earliestDate,
        summarizeReport,
        weekdayTotals,
        toCsv,
    };
})((window.ExpenseTracker = window.ExpenseTracker || {}));
