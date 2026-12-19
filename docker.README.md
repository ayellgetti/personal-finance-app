# Compose command reference

Both compose files build a service named `web`. Without `-p`, Compose derives the
project name from this directory (`example`) and tags the built image
`example-web` in both cases — but `docker-compose.dev.yml` builds
`apps/web/Dockerfile` (Vite dev server on 8081) while `docker-compose.prod.yml`
builds `apps/web/Dockerfile.prod` (nginx serving a static build on 80).

So a prod build run here silently overwrites the dev image. The dev stack then
starts a container that never listens on 8081, its healthcheck fails, and
`docker-nginx` never starts because it depends on `web` being healthy — which
takes down `local.uat`, `www.local.uat`, and `web.local.uat`.

Always pass `-p` for prod commands, and rebuild the dev image if the two ever
get crossed:

```bash
docker compose --env-file .env.dev -f docker-compose.dev.yml build web
docker compose --env-file .env.dev -f docker-compose.dev.yml up -d --force-recreate web
```

Pair `.env.dev` with `docker-compose.dev.yml` and `.env.prod` with
`docker-compose.prod.yml`. Do not mix them.

Dev Compose runs one CRM dataset: `${POSTGRES_DB}` (finance + myfinancefreedom CRM) on the `api` container (port 5001) and `apps/crm` (port 8084).

Prod Compose adds two isolated CRM datasets on the same Postgres server: `${POSTGRES_TRAVEL_CRM_DB}` (travel) and `${POSTGRES_BANQUE_CRM_DB}` (banquet). Each extra CRM has its own API container (`api-travel`, `api-banque`) and reuses `apps/crm`. Hosts: `crm.myfinancefreedom.com`, `travel.myfinancefreedom.com`, `banquet.myfinancefreedom.com`. `mcrm.myfinancefreedom.com` is the CRM Mobile SPA and its `/api` traffic goes to `api-banque`. Extra API ports are not published; nginx reaches them on the Compose network. Do not start prod while the dev nginx holds port 80.

## Dev

```bash
docker compose --env-file .env.dev -f docker-compose.dev.yml up -d --build

docker compose --env-file .env.dev -f docker-compose.dev.yml up -d web

docker compose --env-file .env.dev -f docker-compose.dev.yml build --no-cache web api

docker compose --env-file .env.dev -f docker-compose.dev.yml build --no-cache nginx api web
```

## Prod

Port 80 allows one listener, so stop the dev stack before starting prod locally.

```bash
git pull && docker compose -p personal-finance-prod --env-file .env.prod -f docker-compose.prod.yml up -d --build api web

git pull && docker compose -p personal-finance-prod --env-file .env.prod -f docker-compose.prod.yml up -d --build web

docker compose -p personal-finance-prod --env-file .env.prod -f docker-compose.prod.yml up -d --build

docker compose -p personal-finance-prod --env-file .env.prod -f docker-compose.prod.yml build --no-cache web api nginx

docker compose --env-file .env.prod -f docker-compose.dev.yml build --no-cache nginx api web website


docker compose -p personal-finance-prod stop
```
------------------------------------------------------------------------------------------


CRM admin: set CRM_ADMIN_EMAIL and CRM_ADMIN_PASSWORD in .env.dev, then restart the API.
------------------------------------------------------------------------------------------

docker rm -f $(docker ps -aq)

# unused images, build cache, stopped containers — keeps named volumes
docker builder prune -af
docker image prune -af
docker container prune -f
docker system prune -af

sudo du -xh /var/lib/docker | sort -h | tail -20
sudo journalctl --vacuum-size=200M

------------------------------------------------------------------------------------------

docker exec -it docker-postgres \
  psql -U "example" -d "example" \
  -c 'UPDATE "User" SET "isPaid" = true, "updatedAt" = NOW() WHERE email = '\''bhaveshkhomne1992@gmail.com'\'' RETURNING id, email, "isPaid";'


------------------------------------------------------------------------------------------


docker compose -p personal-finance-prod --env-file .env.prod -f docker-compose.prod.yml down

docker compose -p personal-finance-prod --env-file .env.prod -f docker-compose.prod.yml build --no-cache nginx api web website


docker compose -p personal-finance-prod --env-file .env.prod -f docker-compose.prod.yml up -d