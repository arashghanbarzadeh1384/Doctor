# 01 - Architecture

## Overview
The platform is a Next.js App Router application with route groups for `/auth`, `/dashboard`, `/admin`, and `/public`.

## Layers
- **Presentation**: React pages in `app/` and reusable UI in `components/`.
- **Domain APIs**: `app/api/v1/*` for tenant workflows and `app/api/admin/*` for operator controls.
- **Services**: Authentication, tenant resolver, audit logging, queueing, and SMS adapters in `lib/`.
- **Persistence**: MongoDB via `mongoose` with tenant-scoped schemas in `models/`.

## Runtime Policy
- Public routes stay anonymous.
- Protected API routes enforce auth token, tenant ID, RBAC permission, CSRF, and rate limiting.
- Admin routes require super-admin role.
