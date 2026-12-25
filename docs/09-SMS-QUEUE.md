# 09 - SMS Queue

## Scope
Asynchronous SMS notifications are handled through `Notification` queue documents.

## Queue states
- `PENDING`: new messages ready for processing.
- `RETRYING`: failed attempts below max retry limit.
- `PROCESSING`: claimed by worker in-flight.
- `SENT`: delivered successfully.
- `FAILED`: max retry attempts exceeded or delivery state became uncertain after an expired worker lease.

## Enqueue
- `enqueueSms` upserts by `tenantId + idempotencyKey`.
- deduplication is guaranteed by unique upsert semantics.
- default status is `PENDING` and attempts start at `0`.

## Worker algorithm
- `runQueueBatch(limit)` fetches due items where:
  - `status in [PENDING, RETRYING]` and
  - `nextAttemptAt` missing or <= now.
- each item is claimed atomically with `findOneAndUpdate` setting `PROCESSING` and `processingStartedAt`.
- claimed items are sent through provider adapter.
- on success: `SENT`, `sentAt`, provider `externalId`.
- on failure: increment attempts and schedule next retry delay (`15s`, `60s`, `180s`, `600s`, `1800s`).
- when retries exceed limit: `FAILED`.
- `runQueueBatch` recovers processing leases older than 10 minutes to `FAILED` with `PROCESSING_LEASE_EXPIRED`. It does not automatically resend because the provider may have accepted the message before the worker stopped; operators must reconcile uncertain delivery before manual redrive.
- on SIGINT/SIGTERM the worker finishes its current batch, exits its loop, and disconnects from MongoDB.

## Adapter and security
- provider selected from `provider` (`kavenegar`/`farazsms`).
- adapters are isolated behind `SmsPayload` contract.
- credentials are read from environment variables only.

## Operational guidance
- monitor queue depth and retry rate.
- alert on increasing `PROCESSING` or `FAILED` ratio.
- integration tests cover stale-lease recovery, but the real-Mongo suite and live worker shutdown have not been verified in this environment.
- purge test payloads from non-production namespaces only.
