# 07 - EMR Timeline

## Patient Timeline
- `GET /api/v1/emr?patientId=` returns medical records sorted desc by creation date.
- `POST /api/v1/emr` records chief complaint, diagnosis, vitals, prescriptions, and attachments.
- Update/delete endpoints act on a tenant-scoped record id.

## Integrity
- Records include doctor, patient, tenant, appointment references.
- Records cannot be resolved outside tenant context.
