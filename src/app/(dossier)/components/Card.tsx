import type { CardProps, Tone } from "../types";

const badgeToneClass: Record<Tone, string> = {
  neutral: "border border-border bg-muted text-muted-foreground",
  good: "border border-success-soft bg-success-soft text-success",
  warn: "border border-warning-soft bg-warning-soft text-warning",
  bad: "border border-destructive-soft bg-destructive-soft text-destructive",
};

const calloutToneClass: Record<Tone, string> = {
  neutral: "border-l-4 border-border bg-muted text-foreground",
  good: "border-l-4 border-success bg-success-soft text-foreground",
  warn: "border-l-4 border-warning bg-warning-soft text-foreground",
  bad: "border-l-4 border-destructive bg-destructive-soft text-foreground",
};

export function Card({ item }: CardProps) {
  return (
    <article
      id={`item-${item.id}`}
      data-slot="card"
      className={`flex flex-col gap-4 rounded-lg border border-border bg-card p-5 text-card-foreground ${
        item.pending ? "opacity-70" : ""
      }`}
    >
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex flex-col gap-1">
          <h2 className="text-lg font-semibold text-foreground">
            {item.title}
          </h2>
          {item.subtitle ? (
            <p className="text-sm text-muted-foreground">{item.subtitle}</p>
          ) : null}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {item.pending ? (
            <span className="rounded-full border border-warning-soft bg-warning-soft px-2 py-0.5 text-xs font-semibold text-warning">
              PENDIENTE
            </span>
          ) : null}
          {(item.badges ?? []).map((badge, index) => (
            <span
              key={`${badge.text}-${index}`}
              className={`rounded-full px-2 py-0.5 text-xs font-medium ${badgeToneClass[badge.tone]}`}
            >
              {badge.text}
            </span>
          ))}
        </div>
      </header>

      {item.chips && item.chips.length > 0 ? (
        <ul className="flex flex-wrap gap-2">
          {item.chips.map((chip, index) => (
            <li
              key={`${chip}-${index}`}
              className="rounded-md border border-border bg-muted px-2 py-0.5 text-xs text-muted-foreground"
            >
              {chip}
            </li>
          ))}
        </ul>
      ) : null}

      {item.summary ? (
        <p className="text-sm leading-relaxed text-card-foreground">
          {item.summary}
        </p>
      ) : null}

      {item.fields && item.fields.length > 0 ? (
        <dl className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          {item.fields.map((field, index) => (
            <div
              key={`${field.label}-${index}`}
              className="flex flex-col gap-0.5"
            >
              <dt className="text-xs uppercase tracking-wide text-muted-foreground">
                {field.label}
              </dt>
              <dd className="text-sm text-foreground">
                {Array.isArray(field.value) ? (
                  <span className="flex flex-wrap gap-1">
                    {field.value.map((value, valueIndex) => (
                      <span key={`${value}-${valueIndex}`}>{value}</span>
                    ))}
                  </span>
                ) : (
                  field.value
                )}
              </dd>
            </div>
          ))}
        </dl>
      ) : null}

      {item.list ? (
        <section className="flex flex-col gap-1">
          <h3 className="text-sm font-semibold text-foreground">
            {item.list.label}
          </h3>
          <ul className="list-disc pl-5 text-sm text-card-foreground">
            {item.list.items.map((entry, index) => (
              <li key={`${entry}-${index}`}>{entry}</li>
            ))}
          </ul>
        </section>
      ) : null}

      {item.callouts && item.callouts.length > 0 ? (
        <div className="flex flex-col gap-2">
          {item.callouts.map((callout, index) => (
            <div
              key={`${callout.text}-${index}`}
              className={`rounded-r-md px-4 py-2 text-sm ${calloutToneClass[callout.tone]}`}
            >
              {callout.label ? (
                <p className="font-semibold">{callout.label}</p>
              ) : null}
              <p>{callout.text}</p>
            </div>
          ))}
        </div>
      ) : null}

      {item.links && item.links.length > 0 ? (
        <div className="flex flex-wrap gap-3">
          {item.links.map((link, index) => (
            <a
              key={`${link.href}-${index}`}
              href={link.href}
              target="_blank"
              rel="noopener noreferrer"
              className="text-sm text-primary underline underline-offset-2"
            >
              {link.label}
            </a>
          ))}
        </div>
      ) : null}
    </article>
  );
}
