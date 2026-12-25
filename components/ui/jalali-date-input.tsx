"use client";

import * as Popover from "@radix-ui/react-popover";
import { CalendarDays, ChevronLeft, ChevronRight } from "lucide-react";
import { useEffect, useState } from "react";
import jMoment from "moment-jalaali";
import { formatJalaliInputDate, jalaliDaysInMonth, parseJalaliInputDate } from "@/lib/jalali-date-input";

const weekdays = ["شنبه", "یکشنبه", "دوشنبه", "سه‌شنبه", "چهارشنبه", "پنجشنبه", "جمعه"];
const jalaliMonths = ["فروردین", "اردیبهشت", "خرداد", "تیر", "مرداد", "شهریور", "مهر", "آبان", "آذر", "دی", "بهمن", "اسفند"];
const persianDigits = "۰۱۲۳۴۵۶۷۸۹";

function persianNumber(value: string) {
  return value.replace(/[0-9]/g, (digit) => persianDigits[Number(digit)]);
}

function jalaliMonth(year: number, month: number) {
  const normalizedYear = year + Math.floor(month / 12);
  const normalizedMonth = ((month % 12) + 12) % 12;
  return jMoment(`${normalizedYear}/${normalizedMonth + 1}/1`, "jYYYY/jM/jD", true);
}

function initialMonth(value: string) {
  const parsed = value ? jMoment(value, "YYYY-MM-DD", true) : jMoment();
  const date = parsed.isValid() ? parsed : jMoment();
  return jalaliMonth(date.jYear(), date.jMonth());
}

