import { errorResponse, json, readJson, toPublicUser } from "@/lib/http";
import { createSessionToken, sessionCookieHeader } from "@/lib/session";
import { login } from "@/lib/service";
import { getStore } from "@/lib/store";

export async function POST(req: Request): Promise<Response> {
  try {
    const body = (await readJson(req)) as { email?: unknown; password?: unknown } | null;
    const user = await login(getStore(), body?.email, body?.password);
    const token = createSessionToken(user.id, user.role);
    return json({ user: toPublicUser(user) }, 200, { "set-cookie": sessionCookieHeader(token) });
  } catch (err) {
    return errorResponse(err);
  }
}
