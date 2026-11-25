// DOM rendering. The html helpers at the top return markup strings; the functions below them
// write that markup (and text) into the page. Nothing here changes application state.
(function (App) {
    'use strict';

    const { PAGES, PERIOD_UNITS, AVERAGE_KEYS } = App.constants;
    const { byId, setText, money, moneyWhole, plural, escapeHtml, setActive, readableOn } =
        App.utils;
    const { formatDate, rangeLabel } = App.dateUtils;
    const { sum, percentChange, totalsByCategory, sortNewestFirst } = App.expenseData;

    // ---- html helpers --------------------------------------------------------------------------

    // Category colours are data, so they travel as a CSS custom property that the stylesheet uses.
    const colorVar = (color) => `--category-color:${color}`;

    const catTag = (category) =>
        `<span class="cat-tag" style="${colorVar(category.color)};--category-text:${readableOn(category.color)}">${escapeHtml(category.name)}</span>`;

    const emptyRow = (colspan, message) =>
        `<tr><td colspan="${colspan}" class="empty">${message}</td></tr>`;

    const arrow = (percent) => (percent > 0 ? '↑' : percent < 0 ? '↓' : '');

    // Share-of-total bar used in the Reports category table.
    const shareBar = (share, color) =>
        `<div class="share-wrap"><div class="share-track"><div class="share-fill" style="--share:${share.toFixed(1)}%;${colorVar(color)}"></div></div><span class="share-pct">${share.toFixed(0)}%</span></div>`;

    // Change vs. the previous period, as a coloured cell. Spending going up is bad (red).
    const changeCell = (current, previous) => {
        if (previous > 0) {
            const p = percentChange(current, previous);
            const direction = p > 0 ? 'up' : p < 0 ? 'down' : 'flat';
            return `<span class="change ${direction}">${arrow(p)} ${Math.abs(p).toFixed(1)}%</span>`;
        }
        return current > 0
            ? '<span class="change new">new</span>'
            : '<span class="text-faint">–</span>';
    };

    // One expense table row; the Edit / Delete cell is only shown where the row can be changed.
    const expenseRow = (expense, categories, withActions) => {
        const actions = withActions
            ? `<td class="actions"><button data-action="edit-expense" data-id="${expense.id}" class="btn btn-secondary btn-compact">Edit</button><button data-action="delete-expense" data-id="${expense.id}" class="btn btn-secondary btn-compact danger">Delete</button></td>`
            : '';
        return `<tr><td class="date">${formatDate(expense.date)}</td><td>${catTag(categories[expense.category])}</td><td>${escapeHtml(expense.note) || '<span class="text-faint">–</span>'}</td><td class="amount">${money(expense.amount)}</td>${actions}</tr>`;
    };

    // ---- greeting, navigation, controls --------------------------------------------------------

    const greeting = (name, now = new Date()) => {
        const h = now.getHours();
        const salutation = h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening';
        setText('greeting', salutation + (name ? ', ' + name : ''));
    };

    const showPage = (page) => {
        PAGES.forEach((id) => {
            const el = byId('view-' + id);
            if (el) el.hidden = id !== page;
        });
        document.querySelectorAll('.sidebar-item[data-view]').forEach((item) => {
            item.classList.toggle('active', item.getAttribute('data-view') === page);
        });
    };

    // "No expenses" note over the chart while the selected period has none.
    const trendEmpty = (isEmpty) => {
        byId('trendEmpty').hidden = !isEmpty;
    };

    // Period navigator: range label, arrow states and the "Current" shortcut.
    const periodNav = ({ label, canPrev, canNext, isCurrent }) => {
        setText('dashRangeLabel', label);
        byId('dashPrev').disabled = !canPrev;
        byId('dashNext').disabled = !canNext;
        byId('dashReset').hidden = isCurrent;
    };

    // The sidebar button names the theme you would switch TO.
    const ICON_ATTRS =
        'class="icon" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"';
    const SUN = `<svg ${ICON_ATTRS}><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>`;
    const MOON = `<svg ${ICON_ATTRS}><path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/></svg>`;
    const themeToggle = (theme) => {
        const toLight = theme === 'dark';
        byId('themeIcon').innerHTML = toLight ? SUN : MOON;
        setText('themeLabel', toLight ? 'Light mode' : 'Dark mode');
    };

    // Active state of the dashboard / report period buttons and the custom-range inputs.
    const controls = ({ dashPeriod, report }) => {
        document
            .querySelectorAll('[data-dash-period]')
            .forEach((b) => setActive(b, b.dataset.dashPeriod === dashPeriod));
        document
            .querySelectorAll('[data-report-period]')
            .forEach((b) => setActive(b, b.dataset.reportPeriod === report.period));
        const custom = byId('customRangeControls');
        if (custom) custom.hidden = report.period !== 'custom';
    };

    // ---- categories ----------------------------------------------------------------------------

    // The category <select> in the expense form and the filter on the Expenses page.
    const categoryOptions = (categories) => {
        const options = Object.keys(categories)
            .map((k) => `<option value="${k}">${escapeHtml(categories[k].name)}</option>`)
            .join('');

        const formSelect = byId('category');
        const formValue = formSelect.value;
        formSelect.innerHTML = options;
        if (categories[formValue]) formSelect.value = formValue;

        const filterSelect = byId('filterCategoryFull');
        const filterValue = filterSelect.value;
        filterSelect.innerHTML = '<option value="all">All categories</option>' + options;
        filterSelect.value = filterValue === 'all' || categories[filterValue] ? filterValue : 'all';
    };

    // Dashboard shows a "create your first category" banner instead of its body until one exists.
    const setupState = (hasCategories) => {
        byId('setupBanner').hidden = hasCategories;
        byId('dashBody').hidden = !hasCategories;
    };

    const categoriesTable = (categories, expenses) => {
        const keys = Object.keys(categories);
        const totals = totalsByCategory(expenses, keys);
        byId('catBody').innerHTML =
            keys
                .map(
                    (k) =>
                        `<tr><td>${catTag(categories[k])}</td><td>${totals[k].n}</td><td class="amount">${money(totals[k].amt)}</td><td class="actions"><button class="btn btn-secondary btn-sm" data-action="edit-category" data-id="${k}">Edit</button><button class="btn btn-secondary btn-sm danger" data-action="delete-category" data-id="${k}">Delete</button></td></tr>`,
                )
                .join('') || emptyRow(4, 'No categories yet. Create one to get started.');
    };

    // ---- dashboard -----------------------------------------------------------------------------

    // The three stat cards: total spent in the chosen period (with the comparison against the one
    // before), today's spending, and the biggest category. `summary` comes from
    // expenseData.summarizeDashboard, `todaySummary` from expenseData.summarizeToday.
    const dashboardHero = (summary, categories, period, offset, todaySummary) => {
        const unit = PERIOD_UNITS[period];
        const isCurrent = offset === 0;
        const previous = isCurrent ? `last ${unit}` : `the ${unit} before`;

        setText('heroUnit', isCurrent ? `Spent this ${unit}` : `Spent that ${unit}`);
        setText('heroAmount', moneyWhole(summary.currentTotal));

        const { changePercent } = summary;
        let change = `Nothing spent ${previous} to compare`;
        if (changePercent !== null) {
            const size = Math.abs(changePercent);
            const rounded = size < 1 ? '<1' : String(Math.round(size));
            change =
                changePercent === 0
                    ? `Same as ${previous}`
                    : `${rounded}% ${changePercent > 0 ? 'more' : 'less'} than ${previous}`;
        }
        setText('heroChange', change);

        setText('todayAmount', moneyWhole(todaySummary.total));
        setText(
            'todayCount',
            todaySummary.count ? plural(todaySummary.count, 'transaction') : 'Nothing spent yet',
        );

        const top = summary.rankedKeys[0];
        setText('topName', top ? categories[top].name : '–');
        setText('topAmount', top ? moneyWhole(summary.totals[top].amt) : 'No spending yet');
    };

    // Key for the dashed line, with the period's current running-average amount.
    const averageKey = (period, value) => {
        setText('avgKey', `${AVERAGE_KEYS[period]}: ${moneyWhole(value)}`);
    };

    // Colour key for the chart: the categories that have spending in the period shown, in the
    // same order as the bars are stacked.
    const chartLegend = (summary, categories) => {
        byId('chartLegend').innerHTML = summary.spendingKeys
            .map(
                (k) =>
                    `<span class="legend-item" style="${colorVar(categories[k].color)}"><span class="dot"></span>${escapeHtml(categories[k].name)}</span>`,
            )
            .join('');
    };

    // "Where it went": categories with spending, biggest first, each with its share of the total.
    const categoryLegend = (summary, categories) => {
        const { rankedKeys, totals, spendingTotal } = summary;
        byId('categoryLegend').innerHTML = rankedKeys.length
            ? rankedKeys
                  .map((k) => {
                      const share = (totals[k].amt / spendingTotal) * 100;
                      return `<div class="rank-row" style="${colorVar(categories[k].color)}"><span class="dot"></span><span class="name">${escapeHtml(categories[k].name)}</span><span class="amount">${moneyWhole(totals[k].amt)}</span><span class="pct">${share.toFixed(0)}%</span><div class="bar" style="--share:${share.toFixed(1)}%"><span></span></div></div>`;
                  })
                  .join('')
            : '<p class="empty-note">No spending in this period.</p>';
    };

    // The newest expenses, whatever period is selected.
    const latestList = (expenses, categories, count = 6) => {
        const rows = sortNewestFirst(expenses)
            .slice(0, count)
            .map((e) => {
                const category = categories[e.category];
                return `<li class="latest-row" style="${colorVar(category.color)}"><span class="dot"></span><div class="latest-main"><span class="latest-note">${escapeHtml(e.note) || escapeHtml(category.name)}</span><span class="latest-meta">${escapeHtml(category.name)}, ${formatDate(e.date)}</span></div><span class="amount">${money(e.amount)}</span><button data-action="edit-expense" data-id="${e.id}" class="btn btn-secondary btn-compact">Edit</button></li>`;
            })
            .join('');
        byId('latestList').innerHTML =
            rows || '<li class="empty-note">No expenses yet. Add one to see it here.</li>';
    };

    // ---- expenses page -------------------------------------------------------------------------

    // `list` is already filtered and sorted (expenseData.filterExpenses).
    const expensesList = (list, categories) => {
        setText('expenseCount', `${plural(list.length, 'transaction')} · ${money(sum(list))}`);
        byId('fullExpenseBody').innerHTML =
            list.map((e) => expenseRow(e, categories, true)).join('') ||
            emptyRow(5, 'No expenses found.');
    };

    // ---- reports page --------------------------------------------------------------------------

    const reportCategoryTable = (report, categories) => {
        const { list, total, previousTotal, totals, previousTotals, rankedKeys } = report;
        const body = byId('categoryTableBody');
        if (!list.length) {
            body.innerHTML = emptyRow(5, 'No expenses in this period.');
            return;
        }
        const rows = rankedKeys
            .map((k) => {
                const { amt, n } = totals[k];
                const share = total > 0 ? (amt / total) * 100 : 0;
                return `<tr${amt === 0 ? ' class="is-dim"' : ''}><td>${catTag(categories[k])}</td><td>${n}</td><td class="amount">${money(amt)}</td><td class="share-cell">${shareBar(share, categories[k].color)}</td><td>${changeCell(amt, previousTotals[k].amt)}</td></tr>`;
            })
            .join('');
        body.innerHTML =
            rows +
            `<tr class="total-row"><td>Total</td><td>${list.length}</td><td class="amount">${money(total)}</td><td></td><td>${changeCell(total, previousTotal)}</td></tr>`;
    };

    // Range label, category table and top-5 list. `report` comes from expenseData.summarizeReport.
    const reportSummary = (report, categories) => {
        const { range, previousRange } = report;
        setText('reportRangeLabel', range ? rangeLabel(range) : 'Pick a start and end date');
        setText('categoryTableSub', previousRange ? `vs ${rangeLabel(previousRange)}` : '');
        reportCategoryTable(report, categories);
        byId('topExpensesBody').innerHTML =
            report.largest.map((e) => expenseRow(e, categories, false)).join('') ||
            emptyRow(4, 'No expenses in this period.');
    };

    // ---- toast ---------------------------------------------------------------------------------

    let toastTimer = null;
    const showToast = (message, type = 'success') => {
        const toast = byId('toast');
        toast.textContent = message;
        toast.className = `toast ${type} show`;
        clearTimeout(toastTimer);
        toastTimer = setTimeout(() => toast.classList.remove('show'), 3000);
    };

    App.render = {
        greeting,
        showPage,
        trendEmpty,
        periodNav,
        dashboardHero,
        chartLegend,
        averageKey,
        latestList,
        controls,
        categoryOptions,
        setupState,
        categoriesTable,
        categoryLegend,
        themeToggle,
        expensesList,
        reportSummary,
        showToast,
    };
})((window.ExpenseTracker = window.ExpenseTracker || {}));
