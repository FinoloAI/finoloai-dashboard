"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { BENCH_COLOR, CorrelationHeatmap, GrowthChart, SectorChart, SERIES_COLORS } from "@/components/Charts";
import { useUser } from "@/components/AppShell";
import { api, ApiError, type GrowwStatus, type HoldingAnalytics, type PortfolioAnalytics } from "@/lib/api";
import { money, num, pct, signedPct, timeAgo } from "@/lib/format";

const LOOKBACKS = [
  [90, "3M"],
  [180, "6M"],
  [365, "1Y"],
  [730, "2Y"],
] as const;

export default function PortfolioPage() {
  const { user } = useUser();
  const [groww, setGroww] = useState<GrowwStatus | null>(null);
  const [data, setData] = useState<PortfolioAnalytics | null>(null);
  const [lookback, setLookback] = useState<number>(user.lookback_days);
  const [loading, setLoading] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async (days: number) => {
    setLoading(true);
    setError(null);
    try {
      setData(await api.get<PortfolioAnalytics>(`/portfolio/analytics?lookback_days=${days}`));
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Could not load analytics");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    api
      .get<GrowwStatus>("/groww/status")
      .then((s) => {
        setGroww(s);
        if (s.connected) load(lookback);
      })
      .catch(() => setError("Could not load your account"));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function sync() {
    setSyncing(true);
    setError(null);
    try {
      await api.post("/portfolio/sync");
      setGroww(await api.get<GrowwStatus>("/groww/status"));
      await load(lookback);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Sync failed");
    } finally {
      setSyncing(false);
    }
  }

  if (!groww) return <p className="text-sm text-muted">Loading…</p>;

  if (!groww.connected) {
    return (
      <div className="card mx-auto max-w-xl p-8 text-center">
        <h1 className="text-xl font-semibold">Connect your Groww account</h1>
        <p className="mt-2 text-sm text-muted">
          Finolo reads your holdings (read-only) to measure your portfolio’s risk: beta, volatility, drawdowns and
          diversification.
        </p>
        <Link href="/settings" className="btn-primary mt-6">
          Connect Groww
        </Link>
      </div>
    );
  }

  const p = data?.portfolio;
  const b = data?.benchmark;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Your portfolio risk</h1>
          <p className="mt-1 text-sm text-muted">
            {groww.method === "demo" ? "Demo portfolio" : "Synced from Groww"} · holdings updated {timeAgo(groww.last_synced_at)}
            {data?.as_of && <> · prices as of {data.as_of}</>}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div role="radiogroup" aria-label="Lookback window" className="flex rounded-lg border border-border bg-surface p-0.5">
            {LOOKBACKS.map(([d, l]) => (
              <button
                key={d}
                role="radio"
                aria-checked={lookback === d}
                disabled={loading}
                onClick={() => {
                  setLookback(d);
                  load(d);
                }}
                className={`rounded-md px-3 py-1 text-sm ${lookback === d ? "bg-accent-soft font-medium text-accent" : "text-muted hover:text-text"}`}
              >
                {l}
              </button>
            ))}
          </div>
          <button className="btn-primary" onClick={sync} disabled={syncing || loading}>
            {syncing ? "Syncing…" : "Sync from Groww"}
          </button>
        </div>
      </div>

      {groww.status === "error" && groww.last_error && (
        <p role="alert" className="rounded-lg bg-negative-soft px-4 py-3 text-sm text-negative">
          Last Groww sync failed: {groww.last_error}{" "}
          <Link href="/settings" className="font-medium underline">
            Update credentials
          </Link>
        </p>
      )}
      {error && (
        <p role="alert" className="rounded-lg bg-negative-soft px-4 py-3 text-sm text-negative">
          {error}
        </p>
      )}
      {loading && !data && <p className="text-sm text-muted">Calculating beta, GARCH volatility and correlations…</p>}

      {data && p && b && (
        <div className={`space-y-6 ${loading ? "opacity-60" : ""}`} aria-busy={loading}>
          <section className="grid grid-cols-2 gap-3 md:grid-cols-4" aria-label="Portfolio summary">
            <Stat label="Current value" value={money(p.total_value)} />
            <Stat
              label="Unrealised P&L"
              value={money(p.total_pnl)}
              sub={signedPct(p.total_pnl_pct)}
              tone={(p.total_pnl ?? 0) >= 0 ? "pos" : "neg"}
            />
            <Stat label="Portfolio beta" value={num(p.beta)} sub="1.00 = moves with NIFTY 50" />
            <Stat label="Effective holdings" value={num(p.effective_holdings, 1)} sub={`of ${p.num_holdings} · largest ${pct(p.largest_weight)}`} />
          </section>

          <section className="card overflow-hidden" aria-labelledby="vs">
            <h2 id="vs" className="border-b border-border px-5 py-4 font-semibold">
              Past {data.lookback_days} days: your portfolio vs NIFTY 50
            </h2>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[520px] text-sm tabular">
                <thead className="bg-surface-2 text-xs text-muted">
                  <tr>
                    {["", "Return (ann.)", "Volatility (ann.)", "Sharpe", "Max drawdown"].map((h) => (
                      <th key={h} scope="col" className={`px-5 py-2.5 font-medium ${h ? "text-right" : "text-left"}`}>
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {[
                    ["Your portfolio", p],
                    [b.name, b],
                  ].map(([name, s]) => {
                    const st = s as typeof p;
                    return (
                      <tr key={String(name)}>
                        <th scope="row" className="px-5 py-3 text-left font-medium">
                          {String(name)}
                        </th>
                        <td className="px-5 py-3 text-right">{pct(st.annual_return)}</td>
                        <td className="px-5 py-3 text-right">{pct(st.annual_volatility)}</td>
                        <td className="px-5 py-3 text-right">{num(st.sharpe)}</td>
                        <td className="px-5 py-3 text-right">{pct(st.max_drawdown)}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <p className="px-5 py-3 text-xs text-muted">
              Historical figures using today’s weights. Past behaviour does not predict future returns.
            </p>
          </section>

          {data.growth && (
            <section className="card p-5" aria-labelledby="growth">
              <h2 id="growth" className="font-semibold">
                Growth of ₹100
              </h2>
              <p className="mb-3 text-xs text-muted">Your current holdings, weighted as today, over the window</p>
              <GrowthChart
                series={[
                  { key: "portfolio", label: "Your portfolio", points: data.growth.portfolio, color: SERIES_COLORS[0] },
                  { key: "benchmark", label: "NIFTY 50", points: data.growth.benchmark, color: BENCH_COLOR, dashed: true },
                ]}
              />
            </section>
          )}

          <section aria-labelledby="holdings" className="card overflow-hidden">
            <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-border px-5 py-4">
              <h2 id="holdings" className="font-semibold">
                Holdings
              </h2>
              <p className="text-xs text-muted">Risk share = how much of the portfolio’s total volatility comes from each holding</p>
            </div>
            <div className="overflow-x-auto">
              <HoldingsTable rows={data.holdings} />
            </div>
            {data.missing_data.length > 0 && (
              <p className="px-5 py-3 text-xs text-warn">No price history found for: {data.missing_data.join(", ")}</p>
            )}
          </section>

          <div className="grid gap-6 lg:grid-cols-5">
            {data.correlation && (
              <section className="card p-5 lg:col-span-3" aria-labelledby="corr">
                <h2 id="corr" className="font-semibold">
                  How your holdings move together
                </h2>
                <p className="mb-3 text-xs text-muted">
                  Correlation of daily returns · average {num(p.average_correlation)}
                </p>
                <CorrelationHeatmap symbols={data.correlation.symbols} matrix={data.correlation.matrix} />
              </section>
            )}
            <section className="card p-5 lg:col-span-2" aria-labelledby="sectors">
              <h2 id="sectors" className="font-semibold">
                Sector allocation
              </h2>
              <p className="mb-3 text-xs text-muted">Share of current value</p>
              <SectorChart data={p.sector_allocation} />
            </section>
          </div>
        </div>
      )}
    </div>
  );
}

function Stat({ label, value, sub, tone }: { label: string; value: string; sub?: string; tone?: "pos" | "neg" }) {
  const color = tone === "pos" ? "text-positive" : tone === "neg" ? "text-negative" : "text-text";
  return (
    <div className="card p-4">
      <p className="text-xs text-muted">{label}</p>
      <p className={`mt-1 text-xl font-semibold tabular ${color}`}>{value}</p>
      {sub && <p className={`text-xs tabular ${tone ? color : "text-muted"}`}>{sub}</p>}
    </div>
  );
}

function HoldingsTable({ rows }: { rows: HoldingAnalytics[] }) {
  const cols = ["Stock", "Qty", "Avg price", "LTP", "Value", "P&L", "Weight", "Risk share", "Beta", "Volatility", "GARCH vol", "Max DD"];
  return (
    <table className="w-full min-w-[980px] text-sm tabular">
      <thead className="bg-surface-2 text-xs text-muted">
        <tr>
          {cols.map((h, i) => (
            <th key={h} scope="col" className={`px-4 py-2.5 font-medium ${i === 0 ? "text-left" : "text-right"}`}>
              {h}
            </th>
          ))}
        </tr>
      </thead>
      <tbody className="divide-y divide-border">
        {rows.map((h) => {
          const outsized = h.risk_contribution != null && h.weight > 0 && h.risk_contribution > h.weight * 1.3;
          return (
            <tr key={h.symbol} className="hover:bg-surface-2/60">
              <th scope="row" className="px-4 py-3 text-left font-medium">
                {h.symbol}
                <span className="block text-xs font-normal text-muted">{h.sector}</span>
              </th>
              <td className="px-4 py-3 text-right">{h.quantity}</td>
              <td className="px-4 py-3 text-right">{money(h.average_price, true)}</td>
              <td className="px-4 py-3 text-right">{money(h.last_price, true)}</td>
              <td className="px-4 py-3 text-right">{money(h.value)}</td>
              <td className={`px-4 py-3 text-right ${h.pnl >= 0 ? "text-positive" : "text-negative"}`}>
                {money(h.pnl)}
                <span className="block text-xs">{signedPct(h.pnl_pct)}</span>
              </td>
              <td className="px-4 py-3 text-right">{pct(h.weight)}</td>
              <td className="px-4 py-3 text-right" title={outsized ? "Contributes more risk than its weight" : undefined}>
                {pct(h.risk_contribution)}
                {outsized && <span className="ml-1 text-warn" aria-label="more risk than its weight">▲</span>}
              </td>
              <td className="px-4 py-3 text-right">{num(h.beta)}</td>
              <td className="px-4 py-3 text-right">{pct(h.annual_volatility)}</td>
              <td className="px-4 py-3 text-right">{pct(h.garch_volatility)}</td>
              <td className="px-4 py-3 text-right">{pct(h.max_drawdown)}</td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}
