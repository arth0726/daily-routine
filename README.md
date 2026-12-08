# Daily Routine Tracker

A free, backend-less habit tracker for GitHub Pages. Data is saved in your browser (localStorage).

## Structure
- `index.html` - app shell
- `css/style.css` - design system, light/dark themes, responsive layout
- `js/store.js` - data layer: saving, validation, migration, JSON backup/restore
- `js/stats.js` - analytics and streak calculations (rules are documented at the top of the file)
- `js/templates.js` - ready-made routine templates (edit this file to add your own)
- `js/pdf.js` - small dependency-free PDF writer
- `js/reports.js` - daily, weekly and monthly PDF reports
- `js/reminders.js` - browser notifications (only with permission)
- `sw.js` - tiny service worker so reminders also work on phones
- `js/app.js` - UI: Today, Analytics, Calendar, Goals, Tasks, Settings, modals
- `classic.html` - the previous version, kept so nothing is lost

## Run locally
Double-click `index.html`, or use the VS Code "Live Server" extension.

## Publish
`git add .` -> `git commit -m "message"` -> `git push`. GitHub Pages updates in about a minute.
