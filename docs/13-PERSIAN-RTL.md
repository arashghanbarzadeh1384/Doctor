# 13 - Persian RTL / Jalali

## Frontend standard
- set `dir="rtl"` for Persian layouts and avoid mixed-LTR UI segments.
- date displays use `toShamsi(...)` from `lib/persian.ts`.
- money formatting uses `Intl.NumberFormat("fa-IR", { style: "currency", currency: "IRR" })`.

## Typography
- recommended font stack:
  - `Vazirmatn`, `Sahel`, fallback `system-ui`.
- form labels and table headings should maintain RTL alignment.
- numeric fields (phone/national-id) keep LTR direction inside RTL container using class-level override.

## API / DTO output
- keep stored dates ISO (`Date`) in DB.
- convert at response rendering points only.
- preserve timezone by converting with server time and explicit format.

## Validation and UX
- input placeholders and validation messages are Persian friendly.
- avoid breaking bidi context in modal and popover components.
- keep right-to-left pagination and table sorting defaults.

## Testing
- snapshot for RTL layout at least on dashboard lists and patient/emr forms.
- verify mixed-language values in browser right-to-left with end-to-end smoke steps.
