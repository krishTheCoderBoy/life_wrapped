# Implementation progress

## Implemented in the workspace

The Next.js dashboard connects to FastAPI and shares account data with the original planner. Twelve module screens support data entry and editing. The living landscape has four phases, automatic preview, parallax, reduced motion and contextual module previews.

Tasks support repeat scheduling, ordering, checklists and completion undo. Calendar views include daily time blocks, conflict detection and focus sessions. Domain extensions include habit streaks, exercise sets and records, finance categories by currency, learning tracks, linked goals, packing lists, journal mood history and yearly story chapters.

SQLAlchemy supports local SQLite and PostgreSQL, with seven Alembic revisions. Account features include preferences, recovery, verification, profile images, export and deletion. Celery workflows produce opt-in local-time briefings and reminders.

The agent has scoped context, explicit journal and finance consent, approved memory, persistent history and user-reviewed create/reschedule proposals. Its provider adapter supports configured fallback, request and budget reservations, optional tool calls and opt-in provider streaming. The Next.js agent screen consumes server-sent progress and renders streamed draft text, presents validated proposals and restores pending reviews after a refresh.

## Verification status

Eight backend regression tests passed before the request to pause testing. Earlier production builds, lint runs and desktop/mobile browser flows covered earlier revisions. The expanded browser run passed three of four cases; an ambiguous title selector was corrected afterward. Later changes, including streaming, remain untested at the user's request.

## Outstanding

- Ten frames sampled across the supplied recording; detailed hover timing remains unverified.
- Live PostgreSQL/Neon, Redis delivery, SMTP delivery and provider calls require configured services. Windows Application Control blocked a native LangGraph dependency in the available runtime.
- Specialist workflow depth, responsive visual polish, complete interaction coverage and production acceptance remain open. The written feature inventory is the release checklist.

Added direct planner navigation, browser voice dictation, workout proposals shared with Calendar, daily water logging and opt-in hydration pop-ups. Demo account creation was removed. These changes have not been tested at the user?s request. Supabase migration awaits project configuration.

Port 8000 visual update (2026-12-28)
- Reworked Today, Wellness, Gym, Goals, Calendar and weekly review styling. Manual steps, daily exercise targets, individual sets and charts use saved entries.
- Node syntax checks passed. Chrome with isolated API fixtures at widths 1280 and 412 passed navigation, steps, workout creation and set toggling, quick task entry, water and review navigation. All eight disposable-database API tests passed outside the sandbox.
- Outstanding: pixel-level comparison across all screen sizes, real-device step sync and live end-to-end UI checks against FastAPI. The Next.js client was unchanged.
