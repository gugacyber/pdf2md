export function formatDecimalSeconds(milliseconds: number): string {
  const safe = Number.isFinite(milliseconds) ? Math.max(0, milliseconds) : 0;
  return (safe / 1000).toFixed(1).replace('.', ',');
}

export function formatDuration(milliseconds: number): string {
  return `${formatDecimalSeconds(milliseconds)} s`;
}
