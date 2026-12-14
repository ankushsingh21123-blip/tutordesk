import { errorResponse, json, requirePermission } from "@/lib/http";
import { ServiceError } from "@/lib/service";
import { getStore } from "@/lib/store";

export async function GET(req: Request): Promise<Response> {
  try {
    await requirePermission(req, "admin:sessions");
    const sessions = await getStore().listBookings();
    return json({ sessions });
  } catch (err) {
    return errorResponse(err);
  }
}

/** Admin cancels any session: DELETE /api/admin/sessions?id=<bookingId> */
export async function DELETE(req: Request): Promise<Response> {
  try {
    await requirePermission(req, "admin:sessions");
    const id = new URL(req.url).searchParams.get("id");
    if (!id) return json({ error: "Session id is required." }, 400);
    const cancelled = await getStore().cancelBooking(id);
    if (!cancelled) throw new ServiceError(404, "Session not found.");
    return json({ session: cancelled });
  } catch (err) {
    return errorResponse(err);
  }
}
