import { currentUser, json, toPublicUser } from "@/lib/http";

export async function GET(req: Request): Promise<Response> {
  const user = await currentUser(req);
  if (!user) return json({ error: "Sign in required." }, 401);
  return json({ user: toPublicUser(user) });
}
