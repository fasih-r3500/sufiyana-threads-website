# Coolify note — the later move to Hetzner

Not P0 work. Written down now so the Fly deploy does not paint us into a corner. The point
of this note is that **moving is a redeploy, not a rewrite**: the same Dockerfile, the same
environment variables, the same Postgres dump.

## Why move at all

- Fly's free-allowance-class machine is the right shape for launch, but Medusa's admin
  panel plus a worker want 1–2 GB once real traffic and image work show up (the `fly.toml`
  template here already runs 1 GB for that reason, at roughly $1.70 more per month).
- A Hetzner CX22 (2 vCPU / 4 GB) runs Medusa, Postgres and Redis on one box for less than
  the equivalent Fly + Neon + Upstash stack, with no cold starts and no egress surprises.
- Owning the box also means owning backups, patching and TLS renewal — that is the trade.

Keep Fly until there is a measured reason to move (memory pressure, Postgres egress, or
admin-panel latency). Nothing in this scaffolding blocks either direction.

## What carries over unchanged

| Artifact | Reuse |
|---|---|
| `migration/medusa/Dockerfile` | as-is; Coolify builds it from the repo |
| `migration/medusa/.env.example` | same variable names, same values except hosts |
| `migration/p0/2026-12-11/catalog.json` + the import tool | unchanged, still offline |
| `MEDUSA_WORKER_MODE=shared` | same, until the box is big enough to split the worker |

Only two things change: the hostnames inside `DATABASE_URL` / `REDIS_URL`
(`ep-…neon.tech` → the Coolify service name, e.g. `postgres://medusa:…@postgres:5432/medusa`)
and `MEDUSA_BACKEND_URL` / `ADMIN_CORS` / `AUTH_CORS`.

## Coolify setup, in order

1. **Project + server.** Add the Hetzner server in Coolify (*Servers → Add*), install the
   SSH key it offers, let it provision Docker. Give the server a hostname, not a bare IP.
2. **Postgres as a Coolify resource** (*+ New → Database → PostgreSQL 16*). Set a strong
   password, enable the "Public port" toggle **off**, note the internal connection string
   Coolify shows (`postgres://postgres:PASSWORD@<service-name>:5432/postgres`). Create a
   `medusa` database and a dedicated `medusa` role rather than using `postgres` itself.
3. **Redis as a Coolify resource** (*+ New → Database → Redis 7*), no public port, password
   on. Use the internal `redis://` string. `rediss://` is only for a TLS-terminated host.
4. **The app** (*+ New → Application → Dockerfile* against this repo):
   - Dockerfile location: `migration/medusa/Dockerfile` at this stage; once the Medusa app
     is its own directory, its own `Dockerfile`.
   - Port: `9000`. Health check path: `/health`.
   - Environment: paste every line from `.env.example`, with the internal hostnames.
   - **Do not** put the DB password in a build arg. Coolify's environment tab stores it
     encrypted at rest; nothing goes in the Dockerfile.
5. **Migrations.** Coolify has no `release_command`. Either:
   - add a one-shot "Pre-deployment Command" of `npx medusa db:migrate`, or
   - run it manually once per deploy: `docker exec -it <container> npx medusa db:migrate`.

   Prefer the pre-deploy command so a rollback cannot leave a half-migrated schema. Keep
   it out of the container `CMD` for the same reason as on Fly.
6. **TLS.** Coolify's built-in Traefik issues Let's Encrypt certs per domain. Point
   `admin.sufiyanathreads.com` at the app, `api.` at nothing if the storefront calls
   `admin.` directly — or better, keep one hostname for the API and one for the admin.
   Update CORS the same day, or the admin panel will 403.
7. **Media stays on R2.** Do not move product images onto the box. That is what keeps the
   container stateless and the volume small; the `R2_*` / `S3_*` variables are unchanged.
8. **Backups.** Coolify's scheduled database backup (to S3/R2) plus a nightly `pg_dump`
   to the same R2 bucket. Test a restore before trusting either.

## Moving the data

```sh
# 1. Freeze writes (put the storefront into maintenance or scale the API to zero)
fly scale count 0 --app sufiyana-medusa

# 2. Dump from Neon
pg_dump --no-owner --no-privileges --format=custom "$NEON_DATABASE_URL" > medusa.dump

# 3. Restore into the Coolify Postgres (via an SSH tunnel to the internal service)
pg_restore --no-owner --no-privileges --clean --if-exists \
  -d "postgres://medusa:PASSWORD@127.0.0.1:5432/medusa" medusa.dump

# 4. Point DNS at the Hetzner box, deploy, run migrations
npx medusa db:migrate
```

## Rollback

Leave the Fly app and the Neon database in place, scaled to zero, for at least a week after
the move. Rolling back is then `fly scale count 1` plus a DNS flip — provided no new orders
were written to the Coolify database in between, which is the reason to do the move during
a quiet window.

## Checklist before decommissioning Fly

- [ ] A real order placed and refunded on the new host
- [ ] Admin login, product edit, media upload to R2 all working
- [ ] Stripe webhook endpoint re-pointed and a test event received
- [ ] Email notification delivered from the new host
- [ ] Nightly backup taken **and restored** into a scratch database
- [ ] `DATABASE_URL` for Neon still readable (do not delete Neon until the dump is verified twice)
