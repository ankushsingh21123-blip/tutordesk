import { can, type Action } from "./permissions";
import { sessionFromCookieHeader } from "./session";
import { ServiceError } from "./service";
import { getStore } from "./store";
import { toPublicUser, type User } from "./types";

export function json(data: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "content-type": "application/json", ...headers },
  });
}

export function errorResponse(err: unknown): Response {
  if (err instanceof ServiceError) return json({ error: err.message }, err.status);
  console.error("Unexpected error:", err);
  return json({ error: "Internal server error." }, 500);
}

export async function readJson(req: Request): Promise<unknown> {
  try {
    return await req.json();
  } catch {
    return null;
  }
}

/**
 * Resolve the signed-in user from the session cookie and enforce a
 * permission. Throws ServiceError(401/403) — routes just call this first.
 * The role is re-read from the store, so a deactivated or re-roled
 * account cannot ride an old token.
 */
export async function requirePermission(req: Request, action: Action): Promise<User> {
  const session = sessionFromCookieHeader(req.headers.get("cookie"));
  if (!session) throw new ServiceError(401, "Sign in required.");
  const user = await getStore().getUserById(session.userId);
  if (!user || !user.active) throw new ServiceError(401, "Sign in required.");
  if (!can(user.role, action)) {
    throw new ServiceError(403, `Your role (${user.role}) cannot perform this action.`);
  }
  return user;
}

export async function currentUser(req: Request): Promise<User | null> {
  const session = sessionFromCookieHeader(req.headers.get("cookie"));
  if (!session) return null;
  const user = await getStore().getUserById(session.userId);
  return user && user.active ? user : null;
}

export { toPublicUser };
