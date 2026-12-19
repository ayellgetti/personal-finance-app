# Deploy on AWS EC2

`docker-compose.yml` is the **local** stack: Vite on port 5173, source bind mounts, pgAdmin, Redis Insight, and localhost CORS. Do not use that file on a public host.

AWS uses `docker-compose.prod.yml`. Nginx listens on port **80**, serves the built React app, and proxies `/api` (and `/health`) to the API container. Postgres, Redis, and the API are not published.

That file declares its own Compose project (`personal-finance-prod`), so its images, containers, and data volumes never collide with the local stack.

Nginx serves only what the browser needs. Express also mounts `/docs`, `/docs.json`, and `/planner(.html)`; those are deliberately not proxied, so they return the SPA's not-found page. Reach Swagger through an SSH tunnel instead:

```bash
ssh -L 5001:localhost:5001 user@host   # then use docker exec / a temporary port publish
```

## 1. EC2

- Ubuntu or Debian, x86_64 or ARM (match the instance).
- Security group inbound: **22** (your IP), **80** and **443** (0.0.0.0/0). Do not open 5432, 5433, 6379, 5001, 5050, or 5173.
- Allocate an Elastic IP if you want a stable address.

Install Docker with `docker-setup.sh` (Debian/Ubuntu). Log out and back in so the `docker` group applies. First-time hosts can use `./deploy.sh --install-docker` instead, then SSH again and run `./deploy.sh`.

## 2. App files and start

```bash
git clone <this-repo> personal-finance-app
cd personal-finance-app
chmod +x deploy.sh docker-setup.sh
./deploy.sh
```

`deploy.sh` copies `.env.prod.example` to `.env.prod` if needed, sets `PUBLIC_ORIGIN` from the instance public IP when that value is still a placeholder, generates `POSTGRES_PASSWORD` / JWT secrets when they are still the example strings, then runs `docker compose --env-file .env.prod -f docker-compose.prod.yml up -d --build`. Existing real secrets are left alone.

Optional flags: `--origin https://your.domain`, `--port 80`, `--tls-domain myfinancefreedom.com`, `--tls-email you@example.com`, `--no-build`. Edit `.env.prod` yourself for `OPENAI_API_KEY` and SMTP/Twilio.

`deploy.sh` stops before building if `PUBLIC_PORT` is already bound by something other than this stack's own web container. On a development machine that is usually nginx from the local `docker-compose.yml`; stop it (`docker compose -f docker-compose.yml stop nginx`) or deploy on another port with `--port 8090 --origin http://localhost:8090`.

Open `http://<public-ip>/`. Health: `http://<public-ip>/health`.

Rebuild after API or web changes:

```bash
./deploy.sh
```

Logs: `docker compose -f docker-compose.prod.yml logs -f api web`.

### CRM admin

No CRM admin password ships with the repo. Set these in `.env.prod` before deploying, then sign in and change the password:

```text
CRM_ADMIN_EMAIL=
CRM_ADMIN_PASSWORD=
CRM_ADMIN_MOBILE=
```

The password needs 12 to 72 characters. The API creates that admin at start (or restores the one disabled by migration `20261220000000_disable_default_crm_admin`) and never overwrites an existing password. All three production APIs read the same file, so each database gets it. Remove the password from `.env.prod` once the accounts exist.

## 3. HTTPS (Let's Encrypt)

Terminate TLS in the production web container. `www` redirects to the apex host so `PUBLIC_ORIGIN` / CORS stay a single URL.

1. Allocate an Elastic IP and attach it to the instance.
2. At your DNS host, create:
   - `A` `myfinancefreedom.com` → Elastic IP
   - `A` `www.myfinancefreedom.com` → Elastic IP (or `CNAME` `www` → `myfinancefreedom.com`)
   - `A` `web.myfinancefreedom.com`, `api.myfinancefreedom.com`, `crm.myfinancefreedom.com` → Elastic IP
   - `A` `travel.myfinancefreedom.com` (travel CRM) and `banquet.myfinancefreedom.com` (banquet CRM) → Elastic IP
   - `A` `mcrm.myfinancefreedom.com` (CRM Mobile; `/api` → banquet CRM) and `mweb.myfinancefreedom.com` (Freedom Planner Mobile) → Elastic IP
3. Security group: inbound **80** and **443** from `0.0.0.0/0`.
4. Wait until both names resolve to this host (`dig +short myfinancefreedom.com`).
5. On the instance:

```bash
./deploy.sh \
  --tls-domain myfinancefreedom.com \
  --tls-www www.myfinancefreedom.com \
  --tls-email YOUR_EMAIL@example.com
```

That sets `PUBLIC_ORIGIN=https://myfinancefreedom.com`, obtains a certificate covering both names, then reloads nginx on **443**. HTTP on port 80 keeps `/.well-known/acme-challenge/` and `/health`, and redirects everything else to HTTPS.

Certbot renews in the background; nginx reloads twice a day so new files are picked up. Re-run `./deploy.sh` after DNS or email changes.

To enable TLS by editing `.env.prod` instead of flags:

```text
PUBLIC_ORIGIN=https://myfinancefreedom.com
TLS_DOMAIN=myfinancefreedom.com
TLS_WWW_DOMAIN=www.myfinancefreedom.com
CERTBOT_EMAIL=YOUR_EMAIL@example.com
```

Then `./deploy.sh`.

## Why the local Compose file fails on AWS

| Local `docker-compose.yml` | Production |
| --- | --- |
| Vite `pnpm dev` on 5173 | nginx + `vite build` on 80 |
| Bind-mounts source for HMR | Image contains the built `dist` |
| `CORS_ORIGIN=http://localhost:5173` | `CORS_ORIGIN=$PUBLIC_ORIGIN` |
| Postgres/Redis/pgAdmin published | Only port 80 published |
| `NODE_ENV=development` | `NODE_ENV=production` |

## Caching and container restarts

`containers/nginx/nginx.website.conf` handles two things that break naive SPA deploys:

- `index.html` and `/sw.js` are served `no-store`, while `/assets/*` (hashed by Vite) is `immutable` for a year. A missing hashed file returns 404. Without this, browsers keep loading the previous deploy's JavaScript. The marketing origin also ships `apps/website/public/sw.js`, which clears a service worker left over from when the product app was served on that host. Restarting the container does not clear that worker; the browser keeps the cached shell until this script runs.
- The `/api` proxy resolves the `api` hostname through Docker's DNS (`127.0.0.11`) with a variable in `proxy_pass`, so rebuilding the API container does not leave nginx pinned to a dead IP. Verified: the API moved to a new address mid-flight and nginx kept serving without a reload.
