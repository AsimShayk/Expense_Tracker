// Expense Tracker: application coordinator.
//
// Pages
//   Dashboard : "how am I doing right now?"  (period total and comparison, one chart with the
//               running-average line, category ranking, latest expenses; one Week / Month / Year
//               selector plus one previous / next control drives all of them)
//   Expenses  : full list with search / category filter, add / edit / delete
//   Categories: create, recolour, rename and delete the user's own categories
//   Reports   : "where did my money go?"     (category table, weekday pattern, top expenses)
//
// This file owns the state and decides which parts of the page to refresh after each action.
// Data rules live in expense-data / validation, persistence in storage, drawing in render /
// charts, and DOM events in ui-events.
//
// Dashboard and Reports keep separate period state (dashPeriod vs report) so changing a filter on
// one page never silently changes the other.
(function (App) {
    'use strict';

    const { PALETTE, PAGES, PERIOD_LABELS, REPORT_PERIODS } = App.constants;
    const { plural } = App.utils;
    const { localISO, addDays } = App.dateUtils;
    const dateUtils = App.dateUtils;
    const { validateExpenseInput, validateCategoryInput } = App.validation;
    const { storage, expenseData, render, charts, ui } = App;

    // ---- state ---------------------------------------------------------------------------------

    const loaded = storage.loadAppData();

    // Persisted data. Anything saved to localStorage lives here.
    const data = {
        name: loaded.name,
        categories: loaded.categories, // { [id]: { name, color } }
        expenses: loaded.expenses,
    };

    // Transient UI state. Never persisted.
    const state = {
        page: 'dashboard',
        dashPeriod: 'weekly', // weekly | monthly | yearly
        dashOffset: 0, // dashboard: 0 = current period, -1 = the one before, ...
        report: { period: 'monthly', start: '', end: '' }, // period: weekly | monthly | yearly | custom
        editingExpenseId: null, // null while the expense modal is adding
        categoryModal: { editingId: null, selectAfterSave: false },
    };

    const categoryCount = () => Object.keys(data.categories).length;

    // Buttons carry ids as data-* strings, so ids are compared as strings.
    const sameId = (expense, id) => String(expense.id) === String(id);

    // ---- refreshing the page -------------------------------------------------------------------
    // Each refresh redraws one area from the current data. Actions call only the ones their
    // change can affect; refreshAll is the safe full redraw.

    const refreshCategoryOptions = () => render.categoryOptions(data.categories);
    const refreshCategoriesPage = () => render.categoriesTable(data.categories, data.expenses);
    const refreshSetupState = () => render.setupState(categoryCount() > 0);
    const refreshControls = () => render.controls(state);

    // Headline, chart, category ranking and period navigator: everything on the dashboard that
    // follows the Week / Month / Year selector (dashPeriod) and the previous / next offset.
    const refreshDashboardPeriod = () => {
        const { dashPeriod, dashOffset } = state;
        const summary = expenseData.summarizeDashboard(
            data.expenses,
            data.categories,
            dashPeriod,
            dashOffset,
        );
        const todaySummary = expenseData.summarizeToday(data.expenses);
        render.dashboardHero(summary, data.categories, dashPeriod, dashOffset, todaySummary);
        render.chartLegend(summary, data.categories);
        render.categoryLegend(summary, data.categories);
        render.latestList(data.expenses, data.categories);
        refreshTrend();
    };

    // Stacked bars by category plus the running-average line, for the selected period.
    const refreshTrend = () => {
        const { dashPeriod, dashOffset } = state;
        const range = dateUtils.getPeriodRange(dashPeriod, dashOffset);
        // range.start anchors the buckets to the period being shown (not to today)
        const { buckets, series } = expenseData.aggregateTrend(
            data.expenses,
            data.categories,
            dashPeriod,
            range.start,
        );
        const average = expenseData.aggregateAverage(data.expenses, dashPeriod, range.start);
        charts.updateTrend(data.categories, buckets, series, average);
        // The line's latest point is the period's average so far (all of it, for a finished period).
        const latestAverage = average.averages.filter((v) => v !== null).pop() || 0;
        render.averageKey(dashPeriod, latestAverage);
        render.trendEmpty(average.counts.every((n) => n === 0));
        render.periodNav({
            label: dateUtils.rangeLabel(range),
            canPrev: range.from > expenseData.earliestDate(data.expenses),
            canNext: dashOffset < 0,
            isCurrent: dashOffset === 0,
        });
    };

    const refreshDashboard = () => refreshDashboardPeriod();

    const refreshExpensesList = () => {
        const list = expenseData.filterExpenses(data.expenses, ui.readExpenseFilters());
        render.expensesList(list, data.categories);
    };

    const refreshReports = () => {
        const report = expenseData.summarizeReport(data.expenses, data.categories, state.report);
        render.reportSummary(report, data.categories);
        charts.updateWeekday(report.weekday);
    };

    // Categories changed (created, renamed, recoloured, deleted): names and colours appear
    // everywhere, so redraw everything.
    const refreshAll = () => {
        refreshCategoryOptions();
        refreshCategoriesPage();
        refreshSetupState();
        refreshDashboard();
        refreshExpensesList();
        refreshReports();
        refreshControls();
        charts.resizeAll();
    };

    // Expenses changed: categories themselves did not, so the option lists, setup banner and
    // button states stay as they are.
    const refreshAfterExpenseChange = () => {
        refreshCategoriesPage(); // per-category counts and totals
        refreshDashboard();
        refreshExpensesList();
        refreshReports();
        charts.resizeAll();
    };

    // ---- actions: expenses ---------------------------------------------------------------------

    const addExpense = () => {
        const input = validateExpenseInput(ui.readExpenseForm(), data.categories);
        if (!input) {
            render.showToast('Please enter a valid amount and date', 'error');
            return false;
        }
        data.expenses.push({ id: Date.now(), ...input, timestamp: new Date().toISOString() });
        storage.saveExpenses(data.expenses);
        refreshAfterExpenseChange();
        render.showToast('Expense added');
        return true;
    };

    const updateExpense = (id) => {
        const expense = data.expenses.find((e) => sameId(e, id));
        const input = validateExpenseInput(ui.readExpenseForm(), data.categories);
        if (!expense || !input) {
            render.showToast('Please enter a valid amount and date', 'error');
            return false;
        }
        Object.assign(expense, input);
        storage.saveExpenses(data.expenses);
        refreshAfterExpenseChange();
        render.showToast('Expense updated');
        return true;
    };

    const deleteExpense = (id) => {
        data.expenses = data.expenses.filter((e) => !sameId(e, id));
        storage.saveExpenses(data.expenses);
        refreshAfterExpenseChange();
        render.showToast('Expense deleted', 'error');
    };

    const openExpenseModal = () => {
        if (!categoryCount()) {
            render.showToast('Create a category first, then add expenses', 'error');
            openCategoryModal();
            return;
        }
        state.editingExpenseId = null;
        ui.showAddExpenseForm(localISO(new Date()));
    };

    const closeExpenseModal = () => {
        ui.hideExpenseModal();
        state.editingExpenseId = null;
    };

    const editExpense = (id) => {
        const expense = data.expenses.find((e) => sameId(e, id));
        if (!expense) return;
        state.editingExpenseId = expense.id;
        ui.showEditExpenseForm(expense);
    };

    const submitExpenseForm = () => {
        const ok =
            state.editingExpenseId !== null ? updateExpense(state.editingExpenseId) : addExpense();
        if (ok) closeExpenseModal();
    };

    // ---- actions: name -------------------------------------------------------------------------

    const openNameModal = () => {
        ui.showNameModal({
            title: data.name ? 'Change your name' : 'Welcome',
            name: data.name,
        });
    };

    const saveName = () => {
        const first = ui.readNameInput().trim().split(/\s+/)[0];
        if (!first) return;
        data.name = first.charAt(0).toUpperCase() + first.slice(1);
        storage.saveName(data.name);
        ui.hideNameModal();
        render.greeting(data.name);
    };

    // The name modal can't be dismissed until a name exists (first visit).
    const closeNameModalIfNamed = () => {
        if (data.name) ui.hideNameModal();
    };

    // ---- actions: categories -------------------------------------------------------------------

    // `selectAfterSave`: opened from the expense form, so pick the new category there afterwards.
    const openCategoryModal = (id = null, selectAfterSave = false) => {
        state.categoryModal = { editingId: id, selectAfterSave };
        const category = id ? data.categories[id] : null;
        ui.showCategoryForm({
            title: id ? 'Edit category' : 'New category',
            name: category ? category.name : '',
            color: category ? category.color : PALETTE[categoryCount() % PALETTE.length],
        });
    };

    const closeCategoryModal = () => ui.hideCategoryModal();

    const submitCategory = () => {
        const input = ui.readCategoryForm();
        const { editingId, selectAfterSave } = state.categoryModal;
        const problem = validateCategoryInput(input, data.categories, editingId);
        if (problem === 'empty') return;
        if (problem === 'duplicate') {
            render.showToast('A category with that name already exists', 'error');
            return;
        }
        const id = editingId || 'c' + Date.now().toString(36);
        data.categories[id] = { name: input.name, color: input.color };
        storage.saveCategories(data.categories);
        closeCategoryModal();
        refreshAll();
        if (selectAfterSave) ui.selectExpenseCategory(id);
        render.showToast(editingId ? 'Category updated' : 'Category created');
    };

    const deleteCategory = (id) => {
        const count = data.expenses.filter((e) => e.category === id).length;
        const name = data.categories[id].name;
        const message = count
            ? `Delete "${name}" and its ${plural(count, 'expense')}? This can't be undone.`
            : `Delete "${name}"?`;
        if (!confirm(message)) return;
        data.expenses = data.expenses.filter((e) => e.category !== id);
        delete data.categories[id];
        storage.saveExpenses(data.expenses);
        storage.saveCategories(data.categories);
        refreshAll();
        render.showToast('Category deleted', 'error');
    };

    // ---- actions: navigation and controls ------------------------------------------------------

    const switchView = (page) => {
        if (!PAGES.includes(page)) return;
        state.page = page;
        render.showPage(page);
        // Charts drawn while their page was hidden have 0 size, so re-measure now
        charts.resizeAll();
        window.scrollTo(0, 0);
    };

    const setDashboardPeriod = (period) => {
        if (!PERIOD_LABELS[period]) return;
        state.dashPeriod = period;
        state.dashOffset = 0;
        refreshDashboardPeriod();
        refreshControls();
        charts.resizeAll();
    };

    // dir = -1 (earlier) or +1 (later). The arrows are disabled outside the data's range.
    const stepPeriod = (dir) => {
        const next = state.dashOffset + dir;
        const range = dateUtils.getPeriodRange(state.dashPeriod, next);
        if (next > 0 || (dir < 0 && range.to < expenseData.earliestDate(data.expenses))) return;
        state.dashOffset = next;
        refreshDashboardPeriod();
    };

    const resetPeriod = () => {
        state.dashOffset = 0;
        refreshDashboardPeriod();
    };

    const setReportPeriod = (period) => {
        if (!REPORT_PERIODS.includes(period)) return;
        const { report } = state;
        report.period = period;
        if (period === 'custom' && (!report.start || !report.end)) {
            // Give "Custom" something to show straight away: the last 30 days
            const now = new Date();
            now.setHours(0, 0, 0, 0);
            report.start = localISO(addDays(now, -29));
            report.end = localISO(now);
            ui.setReportRangeInputs(report.start, report.end);
        }
        refreshReports();
        refreshControls();
        charts.resizeAll();
    };

    const applyReportRange = () => {
        const { start, end } = ui.readReportRangeInputs();
        if (!start || !end) {
            render.showToast('Please select both start and end dates', 'error');
            return;
        }
        if (start > end) {
            render.showToast('Start date must be before end date', 'error');
            return;
        }
        Object.assign(state.report, { period: 'custom', start, end });
        refreshReports();
        refreshControls();
        charts.resizeAll();
        render.showToast('Date range applied');
    };

    const clearReportRange = () => {
        state.report.start = '';
        state.report.end = '';
        ui.setReportRangeInputs('', '');
        setReportPeriod('monthly');
    };

    const toggleTheme = () => {
        const html = document.documentElement;
        const next = html.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
        html.setAttribute('data-theme', next);
        storage.saveTheme(next);
        render.themeToggle(next);
        // Only the charts depend on the theme in script (everything else follows CSS variables):
        // rebuild them, then refill them.
        charts.rebuild();
        refreshDashboard();
        refreshReports();
        charts.resizeAll();
    };

    const exportData = () => {
        if (data.expenses.length === 0) {
            render.showToast('No data to export', 'error');
            return;
        }
        const csv = expenseData.toCsv(data.expenses, data.categories);
        ui.downloadFile(`expenses_${localISO(new Date())}.csv`, csv, 'text/csv');
        render.showToast('Data exported');
    };

    const escapePressed = () => {
        closeExpenseModal();
        closeCategoryModal();
        closeNameModalIfNamed();
    };

    // ---- start-up ------------------------------------------------------------------------------

    const actions = {
        switchView,
        toggleTheme,
        openNameModal,
        saveName,
        closeNameModalIfNamed,
        openExpenseModal,
        closeExpenseModal,
        submitExpenseForm,
        editExpense,
        deleteExpense,
        openCategoryModal,
        closeCategoryModal,
        submitCategory,
        deleteCategory,
        setDashboardPeriod,
        stepPeriod,
        resetPeriod,
        setReportPeriod,
        applyReportRange,
        clearReportRange,
        filterExpenses: refreshExpensesList,
        exportData,
        escapePressed,
    };

    const init = () => {
        render.greeting(data.name);
        render.themeToggle(document.documentElement.getAttribute('data-theme'));
        ui.bind(actions);
        ui.setExpenseDate(localISO(new Date()));
        charts.init();
        refreshAll();
        if (loaded.invalidDropped > 0) {
            // Rewrite storage without the unusable rows that were skipped on load.
            storage.saveExpenses(data.expenses);
            const n = loaded.invalidDropped;
            render.showToast(
                `Removed ${n} blank/invalid ${n === 1 ? 'entry' : 'entries'} from storage`,
            );
        }
        // Charts measure text when they are drawn, so redraw them once the web font has loaded.
        if (document.fonts && document.fonts.ready) {
            document.fonts.ready.then(() => {
                charts.rebuild();
                refreshDashboard();
                refreshReports();
                charts.resizeAll();
            });
        }
        // "Today" goes stale if the tab stays open past midnight: refresh when it regains focus.
        document.addEventListener('visibilitychange', () => {
            if (!document.hidden) refreshDashboard();
        });
        if (!data.name) openNameModal();
    };

    init();
})((window.ExpenseTracker = window.ExpenseTracker || {}));
