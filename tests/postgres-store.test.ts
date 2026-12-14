import { describe, expect, it } from "vitest";
import { PostgresStore, type PoolLike } from "@/lib/postgres-store";

/**
 * Fake-pool tests for the PostgreSQL store: verify the SQL shape,
 * parameterisation (no string interpolation of user input) and row
 * mapping without a live database. The live path is not exercised in
 * this environment — see README honest limits.
 */
class FakePool implements PoolLike {
  calls: { text: string; params?: unknown[] }[] = [];
  constructor(private rows: Record<string, unknown>[] = []) {}
  async query(text: string, params?: unknown[]) {
    this.calls.push({ text, params });
    return { rows: this.rows };
  }
}

const userRow = {
  id: "user-tutor-1",
  email: "meera@tutordesk.example",
  name: "Meera Nair",
  role: "tutor",
  password_hash: "scrypt:aa:bb",
  active: true,
  created_at: "2026-01-05T09:00:00.000Z",
};

const bookingRow = {
  id: "booking-1",
  learner_id: "user-learner-1",
  tutor_id: "user-tutor-1",
  subject: "Mathematics",
  starts_at: "2026-12-20T10:00:00.000Z",
  ends_at: "2026-12-20T11:00:00.000Z",
  status: "booked",
  created_at: "2026-12-15T00:00:00.000Z",
};

describe("PostgresStore (fake pool)", () => {
  it("looks up users by email with a parameter, never interpolation", async () => {
    const pool = new FakePool([userRow]);
    const store = new PostgresStore(pool);
    const user = await store.getUserByEmail("Meera@tutordesk.example");
    expect(user).toMatchObject({ id: "user-tutor-1", role: "tutor", passwordHash: "scrypt:aa:bb" });
    expect(pool.calls[0].text).toContain("lower(email) = lower($1)");
    expect(pool.calls[0].text).not.toContain("Meera@tutordesk.example");
    expect(pool.calls[0].params).toEqual(["Meera@tutordesk.example"]);
  });

  it("returns null when no row matches", async () => {
    const store = new PostgresStore(new FakePool([]));
    expect(await store.getUserById("missing")).toBeNull();
    expect(await store.getBooking("missing")).toBeNull();
  });

  it("inserts users with all values parameterised", async () => {
    const pool = new FakePool([userRow]);
    const store = new PostgresStore(pool);
    await store.createUser({
      email: "a@b.example",
      name: "A",
      role: "learner",
      passwordHash: "scrypt:x:y",
      active: true,
    });
    expect(pool.calls[0].text).toContain("INSERT INTO users");
    expect(pool.calls[0].text).toContain("VALUES ($1, $2, $3, $4, $5, $6)");
    expect(pool.calls[0].params).toContain("a@b.example");
    expect(pool.calls[0].text).not.toContain("a@b.example");
  });

  it("builds tutor search filters as parameterised clauses", async () => {
    const pool = new FakePool([
      {
        user_id: "user-tutor-1",
        subjects: ["Mathematics", "Physics"],
        bio: "demo",
        hourly_rate_inr: 600,
        rating: "4.9",
        languages: ["English", "Hindi"],
        tutor_name: "Meera Nair",
        tutor_email: "meera@tutordesk.example",
      },
    ]);
    const store = new PostgresStore(pool);
    const results = await store.searchTutors({ subject: "Mathematics", maxRateInr: 700 });
    expect(results).toHaveLength(1);
    expect(results[0].profile.rating).toBe(4.9); // NUMERIC string coerced to number
    expect(pool.calls[0].params).toEqual(["Mathematics", 700]);
    expect(pool.calls[0].text).toContain("unnest(p.subjects)");
    expect(pool.calls[0].text).toContain("p.hourly_rate_inr <= $2");
    expect(pool.calls[0].text).not.toContain("Mathematics");
  });

  it("conflict query uses half-open overlap and only booked sessions", async () => {
    const pool = new FakePool([bookingRow]);
    const store = new PostgresStore(pool);
    const conflicts = await store.findConflicts(
      "user-tutor-1",
      "2026-12-20T10:30:00.000Z",
      "2026-12-20T11:30:00.000Z",
    );
    expect(conflicts).toHaveLength(1);
    expect(conflicts[0]).toMatchObject({ learnerId: "user-learner-1", status: "booked" });
    expect(pool.calls[0].text).toContain("status = 'booked'");
    expect(pool.calls[0].text).toContain("starts_at < $3 AND $2 < ends_at");
    expect(pool.calls[0].params).toEqual([
      "user-tutor-1",
      "2026-12-20T10:30:00.000Z",
      "2026-12-20T11:30:00.000Z",
    ]);
  });

  it("cancel updates status instead of deleting the row", async () => {
    const pool = new FakePool([{ ...bookingRow, status: "cancelled" }]);
    const store = new PostgresStore(pool);
    const cancelled = await store.cancelBooking("booking-1");
    expect(cancelled?.status).toBe("cancelled");
    expect(pool.calls[0].text).toContain("UPDATE bookings SET status = 'cancelled'");
    expect(pool.calls[0].text).not.toContain("DELETE");
  });

  it("maps booking timestamps to ISO strings", async () => {
    const store = new PostgresStore(new FakePool([bookingRow]));
    const booking = await store.getBooking("booking-1");
    expect(booking?.startsAt).toBe("2026-12-20T10:00:00.000Z");
    expect(booking?.endsAt).toBe("2026-12-20T11:00:00.000Z");
  });
});
