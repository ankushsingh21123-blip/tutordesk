const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function isValidEmail(value: unknown): value is string {
  return typeof value === "string" && value.length <= 254 && EMAIL_RE.test(value);
}

export function isValidPassword(value: unknown): value is string {
  return typeof value === "string" && value.length >= 8 && value.length <= 200;
}

export function isNonEmptyString(value: unknown, max = 200): value is string {
  return typeof value === "string" && value.trim().length > 0 && value.length <= max;
}

export interface BookingInput {
  tutorId: string;
  subject: string;
  startsAt: string;
  endsAt: string;
}

export type ValidationResult<T> = { ok: true; value: T } | { ok: false; error: string };

const MIN_MINUTES = 30;
const MAX_MINUTES = 120;

/** Validate a booking request body. `now` is injectable for tests. */
export function validateBookingInput(body: unknown, now = Date.now()): ValidationResult<BookingInput> {
  if (typeof body !== "object" || body === null) return { ok: false, error: "Request body must be a JSON object." };
  const b = body as Record<string, unknown>;
  if (!isNonEmptyString(b.tutorId, 100)) return { ok: false, error: "tutorId is required." };
  if (!isNonEmptyString(b.subject, 100)) return { ok: false, error: "subject is required." };
  if (!isNonEmptyString(b.startsAt, 64) || !isNonEmptyString(b.endsAt, 64)) {
    return { ok: false, error: "startsAt and endsAt are required ISO timestamps." };
  }
  const start = Date.parse(b.startsAt);
  const end = Date.parse(b.endsAt);
  if (Number.isNaN(start) || Number.isNaN(end)) return { ok: false, error: "startsAt/endsAt must be valid ISO timestamps." };
  if (end <= start) return { ok: false, error: "endsAt must be after startsAt." };
  const minutes = (end - start) / 60000;
  if (minutes < MIN_MINUTES || minutes > MAX_MINUTES) {
    return { ok: false, error: `Session length must be between ${MIN_MINUTES} and ${MAX_MINUTES} minutes.` };
  }
  if (start <= now) return { ok: false, error: "Session must start in the future." };
  return {
    ok: true,
    value: {
      tutorId: b.tutorId,
      subject: b.subject.trim(),
      startsAt: new Date(start).toISOString(),
      endsAt: new Date(end).toISOString(),
    },
  };
}

/** Half-open interval overlap: [aStart,aEnd) vs [bStart,bEnd). Touching edges do not conflict. */
export function overlaps(aStart: string, aEnd: string, bStart: string, bEnd: string): boolean {
  return Date.parse(aStart) < Date.parse(bEnd) && Date.parse(bStart) < Date.parse(aEnd);
}
