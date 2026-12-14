import { beforeEach, describe, expect, it } from "vitest";
import { bookSession, cancelOwnBooking, ServiceError } from "@/lib/service";
import { InMemoryStore } from "@/lib/store";
import { overlaps, validateBookingInput } from "@/lib/validation";

const NOW = Date.parse("2026-12-15T00:00:00.000Z");
const future = (hours: number) => new Date(NOW + hours * 3600_000).toISOString();

describe("booking input validation", () => {
  const valid = { tutorId: "user-tutor-1", subject: "Mathematics", startsAt: future(24), endsAt: future(25) };

  it("accepts a well-formed 60-minute future booking", () => {
    const r = validateBookingInput(valid, NOW);
    expect(r.ok).toBe(true);
  });

  it("rejects a session in the past", () => {
    const r = validateBookingInput({ ...valid, startsAt: future(-2), endsAt: future(-1) }, NOW);
    expect(r).toMatchObject({ ok: false });
  });

  it("rejects sessions shorter than 30 or longer than 120 minutes", () => {
    expect(validateBookingInput({ ...valid, endsAt: future(24.25) }, NOW).ok).toBe(false);
    expect(validateBookingInput({ ...valid, endsAt: future(27) }, NOW).ok).toBe(false);
  });

  it("rejects endsAt at or before startsAt", () => {
    expect(validateBookingInput({ ...valid, endsAt: valid.startsAt }, NOW).ok).toBe(false);
  });

  it("rejects missing fields and non-object bodies", () => {
    expect(validateBookingInput(null, NOW).ok).toBe(false);
    expect(validateBookingInput({ subject: "Mathematics" }, NOW).ok).toBe(false);
    expect(validateBookingInput({ ...valid, startsAt: "not-a-date" }, NOW).ok).toBe(false);
  });
});

describe("interval overlap (half-open)", () => {
  it("detects partial and contained overlaps", () => {
    expect(overlaps(future(1), future(2), future(1.5), future(3))).toBe(true);
    expect(overlaps(future(1), future(4), future(2), future(3))).toBe(true);
  });

  it("back-to-back sessions do not conflict", () => {
    expect(overlaps(future(1), future(2), future(2), future(3))).toBe(false);
    expect(overlaps(future(2), future(3), future(1), future(2))).toBe(false);
  });
});

describe("bookSession service", () => {
  let store: InMemoryStore;

  beforeEach(() => {
    store = new InMemoryStore(true);
  });

  async function learner() {
    return (await store.getUserById("user-learner-1"))!;
  }

  it("books a session for a learner with a tutor who teaches the subject", async () => {
    const booking = await bookSession(
      store,
      await learner(),
      { tutorId: "user-tutor-2", subject: "Computer Science", startsAt: future(48), endsAt: future(49) },
      NOW,
    );
    expect(booking.status).toBe("booked");
    expect(booking.learnerId).toBe("user-learner-1");
  });

  it("rejects a double-booking for the same tutor (409)", async () => {
    const input = {
      tutorId: "user-tutor-2",
      subject: "Computer Science",
      startsAt: future(48),
      endsAt: future(49),
    };
    await bookSession(store, await learner(), input, NOW);
    const other = (await store.getUserById("user-learner-2"))!;
    await expect(
      bookSession(store, other, { ...input, startsAt: future(48.5), endsAt: future(49.5) }, NOW),
    ).rejects.toMatchObject({ status: 409 });
  });

  it("rejects a learner overlapping their own existing session (409)", async () => {
    await bookSession(
      store,
      await learner(),
      { tutorId: "user-tutor-1", subject: "Mathematics", startsAt: future(48), endsAt: future(49) },
      NOW,
    );
    await expect(
      bookSession(
        store,
        await learner(),
        { tutorId: "user-tutor-2", subject: "Mathematics", startsAt: future(48.5), endsAt: future(49.5) },
        NOW,
      ),
    ).rejects.toMatchObject({ status: 409 });
  });

  it("allows a back-to-back session right after an existing one", async () => {
    await bookSession(
      store,
      await learner(),
      { tutorId: "user-tutor-1", subject: "Mathematics", startsAt: future(48), endsAt: future(49) },
      NOW,
    );
    const second = await bookSession(
      store,
      await learner(),
      { tutorId: "user-tutor-1", subject: "Physics", startsAt: future(49), endsAt: future(50) },
      NOW,
    );
    expect(second.status).toBe("booked");
  });

  it("rejects a subject the tutor does not teach (400)", async () => {
    await expect(
      bookSession(
        store,
        await learner(),
        { tutorId: "user-tutor-1", subject: "Chemistry", startsAt: future(48), endsAt: future(49) },
        NOW,
      ),
    ).rejects.toMatchObject({ status: 400 });
  });

  it("rejects an unknown or non-tutor id (404)", async () => {
    await expect(
      bookSession(
        store,
        await learner(),
        { tutorId: "user-learner-2", subject: "Mathematics", startsAt: future(48), endsAt: future(49) },
        NOW,
      ),
    ).rejects.toMatchObject({ status: 404 });
  });

  it("a cancelled session frees the slot for rebooking", async () => {
    const me = await learner();
    const booking = await bookSession(
      store,
      me,
      { tutorId: "user-tutor-1", subject: "Mathematics", startsAt: future(48), endsAt: future(49) },
      NOW,
    );
    await cancelOwnBooking(store, me, booking.id);
    const rebooked = await bookSession(
      store,
      me,
      { tutorId: "user-tutor-1", subject: "Mathematics", startsAt: future(48), endsAt: future(49) },
      NOW,
    );
    expect(rebooked.status).toBe("booked");
  });

  it("cancelling someone else's booking returns 404, not 403 (no existence leak)", async () => {
    const me = await learner();
    const booking = await bookSession(
      store,
      me,
      { tutorId: "user-tutor-1", subject: "Mathematics", startsAt: future(48), endsAt: future(49) },
      NOW,
    );
    const other = (await store.getUserById("user-learner-2"))!;
    const err = await cancelOwnBooking(store, other, booking.id).catch((e) => e);
    expect(err).toBeInstanceOf(ServiceError);
    expect(err.status).toBe(404);
  });
});
