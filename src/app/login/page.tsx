"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const res = await fetch("/api/auth/login", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ email, password }),
    });
    const data = await res.json().catch(() => ({}));
    setBusy(false);
    if (!res.ok) {
      setError(data.error ?? "Sign-in failed.");
      return;
    }
    const role = data.user?.role;
    router.push(role === "admin" ? "/admin" : role === "tutor" ? "/schedule" : "/dashboard");
  }

  return (
    <section>
      <h1>Sign in</h1>
      <form className="card" onSubmit={onSubmit}>
        <div className="row">
          <label>
            Email
            <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
          </label>
          <label>
            Password
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </label>
          <button type="submit" disabled={busy}>
            {busy ? "Signing in…" : "Sign in"}
          </button>
        </div>
        {error && <p className="error">{error}</p>}
        <p className="muted">
          Demo accounts are listed in the README (learner / tutor / admin, fictional data).
        </p>
      </form>
    </section>
  );
}
