import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";

export function Page({ title, subtitle, back, children }) {
  return (
    <main className="mx-auto w-full max-w-xl space-y-4 p-4">
      {back && (
        <Link href={back.href} className="-ml-1 inline-flex min-h-11 items-center gap-1 text-sm text-accent-text">
          <ChevronLeft size={18} aria-hidden="true" />
          {back.label}
        </Link>
      )}
      <header>
        <h1 className="text-xl font-semibold">{title}</h1>
        {subtitle && <p className="text-sm text-muted">{subtitle}</p>}
      </header>
      {children}
    </main>
  );
}

export function Card({ title, children }) {
  return (
    <section className="rounded-2xl border border-line bg-surface p-4">
      {title && <h2 className="mb-3 text-base font-semibold">{title}</h2>}
      {children}
    </section>
  );
}

export function Button({ variant = "secondary", className = "", ...props }) {
  const styles = {
    primary: "bg-accent text-accent-ink",
    secondary: "border border-line bg-raised text-fg",
    danger: "border border-line bg-raised text-danger",
  };
  return (
    <button
      type="button"
      className={`min-h-12 w-full rounded-xl px-4 text-sm font-medium transition active:scale-[0.98] motion-reduce:transition-none disabled:cursor-not-allowed disabled:opacity-40 ${styles[variant]} ${className}`}
      {...props}
    />
  );
}

export function Row({ label, value, tone = "neutral" }) {
  const tones = { good: "text-accent-text", bad: "text-danger", neutral: "text-fg" };
  return (
    <div className="flex items-start justify-between gap-4 border-b border-line py-2 text-sm last:border-0">
      <dt className="text-muted">{label}</dt>
      <dd className={`min-w-0 break-words text-right ${tones[tone]}`}>{value}</dd>
    </div>
  );
}

export function LinkRow({ href, label, detail }) {
  return (
    <Link href={href} className="flex min-h-14 items-center justify-between gap-3 border-b border-line py-2 last:border-0">
      <span>
        <span className="block text-sm">{label}</span>
        {detail && <span className="block text-xs text-muted">{detail}</span>}
      </span>
      <ChevronRight size={18} aria-hidden="true" className="shrink-0 text-muted" />
    </Link>
  );
}
