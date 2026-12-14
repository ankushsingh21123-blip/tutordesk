import { beforeEach, describe, expect, it } from "vitest";
import { login, registerLearner } from "@/lib/service";
import { InMemoryStore } from "@/lib/store";

describe("InMemoryStore + account service", () => {
  let store: InMemoryStore;

  beforeEach(() => {
    store = new InMemoryStore(true);
  });

  it("seeds one admin, three tutors and two learners", async () => {
    const users = await store.listUsers();
    expect(users.filter((u) => u.role === "admin")).toHaveLength(1);
    expect(users.filter((u) => u.role === "tutor")).toHaveLength(3);
    expect(users.filter((u) => u.role === "learner")).toHaveLength(2);
  });

  it("finds users by email case-insensitively", async () => {
    const user = await store.getUserByEmail("  MEERA@tutordesk.example ");
    expect(user?.id).toBe("user-tutor-1");
  });

  it("searches tutors by subject, language, rate cap and free text", async () => {
    expect(await store.searchTutors({ subject: "mathematics" })).toHaveLength(2);
    expect(await store.searchTutors({ language: "Urdu" })).toHaveLength(1);
    expect(await store.searchTutors({ maxRateInr: 600 })).toHaveLength(2);
    expect(await store.searchTutors({ query: "programming" })).toHaveLength(1);
    expect(await store.searchTutors({ subject: "Geography" })).toHaveLength(0);
  });

  it("excludes deactivated tutors from search", async () => {
    await store.setUserActive("user-tutor-1", false);
    const results = await store.searchTutors({ subject: "Mathematics" });
    expect(results.map((r) => r.profile.userId)).toEqual(["user-tutor-2"]);
  });

  it("lists bookings for both parties of a session", async () => {
    const learnerBookings = await store.listBookingsForUser("user-learner-1");
    const tutorBookings = await store.listBookingsForUser("user-tutor-1");
    expect(learnerBookings.length).toBeGreaterThan(0);
    expect(tutorBookings.map((b) => b.id)).toContain(learnerBookings[0].id);
  });

  it("login succeeds with demo credentials and fails identically otherwise", async () => {
    const user = await login(store, "rohan@tutordesk.example", "learner-demo-pass");
    expect(user.role).toBe("learner");
    await expect(login(store, "rohan@tutordesk.example", "wrong-password")).rejects.toMatchObject({
      status: 401,
      message: "Invalid email or password.",
    });
    await expect(login(store, "nobody@tutordesk.example", "learner-demo-pass")).rejects.toMatchObject({
      status: 401,
      message: "Invalid email or password.",
    });
  });

  it("deactivated accounts cannot log in", async () => {
    await store.setUserActive("user-learner-1", false);
    await expect(login(store, "rohan@tutordesk.example", "learner-demo-pass")).rejects.toMatchObject({
      status: 403,
    });
  });

  it("registration always creates a learner, even if a role is supplied", async () => {
    const user = await registerLearner(store, {
      email: "new@tutordesk.example",
      password: "a-strong-password",
      name: "New Learner",
      // @ts-expect-error — proving extra fields cannot escalate the role
      role: "admin",
    });
    expect(user.role).toBe("learner");
  });

  it("registration rejects duplicate emails and weak passwords", async () => {
    await expect(
      registerLearner(store, {
        email: "rohan@tutordesk.example",
        password: "a-strong-password",
        name: "Copy",
      }),
    ).rejects.toMatchObject({ status: 409 });
    await expect(
      registerLearner(store, { email: "x@tutordesk.example", password: "short", name: "X" }),
    ).rejects.toMatchObject({ status: 400 });
  });
});
