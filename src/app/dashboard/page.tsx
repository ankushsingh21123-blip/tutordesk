"use client";

import { useCallback, useEffect, useState } from "react";

interface Booking {
  id: string;
  tutorId: string;
  subject: string;
  startsAt: string;
  endsAt: string;
  status: string;
}

export default function DashboardPage() {
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    const res = await fetch("/api/bookings");
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      setError(data.error ?? "Could not load your bookings. Sign in first.");
      return;
    }
    setError(null);
    setBookings(data.bookings ?? []);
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
      <h1>Learner dashboard</h1>
      {error && <p className="error">{error}</p>}
      {bookings.length === 0 && !error && (
        <p className="muted">No sessions yet. Find a tutor and book your first one.</p>
      )}
      {bookings.map((b) => (
        <article className="card" key={b.id}>
          <strong>{b.subject}</strong> · {new Date(b.startsAt).toLocaleString()} →{" "}
          {new Date(b.endsAt).toLocaleTimeString()} · <span className="tag">{b.status}</span>
          {b.status === "booked" && (
            <button className="secondary" onClick={() => void cancel(b.id)}>
              Cancel
            </button>
          )}
        </article>
      ))}
    </section>
  );
}
