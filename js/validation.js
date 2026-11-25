// Normalisation and validation boundaries. Everything downstream (rendering, aggregation) can
// assume the shapes these functions guarantee.
(function (App) {
    'use strict';

    const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

    // Saved categories are an object keyed by id: { [id]: { name, color } }.
    // Anything else (array, null, a primitive) is treated as "no categories".
    const normalizeCategories = (raw) =>
        raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};

    // A saved expense is usable only with a finite amount, a known category and a YYYY-MM-DD date.
    // Unusable rows (e.g. blank entries written by an old double-submit bug) are dropped so one
    // bad row can't crash every page.
    const isValidExpense = (e, categories) =>
        Boolean(
            e && Number.isFinite(e.amount) && categories[e.category] && DATE_PATTERN.test(e.date),
        );

    const normalizeExpense = (e) => ({ ...e, note: e.note || '' });

    // Raw expense-form strings -> a clean { amount, category, date, note }, or null if invalid.
    const validateExpenseInput = (raw, categories) => {
        const amount = parseFloat(raw.amount);
        const { category, date } = raw;
        const note = raw.note.trim();
        if (!Number.isFinite(amount) || amount < 0 || !categories[category] || !date) return null;
        return { amount, category, date, note };
    };

    // Returns 'empty', 'duplicate' (case-insensitive name clash with another category), or null.
    const validateCategoryInput = ({ name }, categories, editingId) => {
        if (!name) return 'empty';
        const taken = Object.keys(categories).some(
            (id) => id !== editingId && categories[id].name.toLowerCase() === name.toLowerCase(),
        );
        return taken ? 'duplicate' : null;
    };

    App.validation = {
        normalizeCategories,
        isValidExpense,
        normalizeExpense,
        validateExpenseInput,
        validateCategoryInput,
    };
})((window.ExpenseTracker = window.ExpenseTracker || {}));
