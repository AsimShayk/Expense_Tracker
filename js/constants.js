// Static configuration shared by every module.
(function (App) {
    'use strict';

    App.constants = {
        // localStorage keys. Changing any of these would orphan existing user data.
        STORAGE_KEYS: {
            expenses: 'expenses',
            categories: 'et_categories',
            name: 'et_name',
            theme: 'et_theme',
        },

        PAGES: ['dashboard', 'expenses', 'categories', 'reports'],
        REPORT_PERIODS: ['weekly', 'monthly', 'yearly', 'custom'],

        PERIOD_LABELS: {
            weekly: { current: 'This Week', previous: 'Last Week', name: 'Weekly' },
            monthly: { current: 'This Month', previous: 'Last Month', name: 'Monthly' },
            yearly: { current: 'This Year', previous: 'Last Year', name: 'Yearly' },
        },
        PERIOD_UNITS: { weekly: 'week', monthly: 'month', yearly: 'year' },

        // Label for the running-average line on the dashboard chart (the amount is added after it)
        AVERAGE_KEYS: {
            weekly: 'Average per day',
            monthly: 'Average per day',
            yearly: 'Average per month',
        },

        MONTHS: [
            'Jan',
            'Feb',
            'Mar',
            'Apr',
            'May',
            'Jun',
            'Jul',
            'Aug',
            'Sep',
            'Oct',
            'Nov',
            'Dec',
        ],
        MONTHS_LONG: [
            'January',
            'February',
            'March',
            'April',
            'May',
            'June',
            'July',
            'August',
            'September',
            'October',
            'November',
            'December',
        ],
        WEEKDAYS: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'],

        // Suggested colours for new categories, cycled by how many categories already exist.
        PALETTE: [
            '#6366f1',
            '#ef4444',
            '#10b981',
            '#f59e0b',
            '#3b82f6',
            '#ec4899',
            '#14b8a6',
            '#8b5cf6',
            '#f97316',
            '#84cc16',
        ],

        // There are no built-in categories: users create their own. This table only rescues
        // expenses saved by the older version, which used these fixed category ids.
        LEGACY_CATEGORIES: {
            food: { name: 'Food', color: '#ef4444' },
            travel: { name: 'Travel', color: '#3b82f6' },
            entertainment: { name: 'Entertainment', color: '#8b5cf6' },
            shopping: { name: 'Shopping', color: '#ec4899' },
            misc: { name: 'Miscellaneous', color: '#6b7280' },
        },

        MS_PER_DAY: 86400000,
    };
})((window.ExpenseTracker = window.ExpenseTracker || {}));
