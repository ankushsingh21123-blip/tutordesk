import { beforeEach, describe, expect, it } from "vitest";
import { GET as adminSessionsGET } from "@/app/api/admin/sessions/route";
import { GET as adminUsersGET, PATCH as adminUsersPATCH } from "@/app/api/admin/users/route";
import { POST as loginPOST } from "@/app/api/auth/login/route";
import { GET as meGET } from "@/app/api/auth/me/route";
import { POST as registerPOST } from "@/app/api/auth/register/route";
import { DELETE as bookingsDELETE, GET as bookingsGET, POST as bookingsPOST } from "@/app/api/bookings/route";
import { GET as tutorsGET } from "@/app/api/tutors/route";
import { InMemoryStore, setStore } from "@/lib/store";

function req(path: string, init: RequestInit = {}): Request {
  return new Request(`http://localhost${path}`, init);
}

async function loginCookie(email: string, password: string): Promise<string> {
  const res = await loginPOST(
    req("/api/auth/login", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ email, password }),
    }),
  );
  expect(res.status).toBe(200);
  const setCookie = res.headers.get("set-cookie") ?? "";
  return setCookie.split(";")[0];
}

const learner = () => loginCookie("rohan@tutordesk.example", "learner-demo-pass");
const tutor = () => loginCookie("meera@tutordesk.example", "tutor-demo-pass");
const admin = () => loginCookie("admin@tutordesk.example", "admin-demo-pass");

beforeEach(() => {
  setStore(new InMemoryStore(true));
});

describe("API routes — auth", () => {
  it("login sets an HttpOnly cookie and never returns the password hash", async () => {
    const res = await loginPOST(
      req("/api/auth/login", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ email: "rohan@tutordesk.example", password: "learner-demo-pass" }),
      }),
    );
    expect(res.status).toBe(200);
    expect(res.headers.get("set-cookie")).toContain("HttpOnly");
    const body = await res.json();
    expect(body.user).toMatchObject({ email: "rohan@tutordesk.example", role: "learner" });
    expect(JSON.stringify(body)).not.toContain("passwordHash");
    expect(JSON.stringify(body)).not.toContain("scrypt:");
  });

  it("wrong password gets 401 with a generic message", async () => {
    const res = await loginPOST(
      req("/api/auth/login", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ email: "rohan@tutordesk.example", password: "nope-nope" }),
      }),
    );
    expect(res.status).toBe(401);
    expect((await res.json()).error).toBe("Invalid email or password.");
  });

  it("/api/auth/me requires a session and returns the public user", async () => {
    expect((await meGET(req("/api/auth/me"))).status).toBe(401);
    const cookie = await learner();
    const res = await meGET(req("/api/auth/me", { headers: { cookie } }));
    expect(res.status).toBe(200);
    expect((await res.json()).user.role).toBe("learner");
  });

  it("registration creates a learner and signs them in", async () => {
    const res = await registerPOST(
      req("/api/auth/register", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          email: "fresh@tutordesk.example",
          password: "a-strong-password",
          name: "Fresh Learner",
          role: "admin",
        }),
      }),
    );
    expect(res.status).toBe(201);
    expect((await res.json()).user.role).toBe("learner");
    expect(res.headers.get("set-cookie")).toContain("tutordesk_session=");
  });
});

