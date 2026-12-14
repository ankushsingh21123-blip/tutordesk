import { errorResponse, json, readJson, requirePermission } from "@/lib/http";
import { publicUsers, ServiceError } from "@/lib/service";
import { getStore } from "@/lib/store";

export async function GET(req: Request): Promise<Response> {
  try {
    await requirePermission(req, "admin:users");
    const users = await getStore().listUsers();
    return json({ users: publicUsers(users) });
  } catch (err) {
    return errorResponse(err);
  }
}

/** Activate/deactivate a user: PATCH { id, active } */
export async function PATCH(req: Request): Promise<Response> {
  try {
    const admin = await requirePermission(req, "admin:users");
    const body = (await readJson(req)) as { id?: unknown; active?: unknown } | null;
    if (typeof body?.id !== "string" || typeof body?.active !== "boolean") {
      throw new ServiceError(400, "Body must be { id: string, active: boolean }.");
    }
    if (body.id === admin.id && body.active === false) {
      throw new ServiceError(400, "You cannot deactivate your own admin account.");
    }
    const updated = await getStore().setUserActive(body.id, body.active);
    if (!updated) throw new ServiceError(404, "User not found.");
    return json({ users: publicUsers([updated]) });
  } catch (err) {
    return errorResponse(err);
  }
}
