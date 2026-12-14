import { describe, expect, it } from "vitest";
import { can } from "@/lib/permissions";

describe("role permission matrix", () => {
  it("learner can search tutors and book sessions", () => {
    expect(can("learner", "tutors:search")).toBe(true);
    expect(can("learner", "bookings:create")).toBe(true);
    expect(can("learner", "bookings:view-own")).toBe(true);
    expect(can("learner", "bookings:cancel-own")).toBe(true);
  });

  it("learner cannot reach admin or tutor-schedule actions", () => {
    expect(can("learner", "admin:users")).toBe(false);
    expect(can("learner", "admin:sessions")).toBe(false);
    expect(can("learner", "schedule:view-own")).toBe(false);
  });

  it("tutor can view own schedule and cancel own sessions", () => {
    expect(can("tutor", "schedule:view-own")).toBe(true);
    expect(can("tutor", "bookings:view-own")).toBe(true);
    expect(can("tutor", "bookings:cancel-own")).toBe(true);
    expect(can("tutor", "tutors:search")).toBe(true);
  });

  it("tutor cannot book sessions or reach admin actions", () => {
    expect(can("tutor", "bookings:create")).toBe(false);
    expect(can("tutor", "admin:users")).toBe(false);
    expect(can("tutor", "admin:sessions")).toBe(false);
  });

  it("admin can manage users and sessions", () => {
    expect(can("admin", "admin:users")).toBe(true);
    expect(can("admin", "admin:sessions")).toBe(true);
    expect(can("admin", "tutors:search")).toBe(true);
  });

  it("admin cannot book sessions as a learner", () => {
    expect(can("admin", "bookings:create")).toBe(false);
    expect(can("admin", "schedule:view-own")).toBe(false);
  });
});
