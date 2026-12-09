"use client";

type JobTimelineKind = "initial" | "promotion" | "transfer" | "promotion-transfer";

type JobTimelineEntry = {
  effectiveDate: string;
  role: string;
  department: string;
  previousRole: string | null;
  previousDepartment: string | null;
  kind: JobTimelineKind;
  note: string;
  current?: boolean;
};

const demoTimelines: Partial<Record<number, readonly JobTimelineEntry[]>> = {
  1: [
    {
      effectiveDate: "2022-03-14",
      role: "Product Designer",
      department: "Design",
      previousRole: null,
      previousDepartment: null,
      kind: "initial",
      note: "Joined the Design team.",
    },
    {
      effectiveDate: "2023-02-01",
      role: "Senior Product Designer",
      department: "Design",
      previousRole: "Product Designer",
      previousDepartment: "Design",
      kind: "promotion",
      note: "Promoted to senior designer.",
    },
    {
      effectiveDate: "2024-11-18",
      role: "Senior Product Designer",
      department: "Product Experience",
      previousRole: "Senior Product Designer",
      previousDepartment: "Design",
      kind: "transfer",
      note: "Moved to the Product Experience team.",
    },
    {
      effectiveDate: "2025-08-04",
      role: "Design lead",
      department: "Design",
      previousRole: "Senior Product Designer",
      previousDepartment: "Product Experience",
      kind: "promotion-transfer",
      note: "Promoted to lead and returned to the Design team.",
      current: true,
    },
  ],
};

function formatDate(value: string) {
  return new Date(`${value}T00:00:00`).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function transition(previous: string | null, next: string) {
  if (!previous) return `Not recorded → ${next}`;
  if (previous === next) return `No change · ${next}`;
  return `${previous} → ${next}`;
}

export default function PeopleJobTimeline({
  employeeId,
}: {
  employeeId: number;
}) {
  const entries = demoTimelines[employeeId] ?? [];
  const headingId = `people-job-timeline-${employeeId}`;

  return (
    <section
      className="people-job-timeline"
      aria-labelledby={headingId}
    >
      <div className="people-job-timeline-heading">
        <div>
          <span className="people-eyebrow">EMPLOYEE DEVELOPMENT</span>
          <h3 id={headingId}>Job timeline</h3>
          <p>Promotions and department transfers, ordered by effective date.</p>
        </div>
        <span className="people-job-timeline-sample">DEMO PREVIEW</span>
      </div>

      {entries.length === 0 ? (
        <div className="people-job-timeline-empty" role="note">
          <strong>No sample history yet</strong>
          <p>
            This teammate&apos;s current role and department are shown above.
            No demo timeline entries have been added for this profile.
          </p>
        </div>
      ) : (
        <ol
          className="people-job-timeline-list"
          aria-label="Illustrative job history, oldest to newest"
        >
          {entries.map((entry) => {
            const hasPromotion =
              entry.kind === "promotion" ||
              entry.kind === "promotion-transfer";
            const hasTransfer =
              entry.kind === "transfer" ||
              entry.kind === "promotion-transfer";
            const markerClass = hasTransfer && !hasPromotion
              ? "transfer"
              : hasPromotion
                ? "promotion"
                : "initial";

            return (
              <li className="people-job-timeline-item" key={entry.effectiveDate}>
                <span
                  className={`people-job-timeline-marker marker-${markerClass}`}
                  aria-hidden="true"
                >
                  {markerClass === "transfer" ? "↔" : hasPromotion ? "↑" : "•"}
                </span>
                <article className="people-job-timeline-card">
                  <div className="people-job-timeline-card-head">
                    <div className="people-job-timeline-copy">
                      <strong>{entry.role}</strong>
                      <span>{entry.department}</span>
                    </div>
                    <time dateTime={entry.effectiveDate}>
                      {formatDate(entry.effectiveDate)}
                    </time>
                  </div>
                  <div className="people-job-timeline-tags">
                    {entry.kind === "initial" ? (
                      <span className="event-initial">Initial assignment</span>
                    ) : (
                      <>
                        {hasPromotion && <span className="event-promotion">Promotion</span>}
                        {hasTransfer && <span className="event-transfer">Department transfer</span>}
                      </>
                    )}
                    {entry.current && <span className="event-current">Current assignment</span>}
                  </div>
                  <dl className="people-job-timeline-details">
                    <div>
                      <dt>ROLE</dt>
                      <dd>{transition(entry.previousRole, entry.role)}</dd>
                    </div>
                    <div>
                      <dt>DEPARTMENT</dt>
                      <dd>{transition(entry.previousDepartment, entry.department)}</dd>
                    </div>
                  </dl>
                  <p className="people-job-timeline-note">{entry.note}</p>
                </article>
              </li>
            );
          })}
        </ol>
      )}

      <p className="people-job-timeline-disclaimer">
        Illustrative demo history only. No Supabase records or salary details are
        connected to this preview.
      </p>
    </section>
  );
}
