// Pure date helpers. All comparisons in the app are on local YYYY-MM-DD strings.
(function (App) {
    'use strict';

    const { MONTHS, MS_PER_DAY } = App.constants;

    const pad2 = (n) => String(n).padStart(2, '0');

    // Local-time YYYY-MM-DD. (toISOString() is UTC and shifts the date in timezones like IST.)
    const localISO = (d) => `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;

    const parseISO = (s) => {
        const [y, m, d] = s.split('-').map(Number);
        return new Date(y, m - 1, d);
    };

    const startOfToday = () => {
        const d = new Date();
        d.setHours(0, 0, 0, 0);
        return d;
    };

    const addDays = (date, n) => new Date(date.getFullYear(), date.getMonth(), date.getDate() + n);

    // Whole days from `from` to `to`; rounding absorbs daylight-saving shifts.
    const daysBetween = (from, to) => Math.round((to - from) / MS_PER_DAY);

    const getMonday = (date) => {
        const d = new Date(date);
        const day = d.getDay();
        d.setDate(d.getDate() - (day === 0 ? 6 : day - 1));
        d.setHours(0, 0, 0, 0);
        return d;
    };

    const toRange = (period, start, end) => ({
        period,
        start,
        end,
        from: localISO(start),
        to: localISO(end),
    });

    // offset 0 = current period, -1 = previous, ...
    const getPeriodRange = (period, offset = 0, today = startOfToday()) => {
        let start, end;
        if (period === 'weekly') {
            start = addDays(getMonday(today), 7 * offset);
            end = addDays(start, 6);
        } else if (period === 'monthly') {
            start = new Date(today.getFullYear(), today.getMonth() + offset, 1);
            end = new Date(today.getFullYear(), today.getMonth() + offset + 1, 0);
        } else {
            start = new Date(today.getFullYear() + offset, 0, 1);
            end = new Date(today.getFullYear() + offset, 11, 31);
        }
        return toRange(period, start, end);
    };

    // A user-chosen range, or (offset < 0) the range of the same length immediately before it.
    const getCustomRange = (startISO, endISO, offset = 0) => {
        let start = parseISO(startISO);
        let end = parseISO(endISO);
        if (offset < 0) {
            const days = daysBetween(start, end) + 1;
            end = addDays(start, -1);
            start = addDays(end, -(days - 1));
        }
        return toRange('custom', start, end);
    };

    const formatShort = (d) => d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });

    const formatFull = (d) =>
        d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });

    const formatDate = (iso) => formatFull(parseISO(iso));

    const rangeLabel = (range) => {
        if (range.period === 'monthly') {
            return range.start.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
        }
        if (range.period === 'yearly') return String(range.start.getFullYear());
        return `${formatShort(range.start)} – ${formatFull(range.end)}`; // weekly + custom
    };

    // Buckets for the dashboard trend chart, matching the dashboard period exactly:
    // weekly -> one bar per day of the current week, monthly -> one per day of the current
    // month, yearly -> one per month of the current year. [{ label, from, to }], inclusive.
    const getPeriodBuckets = (period, today = startOfToday()) => {
        const buckets = [];
        if (period === 'yearly') {
            for (let m = 0; m < 12; m++) {
                const first = new Date(today.getFullYear(), m, 1);
                const last = new Date(today.getFullYear(), m + 1, 0);
                buckets.push({ label: MONTHS[m], from: localISO(first), to: localISO(last) });
            }
            return buckets;
        }
        const range = getPeriodRange(period, 0, today);
        const days = daysBetween(range.start, range.end) + 1;
        for (let i = 0; i < days; i++) {
            const day = addDays(range.start, i);
            const label =
                period === 'weekly'
                    ? day.toLocaleDateString('en-US', { weekday: 'short', day: 'numeric' })
                    : String(day.getDate());
            buckets.push({ label, from: localISO(day), to: localISO(day), date: day });
        }
        return buckets;
    };

    App.dateUtils = {
        localISO,
        parseISO,
        startOfToday,
        addDays,
        daysBetween,
        getMonday,
        getPeriodRange,
        getCustomRange,
        formatDate,
        rangeLabel,
        getPeriodBuckets,
    };
})((window.ExpenseTracker = window.ExpenseTracker || {}));
