import Link from "next/link";
import { Disclaimer, Logo } from "@/components/Logo";

const features = [
  {
    title: "Know your portfolio’s real risk",
    body: "Connect Groww (read-only) and see beta, realised and GARCH volatility, worst drawdown and Sharpe ratio, for each holding and for the portfolio, against NIFTY 50.",
  },
  {
    title: "Spot hidden concentration",
    body: "A correlation heatmap, sector mix and per-holding risk share show when a few stocks, or one sector, drive most of your ups and downs.",
  },
  {
    title: "Screen on your own terms",
    body: "Filter NIFTY 50 stocks by beta, volatility, drawdown or Sharpe ratio. You choose every filter and the sort order; Finolo never ranks or picks.",
  },
  {
    title: "Test ideas on history",
    body: "The Strategy Lab replays Beta, GARCH and LSTM volatility models on past markets, like the 2022 bear phase, and shows what each selection rule actually returned next.",
  },
];

export default function Home() {
  return (
    <div className="flex min-h-full flex-col">
      <header className="mx-auto flex w-full max-w-6xl items-center justify-between px-4 py-5 sm:px-6">
        <Logo />
        <nav className="flex items-center gap-2">
          <Link href="/methodology" className="hidden px-3 text-sm text-muted hover:text-text sm:inline">
            Methodology
          </Link>
          <Link href="/login" className="btn-secondary">
            Log in
          </Link>
          <Link href="/signup" className="btn-primary">
            Get started
          </Link>
        </nav>
      </header>

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 sm:px-6">
        <section className="py-16 sm:py-24">
          <p className="mb-4 inline-flex rounded-full bg-accent-soft px-3 py-1 text-xs font-medium text-accent">
            Beta · GARCH · LSTM volatility
          </p>
          <h1 className="max-w-3xl text-4xl font-semibold tracking-tight sm:text-5xl">
            Understand the risk in your portfolio before the market shows it to you.
          </h1>
          <p className="mt-5 max-w-2xl text-lg text-muted">
            Finolo AI connects to your Groww account and turns your holdings into clear risk analytics, plus a
            screener and a strategy lab built on quantitative volatility models.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link href="/signup" className="btn-primary px-5 py-2.5 text-base">
              Create free account
            </Link>
            <Link href="/methodology" className="btn-secondary px-5 py-2.5 text-base">
              How it works
            </Link>
          </div>
        </section>

        <section className="grid gap-4 pb-16 sm:grid-cols-2">
          {features.map((f) => (
            <div key={f.title} className="card p-6">
              <h2 className="font-semibold">{f.title}</h2>
              <p className="mt-2 text-sm leading-relaxed text-muted">{f.body}</p>
            </div>
          ))}
        </section>
      </main>

      <footer className="border-t border-border">
        <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6">
          <Disclaimer />
        </div>
      </footer>
    </div>
  );
}