describe("API routes — permissions per role", () => {
  it("tutor search requires sign-in; learner gets listings without account internals", async () => {
    expect((await tutorsGET(req("/api/tutors"))).status).toBe(401);
    const cookie = await learner();
    const res = await tutorsGET(req("/api/tutors?subject=Mathematics", { headers: { cookie } }));
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.tutors).toHaveLength(2);
    expect(JSON.stringify(body)).not.toContain("passwordHash");
    expect(JSON.stringify(body)).not.toContain("@tutordesk.example");
  });

  it("learner and tutor are denied admin routes (403); admin is allowed", async () => {
    const learnerCookie = await learner();
    const tutorCookie = await tutor();
    const adminCookie = await admin();
    expect((await adminUsersGET(req("/api/admin/users", { headers: { cookie: learnerCookie } }))).status).toBe(403);
    expect((await adminSessionsGET(req("/api/admin/sessions", { headers: { cookie: tutorCookie } }))).status).toBe(403);
    const res = await adminUsersGET(req("/api/admin/users", { headers: { cookie: adminCookie } }));
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.users).toHaveLength(6);
    expect(JSON.stringify(body)).not.toContain("passwordHash");
  });

  it("tutor and admin cannot create bookings (403)", async () => {
    const payload = JSON.stringify({
      tutorId: "user-tutor-2",
      subject: "Computer Science",
      startsAt: new Date(Date.now() + 48 * 3600_000).toISOString(),
      endsAt: new Date(Date.now() + 49 * 3600_000).toISOString(),
    });
    for (const cookie of [await tutor(), await admin()]) {
      const res = await bookingsPOST(
        req("/api/bookings", {
          method: "POST",
          headers: { "content-type": "application/json", cookie },
          body: payload,
        }),
      );
      expect(res.status).toBe(403);
    }
  });

  it("admin can deactivate a user; that user then cannot sign in", async () => {
    const adminCookie = await admin();
    const res = await adminUsersPATCH(
      req("/api/admin/users", {
        method: "PATCH",
        headers: { "content-type": "application/json", cookie: adminCookie },
        body: JSON.stringify({ id: "user-learner-1", active: false }),
      }),
    );
    expect(res.status).toBe(200);
    const loginRes = await loginPOST(
      req("/api/auth/login", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ email: "rohan@tutordesk.example", password: "learner-demo-pass" }),
      }),
    );
    expect(loginRes.status).toBe(403);
  });
});

describe("API routes — booking flow end to end", () => {
  it("learner books, sees it on the dashboard, conflicts on overlap, then cancels", async () => {
    const cookie = await learner();
    const start = new Date(Date.now() + 72 * 3600_000);
    start.setMinutes(0, 0, 0);
    const payload = {
      tutorId: "user-tutor-2",
      subject: "Computer Science",
      startsAt: start.toISOString(),
      endsAt: new Date(start.getTime() + 3600_000).toISOString(),
    };
    const created = await bookingsPOST(
      req("/api/bookings", {
        method: "POST",
        headers: { "content-type": "application/json", cookie },
        body: JSON.stringify(payload),
      }),
    );
    expect(created.status).toBe(201);
    const booking = (await created.json()).booking;

    const list = await bookingsGET(req("/api/bookings", { headers: { cookie } }));
    const ids = (await list.json()).bookings.map((b: { id: string }) => b.id);
    expect(ids).toContain(booking.id);

    const clash = await bookingsPOST(
      req("/api/bookings", {
        method: "POST",
        headers: { "content-type": "application/json", cookie },
        body: JSON.stringify({
          ...payload,
          startsAt: new Date(start.getTime() + 1800_000).toISOString(),
          endsAt: new Date(start.getTime() + 5400_000).toISOString(),
        }),
      }),
    );
    expect(clash.status).toBe(409);

    const cancelled = await bookingsDELETE(
      req(`/api/bookings?id=${booking.id}`, { method: "DELETE", headers: { cookie } }),
    );
    expect(cancelled.status).toBe(200);
    expect((await cancelled.json()).booking.status).toBe("cancelled");
  });

  it("tutor schedule shows sessions booked with them", async () => {
    const cookie = await tutor();
    const res = await bookingsGET(req("/api/bookings", { headers: { cookie } }));
    expect(res.status).toBe(200);
    const bookings = (await res.json()).bookings;
    expect(bookings.length).toBeGreaterThan(0);
    expect(bookings.every((b: { tutorId: string }) => b.tutorId === "user-tutor-1")).toBe(true);
  });
});
