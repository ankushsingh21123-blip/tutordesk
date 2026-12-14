import { json } from "@/lib/http";
import { clearCookieHeader } from "@/lib/session";

export async function POST(): Promise<Response> {
  return json({ ok: true }, 200, { "set-cookie": clearCookieHeader() });
}
