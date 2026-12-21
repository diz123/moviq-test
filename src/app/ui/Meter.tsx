/** The seats meter beside a written count: the gradient spans the whole track however full it is. */
export function Meter({ taken, capacity }: { taken: number; capacity: number }) {
  const pct = Math.round((taken / capacity) * 100);
  return (
    <div className="meter" role="img" aria-label={`${taken} of ${capacity} seats taken`}>
      <span style={{ width: `${pct}%`, ['--meter-track' as string]: `${pct ? (100 / pct) * 100 : 100}%` }} />
    </div>
  );
}
