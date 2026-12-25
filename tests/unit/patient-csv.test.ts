import { describe, expect, it } from "vitest";
import { parsePatientCsv } from "@/lib/patient-csv";

describe("patient CSV parser", () => {
  it("parses UTF-8 CSV rows with CRLF and quoted commas", () => {
    expect(parsePatientCsv('nationalId,firstName,lastName,phone\r\n1234,"Sara, Jr",Ahmadi,09120000000\r\n'))
      .toEqual([["nationalId", "firstName", "lastName", "phone"], ["1234", "Sara, Jr", "Ahmadi", "09120000000"]]);
  });

  it("supports escaped quotes and embedded newlines in quoted cells", () => {
    expect(parsePatientCsv('a,b\n"line one\nline ""two""",value'))
      .toEqual([["a", "b"], ['line one\nline "two"', "value"]]);
  });

  it("rejects an unclosed quoted cell", () => {
    expect(() => parsePatientCsv('a,b\n"unclosed,value')).toThrow("CSV_INVALID_QUOTING");
  });
});
