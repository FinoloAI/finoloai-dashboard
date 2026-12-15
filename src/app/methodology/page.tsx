import type { Metadata } from "next";
import Link from "next/link";
import { Disclaimer, Logo } from "@/components/Logo";

export const metadata: Metadata = { title: "Methodology" };

const sections = [
  {
    id: "beta",
    title: "Beta",
    body: (
      <>
        <p>
          Beta measures how much a stock tends to move when the market moves. Finolo regresses a stock’s daily log
          returns on NIFTY 50’s daily log returns (ordinary least squares) and reports the slope.
        </p>
        <Formula>r_stock = α + β · r_NIFTY + ε</Formula>
        <p>
          β = 1 moves with the index, β &gt; 1 amplifies its moves, and β &lt; 1 dampens them. A portfolio’s beta is
          the value-weighted average of its holdings’ betas.
        </p>
      </>
    ),
  },
  {
    id: "garch",
    title: "GARCH(1,1) volatility",
    body: (
      <>
        <p>
          Volatility clusters: calm days follow calm days and turbulent days follow turbulent ones. GARCH(1,1) models
          today’s variance from yesterday’s shock and yesterday’s variance:
        </p>
        <Formula>σ²ₜ = ω + α · ε²ₜ₋₁ + β · σ²ₜ₋₁</Formula>
        <p>
          Finolo reports the average conditional volatility over the window, annualised (× √252). The original
          notebook took an extra square root of a value that is already a standard deviation; Finolo fixes that.
        </p>
      </>
    ),
  },
  {
    id: "lstm",
    title: "LSTM volatility",
    body: (
      <p>
        A small LSTM network (50 units) is trained to predict the next day’s return from the previous 10. The
        standard deviation of its predictions is used as a learned volatility feature. LSTM models are used only
        in the Strategy Lab, because training one per stock takes time.
      </p>
    ),
  },
  {
    id: "sharpe",
    title: "Sharpe ratio, drawdown, correlation, risk share",
    body: (
      <ul className="list-disc space-y-1 pl-5">
        <li>
          <b>Sharpe ratio</b>: annualised return ÷ annualised volatility (risk-free rate taken as 0).
        </li>
        <li>
          <b>Max drawdown</b>: the largest peak-to-trough fall in the window.
        </li>
        <li>
          <b>Correlation</b>: how closely two holdings’ daily returns move together (−1 to +1). High average
          correlation means less diversification.
        </li>
        <li>
          <b>Risk share</b>: each holding’s contribution to total portfolio variance, wᵢ·(Σw)ᵢ / wᵀΣw. A holding
          whose risk share is well above its weight adds more risk than its size suggests.
        </li>
        <li>
          <b>Effective holdings</b>: 1 / Σwᵢ². Ten equal positions gives 10; one dominant position pulls it toward 1.
        </li>
      </ul>
    ),
  },
  {
    id: "lab",
    title: "Strategy Lab",
    body: (
      <>
        <p>
          The research notebook fits a linear regression, across a universe of stocks, from risk features (beta,
          GARCH and/or LSTM volatility) to each stock’s Sharpe ratio. The fitted model gives every stock a score.
        </p>
        <p>
          The lab does this on a <b>past formation window</b>, builds equal-weight portfolios with four selection
          rules, holds them for a chosen number of trading days, and reports what they returned against NIFTY 50
          and an equal-weight universe. One rule reproduces the notebook’s ascending sort, which picks the
          <i> lowest</i> expected-Sharpe stocks. That is a bug, kept visible for comparison.
        </p>
      </>
    ),
  },
  {
    id: "scope",
    title: "What Finolo does not do",
    body: (
      <>
        <p>
          Finolo is not registered with SEBI as a Research Analyst or Investment Adviser, so it does not tell anyone
          what to buy, sell or hold. It gives no ratings, price targets or forecasts on current data. Portfolio
          analytics describe the past behaviour of stocks you already own. The screener applies only your own
          filters. Market-wide data in the screener and lab is delayed, as SEBI requires for educational content.
        </p>
        <p>Nothing here is investment advice. Past behaviour does not predict future returns.</p>
      </>
    ),
  },
];

function Formula({ children }: { children: React.ReactNode }) {
  return <p className="my-3 rounded-lg bg-surface-2 px-4 py-3 font-mono text-sm text-text">{children}</p>;
}

export default function MethodologyPage() {
  return (
    <div className="flex min-h-full flex-col">
      <header className="mx-auto flex w-full max-w-3xl items-center justify-between px-4 py-5 sm:px-6">
        <Logo />
        <Link href="/login" className="btn-secondary">
          Log in
        </Link>
      </header>
      <main className="mx-auto w-full max-w-3xl flex-1 px-4 pb-16 sm:px-6">
        <h1 className="text-3xl font-semibold tracking-tight">Methodology</h1>
        <p className="mt-2 text-muted">
          How every number in Finolo is calculated. The models are ported from the{" "}
          <a className="text-accent underline" href="https://github.com/FinoloAI/finoloai-ml" target="_blank" rel="noreferrer">
            finoloai-ml
          </a>{" "}
          research code.
        </p>
        <nav aria-label="Sections" className="mt-6 flex flex-wrap gap-2 text-sm">
          {sections.map((s) => (
            <a key={s.id} href={`#${s.id}`} className="rounded-full border border-border px-3 py-1 text-muted hover:text-text">
              {s.title}
            </a>
          ))}
        </nav>
        <div className="mt-8 space-y-10">
          {sections.map((s) => (
            <section key={s.id} id={s.id} className="scroll-mt-6 space-y-3 leading-relaxed text-muted [&_b]:text-text">
              <h2 className="text-xl font-semibold text-text">{s.title}</h2>
              {s.body}
            </section>
          ))}
        </div>
      </main>
      <footer className="border-t border-border">
        <div className="mx-auto max-w-3xl px-4 py-6 sm:px-6">
          <Disclaimer />
        </div>
      </footer>
    </div>
  );
}
