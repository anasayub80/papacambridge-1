"use client";

import { FilterSelect } from "@/components/papers/filter-select";
import type { FacetOption } from "@/data/past-papers";
import { replaceSearchParams } from "@/lib/url-state";
import { EmptyState } from "@papacambridge/ui";
import { Search, X } from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useId, useMemo, useRef, useState } from "react";

/** One sitting, flattened on the server so the page never ships the paper generator. */
export interface TimetableRow {
  readonly id: string;
  readonly date: string;
  readonly dateLabel: string;
  readonly time: "Morning" | "Afternoon";
  readonly qualification: string;
  readonly qualificationName: string;
  readonly subjectName: string;
  readonly subjectCode?: string;
  readonly papersHref: string;
  readonly paperLabel: string;
  readonly tier?: string;
  readonly zoneVariants?: Readonly<Record<string, number>>;
}

interface Filters {
  qualification?: string;
  zone?: string;
  q?: string;
}

export function TimetableView({
  rows,
  qualifications,
  zones,
  variantTerm,
}: {
  rows: readonly TimetableRow[];
  qualifications: readonly FacetOption[];
  zones: readonly FacetOption[];
  variantTerm?: string;
}) {
  const params = useSearchParams();
  const inputId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const [filters, setFilters] = useState<Filters>(() => {
    const qualification = params.get("qualification") ?? undefined;
    const zone = params.get("zone") ?? undefined;
    const q = params.get("q")?.trim().slice(0, 80);
    return {
      ...(qualification && qualifications.some((o) => o.value === qualification) ? { qualification } : {}),
      ...(zone && zones.some((o) => o.value === zone) ? { zone } : {}),
      ...(q ? { q } : {}),
    };
  });

  const update = (patch: Filters, delay = 0) => {
    const next = { ...filters, ...patch };
    setFilters(next);
    replaceSearchParams(
      { qualification: next.qualification ?? null, zone: next.zone ?? null, q: next.q?.trim() || null },
      delay,
    );
  };
  const clearAll = () => update({ qualification: undefined, zone: undefined, q: undefined });
  const active = [filters.qualification, filters.zone, filters.q?.trim()].filter(Boolean).length;

  const days = useMemo(() => {
    const q = filters.q?.trim().toLowerCase();
    const matching = rows.filter(
      (row) =>
        (!filters.qualification || row.qualification === filters.qualification) &&
        (!q ||
          row.subjectName.toLowerCase().includes(q) ||
          (row.subjectCode?.toLowerCase().includes(q) ?? false)),
    );
    const byDate = new Map<string, { label: string; rows: TimetableRow[] }>();
    for (const row of matching) {
      const day = byDate.get(row.date) ?? { label: row.dateLabel, rows: [] };
      day.rows.push(row);
      byDate.set(row.date, day);
    }
    return [...byDate.entries()].map(([date, day]) => ({ date, ...day }));
  }, [rows, filters.qualification, filters.q]);

  const count = days.reduce((sum, day) => sum + day.rows.length, 0);

  return (
    <section aria-label="Timetable" className="pp">
      <div className="pp__tools">
        <form role="search" className="pg__search-form pp__search" onSubmit={(event) => event.preventDefault()}>
          <label htmlFor={inputId} className="pg__label">
            Find a subject
          </label>
          <div className="field">
            <Search width={20} height={20} strokeWidth={2} aria-hidden="true" />
            <input
              ref={inputRef}
              id={inputId}
              type="search"
              value={filters.q ?? ""}
              onChange={(event) => update({ q: event.target.value }, 250)}
              placeholder={rows.find((row) => row.subjectCode)?.subjectCode ? "e.g. Physics or 0625" : "e.g. Physics"}
              autoComplete="off"
              spellCheck={false}
              enterKeyHint="search"
            />
            {filters.q ? (
              <button
                type="button"
                className="gx__clear"
                onClick={() => {
                  update({ q: undefined });
                  inputRef.current?.focus();
                }}
                aria-label="Clear subject search"
              >
                <X width={18} height={18} strokeWidth={2} aria-hidden="true" />
              </button>
            ) : null}
          </div>
        </form>
        <div className="pp__filters" role="group" aria-label="Filter the timetable">
          {qualifications.length > 1 ? (
            <FilterSelect
              label="Qualification"
              allLabel="All"
              value={filters.qualification}
              options={qualifications}
              onChange={(qualification) => update({ qualification })}
            />
          ) : null}
          {zones.length > 0 ? (
            <FilterSelect
              label="Zone"
              allLabel="Choose"
              value={filters.zone}
              options={zones}
              onChange={(zone) => update({ zone })}
            />
          ) : null}
          {active > 0 ? (
            <button type="button" className="pp__clear" onClick={clearAll}>
              Clear filters
            </button>
          ) : null}
        </div>
        {zones.length > 0 && !filters.zone ? (
          <p className="sample-note">Choose your zone to see which {variantTerm?.toLowerCase() ?? "variant"} you sit.</p>
        ) : null}
      </div>

      <p aria-live="polite" className="srch__status pc-tabular pp__status">
        {count > 0 ? `${count} ${count === 1 ? "exam" : "exams"} on ${days.length} ${days.length === 1 ? "day" : "days"}` : ""}
      </p>

      {days.length === 0 ? (
        <EmptyState
          title={filters.q ? `No exams match “${filters.q.trim()}”` : "No exams match these filters"}
          description="Try another subject or qualification, or clear the filters."
          action={
            <button type="button" onClick={clearAll} className="btn btn--outline btn--sm">
              Clear filters
            </button>
          }
        />
      ) : (
        <div className="pp__groups">
          {days.map((day) => (
            <section key={day.date} className="pp-group" aria-labelledby={`day-${day.date}`}>
              <div className="pp-group__head">
                <h2 id={`day-${day.date}`} className="pp-group__title">
                  <time dateTime={day.date}>{day.label}</time>
                </h2>
              </div>
              <ul className="pp-rows">
                {day.rows.map((row) => {
                  const variant = filters.zone ? row.zoneVariants?.[filters.zone] : undefined;
                  return (
                    <li key={row.id} className="pp-row tt-row">
                      <span className={`tag ${row.time === "Morning" ? "tag--navy" : ""} tt-row__time`}>{row.time}</span>
                      <div className="pp-row__main">
                        <p className="pp-row__title">
                          {row.subjectName}
                          {row.subjectCode ? <span className="pp-row__id"> {row.subjectCode}</span> : null}
                        </p>
                        <p className="pp-row__meta">
                          <span>{row.qualificationName}</span>
                          <span>{row.paperLabel}</span>
                          {row.tier ? <span>{row.tier}</span> : null}
                          {variant && variantTerm ? (
                            <span>
                              {variantTerm} {variant}
                            </span>
                          ) : null}
                        </p>
                      </div>
                      <div className="pp-row__acts">
                        <Link href={row.papersHref} className="pp-act">
                          Past papers<span className="sr-only">: {row.subjectName}</span>
                        </Link>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </section>
          ))}
        </div>
      )}
    </section>
  );
}
