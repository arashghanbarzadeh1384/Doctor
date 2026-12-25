# 05 - API Contracts

## Public
- `GET /api/health`

## Auth
- `POST /api/auth/register`
- `POST /api/auth/login`
- `POST /api/auth/forgot-password`
- `POST /api/auth/reset-password`
- `POST /api/auth/logout`
- `GET /api/auth/me`

## Core
- `GET/POST /api/v1/patients`
- `GET/PUT/DELETE /api/v1/patients/[id]`
- `GET/POST /api/v1/appointments`
- `PUT/DELETE /api/v1/appointments/[id]`
- `GET/POST /api/v1/emr`
- `GET/PUT/DELETE /api/v1/emr/[id]`
- `GET/POST /api/v1/finance/invoices`
- `GET/POST /api/v1/finance/subscriptions`
