import { NextRequest } from "next/server";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { promisify } from "node:util";
import { gunzip } from "node:zlib";
import { withPermission } from "@/lib/api";

export const runtime = "nodejs";

type CatalogDrug = {
  id: string | number;
  nameFa: string;
  nameEn: string;
  genericNameFa: string;
  genericNameEn: string;
  searchAliases: string[];
  strength: string;
  dosageFormFa: string;
  dosageFormEn: string;
  route: string;
  catalogType: string;
  isExactProductVerified: boolean;
};

const gunzipAsync = promisify(gunzip);
const bucketCache = new Map<string, Promise<CatalogDrug[]>>();
const cacheLimit = 6;

function normalize(value: string) {
  return value
    .normalize("NFKC")
    .replace(/[يى]/g, "ی")
    .replace(/ك/g, "ک")
    .replace(/[\u064B-\u065F\u0670]/g, "")
    .replace(/[۰-۹]/g, (digit) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(digit)))
    .trim()
    .toLocaleLowerCase();
}

function prefixKey(value: string) {
  return Array.from(Array.from(value).slice(0, 2))
    .map((character) => character.codePointAt(0)!.toString(16))
    .join("-");
}

async function loadBucket(language: "fa" | "en", query: string) {
  const key = `${language}-${prefixKey(query)}`;
  const cached = bucketCache.get(key);
  if (cached) {
    bucketCache.delete(key);
    bucketCache.set(key, cached);
    return cached;
  }

  const loading = (async () => {
    const filePath = path.join(process.cwd(), "data", "drug-catalog-index", `${key}.json.gz`);
    try {
      const compressed = await readFile(filePath);
      const json = await gunzipAsync(compressed);
      return JSON.parse(json.toString("utf8")) as CatalogDrug[];
    } catch (error) {
      if (error && typeof error === "object" && "code" in error && error.code === "ENOENT") {
        return [];
      }
      throw error;
    }
  })();
  bucketCache.set(key, loading);
  if (bucketCache.size > cacheLimit) {
    const oldestKey = bucketCache.keys().next().value;
    if (oldestKey) bucketCache.delete(oldestKey);
  }
  return loading;
}

export async function GET(req: NextRequest) {
  return withPermission(req, "emr:write", async () => {
    const query = normalize(req.nextUrl.searchParams.get("q") || "");
    if (Array.from(query).length < 2 || Array.from(query).length > 80) {
      return Response.json({ suggestions: [] });
    }

    const language: "fa" | "en" = /[\u0600-\u06ff]/.test(query) ? "fa" : "en";
    const searchBothLanguages = /^[0-9]/.test(query);
    const buckets = searchBothLanguages
      ? await Promise.all([loadBucket("fa", query), loadBucket("en", query)])
      : [await loadBucket(language, query)];
    const suggestions = new Map<string | number, CatalogDrug>();

    for (const bucket of buckets) {
      for (const drug of bucket) {
        if (
          normalize(drug.nameFa).startsWith(query) ||
          normalize(drug.nameEn).startsWith(query) ||
          drug.searchAliases.some((alias) => normalize(alias).startsWith(query))
        ) {
          suggestions.set(drug.id, drug);
          if (suggestions.size >= 12) break;
        }
      }
      if (suggestions.size >= 12) break;
    }

    return Response.json(
      { suggestions: Array.from(suggestions.values()) },
      { headers: { "Cache-Control": "private, no-store" } },
    );
  });
}
