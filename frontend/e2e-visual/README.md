# Visual verification harness

Renders the real frontend (Vite dev server, real chromium) with every `/api/*` request intercepted in the browser and answered from fake fixtures. No backend, Plaid, Claude, or `.env` needed.

## Run

```
cd frontend
npm run shots                              # all scenarios
npm run shots -- --only budgets            # name substring
npm run shots -- --viewports 1280          # override widths
npm run shots -- --out /tmp/shots          # output directory
```

Screenshots land in `frontend/e2e-visual/out/<scenario>-<width>.png` (gitignored). The run prints a summary table and exits non-zero if any scenario has an unmocked `/api` call, a request leaving localhost, a console or page error, a failed request, or horizontal overflow.

Setup: `npm ci` is enough; `playwright` has no install script and downloads no browser. The harness uses a preinstalled chromium (it falls back to `/opt/pw-browsers/chromium` if present). Do not run `playwright install` here. Use `--port <n>` or `SHOTS_PORT` if 5199 is taken; the harness refuses to start when the port is busy.

## Add a scenario

Append to `baseScenarios` in `scenarios.mjs`: `{ name, path, data, before(page), after(page), viewports, theme }`. `data` overrides `buildScenarioData()` in `fixtures.mjs` (`empty`, `delayMs`, `errors`, `rateLimitSync`, or any dataset key). Landing scenarios scroll to a section and set `viewportOnly` to capture just the viewport; `landing-demo-off` blanks the demo credentials in the served AuthContext module. Set `expectConsoleErrors` for scenarios that force API errors and `allowPending` for loading states. New endpoints go in `resolveApiCall`.

## Guardrails

- Fake data only (`user@example.test`); fake tokens are seeded into sessionStorage, never real ones.
- The app talks to `http://api.mock.test`, which only exists as a Playwright route. Non-localhost requests are aborted and fail the scenario.
- Dev only: nothing here is imported by `src/` except the fixture test, and `playwright` is a devDependency.
- The harness stops only the dev server it started (port 5199).
