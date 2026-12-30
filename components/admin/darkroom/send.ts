/** Asks the admin's Darkroom API for a change. Null when it didn't go through. */
export async function send<T = unknown>(
  path: string,
  method: "PATCH" | "POST" | "DELETE",
  body?: unknown,
): Promise<{ status: number; item?: T } | null> {
  try {
    const response = await fetch(`/api/admin/darkroom/${path}`, {
      method,
      headers:
        body === undefined ? undefined : { "Content-Type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const data = (await response.json().catch(() => ({}))) as { item?: T };
    return { status: response.status, item: data.item };
  } catch {
    return null;
  }
}
