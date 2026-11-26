# Expense Tracker

A private, no-signup expense tracker. Create your own categories, log spending, and see where your money goes.

## Features
- **Personal greeting**: asks for your first name on the first visit, then greets you with "Good morning / afternoon / evening, <name>". Use *Change name* in the sidebar to update it.
- **Add expense**: a full-strength button at the top of the left sidebar, visible on every page and never covering content. On phones the sidebar becomes a top bar, so the same action is a round **+** button at the bottom right.
- **Theme**: the light / dark switch sits in the left sidebar, directly above *Change name*. The choice is remembered.
- **Your own categories**: nothing is pre-defined. Create, rename, recolour or delete categories on the **Categories** page (or with *+ New category* while adding an expense).
- **Dashboard**: a Week / Month / Year switch and a **‹ ›** period control at the top drive everything below. It shows:
  - **Stat cards**: a wide hero card with the total spent in the selected period and how it compares with the previous one (for example *29% less than last week*), then a *Today* card (what you have spent today, whatever period is selected) and a *Top category* card. *Current* jumps back to the present when you are looking at an earlier period.
  - **One chart**: a colour key above it lists the categories that have spending in the period shown. It is a stacked, colour-coded bar per day (week / month view) or per month (year view), with the running average drawn over it as a dashed line. The key above the chart shows the average amount (per day, or per month in the year view). All bars are styled identically.
    - The line is a running average. Each point is the average spent per day from the start of the period up to and including that day, so on a Thursday in the week view it is (Mon + Tue + Wed + Thu) ÷ 4. The month view averages per day since the 1st, and the year view averages per month since January. Days with no spending count as zero. Future days have no point.
    - The tooltip appears when the pointer is over a bar, or anywhere in the bottom quarter of a day's column (so short bars and days with no entries are easy to hover). It shows that day's (or month's) spending by category, the running average and the total. Hovering elsewhere, or over future days, shows nothing.
  - **Cards**: the chart, *Where it went* and *Latest* each sit in their own card.
  - **Where it went**: categories with spending, biggest first, each with its amount and share.
  - **Latest**: the six newest expenses, each with an *Edit* button. *View all* opens the Expenses page.
  - Until the first category exists, the dashboard shows a setup prompt instead.
  - Expenses can also be edited and deleted from the **Expenses** page.
- **Expenses**: full list with note search and category filter; add, edit, delete.
- **Reports**: weekly / monthly / yearly / custom range, category table with change vs. previous period, weekday pattern, top 5 expenses, CSV export.
- Responsive layout: on narrow screens the sidebar becomes a top bar that holds the navigation, the theme switch and *Change name*.
- Amounts are shown in ₹ (rupees) with Indian digit grouping (₹1,53,070). Chart axes switch to L (lakh) and Cr (crore) for large values. CSV export keeps plain numbers.

## Deploying
It is a static site: upload `index.html`, `style.css`, `chart.min.js` and the `js/` folder to any static host (GitHub Pages, Netlify, Vercel, Cloudflare Pages, or any web server). No build step or backend. Open `index.html` to use it; the `package.json`, ESLint and Prettier files are for development only and are not needed to deploy.

## Data & privacy
Everything is stored in each visitor's own browser (`localStorage`). Nothing is sent to a server, no login is needed, and data does not sync across devices or browsers. Clearing browser data deletes it, so use *Export CSV* for backups.

Data saved by the older version is kept: its old categories are recreated automatically so existing expenses still appear.

## Code structure
Plain scripts loaded in order by `index.html`; each module attaches to a shared `ExpenseTracker` namespace. No bundler.

| File | Responsibility |
| --- | --- |
| `js/constants.js` | Storage keys, labels, palette, legacy-category table |
| `js/utils.js` | Tiny DOM / formatting helpers |
| `js/date-utils.js` | Pure date maths: local ISO dates, Monday weeks, period ranges, trend / average buckets |
| `js/validation.js` | Normalising and validating saved data and form input |
| `js/storage.js` | All `localStorage` access and older-data compatibility |
| `js/expense-data.js` | Pure filtering, sorting, totals, trend and running-average aggregation, report / dashboard summaries, CSV |
| `js/charts.js` | Everything Chart.js (dashboard bar-and-average-line chart, weekday) |
| `js/render.js` | HTML helpers and DOM rendering |
| `js/ui-events.js` | Event listeners (delegated via `data-action`), form and modal helpers |
| `js/app.js` | State and coordination: decides what to refresh after each action |

## Development
```
npm install
npm run lint
npm run format:check   # or: npm run format
```

Fonts: IBM Plex Sans, self-hosted in `fonts/` under the SIL Open Font License (`fonts/OFL-LICENSE.txt`).
