import { errorResponse, json, readJson, requirePermission } from "@/lib/http";
import { bookSession, cancelOwnBooking } from "@/lib/service";
import { getStore } from "@/lib/store";

/** Learner dashboard + tutor schedule both read their own bookings here. */
export async function GET(req: Request): Promise<Response> {
  try {
    const user = await requirePermission(req, "bookings:view-own");
    const bookings = await getStore().listBookingsForUser(user.id);
    return json({ bookings });
  } catch (err) {
    return errorResponse(err);
  }
}

export async function POST(req: Request): Promise<Response> {
  try {
    const user = await requirePermission(req, "bookings:create");
    const booking = await bookSession(getStore(), user, await readJson(req));
    return json({ booking }, 201);
  } catch (err) {
    return errorResponse(err);
  }
}

/** Cancel own booking: DELETE /api/bookings?id=<bookingId> */
export async function DELETE(req: Request): Promise<Response> {
  try {
    const user = await requirePermission(req, "bookings:cancel-own");
    const id = new URL(req.url).searchParams.get("id");
    if (!id) return json({ error: "Booking id is required." }, 400);
    const booking = await cancelOwnBooking(getStore(), user, id);
    return json({ booking });
  } catch (err) {
    return errorResponse(err);
  }
}
