// Render's health check. Deliberately does not touch the database: Neon's
// free tier scales to zero when idle, and a health check that queried it
// every few seconds would keep it awake and burn the monthly compute hours.
export function GET() {
  return Response.json({ ok: true });
}
