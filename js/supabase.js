// Backend intentionally unconnected: the demo must never be mistaken for a production service.
// Implement authenticated access, RLS and server-side rate limiting before production.
export async function getSupabase(){throw new Error('Production backend is not configured')}
