# finoloai-dashboard

The **Finolo AI web app**: Next.js 16 (App Router), TypeScript, Tailwind CSS v4 and Recharts. It talks to the
[finoloai-app](https://github.com/FinoloAI/finoloai-app) API and is deployed by
[finoloai-infra](https://github.com/FinoloAI/finoloai-infra).

## Pages

| Route | What it shows |
|---|---|
| `/` | Landing page |
| `/methodology` | How every metric is calculated (beta, GARCH, LSTM, Sharpe, drawdown, correlation, risk share, Strategy Lab), and what Finolo does not do. Public |
| `/signup`, `/login` | Accounts (session cookie set by the API) |
| `/dashboard` | **Portfolio risk**: KPIs, portfolio vs NIFTY 50 (return, volatility, Sharpe, max drawdown), growth of ₹100, holdings with beta / volatility / GARCH volatility / drawdown / risk share, correlation heatmap, sector mix. 3M / 6M / 1Y / 2Y windows |
| `/screener` | NIFTY 50 filtered by the user's own min/max bounds and sectors, sortable by any column. Data is delayed |
| `/lab` | **Strategy Lab**: pick a preset (e.g. the notebook's 2022 bear phase) or custom dates, a model and a universe; compare four selection rules against NIFTY 50 over the following holding period |
| `/settings` | Connect / update / disconnect Groww (TOTP or API key), demo portfolio, default window, password, sign out everywhere, delete account |

There are deliberately **no buy/sell/hold signals, ratings or recommendations** anywhere in the UI. See
"Why there are no recommendations" in finoloai-app.

## How it talks to the API

The browser only ever calls this origin. `next.config.ts` rewrites `/api/*` to `BACKEND_URL`, so the API's
session cookie is first-party (`HttpOnly`, `SameSite=Lax`, `Secure` in production). `src/proxy.ts` does an
optimistic redirect to `/login` when there is no session cookie; the API still checks the session on every request.

`BACKEND_URL` is read at **build time** (rewrites are compiled into the standalone server):

- local dev: `http://127.0.0.1:8000` (default)
- Docker / finoloai-infra: `http://api:8000` (set by CI as a build arg)

## Develop

```bash
npm install
npm run dev          # http://localhost:3000 (start finoloai-app on :8000 first)
npm run lint
npm run build
```

> This project uses Next.js 16, which renames `middleware.ts` to `proxy.ts` and enables Cache Components.
> Read `node_modules/next/dist/docs/` before changing framework-level code (see `AGENTS.md`).

## Charts and accessibility

Chart colors are CSS tokens in `src/app/globals.css`: four categorical slots (validated for colour-vision
deficiency in light and dark mode), a neutral dashed style for benchmarks, and a blue ↔ gray ↔ red diverging
scale for correlation. Every chart has a legend, a hover tooltip and the same numbers in a table or labels.

## CI / CD

`.github/workflows/ci.yml` lints and builds on every PR and builds the Docker image. Pushes to `main` and
`v*` tags publish `ghcr.io/finoloai/finoloai-dashboard` (`latest`, `sha-…`, semver).
