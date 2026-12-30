# Working on Life Wrapped

Run backend tests from this directory using python -m unittest discover -s tests -v. The tests create a disposable database. Keep .env, session tokens, data.sqlite3 and personal exports private.

The Next.js client lives in frontend. It uses same-origin /api requests. Set BACKEND_ORIGIN when the API is served on a port other than 8000. Run npm run build and npx playwright test from frontend. Browser tests start isolated services and use a temporary database.

Record completed checks and outstanding requirements in PROGRESS.md. Use real account records for reports and maintain explicit approval for agent changes.