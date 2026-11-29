const DOT_COUNT = 3;

export function WorkingPill({ label, className, onClick }: {
  readonly label: string; readonly className?: string; readonly onClick?: () => void;
}): JSX.Element {
  const pillClass = `clay-button clay-quiet working-pill ${className ?? ""}`.trim();
  const dots = <span className="working-dots">{Array.from({ length: DOT_COUNT }, (_, index) => <i key={index} />)}</span>;
  if (onClick === undefined) return <span className={pillClass}>{label}{dots}</span>;
  return <button type="button" className={pillClass} onClick={onClick}>{label}{dots}</button>;
}
