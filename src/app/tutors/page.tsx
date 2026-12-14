"use client";

import { useCallback, useEffect, useState } from "react";

interface Tutor {
  tutorId: string;
  name: string;
  subjects: string[];
  bio: string;
  hourlyRateInr: number;
  rating: number;
  languages: string[];
}

export default function TutorsPage() {
  const [tutors, setTutors] = useState<Tutor[]>([]);
  const [subject, setSubject] = useState("");
  const [language, setLanguage] = useState("");
  const [maxRate, setMaxRate] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const load = useCallback(async () => {
    const params = new URLSearchParams();
    if (subject) params.set("subject", subject);
    if (language) params.set("language", language);
    if (maxRate) params.set("maxRateInr", maxRate);
    const res = await fetch(`/api/tutors?${params.toString()}`);
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      setError(data.error ?? "Could not load tutors. Sign in first.");
      setTutors([]);
      return;
    }
    setError(null);
    setTutors(data.tutors ?? []);
  }, [subject, language, maxRate]);

  useEffect(() => {
    void load();
  }, [load]);

  async function book(tutor: Tutor) {
    setMessage(null);
    const start = new Date(Date.now() + 24 * 60 * 60 * 1000);
    start.setMinutes(0, 0, 0);
    const end = new Date(start.getTime() + 60 * 60 * 1000);
    const res = await fetch("/api/bookings", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        tutorId: tutor.tutorId,
        subject: tutor.subjects[0],
        startsAt: start.toISOString(),
        endsAt: end.toISOString(),
      }),
    });
    const data = await res.json().catch(() => ({}));
    setMessage(
      res.ok
        ? `Booked ${tutor.subjects[0]} with ${tutor.name} for ${start.toLocaleString()}.`
        : (data.error ?? "Booking failed."),
    );
  }

  return (
    <section>
      <h1>Find a tutor</h1>
      <div className="card row">
        <label>
          Subject
          <input value={subject} onChange={(e) => setSubject(e.target.value)} placeholder="Mathematics" />
        </label>
        <label>
          Language
          <input value={language} onChange={(e) => setLanguage(e.target.value)} placeholder="Hindi" />
        </label>
        <label>
          Max ₹/hour
          <input value={maxRate} onChange={(e) => setMaxRate(e.target.value)} inputMode="numeric" placeholder="700" />
        </label>
      </div>
      {error && <p className="error">{error}</p>}
      {message && <p>{message}</p>}
      {tutors.map((t) => (
        <article className="card" key={t.tutorId}>
          <h2>
            {t.name} <span className="muted">★ {t.rating.toFixed(1)} · ₹{t.hourlyRateInr}/hour</span>
          </h2>
          <p>
            {t.subjects.map((s) => (
              <span className="tag" key={s}>
                {s}
              </span>
            ))}
            {t.languages.map((l) => (
              <span className="tag" key={l}>
                {l}
              </span>
            ))}
          </p>
          <p className="muted">{t.bio}</p>
          <button onClick={() => void book(t)}>Book tomorrow, 1 hour ({t.subjects[0]})</button>
        </article>
      ))}
      {tutors.length === 0 && !error && <p className="muted">No tutors match those filters.</p>}
    </section>
  );
}
