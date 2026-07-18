# Smart Stadium Management System — hack2skill submission

## Run it locally (VS Code)
```bash
npm create vite@latest smart-stadium -- --template react
cd smart-stadium
npm install
npm install recharts
```
Then:
1. Delete the generated `src/App.jsx`.
2. Copy `StadiumApp.jsx` into `src/` and rename it to `App.jsx`.
3. Copy `src/mockPeople.js`, `src/mockPeopleLogic.js`, `src/stadiumLogic.js`, `src/stadiumLogic.test.js`, `src/mockPeopleLogic.test.js` into your project's `src/` folder.
4. `code .` to open in VS Code, then `npm run dev` and open the printed `localhost` URL.
5. `npm install -D jest` and add `"test": "jest"` under `"scripts"` in `package.json`, then `npm test`.

No `.env`, no API key, nothing to hide from GitHub — the mock-data approach means the whole thing runs with just `npm install && npm run dev`.

## Files
- `StadiumApp.jsx` — the full app. Rename to `App.jsx` inside your project's `src/` folder (see run instructions). Views: Home, Stadium Detail, Seat Booking, Events, Dashboard, AI Assistant, Admin.
- `src/mockPeople.js` — **150 mock attendee records** (name, age, gender, city, stadium, event, gate, ticket type, check-in status) used to power the GenAI-style features **without any API key or network call**.
- `src/mockPeopleLogic.js` — the local analytics/insight engine: aggregates `mockPeople.js` into gate-congestion, demographics, check-in rate, etc., and composes the Dashboard's crowd briefing and the Assistant's chat answers from those stats.
- `src/stadiumLogic.js` — pure business logic for booking (seat generation, occupancy math, double-booking guard, form validation).
- `src/stadiumLogic.test.js`, `src/mockPeopleLogic.test.js` — Jest test suites (34 tests total, all passing).
- `package.json` — `npm install && npm test` runs the suite.

## No API key needed
Both "AI" features — the Dashboard's **AI Crowd Insight** button and the **AI Assistant** chat — are implemented as local, rule-based logic over the 150-person mock dataset in `mockPeople.js`. There's no `fetch` to any external service anywhere in the app, so nothing to configure, no key to keep out of GitHub, and no CORS/auth issues when you run it locally or deploy it.

If you later want genuinely generative (LLM) answers instead of templated ones, swap `generateCrowdInsight` / `answerAssistantQuestion` in `mockPeopleLogic.js` for a call to your own backend proxy that holds an Anthropic API key server-side — never put a real API key in client-side code.

## How each grading area was addressed

**Code quality** — component-per-view structure, shared `Card`/`Btn`/`Pill` primitives instead of repeated inline styles, pure logic separated from UI, dead code and unused variables removed (verified with ESLint — 0 warnings), verified to bundle cleanly with esbuild.

**Security**
- Client-side double-booking guard: `bookSeatSafely` checks a seat is still `available` before booking and returns `null` otherwise; the UI shows "that seat was just taken" instead of silently overwriting state.
- All text inputs are length-capped (`maxLength`) and admin numeric input (capacity) is validated as a bounded positive number before being accepted — rejects `0`, negative, non-numeric, and unrealistic values.
- No `dangerouslySetInnerHTML` anywhere — all user-entered text (stadium names, chat messages, admin form fields) is rendered through normal JSX, so React escapes it automatically; no injection surface.
- No external network calls at all, so there's no API key to leak and no third-party data exfiltration surface.

**Efficiency** — derived dashboard data (`occData`, `pieData`, `gateData`, revenue, parking totals) is wrapped in `useMemo` so charts don't recompute on unrelated re-renders. Booking updates seats immutably per-stadium instead of rebuilding the whole state tree. The mock-data analytics run synchronously over a fixed 150-row array, so cost is trivial and predictable (no network latency to design around).

**Testing** — `src/stadiumLogic.js` and `src/mockPeopleLogic.js` are fully unit tested: seat-count generation, determinism, occupancy math (including rounding), double-booking prevention, revenue totals, form validation, gate-load aggregation, demographics, check-in rate, and the chatbot's intent matching. Run with:
```
npm install
npm test
```
Result: `Tests: 34 passed, 34 total`.
(The React components themselves aren't unit tested here — for a production repo, add React Testing Library tests for `Booking` and `Admin` next.)

**Accessibility**
- Every seat is a real `<button>` with a descriptive `aria-label` (row, seat, price, status) and is keyboard-operable — not a bare `<div onClick>`.
- Booked seats show a `×` glyph in addition to color, so status isn't conveyed by color alone (WCAG 1.4.1).
- All form inputs use `<label htmlFor>` linked to an `id`, not just visual proximity.
- Visible focus rings (`:focus-visible`) on every interactive element; `prefers-reduced-motion` respected.
- Live regions (`aria-live="polite"`, `role="log"`, `role="status"/"alert"`) announce AI responses, booking confirmations, and errors to screen readers.
- Clickable cards (stadium tiles) are reachable by keyboard (`tabIndex`, `role="button"`, Enter/Space handling), not mouse-only.

**Problem statement alignment** — every listed feature is implemented: stadium directory with search/filter, interactive seat booking (bowl-style stand layout with row/seat grid), event management, crowd dashboard (occupancy %, gate congestion, seat availability), parking & facilities (slots, food courts, washrooms, exits, accessibility — shown per-stadium and aggregated on the dashboard), and an admin panel that adds stadiums, adds events, **and lists all bookings**. GenAI-style intelligence is integrated twice — an AI Crowd Insight generator and a data-grounded AI Assistant chatbot — both driven by a realistic 150-person mock dataset instead of a live model call, so the demo runs anywhere with zero setup.
