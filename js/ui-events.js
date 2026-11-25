// The boundary between the DOM and the app's actions: event listeners (using delegation for the
// buttons that are generated or repeated) plus the small helpers that read and drive the forms
// and modals. It never decides what an action does; app.js does.
(function (App) {
    'use strict';

    const { byId, setText } = App.utils;

    // ---- modals --------------------------------------------------------------------------------

    const showModal = (id) => {
        byId(id).hidden = false;
    };
    const hideModal = (id) => {
        byId(id).hidden = true;
    };

    // Expense modal
    const setExpenseDate = (iso) => {
        byId('date').value = iso;
    };

    const showAddExpenseForm = (todayISO) => {
        byId('expenseForm').reset();
        setExpenseDate(todayISO);
        setText('modalTitle', 'Add expense');
        setText('modalSubmitBtn', 'Add expense');
        showModal('expenseModal');
        byId('amount').focus();
    };

    const showEditExpenseForm = (expense) => {
        byId('amount').value = expense.amount;
        byId('category').value = expense.category;
        byId('date').value = expense.date;
        byId('note').value = expense.note || '';
        setText('modalTitle', 'Edit Expense');
        setText('modalSubmitBtn', 'Save Changes');
        showModal('expenseModal');
        byId('amount').focus();
    };

    const hideExpenseModal = () => {
        hideModal('expenseModal');
        byId('expenseForm').reset();
    };

    const readExpenseForm = () => ({
        amount: byId('amount').value,
        category: byId('category').value,
        date: byId('date').value,
        note: byId('note').value,
    });

    // Used after creating a category from inside the expense form.
    const selectExpenseCategory = (id) => {
        byId('category').value = id;
    };

    // Category modal
    const showCategoryForm = ({ title, name, color }) => {
        setText('catModalTitle', title);
        byId('catName').value = name;
        byId('catColor').value = color;
        showModal('catModal');
        byId('catName').focus();
    };

    const hideCategoryModal = () => hideModal('catModal');

    const readCategoryForm = () => ({
        name: byId('catName').value.trim(),
        color: byId('catColor').value,
    });

    // Welcome / name modal
    const showNameModal = ({ title, name }) => {
        setText('welcomeTitle', title);
        byId('nameInput').value = name;
        showModal('welcomeModal');
        byId('nameInput').focus();
    };

    const hideNameModal = () => hideModal('welcomeModal');

    const readNameInput = () => byId('nameInput').value;

    // ---- other inputs --------------------------------------------------------------------------

    const readExpenseFilters = () => ({
        search: (byId('searchExpensesFull').value || '').toLowerCase(),
        category: byId('filterCategoryFull').value,
    });

    const readReportRangeInputs = () => ({
        start: byId('startDate').value,
        end: byId('endDate').value,
    });

    const setReportRangeInputs = (start, end) => {
        byId('startDate').value = start;
        byId('endDate').value = end;
    };

    const downloadFile = (filename, text, type) => {
        const blob = new Blob([text], { type });
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = filename;
        a.click();
        window.URL.revokeObjectURL(url);
    };

    // ---- event wiring --------------------------------------------------------------------------

    // data-action value -> handler(element). Buttons carry their parameters as data-* attributes.
    const buildClickHandlers = (actions) => ({
        'switch-view': (el) => actions.switchView(el.dataset.view),
        'toggle-theme': () => actions.toggleTheme(),
        'open-name-modal': () => actions.openNameModal(),
        'open-expense-modal': () => actions.openExpenseModal(),
        'close-expense-modal': () => actions.closeExpenseModal(),
        'edit-expense': (el) => actions.editExpense(el.dataset.id),
        'delete-expense': (el) => actions.deleteExpense(el.dataset.id),
        'open-category-modal': (el) => actions.openCategoryModal(null, el.dataset.pick === 'true'),
        'close-category-modal': () => actions.closeCategoryModal(),
        'edit-category': (el) => actions.openCategoryModal(el.dataset.id),
        'delete-category': (el) => actions.deleteCategory(el.dataset.id),
        'set-dashboard-period': (el) => actions.setDashboardPeriod(el.dataset.dashPeriod),
        'set-report-period': (el) => actions.setReportPeriod(el.dataset.reportPeriod),
        'apply-report-range': () => actions.applyReportRange(),
        'clear-report-range': () => actions.clearReportRange(),
        'step-period': (el) => actions.stepPeriod(Number(el.dataset.dir)),
        'reset-period': () => actions.resetPeriod(),
        'export-csv': () => actions.exportData(),
    });

    const bind = (actions) => {
        const clickHandlers = buildClickHandlers(actions);

        document.addEventListener('click', (event) => {
            const el = event.target.closest('[data-action]');
            const handler = el && clickHandlers[el.dataset.action];
            if (!handler) return;
            if (el.tagName === 'A') event.preventDefault(); // nav links use href="#"
            handler(el);
        });

        document.addEventListener('keydown', (event) => {
            if (event.key === 'Escape') actions.escapePressed();
        });

        // Forms
        const onSubmit = (id, handler) =>
            byId(id).addEventListener('submit', (event) => {
                event.preventDefault();
                handler();
            });
        onSubmit('expenseForm', actions.submitExpenseForm);
        onSubmit('categoryForm', actions.submitCategory);
        onSubmit('nameForm', actions.saveName);

        // A click on the dark backdrop itself (not on the panel) closes a modal.
        const onBackdropClick = (id, handler) =>
            byId(id).addEventListener('click', (event) => {
                if (event.target === event.currentTarget) handler();
            });
        onBackdropClick('expenseModal', actions.closeExpenseModal);
        onBackdropClick('catModal', actions.closeCategoryModal);
        onBackdropClick('welcomeModal', actions.closeNameModalIfNamed);

        // Inputs
        byId('searchExpensesFull').addEventListener('input', actions.filterExpenses);
        byId('filterCategoryFull').addEventListener('change', actions.filterExpenses);
    };

    App.ui = {
        bind,
        setExpenseDate,
        showAddExpenseForm,
        showEditExpenseForm,
        hideExpenseModal,
        readExpenseForm,
        selectExpenseCategory,
        showCategoryForm,
        hideCategoryModal,
        readCategoryForm,
        showNameModal,
        hideNameModal,
        readNameInput,
        readExpenseFilters,
        readReportRangeInputs,
        setReportRangeInputs,
        downloadFile,
    };
})((window.ExpenseTracker = window.ExpenseTracker || {}));
