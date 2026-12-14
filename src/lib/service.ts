import { hashPassword, verifyPassword } from "./password";
import type { Store } from "./store";
import { toPublicUser, type Booking, type PublicUser, type Role, type User } from "./types";
import { isNonEmptyString, isValidEmail, isValidPassword, validateBookingInput } from "./validation";

export class ServiceError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

export async function login(store: Store, email: unknown, password: unknown): Promise<User> {
  if (!isValidEmail(email) || typeof password !== "string") {
    throw new ServiceError(400, "Email and password are required.");
  }
  const user = await store.getUserByEmail(email);
  // Same message for unknown email and wrong password — do not leak
  // which accounts exist.
  if (!user || !verifyPassword(password, user.passwordHash)) {
    throw new ServiceError(401, "Invalid email or password.");
  }
  if (!user.active) throw new ServiceError(403, "This account has been deactivated.");
  return user;
}

export async function registerLearner(
  store: Store,
  input: { email?: unknown; password?: unknown; name?: unknown },
): Promise<User> {
  if (!isValidEmail(input.email)) throw new ServiceError(400, "A valid email is required.");
  if (!isValidPassword(input.password)) {
    throw new ServiceError(400, "Password must be at least 8 characters.");
  }
  if (!isNonEmptyString(input.name, 100)) throw new ServiceError(400, "Name is required.");
  const existing = await store.getUserByEmail(input.email);
  if (existing) throw new ServiceError(409, "An account with this email already exists.");
  // Self-registration is learner-only. Tutor/admin accounts are created by
  // staff — a public endpoint must never mint privileged roles.
  return store.createUser({
    email: input.email.trim().toLowerCase(),
    name: input.name.trim(),
    role: "learner" satisfies Role,
    passwordHash: hashPassword(input.password),
    active: true,
  });
}

export async function bookSession(
  store: Store,
  learner: User,
  body: unknown,
  now = Date.now(),
): Promise<Booking> {
  const validated = validateBookingInput(body, now);
  if (!validated.ok) throw new ServiceError(400, validated.error);
  const { tutorId, subject, startsAt, endsAt } = validated.value;

  const tutor = await store.getUserById(tutorId);
  if (!tutor || tutor.role !== "tutor" || !tutor.active) {
    throw new ServiceError(404, "Tutor not found.");
  }
  const profile = await store.getTutorProfile(tutorId);
  if (profile && !profile.subjects.some((s) => s.toLowerCase() === subject.toLowerCase())) {
    throw new ServiceError(400, `This tutor does not teach ${subject}.`);
  }
  const tutorConflicts = await store.findConflicts(tutorId, startsAt, endsAt);
  if (tutorConflicts.length > 0) {
    throw new ServiceError(409, "The tutor already has a session overlapping that time.");
  }
  const learnerConflicts = await store.findConflicts(learner.id, startsAt, endsAt);
  if (learnerConflicts.length > 0) {
    throw new ServiceError(409, "You already have a session overlapping that time.");
  }
  return store.createBooking({ learnerId: learner.id, tutorId, subject, startsAt, endsAt });
}

export async function cancelOwnBooking(store: Store, user: User, bookingId: string): Promise<Booking> {
  const booking = await store.getBooking(bookingId);
  // 404 (not 403) for someone else's booking — do not confirm it exists.
  if (!booking || (booking.learnerId !== user.id && booking.tutorId !== user.id)) {
    throw new ServiceError(404, "Booking not found.");
  }
  if (booking.status === "cancelled") return booking;
  const cancelled = await store.cancelBooking(bookingId);
  if (!cancelled) throw new ServiceError(404, "Booking not found.");
  return cancelled;
}

export function publicUsers(users: User[]): PublicUser[] {
  return users.map(toPublicUser);
}