export function JalaliDateInput({
  id,
  name,
  value,
  onChange,
  required = false,
  className = "",
}: {
  id: string;
  name?: string;
  value: string;
  onChange: (gregorianDate: string) => void;
  required?: boolean;
  className?: string;
}) {
  const [draft, setDraft] = useState(() => formatJalaliInputDate(value));
  const [invalid, setInvalid] = useState(false);
  const [open, setOpen] = useState(false);
  const [visibleMonth, setVisibleMonth] = useState(() => initialMonth(value));

  useEffect(() => {
    setDraft(formatJalaliInputDate(value));
    if (value) {
      setInvalid(false);
      setVisibleMonth(initialMonth(value));
    }
  }, [value]);

  function updateDraft(nextValue: string, input: HTMLInputElement) {
    setDraft(nextValue);
    if (!nextValue.trim()) {
      setInvalid(false);
      input.setCustomValidity("");
      onChange("");
      return;
    }
    const gregorianDate = parseJalaliInputDate(nextValue);
    const valid = Boolean(gregorianDate);
    setInvalid(!valid);
    input.setCustomValidity(valid ? "" : "تاریخ را به‌شکل سال/ماه/روز شمسی وارد کنید.");
    if (gregorianDate) {
      onChange(gregorianDate);
      setVisibleMonth(initialMonth(gregorianDate));
    }
  }

  const firstWeekday = (visibleMonth.clone().jDate(1).day() + 1) % 7;
  const dayCount = jalaliDaysInMonth(visibleMonth.jYear(), visibleMonth.jMonth());
  const selectedDate = value ? jMoment(value, "YYYY-MM-DD", true) : null;
  const today = jMoment();
  const currentJalaliYear = today.jYear();
  const days = Array.from({ length: dayCount }, (_, index) => visibleMonth.clone().jDate(index + 1));

  function selectDate(date: typeof visibleMonth) {
    const gregorianDate = date.format("YYYY-MM-DD");
    setDraft(formatJalaliInputDate(gregorianDate));
    setInvalid(false);
    onChange(gregorianDate);
    setOpen(false);
  }

  function changeMonth(offset: number) {
    setVisibleMonth(jalaliMonth(visibleMonth.jYear(), visibleMonth.jMonth() + offset));
  }

  return (
    <Popover.Root open={open} onOpenChange={setOpen}>
      <div className="relative">
        <input
          id={id}
          name={name}
          type="text"
          dir="ltr"
          inputMode="numeric"
          maxLength={10}
          autoComplete="off"
          placeholder="۱۴۰۵/۰۱/۰۱"
          value={draft}
          required={required}
          aria-invalid={invalid || undefined}
          aria-describedby={`${id}-help${invalid ? ` ${id}-error` : ""}`}
          onFocus={() => setOpen(true)}
          onChange={(event) => updateDraft(event.target.value, event.currentTarget)}
          className={`${className} pl-11`}
        />
        <Popover.Trigger asChild>
          <button
            type="button"
            aria-label="بازکردن تقویم تاریخ تولد"
            aria-expanded={open}
            className="absolute left-2 top-1/2 -translate-y-1/2 rounded p-2 text-app-muted hover:bg-slate-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-app-primary"
          >
            <CalendarDays className="size-5" aria-hidden="true" />
          </button>
        </Popover.Trigger>
      </div>
      <Popover.Portal>
        <Popover.Content
          dir="rtl"
          sideOffset={6}
          align="start"
          className="z-[70] w-72 rounded-app border border-app-border bg-white p-3 shadow-app-md"
        >
          <div className="mb-3 flex items-center justify-between">
            <button type="button" onClick={() => changeMonth(-1)} aria-label="ماه قبل" className="rounded p-2 text-app-muted hover:bg-slate-100">
              <ChevronRight className="size-4" aria-hidden="true" />
            </button>
            <div className="flex items-center gap-1">
              <select
                aria-label="انتخاب ماه"
                value={visibleMonth.jMonth()}
                onChange={(event) => setVisibleMonth(jalaliMonth(visibleMonth.jYear(), Number(event.target.value)))}
                className="max-w-28 rounded border-0 bg-transparent px-1 py-1 text-sm font-semibold text-app-foreground focus:ring-2 focus:ring-app-primary"
              >
                {jalaliMonths.map((month, index) => <option key={month} value={index}>{month}</option>)}
              </select>
              <select
                aria-label="انتخاب سال"
                value={visibleMonth.jYear()}
                onChange={(event) => setVisibleMonth(jalaliMonth(Number(event.target.value), visibleMonth.jMonth()))}
                className="max-w-20 rounded border-0 bg-transparent px-1 py-1 text-sm font-semibold text-app-foreground focus:ring-2 focus:ring-app-primary"
              >
                {Array.from({ length: 151 }, (_, index) => currentJalaliYear - index).map((year) => (
                  <option key={year} value={year}>{persianNumber(String(year))}</option>
                ))}
              </select>
            </div>
            <button type="button" onClick={() => changeMonth(1)} aria-label="ماه بعد" className="rounded p-2 text-app-muted hover:bg-slate-100">
              <ChevronLeft className="size-4" aria-hidden="true" />
            </button>
          </div>
          <div className="grid grid-cols-7 text-center text-xs text-app-muted">
            {weekdays.map((weekday) => <span key={weekday} className="py-2">{weekday.slice(0, 1)}</span>)}
            {Array.from({ length: firstWeekday }, (_, index) => <span key={`empty-${index}`} />)}
            {days.map((date) => {
              const dateValue = date.format("YYYY-MM-DD");
              const isSelected = selectedDate?.isValid() && selectedDate.format("YYYY-MM-DD") === dateValue;
              const isToday = today.format("YYYY-MM-DD") === dateValue;
              return (
                <button
                  key={dateValue}
                  type="button"
                  onClick={() => selectDate(date)}
                  aria-pressed={Boolean(isSelected)}
                  aria-label={persianNumber(date.format("jD jMMMM jYYYY"))}
                  className={`m-0.5 flex size-8 items-center justify-center rounded-full text-sm hover:bg-teal-50 ${isSelected ? "bg-app-primary text-white hover:bg-app-primary" : "text-app-foreground"} ${isToday && !isSelected ? "ring-1 ring-app-primary" : ""}`}
                >
                  {persianNumber(date.format("jD"))}
                </button>
              );
            })}
          </div>
          <button type="button" onClick={() => selectDate(today)} className="mt-2 w-full rounded border-t border-app-border pt-3 text-sm text-app-primary hover:bg-teal-50">
            امروز
          </button>
        </Popover.Content>
      </Popover.Portal>
      <p id={`${id}-help`} className="mt-1 text-xs font-normal text-app-muted">تاریخ شمسی را به‌شکل سال/ماه/روز وارد کنید یا از تقویم انتخاب کنید.</p>
      {invalid ? <p id={`${id}-error`} className="mt-1 text-xs font-medium text-rose-800">تاریخ شمسی معتبر نیست.</p> : null}
    </Popover.Root>
  );
}
