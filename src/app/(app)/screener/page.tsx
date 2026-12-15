"use client";

import { useEffect, useState, type FormEvent } from "react";
import { api, ApiError, type ScreenerField, type ScreenerMeta, type ScreenerResult, type ScreenerRow } from "@/lib/api";
import { num, pct } from "@/lib/format";

type Bounds = Record<string, { min: string; max: string }>;

const fmt = (f: ScreenerField, v: number | null) => (f.unit === "pct" ? pct(v) : num(v));
// Inputs for percentage fields are typed in % (e.g. 25) and sent as fractions (0.25).
const toApi = (f: ScreenerField, v: string) => (v.trim() === "" ? "" : String(f.unit === "pct" ? Number(v) / 100 : Number(v)));

export default function ScreenerPage() {
  const [meta, setMeta] = useState<ScreenerMeta | null>(null);
  const [bounds, setBounds] = useState<Bounds>({});
  const [sectors, setSectors] = useState<string[]>([]);
  const [sort, setSort] = useState("symbol");
  const [desc, setDesc] = useState(false);
  const [result, setResult] = useState<ScreenerResult | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function run(m = meta, b = bounds, sec = sectors, s = sort, d = desc) {
    if (!m) return;
    setBusy(true);
    setError(null);
    const filters = m.fields
      .map((f) => {
        const lo = toApi(f, b[f.key]?.min ?? "");
        const hi = toApi(f, b[f.key]?.max ?? "");
        return lo || hi ? `${f.key}:${lo}:${hi}` : null;
      })
      .filter(Boolean)
      .join(",");
    const q = new URLSearchParams({ sort: s, descending: String(d) });
    if (filters) q.set("filters", filters);
    sec.forEach((x) => q.append("sector", x));
    try {
      setResult(await api.get<ScreenerResult>(`/screener?${q}`));
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Screener failed");
    } finally {
      setBusy(false);
    }
  }

  useEffect(() => {
    api
      .get<ScreenerMeta>("/screener/meta")
      .then((m) => {
        setMeta(m);
        run(m);
      })
      .catch(() => setError("Could not load the screener"));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function submit(e: FormEvent) {
    e.preventDefault();
    run();
  }

  function sortBy(key: string) {
    const d = sort === key ? !desc : false;
    setSort(key);
    setDesc(d);
    run(meta, bounds, sectors, key, d);
  }

  if (!meta) return <p className="text-sm text-muted">{error ?? "Loading…"}</p>;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Screener</h1>
        <p className="mt-1 max-w-3xl text-sm text-muted">
          Filter NIFTY 50 stocks by historical risk and return. You choose every filter and the sort order; Finolo
          does not rank or pick stocks. Data is delayed by {meta.data_lag_days} days (latest {meta.data_cutoff}).
        </p>
      </div>

      <form onSubmit={submit} className="card space-y-5 p-5">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {meta.fields.map((f) => (
            <fieldset key={f.key}>
              <legend className="label">
                {f.label} {f.unit === "pct" && <span className="font-normal text-muted">(%)</span>}
              </legend>
              <div className="flex items-center gap-2">
                {(["min", "max"] as const).map((side) => (
                  <input
                    key={side}
                    type="number"
                    step="any"
                    inputMode="decimal"
                    aria-label={`${f.label} ${side}`}
                    placeholder={side}
                    className="input"
                    value={bounds[f.key]?.[side] ?? ""}
                    onChange={(e) =>
                      setBounds((b) => ({ ...b, [f.key]: { ...(b[f.key] ?? { min: "", max: "" }), [side]: e.target.value } }))
                    }
                  />
                ))}
              </div>
            </fieldset>
          ))}
        </div>
        <fieldset>
          <legend className="label">Sectors</legend>
          <div className="flex flex-wrap gap-2">
            {meta.sectors.map((s) => {
              const on = sectors.includes(s);
              return (
                <button
                  type="button"
                  key={s}
                  aria-pressed={on}
                  onClick={() => setSectors((x) => (on ? x.filter((y) => y !== s) : [...x, s]))}
                  className={`rounded-full border px-3 py-1 text-xs ${on ? "border-accent bg-accent-soft text-accent" : "border-border text-muted hover:text-text"}`}
                >
                  {s}
                </button>
              );
            })}
          </div>
        </fieldset>
        <div className="flex flex-wrap gap-2">
          <button className="btn-primary" disabled={busy}>
            {busy ? "Filtering…" : "Apply filters"}
          </button>
          <button
            type="button"
            className="btn-secondary"
            onClick={() => {
              setBounds({});
              setSectors([]);
              run(meta, {}, []);
            }}
          >
            Clear
          </button>
        </div>
      </form>

      {error && (
        <p role="alert" className="rounded-lg bg-negative-soft px-4 py-3 text-sm text-negative">
          {error}
        </p>
      )}

      {result && (
        <section className="card overflow-hidden" aria-live="polite">
          <p className="border-b border-border px-5 py-3 text-sm text-muted">
            {result.count} stock{result.count === 1 ? "" : "s"} match · {result.lookback_days}-day window ending {result.as_of}
          </p>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[860px] text-sm tabular">
              <thead className="bg-surface-2 text-xs text-muted">
                <tr>
                  {[{ key: "symbol", label: "Stock" }, { key: "sector", label: "Sector" }, ...meta.fields].map((c, i) => (
                    <th key={c.key} scope="col" aria-sort={sort === c.key ? (desc ? "descending" : "ascending") : "none"} className={`px-4 py-2.5 font-medium ${i < 2 ? "text-left" : "text-right"}`}>
                      <button onClick={() => sortBy(c.key)} className="inline-flex items-center gap-1 hover:text-text">
                        {c.label}
                        <span aria-hidden>{sort === c.key ? (desc ? "↓" : "↑") : ""}</span>
                      </button>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {result.rows.map((r: ScreenerRow) => (
                  <tr key={r.symbol} className="hover:bg-surface-2/60">
                    <th scope="row" className="px-4 py-2.5 text-left font-medium">
                      {r.symbol}
                    </th>
                    <td className="px-4 py-2.5 text-muted">{r.sector}</td>
                    {meta.fields.map((f) => (
                      <td key={f.key} className="px-4 py-2.5 text-right">
                        {fmt(f, r[f.key as keyof ScreenerRow] as number | null)}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}
