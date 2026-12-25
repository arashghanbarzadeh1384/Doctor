"use client";

import { useEffect, useId, useState } from "react";

type Medication = {
  id: string | number;
  nameFa: string;
  nameEn: string;
  genericNameFa: string;
  strength: string;
  dosageFormFa: string;
  isExactProductVerified: boolean;
};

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

export function MedicationAutocomplete({
  value,
  onChange,
  required = false,
}: {
  value: string;
  onChange: (value: string) => void;
  required?: boolean;
}) {
  const listId = useId();
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const search = normalize(value);
  const [matches, setMatches] = useState<Medication[]>([]);
  const [catalogUnavailable, setCatalogUnavailable] = useState(false);

  useEffect(() => {
    if (!open || Array.from(search).length < 2) {
      setMatches([]);
      setCatalogUnavailable(false);
      return;
    }

    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      void fetch(`/api/v1/medications/search?q=${encodeURIComponent(search)}`, {
        cache: "no-store",
        signal: controller.signal,
      })
        .then(async (response) => {
          if (!response.ok) throw new Error("Medication search unavailable");
          const data = (await response.json()) as { suggestions?: Medication[] };
          setMatches(Array.isArray(data.suggestions) ? data.suggestions : []);
          setCatalogUnavailable(false);
        })
        .catch((error: unknown) => {
          if (error instanceof Error && error.name === "AbortError") return;
          setMatches([]);
          setCatalogUnavailable(true);
        });
    }, 180);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [open, search]);

  function select(drug: Medication) {
    onChange(drug.nameFa);
    setOpen(false);
    setActiveIndex(-1);
  }

  return (
    <div className="relative">
      <label className="block text-sm font-medium">
        دارو
        <input
          required={required}
          type="text"
          value={value}
          autoComplete="off"
          role="combobox"
          aria-autocomplete="list"
          aria-expanded={open && matches.length > 0}
          aria-controls={listId}
          aria-activedescendant={activeIndex >= 0 ? `${listId}-${activeIndex}` : undefined}
          onFocus={() => setOpen(true)}
          onBlur={() => window.setTimeout(() => setOpen(false), 120)}
          onChange={(event) => {
            onChange(event.target.value);
            setOpen(true);
            setActiveIndex(-1);
            setMatches([]);
            setCatalogUnavailable(false);
          }}
          onKeyDown={(event) => {
            if (event.key === "ArrowDown" && matches.length) {
              event.preventDefault();
              setOpen(true);
              setActiveIndex((current) => (current + 1) % matches.length);
            } else if (event.key === "ArrowUp" && matches.length) {
              event.preventDefault();
              setActiveIndex((current) => (current <= 0 ? matches.length - 1 : current - 1));
            } else if (event.key === "Enter" && activeIndex >= 0 && matches[activeIndex]) {
              event.preventDefault();
              select(matches[activeIndex]);
            } else if (event.key === "Escape") {
              setOpen(false);
              setActiveIndex(-1);
            }
          }}
          className="mt-1.5 min-h-11 w-full rounded-app border border-slate-300 px-3"
        />
      </label>
      {open && matches.length > 0 ? (
        <ul
          id={listId}
          role="listbox"
          aria-label="پیشنهاد دارو"
          className="absolute z-30 mt-1 max-h-64 w-full overflow-auto rounded-app border border-app-border bg-white py-1 shadow-app-md"
        >
          {matches.map((drug, index) => (
            <li
              id={`${listId}-${index}`}
              key={drug.id}
              role="option"
              aria-selected={index === activeIndex}
            >
              <button
                type="button"
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => select(drug)}
                className={`w-full px-3 py-2 text-right text-sm hover:bg-teal-50 ${index === activeIndex ? "bg-teal-50" : ""}`}
              >
                <span className="block">{drug.nameFa}</span>
                <span className="mt-0.5 block text-xs text-app-muted" dir="ltr">
                  {[drug.genericNameFa, drug.nameEn, drug.strength, drug.dosageFormFa]
                    .filter(Boolean)
                    .join(" · ")}
                </span>
                {!drug.isExactProductVerified ? (
                  <span className="mt-1 block text-xs text-amber-700">
                    مورد کاتالوگ؛ مشخصات محصول را بررسی کنید
                  </span>
                ) : null}
              </button>
            </li>
          ))}
        </ul>
      ) : null}
      {open && search.length >= 2 && matches.length === 0 ? (
        <p className="mt-1 text-xs text-app-muted" role="status">
          {catalogUnavailable
            ? "پیشنهاد کاتالوگ در دسترس نیست؛ می‌توانید نام دارو را دستی وارد کنید."
            : "موردی در کاتالوگ پیدا نشد؛ می‌توانید نام دارو را دستی وارد کنید."}
        </p>
      ) : null}
      <p className="mt-1 text-xs text-app-muted">
        پیشنهادها از کاتالوگ جست‌وجویی هستند؛ نام، شکل و دوز دارو را پیش از ثبت بررسی کنید.
      </p>
    </div>
  );
}
