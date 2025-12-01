# Reservation Timeline

Single-day reservation board for restaurants. You get a drag-enabled timeline (11:00–00:00, 15‑minute slots), basic filtering, and conflict validation. There is no backend, reporting, or autoscheduling logic here—data is in-memory.

![Reservation timeline preview](docs/timeline.png)

## Stack
- React 18 + TypeScript + Vite (plain SPA, no routing)
- Zustand for reservation state + undo/redo history
- @dnd-kit/core for drag sensors/overlays
- Tailwind utility classes for layout
- Vitest + Testing Library for component/helper tests

## Setup
```bash
npm install
npm run dev    # http://localhost:5173
npm test       # vitest run
npm run build  # optional prod bundle
```

Seed data lives in `src/data/seed-reservations.json` (60 non-overlapping bookings spread across the 20 tables and full service window) and is always shown when you run `npm run dev`. For stress runs:
```bash
npm run stress:generate -- 200 2025-10-15   # write sequential demo data
npm run dev:stress                          # launch UI with generated data
npm run stress:reset                        # clear generated file, back to seed
```
Pass a count/date after `--` to `stress:generate` (defaults still apply). The generator walks table-by-table, stacking non-overlapping blocks through the service window and spilling into the next day when needed, so stress datasets stay readable instead of dumping 200 reservations on a single evening. Clearing the file (or just running `npm run dev`) falls back to the seed data instantly.

## How It Works
- **Rendering**: the timeline precomputes slot metadata based on zoom and memoizes sector→table maps. Each table row renders only filtered reservations and uses helper functions for `left`/`width` so visual blocks and drag math share the same conversions.
- **State**: Zustand keeps reservations, selection, drag-to-create info, toast/dialog state, and bounded undo history. Components subscribe to slices rather than reading the entire store.
- **Drag/resize**: @dnd-kit reports pointer deltas; custom `snapToGrid` and `pixelToMinutes` translate them into slot offsets. Updates are blocked if the move/resize would leave service hours, exceed capacity, or overlap. Conflicts surface as red badges + toast suggestions; the user can override overlaps via a modal.
- **Conflict detection**: `evaluateReservationConflicts` iterates table-by-table, sorts reservations by start time, and only compares adjacent entries. It tags each block with overlap/capacity/hour violations; that info feeds the tooltip, toast suggestions, and override dialog.

## Tests (Vitest)
- Reservation block rendering + resize handles (`tests/reservationBlock.test.tsx`)
- Drag-to-create store behaviour (`src/__tests__/drag-to-create.test.tsx`)
- Conflict helper edge cases (`tests/conflicts.test.ts`)
- Timeline filters/search (`tests/reservationTimelineFilters.test.tsx`)
- App bootstrap smoke test (`tests/App.test.tsx`)

These cover the acceptance “happy path” (create), drag/move, conflict detection, filtering, and resize validation. There are no end-to-end tests.

## Current Limitations
- Day view only; no multi-day/week switch.
- No backend persistence, auth, or realtime sync—refresh wipes your changes.
- Not optimized for thousands of tables (no virtual scroll). Works well with a few hundred reservations.
- Bonus items from the spec (auto-scheduler, analytics, waitlist, mobile view, exports, accessibility extras) are not implemented.
- Screenshot/GIF handling is manual; `docs/timeline.png` is a placeholder you can replace.
