import type { Role } from "./types";

export type Action =
  | "tutors:search"
  | "bookings:create"
  | "bookings:view-own"
  | "bookings:cancel-own"
  | "schedule:view-own"
  | "admin:users"
  | "admin:sessions";

/**
 * Role-based permission matrix. Every API route checks this before doing
 * any work — a route never trusts the client to hide what it cannot do.
 */
const MATRIX: Record<Role, ReadonlySet<Action>> = {
  learner: new Set(["tutors:search", "bookings:create", "bookings:view-own", "bookings:cancel-own"]),
  tutor: new Set(["tutors:search", "schedule:view-own", "bookings:view-own", "bookings:cancel-own"]),
  admin: new Set([
    "tutors:search",
    "bookings:view-own",
    "admin:users",
    "admin:sessions",
  ]),
};

export function can(role: Role, action: Action): boolean {
  return MATRIX[role].has(action);
}
