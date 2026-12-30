// Crawlers may fetch the page: a link's preview card needs it, and they have to read the
// "noindex" it is sent with (proxy.ts, D104).
export function GET() {
  return new Response("User-agent: *\nAllow: /\n", {
    headers: { "Content-Type": "text/plain; charset=utf-8" },
  });
}
