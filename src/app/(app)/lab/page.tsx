"use client";

import { useEffect, useState, type FormEvent } from "react";
import { BENCH_COLOR, GrowthChart, SERIES_COLORS, Swatch, type LineSeries } from "@/components/Charts";
import { api, ApiError, type LabMeta, type LabResult, type LabRun } from "@/lib/api";
import { num, pct, signedPct } from "@/lib/format";

const UNIVERSE_COLOR = "var(--muted)";

export default function LabPage() {
  const [meta, setMeta] = useState<LabMeta | null>(null);
  const [runs, setRuns] = useState<LabRun[]>([]);
  const [active, setActive] = useState<LabRun | null>(null);
  const [shown, setShown] = useState<LabRun | null>(null);
  const [mode, setMode] = useState<"preset" | "custom">("preset");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api.get<LabMeta>("/lab/meta").then(setMeta).catch(() => setError("Could not load the lab"));
    api
      .get<LabRun[]>("/lab/runs")
      .then(async (list) => {
        setRuns(list);
        const running = list.find((r) => r.status === "pending" || r.status === "running");
        if (running) setActive(running);
        const done = list.find((r) => r.status === "done");
        if (done) setShown(await api.get<LabRun>(`/lab/runs/${done.id}`));
      })
      .catch(() => undefined);
  }, []);

  const activeId = active?.id;
  useEffect(() => {
    if (!activeId) return;
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout>;
    const tick = async () => {
      try {
        const run = await api.get<LabRun>(`/lab/runs/${activeId}`);
        if (cancelled) return;
        if (run.status === "done" || run.status === "failed") {
          setActive(null);
          setRuns((rs) => [run, ...rs.filter((r) => r.id !== run.id)]);
          if (run.status === "done") setShown(run);
          else setError(run.error || "Lab run failed");
          return;
        }
        setActive(run);
      } catch {
        /* retry */
      }
      if (!cancelled) timer = setTimeout(tick, 2500);
    };
    timer = setTimeout(tick, 2000);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [activeId]);

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setError(null);
    const body: Record<string, string | number> = {
      model: String(f.get("model")),
      universe: String(f.get("universe")),
      top_n: Number(f.get("top_n")),
    };
    if (mode === "preset") body.preset = String(f.get("preset"));
    else {
      body.formation_start = String(f.get("formation_start"));
      body.formation_end = String(f.get("formation_end"));
      body.holding_days = Number(f.get("holding_days"));
    }
    try {
      const run = await api.post<LabRun>("/lab/runs", body);
      setActive(run);
      setRuns((rs) => [run, ...rs]);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not start the run");
    }
  }

  async function open(id: string) {
    try {
      setShown(await api.get<LabRun>(`/lab/runs/${id}`));
    } catch {
      setError("Could not load that run");
    }
  }

  if (!meta) return <p className="text-sm text-muted">{error ?? "Loading…"}</p>;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Strategy Lab</h1>
        <p className="mt-1 max-w-3xl text-sm text-muted">
          Replay the Beta / GARCH / LSTM models from the research notebook on a past period: fit the model on a
          formation window, build equal-weight portfolios with different selection rules, then see what actually
          happened next. Historical research only. Periods must end before {meta.data_cutoff}.
        </p>
      </div>

      <form onSubmit={submit} className="card space-y-5 p-5">
        <div role="radiogroup" aria-label="Period" className="flex w-fit rounded-lg border border-border p-0.5">
          {(["preset", "custom"] as const).map((m) => (
            <button
              type="button"
              key={m}
              role="radio"
              aria-checked={mode === m}
              onClick={() => setMode(m)}
              className={`rounded-md px-3 py-1 text-sm ${mode === m ? "bg-accent-soft font-medium text-accent" : "text-muted hover:text-text"}`}
            >
              {m === "preset" ? "Preset period" : "Custom dates"}
            </button>
          ))}
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {mode === "preset" ? (
            <div className="sm:col-span-2 lg:col-span-3">
              <label className="label" htmlFor="preset">
                Period
              </label>
              <select id="preset" name="preset" className="input">
                {meta.presets.map((p) => (
                  <option key={p.key} value={p.key}>
                    {p.label} · then hold {p.holding_days} trading days
                  </option>
                ))}
              </select>
            </div>
          ) : (
            <>
              <Field label="Formation start" name="formation_start" type="date" defaultValue="2022-09-01" max={meta.data_cutoff} />
              <Field label="Formation end" name="formation_end" type="date" defaultValue="2022-12-31" max={meta.data_cutoff} />
              <Field label="Holding period (trading days)" name="holding_days" type="number" defaultValue="63" min={5} max={252} />
            </>
          )}
          <div>
            <label className="label" htmlFor="model">
              Model
            </label>
            <select id="model" name="model" className="input" defaultValue="beta_garch">
              {meta.models.map((m) => (
                <option key={m.key} value={m.key} disabled={!m.available}>
                  {m.label}
                  {!m.available ? " (needs TensorFlow)" : ""}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="label" htmlFor="universe">
              Stock universe
            </label>
            <select id="universe" name="universe" className="input">
              {Object.entries(meta.universes).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </select>
          </div>
          <Field label="Stocks per portfolio" name="top_n" type="number" defaultValue="5" min={1} max={10} />
        </div>
        <button className="btn-primary" disabled={!!active}>
          {active ? "Running…" : "Run backtest"}
        </button>
        {active && (
          <p role="status" className="text-sm text-muted">
            {active.status === "pending" ? "Queued…" : "Fitting models on the formation window…"} LSTM models can take a few minutes.
          </p>
        )}
      </form>

      {error && (
        <p role="alert" className="rounded-lg bg-negative-soft px-4 py-3 text-sm text-negative">
          {error}
        </p>
      )}

      {shown?.result && <LabResults result={shown.result} />}

      {runs.length > 0 && (
        <section className="card p-5" aria-labelledby="history">
          <h2 id="history" className="mb-3 font-semibold">
            Your runs
          </h2>
          <ul className="divide-y divide-border text-sm">
            {runs.map((r) => (
              <li key={r.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                <span>
                  {String(r.params.formation_start)} → {String(r.params.formation_end)} · {String(r.params.model)} ·{" "}
                  {String(r.params.universe)}
                </span>
                {r.status === "done" ? (
                  <button className="text-accent hover:underline" onClick={() => open(r.id)}>
                    {shown?.id === r.id ? "Showing" : "View"}
                  </button>
                ) : (
                  <span className={r.status === "failed" ? "text-negative" : "text-muted"}>{r.status}</span>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

function Field(props: { label: string; name: string } & React.InputHTMLAttributes<HTMLInputElement>) {
  const { label, name, ...rest } = props;
  return (
    <div>
      <label className="label" htmlFor={name}>
        {label}
      </label>
      <input id={name} name={name} required className="input" {...rest} />
    </div>
  );
}

function LabResults({ result: r }: { result: LabResult }) {
  const lines: LineSeries[] = [
    ...r.strategies.map((s, i) => ({ key: s.key, label: s.label, points: s.curve, color: SERIES_COLORS[i] })),
    { key: "bench", label: r.benchmark.label, points: r.benchmark.curve, color: BENCH_COLOR, dashed: true },
    { key: "universe", label: r.universe.label, points: r.universe.curve, color: UNIVERSE_COLOR, dashed: true },
  ];
  const rows = [
    ...r.strategies.map((s, i) => ({ ...s, color: SERIES_COLORS[i], dashed: false })),
    { ...r.benchmark, key: "bench", color: BENCH_COLOR, dashed: true },
    { ...r.universe, key: "universe", color: UNIVERSE_COLOR, dashed: true },
  ];

  return (
    <div className="space-y-6">
      <section className="card p-5" aria-labelledby="res">
        <h2 id="res" className="font-semibold">
          Results: {r.model.label}
        </h2>
        <p className="mt-1 text-sm text-muted">
          Model fitted on {r.formation.start} → {r.formation.end} ({r.formation.stocks} stocks); portfolios held{" "}
          {r.holding.start} → {r.holding.end} ({r.holding.days} trading days).
          {r.model.requested !== r.model.key && " TensorFlow isn't available on the server, so Beta + GARCH was used."}
        </p>
        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[520px] text-sm tabular">
            <thead className="bg-surface-2 text-xs text-muted">
              <tr>
                <th scope="col" className="px-4 py-2.5 text-left font-medium">
                  Portfolio
                </th>
                <th scope="col" className="px-4 py-2.5 text-right font-medium">
                  Return over holding period
                </th>
                <th scope="col" className="px-4 py-2.5 text-right font-medium">
                  Max drawdown
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {rows.map((s) => (
                <tr key={s.key}>
                  <th scope="row" className="px-4 py-2.5 text-left font-medium">
                    <span className="flex items-center gap-2">
                      <Swatch color={s.color} dashed={s.dashed} /> {s.label}
                    </span>
                  </th>
                  <td className={`px-4 py-2.5 text-right ${(s.total_return ?? 0) >= 0 ? "text-positive" : "text-negative"}`}>
                    {signedPct(s.total_return)}
                  </td>
                  <td className="px-4 py-2.5 text-right">{pct(s.max_drawdown)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="mt-6">
          <GrowthChart series={lines} height={320} />
        </div>
        <p className="mt-3 text-xs text-muted">
          One historical period. Results on a single window are not evidence that a rule works in general.
          {r.survivorship_note && " The NIFTY 50 universe uses today's constituents, which flatters past results (survivorship bias)."}
        </p>
      </section>

      <div className="grid gap-4 md:grid-cols-2">
        {r.strategies.map((s, i) => (
          <section key={s.key} className="card p-5" aria-label={s.label}>
            <h3 className="flex items-center gap-2 font-medium">
              <Swatch color={SERIES_COLORS[i]} /> {s.label}
            </h3>
            <table className="mt-3 w-full text-sm tabular">
              <thead className="text-xs text-muted">
                <tr>
                  <th className="text-left font-medium">Stock</th>
                  <th className="text-right font-medium">Beta</th>
                  <th className="text-right font-medium">GARCH vol</th>
                  <th className="text-right font-medium">Model score</th>
                  <th className="text-right font-medium">Then returned</th>
                </tr>
              </thead>
              <tbody>
                {s.stocks.map((x) => (
                  <tr key={x.symbol}>
                    <td className="py-1">{x.symbol}</td>
                    <td className="py-1 text-right">{num(x.beta)}</td>
                    <td className="py-1 text-right">{pct(x.garch_vol, 2)}</td>
                    <td className="py-1 text-right">{num(x.score, 3)}</td>
                    <td className={`py-1 text-right ${(x.forward_return ?? 0) >= 0 ? "text-positive" : "text-negative"}`}>
                      {signedPct(x.forward_return)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        ))}
      </div>

      <details className="card p-5 text-sm">
        <summary className="cursor-pointer font-semibold">Learned regression weights</summary>
        <p className="mt-3 text-muted tabular">
          {Object.entries(r.model.weights).map(([k, v]) => (
            <code key={k} className="mr-2 rounded bg-surface-2 px-1.5 py-0.5 text-text">
              {k} = {v}
            </code>
          ))}
          intercept = {r.model.intercept}
          {r.model.r2 != null && <> · R² = {r.model.r2}</>}
        </p>
        <p className="mt-2 text-muted">
          The model regresses each stock’s Sharpe ratio on its risk features across the universe. “Highest expected
          Sharpe” picks the top fitted scores; “notebook’s original sort” picks the bottom ones. That is the
          ascending-sort bug found in the research notebook, kept here for comparison.
        </p>
      </details>
    </div>
  );
}
