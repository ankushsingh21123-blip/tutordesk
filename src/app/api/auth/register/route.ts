import { errorResponse, json, readJson, toPublicUser } from "@/lib/http";
import { createSessionToken, sessionCookieHeader } from "@/lib/session";
import { registerLearner } from "@/lib/service";
import { getStore } from "@/lib/store";

export async function POST(req: Request): Promise<Response> {
  try {
    const body = (await readJson(req)) as { email?: unknown; password?: unknown; name?: unknown } | null;
    const user = await registerLearner(getStore(), body ?? {});
    const token = createSessionToken(user.id, user.role);
    return json({ user: toPublicUser(user) }, 201, { "set-cookie": sessionCookieHeader(token) });
  } catch (err) {
    return errorResponse(err);
  }
}
