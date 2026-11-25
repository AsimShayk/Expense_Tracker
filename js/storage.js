// All localStorage access: reading, writing, and the compatibility rules for older saved data.
// Key names and the saved shapes are a public contract with existing users' browsers.
(function (App) {
    'use strict';

    const { STORAGE_KEYS, LEGACY_CATEGORIES } = App.constants;
    const { normalizeCategories, isValidExpense, normalizeExpense } = App.validation;

    // localStorage can throw (private mode, blocked cookies), so every access goes through these.
    const read = (key) => {
        try {
            return localStorage.getItem(key);
        } catch {
            return null;
        }
    };
    const write = (key, value) => {
        try {
            localStorage.setItem(key, value);
        } catch {
            // Storage unavailable: the app keeps working in memory for this session.
        }
    };

    const loadCategories = () => {
        try {
            return normalizeCategories(JSON.parse(read(STORAGE_KEYS.categories) || '{}'));
        } catch {
            return {};
        }
    };

    const saveCategories = (categories) => {
        write(STORAGE_KEYS.categories, JSON.stringify(categories));
    };

    const saveExpenses = (expenses) => {
        write(STORAGE_KEYS.expenses, JSON.stringify(expenses));
    };

    const saveName = (name) => {
        write(STORAGE_KEYS.name, name);
    };

    const saveTheme = (theme) => {
        write(STORAGE_KEYS.theme, theme);
    };

    // Data from the older version referenced fixed category ids that no longer exist as built-ins.
    // Recreate those categories (mutating `categories`) so the expenses still show up.
    const restoreLegacyCategories = (list, categories) => {
        let restored = false;
        list.forEach((e) => {
            if (e && !categories[e.category] && LEGACY_CATEGORIES[e.category]) {
                categories[e.category] = { ...LEGACY_CATEGORIES[e.category] };
                restored = true;
            }
        });
        return restored;
    };

    // `categories` must already be loaded: expenses are validated against them.
    const loadExpenses = (categories) => {
        try {
            const parsed = JSON.parse(read(STORAGE_KEYS.expenses) || '[]');
            const list = Array.isArray(parsed) ? parsed : [];
            if (restoreLegacyCategories(list, categories)) saveCategories(categories);
            const valid = list.filter((e) => isValidExpense(e, categories));
            return {
                expenses: valid.map(normalizeExpense),
                invalidDropped: list.length - valid.length,
            };
        } catch (err) {
            console.warn('Could not read saved expenses:', err);
            return { expenses: [], invalidDropped: 0 };
        }
    };

    // Everything the app needs at start-up. `invalidDropped` is how many saved rows were unusable.
    const loadAppData = () => {
        const name = read(STORAGE_KEYS.name) || '';
        const categories = loadCategories();
        const { expenses, invalidDropped } = loadExpenses(categories);
        return { name, categories, expenses, invalidDropped };
    };

    App.storage = { loadAppData, saveExpenses, saveCategories, saveName, saveTheme };
})((window.ExpenseTracker = window.ExpenseTracker || {}));
