export function formatMs(ms: number): string {
  return ms >= 1000 ? `${(ms / 1000).toFixed(1).replace(/\.0$/, '')}s` : `${Math.round(ms)}ms`
}

// Rounds down, so 99.49% is never shown as reaching a 99.5% goal
export function formatPct(pct: number): string {
  return `${Math.floor(pct * 10) / 10}%`
}
