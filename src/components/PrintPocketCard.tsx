import type { PocketCardModel } from "../lib/export";

interface PrintPocketCardProps {
  card: PocketCardModel | null;
}

function HoleColumn({ rows }: { rows: PocketCardModel["holes"] }) {
  return (
    <ol className="print-holes">
      {rows.map((row) => (
        <li key={row.ref}>
          <p className="print-hole-line">
            <strong>H{row.ref}</strong>
            <span>Par {row.parLabel}</span>
            <span>{row.distLabel}</span>
            <span>plays {row.playsLikeLabel}</span>
          </p>
          <p className="print-hole-play">
            {row.clubAim} · {row.missHazard}
          </p>
          <p className="print-hole-cue">{row.watchCue}</p>
        </li>
      ))}
    </ol>
  );
}

export function PrintPocketCard({ card }: PrintPocketCardProps) {
  if (!card) return null;
  return (
    <article className="print-pocket-card" aria-hidden="true">
      <h1>{card.courseName}</h1>
      <p className="print-header">
        {card.dateLabel} · Wind {card.windLabel} · {card.strategyLabel} ·{" "}
        {card.unitLabel}
      </p>
      <div className="print-columns">
        <HoleColumn rows={card.leftColumn} />
        <HoleColumn rows={card.rightColumn} />
      </div>
      <footer className="print-footer">
        <p>{card.attributions[0]}</p>
        <p>{card.attributions[1]}</p>
        <p>Par marked * is inferred from hole length.</p>
      </footer>
    </article>
  );
}
