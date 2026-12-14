export type Role = "learner" | "tutor" | "admin";

export interface User {
  id: string;
  email: string;
  name: string;
  role: Role;
  passwordHash: string;
  active: boolean;
  createdAt: string;
}

/** User shape safe to send to the browser — never includes the password hash. */
export interface PublicUser {
  id: string;
  email: string;
  name: string;
  role: Role;
  active: boolean;
  createdAt: string;
}

export interface TutorProfile {
  userId: string;
  subjects: string[];
  bio: string;
  hourlyRateInr: number;
  rating: number; // fictional demo rating, seeded — not real reviews
  languages: string[];
}

export type BookingStatus = "booked" | "cancelled";

export interface Booking {
  id: string;
  learnerId: string;
  tutorId: string;
  subject: string;
  startsAt: string; // ISO 8601
  endsAt: string; // ISO 8601
  status: BookingStatus;
  createdAt: string;
}

export function toPublicUser(user: User): PublicUser {
  const { passwordHash: _omit, ...rest } = user;
  return rest;
}
