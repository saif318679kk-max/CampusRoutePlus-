import { getMemoryStore } from '@/lib/memory-db';

export const dynamic = 'force-dynamic';

// The shared demo routing service asks projects to stay below one request per second.
export async function POST(req: Request) {
  try {
    const origin = req.headers.get('origin');
    const expectedHost =
      req.headers.get('x-forwarded-host') ||
      req.headers.get('host') ||
      new URL(req.url).host;
    if (!origin || new URL(origin).host !== expectedHost) {
      return Response.json(
        { error: 'Cross-origin request denied.' },
        { status: 403 },
      );
    }

    const store = getMemoryStore();
    const now = Date.now();
    const lastAt = store.throttleLastAt.osrm ?? 0;
    if (lastAt > now - 1200) {
      return Response.json(
        { error: 'The route service is busy. Please try again in a moment.' },
        { status: 429, headers: { 'Cache-Control': 'no-store', 'Retry-After': '2' } },
      );
    }

    store.throttleLastAt.osrm = now;
    return Response.json({ ok: true }, { headers: { 'Cache-Control': 'no-store' } });
  } catch {
    return Response.json(
      { error: 'Route service is temporarily unavailable.' },
      { status: 503, headers: { 'Cache-Control': 'no-store' } },
    );
  }
}
