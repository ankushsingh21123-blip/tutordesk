"use client";

import { useCallback, useEffect, useState } from "react";

interface Booking {
  id: string;
  learnerId: string;
  subject: string;
  startsAt: string;
  endsAt: string;
  status: string;
}

export default function SchedulePage() {
  const [sessions, setSessions] = useState<Booking[]>([]);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    const res = await fetch("/api/bookings");
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      setError(data.error ?? "Could not load your schedule. Sign in first.");
      return;
    }
    setError(null);
    setSessions((data.bookings ?? []).filter((b: Booking) => b.status === "booked"));
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function cancel(id: string) {
    await fetch(`/api/bookings?id=${encodeURIComponent(id)}`, { method: "DELETE" });
    void load();
  }

  return (
    <section>
      <h1>Tutor schedule</h1>
      <p className="muted">Your upcoming booked sessions. Cancelling frees the slot for other learners.</p>
      {error && <p className="error">{error}</p>}
      {sessions.length === 0 && !error && <p className="muted">No upcoming sessions.</p>}
      {sessions.map((b) => (
        <article className="card" key={b.id}>
          <strong>{b.subject}</strong> · {new Date(b.startsAt).toLocaleString()} →{" "}
          {new Date(b.endsAt).toLocaleTimeString()}{" "}
          <button className="secondary" onClick={() => void cancel(b.id)}>
            Cancel session
          </button>
        </article>
      ))}
    </section>
  );
}
