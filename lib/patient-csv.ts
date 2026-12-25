import { AppError } from "@/lib/errors";

export function parsePatientCsv(text: string) {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let quoted = false;
  for (let index = 0; index < text.length; index += 1) {
    const character = text[index];
    if (quoted) {
      if (character === '"' && text[index + 1] === '"') { field += '"'; index += 1; }
      else if (character === '"') quoted = false;
      else field += character;
    } else if (character === '"' && field.length === 0) quoted = true;
    else if (character === ",") { row.push(field.trim()); field = ""; }
    else if (character === "\n" || character === "\r") {
      if (character === "\r" && text[index + 1] === "\n") index += 1;
      row.push(field.trim());
      if (row.some((value) => value.length)) rows.push(row);
      row = []; field = "";
    } else field += character;
  }
  if (quoted) throw new AppError("CSV_INVALID_QUOTING", 400);
  row.push(field.trim());
  if (row.some((value) => value.length)) rows.push(row);
  return rows;
}
