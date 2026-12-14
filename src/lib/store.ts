import { randomUUID } from "node:crypto";
import { seedBookings, seedTutorProfiles, seedUsers } from "./seed";
import type { Booking, TutorProfile, User } from "./types";
import { overlaps } from "./validation";

export interface TutorSearchFilters {
  subject?: string;
  language?: string;
  maxRateInr?: number;
  query?: string;
}

export interface TutorListing {
  profile: TutorProfile;
  name: string;
  email: string;
}

/**
 * Data-layer contract. Two implementations:
 *  - InMemoryStore (default; runs anywhere with zero config)
 *  - PostgresStore (when DATABASE_URL is set — see postgres-store.ts)
 * Routes and tests depend only on this interface.
 */
export interface Store {
  getUserById(id: string): Promise<User | null>;
  getUserByEmail(email: string): Promise<User | null>;
  createUser(input: Omit<User, "id" | "createdAt">): Promise<User>;
  listUsers(): Promise<User[]>;
  setUserActive(id: string, active: boolean): Promise<User | null>;
  searchTutors(filters: TutorSearchFilters): Promise<TutorListing[]>;
  getTutorProfile(userId: string): Promise<TutorProfile | null>;
  createBooking(input: Omit<Booking, "id" | "createdAt" | "status">): Promise<Booking>;
  listBookings(): Promise<Booking[]>;
  listBookingsForUser(userId: string): Promise<Booking[]>;
  getBooking(id: string): Promise<Booking | null>;
  cancelBooking(id: string): Promise<Booking | null>;
  /** Booked (not cancelled) sessions for a tutor or learner overlapping a window. */
  findConflicts(userId: string, startsAt: string, endsAt: string): Promise<Booking[]>;
}

export class InMemoryStore implements Store {
  private users: Map<string, User>;
  private profiles: Map<string, TutorProfile>;
  private bookings: Map<string, Booking>;

  constructor(seed = true) {
    this.users = new Map();
    this.profiles = new Map();
    this.bookings = new Map();
    if (seed) {
      for (const u of seedUsers()) this.users.set(u.id, u);
      for (const p of seedTutorProfiles()) this.profiles.set(p.userId, p);
      for (const b of seedBookings()) this.bookings.set(b.id, b);
    }
  }

  async getUserById(id: string): Promise<User | null> {
    return this.users.get(id) ?? null;
  }

  async getUserByEmail(email: string): Promise<User | null> {
    const needle = email.trim().toLowerCase();
    for (const u of this.users.values()) {
      if (u.email.toLowerCase() === needle) return u;
    }
    return null;
  }

  async createUser(input: Omit<User, "id" | "createdAt">): Promise<User> {
    const user: User = { ...input, id: `user-${randomUUID()}`, createdAt: new Date().toISOString() };
    this.users.set(user.id, user);
    return user;
  }

  async listUsers(): Promise<User[]> {
    return [...this.users.values()].sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  }

  async setUserActive(id: string, active: boolean): Promise<User | null> {
    const user = this.users.get(id);
    if (!user) return null;
    user.active = active;
    return user;
  }

  async searchTutors(filters: TutorSearchFilters): Promise<TutorListing[]> {
    const out: TutorListing[] = [];
    for (const profile of this.profiles.values()) {
      const tutor = this.users.get(profile.userId);
      if (!tutor || !tutor.active || tutor.role !== "tutor") continue;
      if (filters.subject && !profile.subjects.some((s) => s.toLowerCase() === filters.subject!.toLowerCase())) continue;
      if (filters.language && !profile.languages.some((l) => l.toLowerCase() === filters.language!.toLowerCase())) continue;
      if (filters.maxRateInr !== undefined && profile.hourlyRateInr > filters.maxRateInr) continue;
      if (filters.query) {
        const q = filters.query.toLowerCase();
        const hay = `${tutor.name} ${profile.bio} ${profile.subjects.join(" ")}`.toLowerCase();
        if (!hay.includes(q)) continue;
      }
      out.push({ profile, name: tutor.name, email: tutor.email });
    }
    return out.sort((a, b) => b.profile.rating - a.profile.rating);
  }

  async getTutorProfile(userId: string): Promise<TutorProfile | null> {
    return this.profiles.get(userId) ?? null;
  }

  async createBooking(input: Omit<Booking, "id" | "createdAt" | "status">): Promise<Booking> {
    const booking: Booking = {
      ...input,
      id: `booking-${randomUUID()}`,
      status: "booked",
      createdAt: new Date().toISOString(),
    };
    this.bookings.set(booking.id, booking);
    return booking;
  }

  async listBookings(): Promise<Booking[]> {
    return [...this.bookings.values()].sort((a, b) => a.startsAt.localeCompare(b.startsAt));
  }

  async listBookingsForUser(userId: string): Promise<Booking[]> {
    return (await this.listBookings()).filter((b) => b.learnerId === userId || b.tutorId === userId);
  }

  async getBooking(id: string): Promise<Booking | null> {
    return this.bookings.get(id) ?? null;
  }

  async cancelBooking(id: string): Promise<Booking | null> {
    const booking = this.bookings.get(id);
    if (!booking) return null;
    booking.status = "cancelled";
    return booking;
  }

  async findConflicts(userId: string, startsAt: string, endsAt: string): Promise<Booking[]> {
    return (await this.listBookings()).filter(
      (b) =>
        b.status === "booked" &&
        (b.tutorId === userId || b.learnerId === userId) &&
        overlaps(startsAt, endsAt, b.startsAt, b.endsAt),
    );
  }
}

let singleton: Store | null = null;

/**
 * Process-wide store. PostgreSQL when DATABASE_URL is set, in-memory
 * otherwise — the established honest pattern: the demo runs anywhere,
 * and the production path is one environment variable away.
 */
export function getStore(): Store {
  if (singleton) return singleton;
  if (process.env.DATABASE_URL) {
    // Lazy require so the in-memory path never loads the pg driver.
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { PostgresStore } = require("./postgres-store") as typeof import("./postgres-store");
    singleton = new PostgresStore(process.env.DATABASE_URL);
  } else {
    singleton = new InMemoryStore(true);
  }
  return singleton;
}

/** Test hook: swap in a fresh store. */
export function setStore(store: Store | null): void {
  singleton = store;
}
