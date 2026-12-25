# 12 - Deployment & DevOps

## Environment
- Node 20+, MongoDB 7+, and Redis are required for production rate limiting.
- minimum env set:
  - `MONGODB_URI`
  - `JWT_SECRET`
  - `SESSION_TTL_DAYS`
  - `NEXT_PUBLIC_APP_BASE_URL`
  - `RATE_LIMIT_REDIS_FALLBACK_MAX`
  - `REDIS_URL` (production rate limiting fails closed if Redis is unavailable)
  - `RATE_LIMIT_ALLOW_MEMORY_FALLBACK=false` in production; enable memory fallback only explicitly for local development
  - `TRUSTED_PROXY_SECRET` (random secret of at least 32 characters)
  - SMS/provider credentials

## Runtime modes
- `pnpm`/`npm install` and `npm run build` for production artifact.
- next start behind reverse proxy (Nginx/IIS) with HTTPS.
- Next.js middleware runs on Node.js so it can use the maintained Redis client. Production API traffic requires Redis and `TRUSTED_PROXY_SECRET`; when Redis is unavailable it returns `503` rather than using process-local counters.
- The reverse proxy must remove caller-supplied `x-clinicsaas-proxy-secret` and `x-clinicsaas-client-ip`, then inject the configured secret and one validated canonical client IP. The application ignores `x-forwarded-for` and `x-real-ip`. Local development uses a shared loopback identity and ignores forwarded IP headers.
- static uploads/log directories should be separate writable volume.

## Container recommendations
- build with multi-stage Dockerfile.
- `.dockerignore` excludes local environment files, uploads, and generated artifacts from the build context. The builder receives only a non-production placeholder JWT secret so production secrets are supplied at runtime through the deployment secret store.
- non-root user, read-only root FS, env-driven config.
- expose 3000 only.
- Compose mounts the web service's private uploads directory at `/app/.private-uploads` using the persistent `clinic-uploads` named volume. The image creates this path owned by its non-root runtime user.
- Existing container-local uploads require an explicit migration before enabling the volume. Docker is unavailable in the current verification environment, so volume persistence and non-root writes remain unverified.

## Health and observability
- `GET /api/health` must return 200.
- logs: `AuditLog`, process logs, queue processing latency.
- alert on repeated 401/403, queue retry flood, webhook failures.

## Backups
- Configure encrypted MongoDB backups and encrypted snapshots of `clinic-uploads` on separate storage; Compose does not schedule or execute backups.
- Set and document retention with the deployment owner; no retention job is verified by this repository.
- Restore into a separate database and uploads volume, validate access and representative patient/EMR files, then switch traffic only after validation. A restore drill has not been executed.
- Do not run `docker compose down -v` against production; it removes named volumes.

## Deployment process
1. run all required tests locally.
2. run schema migration checks.
3. run build and smoke tests against staging.
4. deploy behind feature flag and monitor for 30 minutes.
5. rollback by reverting container image and draining workers.
