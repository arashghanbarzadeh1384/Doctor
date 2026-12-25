# 06 - Appointment Engine

## Core Behavior
- Supports list/create with optional date range filters.
- Uses atomic transaction-style booking in MongoDB session.
- Prevents overlapping slots using a time range query by same doctor and tenant.

## Conflict Prevention
Appointment is denied when any overlapping appointment exists for:
- same `tenantId`
- same `doctorId`
- same `date`
- intersecting `startTime`/`endTime`
