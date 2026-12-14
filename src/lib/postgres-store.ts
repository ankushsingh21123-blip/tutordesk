import { randomUUID } from "node:crypto";
import { Pool } from "pg";
import type { Store, TutorListing, TutorSearchFilters } from "./store";
import type { Booking, Role, TutorProfile, User } from "./types";

/** Minimal pool surface — lets unit tests inject a fake pool. */
export interface PoolLike {
  query(text: string, params?: unknown[]): Promise<{ rows: Record<string, unknown>[] }>;
}

function rowToUser(r: Record<string, unknown>): User {
  return {
    id: String(r.id),
    email: String(r.email),
    name: String(r.name),
    role: String(r.role) as Role,
    passwordHash: String(r.password_hash),
    active: Boolean(r.active),
    createdAt: new Date(r.created_at as string).toISOString(),
  };
}

function rowToProfile(r: Record<string, unknown>): TutorProfile {
  return {
    userId: String(r.user_id),
    subjects: (r.subjects as string[]) ?? [],
    bio: String(r.bio ?? ""),
    hourlyRateInr: Number(r.hourly_rate_inr),
    rating: Number(r.rating),
    languages: (r.languages as string[]) ?? [],
  };
}

function rowToBooking(r: Record<string, unknown>): Booking {
  return {
    id: String(r.id),
    learnerId: String(r.learner_id),
    tutorId: String(r.tutor_id),
    subject: String(r.subject),
    startsAt: new Date(r.starts_at as string).toISOString(),
    endsAt: new Date(r.ends_at as string).toISOString(),
    status: String(r.status) as Booking["status"],
    createdAt: new Date(r.created_at as string).toISOString(),
  };
}

/**
 * PostgreSQL implementation of the Store contract (schema: db/schema.sql).
 * Every query is parameterised ($1, $2, ...) — user input is never
 * interpolated into SQL text.
 *
 * Honest status: code-reviewed and covered by fake-pool unit tests
 * (tests/postgres-store.test.ts). Not live-tested against a real
 * PostgreSQL server in this build environment — see README limits.
 */
export class PostgresStore implements Store {
  private pool: PoolLike;

  constructor(connectionStringOrPool: string | PoolLike) {
    this.pool =
      typeof connectionStringOrPool === "string"
        ? (new Pool({ connectionString: connectionStringOrPool }) as unknown as PoolLike)
        : connectionStringOrPool;
  }

  async getUserById(id: string): Promise<User | null> {
    const { rows } = await this.pool.query("SELECT * FROM users WHERE id = $1", [id]);
    return rows[0] ? rowToUser(rows[0]) : null;
  }

  async getUserByEmail(email: string): Promise<User | null> {
    const { rows } = await this.pool.query("SELECT * FROM users WHERE lower(email) = lower($1)", [
      email.trim(),
    ]);
    return rows[0] ? rowToUser(rows[0]) : null;
  }

  async createUser(input: Omit<User, "id" | "createdAt">): Promise<User> {
    const { rows } = await this.pool.query(
      "INSERT INTO users (id, email, name, role, password_hash, active) VALUES ($1, $2, $3, $4, $5, $6) RETURNING *",
      [`user-${randomUUID()}`, input.email, input.name, input.role, input.passwordHash, input.active],
    );
    return rowToUser(rows[0]);
  }

  async listUsers(): Promise<User[]> {
    const { rows } = await this.pool.query("SELECT * FROM users ORDER BY created_at ASC");
    return rows.map(rowToUser);
  }

  async setUserActive(id: string, active: boolean): Promise<User | null> {
    const { rows } = await this.pool.query(
      "UPDATE users SET active = $2 WHERE id = $1 RETURNING *",
      [id, active],
    );
    return rows[0] ? rowToUser(rows[0]) : null;
  }

  async searchTutors(filters: TutorSearchFilters): Promise<TutorListing[]> {
    const clauses = ["u.role = 'tutor'", "u.active = TRUE"];
    const params: unknown[] = [];
    if (filters.subject) {
      params.push(filters.subject);
      clauses.push(`EXISTS (SELECT 1 FROM unnest(p.subjects) AS s WHERE lower(s) = lower($${params.length}))`);
    }
    if (filters.language) {
      params.push(filters.language);
      clauses.push(`EXISTS (SELECT 1 FROM unnest(p.languages) AS l WHERE lower(l) = lower($${params.length}))`);
    }
    if (filters.maxRateInr !== undefined) {
      params.push(filters.maxRateInr);
      clauses.push(`p.hourly_rate_inr <= $${params.length}`);
    }
    if (filters.query) {
      params.push(`%${filters.query}%`);
      clauses.push(
        `(u.name ILIKE $${params.length} OR p.bio ILIKE $${params.length} OR array_to_string(p.subjects, ' ') ILIKE $${params.length})`,
      );
    }
    const { rows } = await this.pool.query(
      `SELECT p.*, u.name AS tutor_name, u.email AS tutor_email
         FROM tutor_profiles p JOIN users u ON u.id = p.user_id
        WHERE ${clauses.join(" AND ")}
        ORDER BY p.rating DESC`,
      params,
    );
    return rows.map((r) => ({
      profile: rowToProfile(r),
      name: String(r.tutor_name),
      email: String(r.tutor_email),
    }));
  }

  async getTutorProfile(userId: string): Promise<TutorProfile | null> {
    const { rows } = await this.pool.query("SELECT * FROM tutor_profiles WHERE user_id = $1", [userId]);
    return rows[0] ? rowToProfile(rows[0]) : null;
  }

  async createBooking(input: Omit<Booking, "id" | "createdAt" | "status">): Promise<Booking> {
    const { rows } = await this.pool.query(
      `INSERT INTO bookings (id, learner_id, tutor_id, subject, starts_at, ends_at)
       VALUES ($1, $2, $3, $4, $5, $6) RETURNING *`,
      [`booking-${randomUUID()}`, input.learnerId, input.tutorId, input.subject, input.startsAt, input.endsAt],
    );
    return rowToBooking(rows[0]);
  }

  async listBookings(): Promise<Booking[]> {
    const { rows } = await this.pool.query("SELECT * FROM bookings ORDER BY starts_at ASC");
    return rows.map(rowToBooking);
  }

  async listBookingsForUser(userId: string): Promise<Booking[]> {
    const { rows } = await this.pool.query(
      "SELECT * FROM bookings WHERE learner_id = $1 OR tutor_id = $1 ORDER BY starts_at ASC",
      [userId],
    );
    return rows.map(rowToBooking);
  }

  async getBooking(id: string): Promise<Booking | null> {
    const { rows } = await this.pool.query("SELECT * FROM bookings WHERE id = $1", [id]);
    return rows[0] ? rowToBooking(rows[0]) : null;
  }

  async cancelBooking(id: string): Promise<Booking | null> {
    const { rows } = await this.pool.query(
      "UPDATE bookings SET status = 'cancelled' WHERE id = $1 RETURNING *",
      [id],
    );
    return rows[0] ? rowToBooking(rows[0]) : null;
  }

  async findConflicts(userId: string, startsAt: string, endsAt: string): Promise<Booking[]> {
    // Half-open overlap in SQL: existing.start < new.end AND new.start < existing.end
    const { rows } = await this.pool.query(
      `SELECT * FROM bookings
        WHERE status = 'booked'
          AND (tutor_id = $1 OR learner_id = $1)
          AND starts_at < $3 AND $2 < ends_at
        ORDER BY starts_at ASC`,
      [userId, startsAt, endsAt],
    );
    return rows.map(rowToBooking);
  }
}
