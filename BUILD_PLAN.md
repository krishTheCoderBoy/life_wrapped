# Life Wrapped 2027 build plan

## Reference and design

The attachment supplies the product specification. REFERENCE_ANALYSIS.md records the recording's availability and the feature inventory. The original visual direction uses a lakeshore, changing skies, pine silhouettes, serif display typography and quiet motion. CSS handles continuous movement, GSAP handles pointer parallax and Framer Motion handles list transitions. Reduced-motion preferences apply across these systems.

## Frontend

Build vertical slices in Next.js App Router. Keep shared account records behind a same-origin API. The dashboard links to twelve modules with contextual previews. Domain screens own their specialized interactions, including the daily timeline, habit calendar, fitness charts, financial ledgers and reflection views. Continue refining mobile layouts and keyboard navigation for each slice.

## Data and accounts

Use SQLAlchemy with the existing local SQLite dataset or a separate PostgreSQL database. Alembic revisions preserve existing data. Scope every read and write to the signed-in account. Check atomic writes, repeat submissions and cross-account attempts in regression tests.

## Agent and scheduling

Route requests to scoped LangGraph context tools. Validate proposed writes and apply them transactionally after user approval. Restrict provider requests and duration. Verify model compatibility and failures. Use Celery and Redis for timezone-local workflows and store deduplicated notifications.

## Acceptance

Track implemented paths and outstanding requirements in PROGRESS.md. Exercise desktop and mobile Chrome, migrations, account lifecycle, isolation, worker delivery and real provider configuration before release.
