import fs from "node:fs";
import path from "node:path";
import { gzipSync } from "node:zlib";
import { fileURLToPath } from "node:url";

const inputPath = process.argv[2];
if (!inputPath) {
  throw new Error("Usage: node scripts/compact-drug-catalog.mjs <source-json>");
}

const source = JSON.parse(fs.readFileSync(inputPath, "utf8"));
const buckets = new Map();
const normalize = (value) =>
  value
    .normalize("NFKC")
    .replace(/[يى]/g, "ی")
    .replace(/ك/g, "ک")
    .replace(/[\u064B-\u065F\u0670]/g, "")
    .replace(/[۰-۹]/g, (digit) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(digit)))
    .trim()
    .toLocaleLowerCase();
const prefixKey = (value) =>
  Array.from(Array.from(value).slice(0, 2))
    .map((character) => character.codePointAt(0).toString(16))
    .join("-");
const addToBucket = (language, name, drug) => {
  const key = `${language}-${prefixKey(normalize(name))}`;
  const bucket = buckets.get(key);
  if (bucket) bucket.push(drug);
  else buckets.set(key, [drug]);
};

for (const item of source.drugs || []) {
  const nameFa = String(item.name_fa || "").trim();
  const nameEn = String(item.name_en || "").trim();
  if (!nameFa || !nameEn) continue;

  const searchAliases = Array.isArray(item.search_aliases)
    ? [...new Set(item.search_aliases.map((alias) => String(alias).trim()).filter(Boolean))]
        .filter((alias) => normalize(alias) !== normalize(nameFa) && normalize(alias) !== normalize(nameEn))
    : [];
  const drug = {
    id: item.id,
    nameFa,
    nameEn,
    genericNameFa: String(item.generic_name_fa || "").trim(),
    genericNameEn: String(item.generic_name_en || "").trim(),
    searchAliases,
    strength: String(item.strength || "").trim(),
    dosageFormFa: String(item.dosage_form_fa || "").trim(),
    dosageFormEn: String(item.dosage_form_en || "").trim(),
    route: String(item.route || "").trim(),
    catalogType: String(item.catalog_type || "").trim(),
    isExactProductVerified: item.is_exact_product_verified === true,
  };
  addToBucket("fa", nameFa, drug);
  addToBucket("en", nameEn, drug);
  for (const alias of drug.searchAliases) {
    const language = /[\u0600-\u06ff]/.test(alias) ? "fa" : "en";
    addToBucket(language, alias, drug);
  }
}

const outputPath = fileURLToPath(
  new URL("../data/drug-catalog-index", import.meta.url),
);
fs.rmSync(outputPath, { recursive: true, force: true });
fs.mkdirSync(outputPath, { recursive: true });

let outputBytes = 0;
for (const [key, drugs] of buckets) {
  const compressed = gzipSync(JSON.stringify(drugs), { level: 9 });
  const filePath = path.join(outputPath, `${key}.json.gz`);
  fs.writeFileSync(filePath, compressed);
  outputBytes += compressed.byteLength;
}

console.log(
  `Indexed ${source.drugs.length} source records into ${buckets.size} compressed search buckets (${(outputBytes / 1024 / 1024).toFixed(1)} MiB).`,
);
