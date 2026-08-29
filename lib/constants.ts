/** Shared across the server-rendered page (app/page.tsx) and the client
 * Dashboard component. Deliberately not exported from Dashboard.tsx (a "use
 * client" file) — a plain constant exported from a client-boundary module
 * doesn't reliably cross into server-component code and can come through as
 * `undefined` there, silently dropping the team filter on the server-side
 * CFBD requests. */
export const COMPARE_TEAMS = ["Georgia", "Alabama"] as const;
