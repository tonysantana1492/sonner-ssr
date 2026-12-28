// A real acknowledgement endpoint for deliveries that straddle a clear.
export async function POST(request) {
  const { fail } = await request.json();
  return new Response(null, { status: fail ? 503 : 204 });
}
