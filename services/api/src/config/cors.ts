/**
 * Turns "http://localhost:5173, https://app.efoy.et/" into a clean list of origins.
 * An empty list means no cross-origin browser access (mobile and curl are unaffected).
 */
export function parseCorsOrigins(value: string | undefined): string[] {
  return (value ?? '')
    .split(',')
    .map((origin) => origin.trim().replace(/\/+$/, ''))
    .filter((origin) => origin.length > 0);
}
