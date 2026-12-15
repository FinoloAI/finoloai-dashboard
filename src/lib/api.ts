export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const res = await fetch(`/api${path}`, {
    ...init,
    credentials: "same-origin",
    headers: { "Content-Type": "application/json", ...(init.headers ?? {}) },
    cache: "no-store",
  });
  if (res.status === 204) return undefined as T;
  let body: unknown = null;
  try {
    body = await res.json();
  } catch {
    /* empty body */
  }
  if (!res.ok) {
    const detail = (body as { detail?: unknown } | null)?.detail;
    let message = "Something went wrong. Please try again.";
    if (typeof detail === "string") message = detail;
    else if (Array.isArray(detail) && detail[0]?.msg) message = String(detail[0].msg).replace(/^Value error, /, "");
    throw new ApiError(res.status, message);
  }
  return body as T;
}

export const api = {
  get: <T>(p: string) => request<T>(p),
  post: <T>(p: string, data?: unknown) =>
    request<T>(p, { method: "POST", body: data === undefined ? undefined : JSON.stringify(data) }),
  patch: <T>(p: string, data: unknown) => request<T>(p, { method: "PATCH", body: JSON.stringify(data) }),
  del: <T>(p: string) => request<T>(p, { method: "DELETE" }),
};

// ---- Types mirroring the FastAPI schemas ----

export type User = {
  id: string;
  email: string;
  full_name: string;
  lookback_days: number;
  created_at: string;
};

export type GrowwStatus = {
  connected: boolean;
  method: "totp" | "api_key" | "demo" | null;
  status: string | null;
  last_error: string | null;
  last_synced_at: string | null;
  demo_available: boolean;
};

export type Point = { date: string; value: number };

export type ReturnStats = {
  annual_return: number | null;
  annual_volatility: number | null;
  sharpe: number | null;
};

export type HoldingAnalytics = ReturnStats & {
  symbol: string;
  sector: string;
  quantity: number;
  average_price: number;
  last_price: number | null;
  value: number;
  invested: number;
  pnl: number;
  pnl_pct: number | null;
  weight: number;
  beta: number | null;
  garch_volatility: number | null;
  max_drawdown: number | null;
  risk_contribution: number | null;
};

export type PortfolioAnalytics = {
  as_of: string | null;
  lookback_days: number;
  missing_data: string[];
  portfolio: ReturnStats & {
    total_value: number;
    total_invested: number;
    total_pnl: number;
    total_pnl_pct: number | null;
    num_holdings: number;
    beta: number | null;
    largest_weight: number | null;
    effective_holdings: number | null;
    average_correlation: number | null;
    max_drawdown: number | null;
    sector_allocation: { sector: string; weight: number }[];
  };
  benchmark: ReturnStats & { name: string; max_drawdown: number | null };
  holdings: HoldingAnalytics[];
  correlation: { symbols: string[]; matrix: (number | null)[][] } | null;
  growth: { portfolio: Point[]; benchmark: Point[] } | null;
};

export type ScreenerField = { key: string; label: string; unit: "pct" | "ratio" };
export type ScreenerMeta = { fields: ScreenerField[]; sectors: string[]; data_lag_days: number; data_cutoff: string };
export type ScreenerRow = ReturnStats & {
  symbol: string;
  sector: string;
  beta: number | null;
  garch_volatility: number | null;
  max_drawdown: number | null;
};
export type ScreenerResult = { as_of: string; lookback_days: number; count: number; rows: ScreenerRow[] };

export type LabPreset = { key: string; label: string; formation_start: string; formation_end: string; holding_days: number };
export type LabMeta = {
  presets: LabPreset[];
  selections: Record<string, string>;
  universes: Record<string, string>;
  models: { key: string; label: string; available: boolean }[];
  data_cutoff: string;
};

export type LabStock = {
  symbol: string;
  sector?: string;
  beta: number | null;
  garch_vol: number | null;
  lstm_vol: number | null;
  score: number | null;
  sharpe?: number | null;
  forward_return: number | null;
};
export type LabSeries = { label: string; total_return: number | null; max_drawdown: number | null; curve: Point[] };
export type LabResult = {
  model: { key: string; label: string; requested: string; lstm_enabled: boolean; weights: Record<string, number>; intercept: number; r2: number | null };
  formation: { start: string; end: string; stocks: number };
  holding: { start: string; end: string; days: number };
  strategies: (LabSeries & { key: string; stocks: LabStock[] })[];
  benchmark: LabSeries;
  universe: LabSeries;
  features: LabStock[];
  params: Record<string, string | number>;
  survivorship_note: boolean;
};
export type LabRun = {
  id: string;
  status: "pending" | "running" | "done" | "failed";
  params: Record<string, string | number>;
  error: string | null;
  created_at: string;
  finished_at: string | null;
  result?: LabResult | null;
};
