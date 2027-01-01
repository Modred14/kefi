export function Card({ title, children }) {
  return (
    <section className="rounded-2xl border border-white/10 bg-[#141615] p-4">
      <h2 className="mb-3 text-base font-semibold">{title}</h2>
      {children}
    </section>
  );
}

export function Button({ variant = "secondary", className = "", ...props }) {
  const styles = {
    primary: "bg-emerald-400 text-black",
    secondary: "border border-white/15 bg-white/5 text-white",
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
  const tones = { good: "text-emerald-300", bad: "text-red-300", neutral: "text-zinc-200" };
  return (
    <div className="flex items-start justify-between gap-4 border-b border-white/5 py-2 text-sm last:border-0">
      <dt className="text-zinc-400">{label}</dt>
      <dd className={`text-right break-words min-w-0 ${tones[tone]}`}>{value}</dd>
    </div>
  );
}
