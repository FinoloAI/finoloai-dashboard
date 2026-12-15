import Link from "next/link";

export function Logo({ href = "/" }: { href?: string }) {
  return (
    <Link href={href} className="flex items-center gap-2 font-semibold tracking-tight text-text">
      <svg width="26" height="26" viewBox="0 0 32 32" aria-hidden="true">
        <rect width="32" height="32" rx="8" fill="var(--accent)" />
        <path d="M7 21l6-6 4 4 8-9" stroke="white" strokeWidth="2.6" fill="none" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      <span>
        Finolo <span className="text-accent">AI</span>
      </span>
    </Link>
  );
}

export function Disclaimer({ className = "" }: { className?: string }) {
  return (
    <p className={`text-xs leading-relaxed text-muted ${className}`}>
      Finolo AI is an educational analytics tool. It is not registered with SEBI as an investment adviser or
      research analyst and does not provide investment advice, recommendations, ratings or price forecasts. All
      figures describe past performance, which does not guarantee future results. Market-wide data is delayed.
      Please do your own research or consult a SEBI-registered adviser before investing.
    </p>
  );
}
