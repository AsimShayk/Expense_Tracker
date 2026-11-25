// Small DOM and formatting helpers with no application knowledge.
(function (App) {
    'use strict';

    const byId = (id) => document.getElementById(id);

    const setText = (id, text) => {
        const el = byId(id);
        if (el) el.textContent = text;
    };

    // Indian digit grouping (12,34,567.00). Intl.NumberFormat ships with the browser.
    const inrFull = new Intl.NumberFormat('en-IN', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
    });
    const inrWhole = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 0 });

    // Exact amount for tables and tooltips: ₹1,53,070.50
    const money = (n) => '₹' + inrFull.format(n);

    // Whole rupees for headline figures and axes: ₹1,53,071
    const moneyWhole = (n) => '₹' + inrWhole.format(n);

    // Chart-axis ticks: whole rupees, then lakh (L) and crore (Cr) once the numbers get long.
    const trimmed = (n) => String(Number(n.toFixed(1)));
    const moneyAxis = (v) => {
        const a = Math.abs(v);
        if (a >= 1e7) return '₹' + trimmed(v / 1e7) + 'Cr';
        if (a >= 1e5) return '₹' + trimmed(v / 1e5) + 'L';
        return moneyWhole(v);
    };

    // Black or white text, whichever reads better on a category colour (#rrggbb).
    const readableOn = (hex) => {
        const channel = (i) => {
            const c = parseInt(hex.slice(1 + i * 2, 3 + i * 2), 16) / 255;
            return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
        };
        const lum = 0.2126 * channel(0) + 0.7152 * channel(1) + 0.0722 * channel(2);
        return (lum + 0.05) / 0.05 > 1.05 / (lum + 0.05) ? '#000' : '#fff';
    };

    const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;

    const cssVar = (name) =>
        getComputedStyle(document.documentElement).getPropertyValue(name).trim();

    // Escapes text for use inside HTML text nodes.
    const scratch = document.createElement('div');
    const escapeHtml = (s) => {
        scratch.textContent = s;
        return scratch.innerHTML;
    };

    // Active/inactive state of the segmented buttons is the primary/secondary button style.
    const setActive = (el, on) => {
        el.classList.toggle('btn-primary', on);
        el.classList.toggle('btn-secondary', !on);
        el.setAttribute('aria-pressed', String(on));
    };

    App.utils = {
        byId,
        setText,
        money,
        moneyWhole,
        moneyAxis,
        readableOn,
        plural,
        cssVar,
        escapeHtml,
        setActive,
    };
})((window.ExpenseTracker = window.ExpenseTracker || {}));
