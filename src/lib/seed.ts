import { hashPassword } from "./password";
import type { Booking, TutorProfile, User } from "./types";

/**
 * 100% fictional seed data — invented names, no real people or companies,
 * no scraping. Demo passwords are documented in the README on purpose:
 * these accounts exist only so the demo can be explored end to end.
 */
export const DEMO_PASSWORDS = {
  admin: "admin-demo-pass",
  tutor: "tutor-demo-pass",
  learner: "learner-demo-pass",
} as const;

export function seedUsers(): User[] {
  const createdAt = "2026-01-05T09:00:00.000Z";
  return [
    {
      id: "user-admin-1",
      email: "admin@tutordesk.example",
      name: "Asha Verma (demo admin)",
      role: "admin",
      passwordHash: hashPassword(DEMO_PASSWORDS.admin),
      active: true,
      createdAt,
    },
    {
      id: "user-tutor-1",
      email: "meera@tutordesk.example",
      name: "Meera Nair",
      role: "tutor",
      passwordHash: hashPassword(DEMO_PASSWORDS.tutor),
      active: true,
      createdAt,
    },
    {
      id: "user-tutor-2",
      email: "arjun@tutordesk.example",
      name: "Arjun Patel",
      role: "tutor",
      passwordHash: hashPassword(DEMO_PASSWORDS.tutor),
      active: true,
      createdAt,
    },
    {
      id: "user-tutor-3",
      email: "sana@tutordesk.example",
      name: "Sana Khan",
      role: "tutor",
      passwordHash: hashPassword(DEMO_PASSWORDS.tutor),
      active: true,
      createdAt,
    },
    {
      id: "user-learner-1",
      email: "rohan@tutordesk.example",
      name: "Rohan Gupta",
      role: "learner",
      passwordHash: hashPassword(DEMO_PASSWORDS.learner),
      active: true,
      createdAt,
    },
    {
      id: "user-learner-2",
      email: "isha@tutordesk.example",
      name: "Isha Reddy",
      role: "learner",
      passwordHash: hashPassword(DEMO_PASSWORDS.learner),
      active: true,
      createdAt,
    },
  ];
}

export function seedTutorProfiles(): TutorProfile[] {
  return [
    {
      userId: "user-tutor-1",
      subjects: ["Mathematics", "Physics"],
      bio: "Fictional demo tutor. School mathematics and physics, problem-solving first.",
      hourlyRateInr: 600,
      rating: 4.9,
      languages: ["English", "Hindi", "Malayalam"],
    },
    {
      userId: "user-tutor-2",
      subjects: ["Computer Science", "Mathematics"],
      bio: "Fictional demo tutor. Programming fundamentals and discrete mathematics.",
      hourlyRateInr: 800,
      rating: 4.8,
      languages: ["English", "Hindi", "Gujarati"],
    },
    {
      userId: "user-tutor-3",
      subjects: ["Chemistry", "Biology"],
      bio: "Fictional demo tutor. Chemistry and biology with diagram-led revision.",
      hourlyRateInr: 550,
      rating: 4.7,
      languages: ["English", "Hindi", "Urdu"],
    },
  ];
}

export function seedBookings(now = Date.now()): Booking[] {
  const day = 24 * 60 * 60 * 1000;
  const at = (offsetDays: number, hourUtc: number) => {
    const d = new Date(now + offsetDays * day);
    d.setUTCHours(hourUtc, 0, 0, 0);
    return d.toISOString();
  };
  return [
    {
      id: "booking-seed-1",
      learnerId: "user-learner-1",
      tutorId: "user-tutor-1",
      subject: "Mathematics",
      startsAt: at(2, 10),
      endsAt: at(2, 11),
      status: "booked",
      createdAt: new Date(now).toISOString(),
    },
    {
      id: "booking-seed-2",
      learnerId: "user-learner-2",
      tutorId: "user-tutor-3",
      subject: "Chemistry",
      startsAt: at(3, 12),
      endsAt: at(3, 13),
      status: "booked",
      createdAt: new Date(now).toISOString(),
    },
  ];
}
