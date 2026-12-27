import type { ReactNode } from "react";

/** One soft card per topic. `id` is the target of the section links under the summary. */
export default function DetailSection({
  id,
  title,
  intro,
  children,
}: {
  id: string;
  title: string;
  intro?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section id={id} className="lux-card scroll-mt-36 p-4 sm:p-6">
      <h2 className="text-lg font-semibold tracking-tight text-ink-1">{title}</h2>
      {intro ? <p className="mt-1 text-sm leading-relaxed text-ink-3">{intro}</p> : null}
      <div className="mt-4">{children}</div>
    </section>
  );
}

/** Label/value rows. Rows without a value are left out: missing is not zero. */
export function FactList({ rows }: { rows: { label: string; value: ReactNode }[] }) {
  const known = rows.filter((row) => row.value !== null && row.value !== undefined && row.value !== "");
  if (known.length === 0) return null;
  return (
    <dl className="grid gap-x-10 sm:grid-cols-2">
      {known.map((row) => (
        <div key={row.label} className="flex items-baseline justify-between gap-4 border-b border-hair py-2.5">
          <dt className="text-sm text-ink-3">{row.label}</dt>
          <dd className="num text-right text-sm font-medium text-ink-1">{row.value}</dd>
        </div>
      ))}
    </dl>
  );
}

export function SoftBar({ percent, tone = "brand" }: { percent: number; tone?: "brand" | "good" }) {
  return (
    <div className="progress-track" aria-hidden>
      <div
        className={`progress-fill ${tone === "good" ? "bg-good-500" : "bg-brand-500"}`}
        style={{ width: `${Math.max(0, Math.min(100, percent))}%` }}
      />
    </div>
  );
}
