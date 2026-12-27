# CloudSport

AI-powered sports prediction, analysis, and analytical ticket-building platform.
Predictions are model estimates, not guarantees. **Paystack checkout is test-mode
only; no real-money wagering, payouts, or betting-odds integration is supported.**

## Phase 1 scope (current)

- Auth (email/password, JWT)
- Fixture ingestion for one league (Premier League) via API-Football
- Single prediction market (match result) via Claude API reasoning over fetched stats
- One Paystack TEST-mode payment buys one prediction for one match
- Manual ticket builder (add / remove / view / combined probability)
- Dashboard: today's fixtures + predictions

See the project roadmap (tracked outside this repo) for later phases: explainability,
live analysis, personalization, additional sports, monetization, admin.

## Design system

CloudSport's visual language is built around *forecasting*, not betting — probability
and confidence are drawn (bands, gradients), not just printed as numbers.

| Token | Value | Use |
|---|---|---|
| `--ink` | `#0F1B2D` | Primary text, deep backgrounds |
| `--overcast` | `#EDF1F5` | App background |
| `--surface` | `#FFFFFF` | Cards |
| `--sunbreak` | `#E8A33D` | High confidence / positive signal |
| `--steel` | `#4C6B8A` | Moderate / uncertain signal |
| `--storm` | `#B5533C` | Low confidence / upset risk |

- **Display type**: Newsreader (serif) — headlines, scores, match titles
- **UI/body type**: IBM Plex Sans — everything else, especially data-dense areas
- **Layout**: left-aligned; a horizon-line divider separates settled results from
  upcoming fixtures; confidence renders as a gradient band, never a bare badge alone

Keep new UI consistent with these tokens (see `client/src/styles/tokens.css` and
`client/tailwind.config.js`) rather than introducing new colors/fonts ad hoc.

## Stack

- Client: React + Tailwind
- Server: Node/Express
- DB: PostgreSQL
- AI: Claude API (see `server/src/services/aiEngine.js`)
- Sports data: API-Football (see `server/src/services/dataProvider.js`)

## Setup — GitHub Codespaces only

This project is developed and run entirely on GitHub — no local machine or external
host required. A Codespace boots Node **and** Postgres together automatically.

**1. Add your keys as Codespaces secrets** (one-time, done on github.com):
   Repo → Settings → Secrets and variables → Codespaces → New repository secret.
   Add these secrets:
   - `API_FOOTBALL_KEY`
   - `ANTHROPIC_API_KEY`
   - `JWT_SECRET` (any long random string)
   - `PAYSTACK_SECRET_KEY` (Paystack TEST secret key beginning with `sk_test_`)
   - `BREVO_API_KEY`, `EMAIL_FROM`, `EMAIL_FROM_NAME`, and `APP_BASE_URL`
     for account email delivery
   Set `PREDICTION_PRICE_NGN` to the amount charged per prediction in NGN.

**2. Launch a Codespace**: repo page → **Code** → **Codespaces** → **Create codespace
   on main**. It builds automatically (`.devcontainer/`) with Node and Postgres both
   running, and your secrets already available as environment variables — no `.env`
   file to manage.

**3. Run the server** in the Codespace terminal:
   ```bash
   cd server
   npm run migrate
   npm run dev
   ```

## Database migrations

The backend is Express/Node.js only. Run migrations with node-pg-migrate:

```bash
cd server
npm run migrate
```

Set `DATABASE_URL` before migration. The account migration uses additive
`CREATE TABLE IF NOT EXISTS` and `ADD COLUMN IF NOT EXISTS` operations and does
not drop or truncate existing tables or rows.

## Render deployment

`render.yaml` configures the free-tier web service to run migrations in the
start command, before Express listens. The exact start command is:

```bash
npm run migrate && node src/index.js
```

Because migration failures stop the `&&` chain, the server does not start.
There is no unsupported `preDeployCommand`.

Configure the Render dashboard as follows:

| Setting | API service value |
|---|---|
| Service type | Web Service |
| Environment | Node |
| Root Directory | `server` |
| Build Command | `npm install` |
| Start Command | `npm start` |
| Health Check Path | `/health` |
| Branch | `task1-account-foundation` |
| Plan | Free |

For the static client:

| Setting | Client service value |
|---|---|
| Service type | Static Site |
| Root Directory | `client` |
| Build Command | `npm install && npm run build` |
| Publish Directory | `dist` |

Set `VITE_API_BASE` to the public API Web Service URL, for example
`https://cloudsport-api.onrender.com`.

## Render environment variables

| Variable | Required | Purpose |
|---|---:|---|
| `DATABASE_URL` | Yes | Render PostgreSQL connection string |
| `DATABASE_SSL` | Recommended | Set `true` for Render PostgreSQL |
| `JWT_SECRET` | Yes | JWT and session-signing secret |
| `JWT_EXPIRES_IN` | No | JWT lifetime; default `7d` |
| `NODE_ENV` | Yes | Set `production` |
| `PORT` | Render-managed | Express listen port |
| `APP_BASE_URL` | Yes | Public frontend URL used in email links |
| `PAYSTACK_SECRET_KEY` | Yes | Paystack TEST secret key (`sk_test_...` only) |
| `PREDICTION_PRICE_NGN` | Yes | Price per prediction in NGN; supports up to two decimals |
| `BREVO_API_KEY` | Yes | Brevo HTTPS API key |
| `EMAIL_FROM` | Yes | Verified Brevo sender address |
| `EMAIL_FROM_NAME` | No | Sender name; default `CloudSport` |
| `API_FOOTBALL_KEY` | Live fixture data | API-Football/API-Sports key |
| `API_FOOTBALL_HOST` | No | Provider host override |
| `API_FOOTBALL_BASE_URL` | No | Provider base URL override |
| `ANTHROPIC_API_KEY` | Optional | Enables Anthropic predictions |
| `ANTHROPIC_MODEL` | Optional | Anthropic model name |
| `VITE_API_BASE` | Frontend build | Public backend URL |