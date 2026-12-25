// The 500 grid: 50 dots, one per 10 units. Solid = used, ring = projected
// before cycle end, yellow = projected units past the line. The cliff sits
// after the last dot, so "how close am I" reads at a glance.
type Props = { used: number; projected: number; cliff: number; label: string };

export function DotGrid({ used, projected, cliff, label }: Props) {
  const per = cliff / 50;
  const over = Math.max(0, Math.ceil((projected - cliff) / per));
  const overDots = Math.min(over, 20);
  const dots = Array.from({ length: 50 }, (_, i) => {
    const top = (i + 1) * per;
    if (used >= top - per / 2) return "used";
    if (projected >= top - per / 2) return "projected";
    return "empty";
  });

  return (
    <figure className="dotgrid" aria-label={`${Math.round(used)} of ${cliff} units used; ${Math.round(projected)} projected.`}>
      <div className="dotgrid-dots">
        {dots.map((k, i) => (
          <span key={i} className={`dot dot-${k}`} />
        ))}
      </div>
      <div className="dotgrid-cliff">
        <span className="dotgrid-rule" />
        <span className="mono-tag">{label}</span>
      </div>
      {overDots > 0 && (
        <div className="dotgrid-dots dotgrid-over" aria-hidden>
          {Array.from({ length: overDots }, (_, i) => (
            <span key={i} className="dot dot-over" />
          ))}
        </div>
      )}
    </figure>
  );
}
