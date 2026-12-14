"use client";

import { useCallback, useEffect, useState } from "react";

interface AdminUser {
  id: string;
  email: string;
  name: string;
  role: string;
  active: boolean;
}

interface AdminSession {
  id: string;
  learnerId: string;
  tutorId: string;
  subject: string;
  startsAt: string;
  status: string;
}

export default function AdminPage() {
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [sessions, setSessions] = useState<AdminSession[]>([]);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    const [u, s] = await Promise.all([fetch("/api/admin/users"), fetch("/api/admin/sessions")]);
    const uData = await u.json().catch(() => ({}));
    const sData = await s.json().catch(() => ({}));
    if (!u.ok || !s.ok) {
      setError(uData.error ?? sData.error ?? "Admin access required. Sign in as admin.");
      return;
    }
    setError(null);
    setUsers(uData.users ?? []);
    setSessions(sData.sessions ?? []);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function toggleActive(user: AdminUser) {
    await fetch("/api/admin/users", {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ id: user.id, active: !user.active }),
    });
    void load();
  }

  async function cancelSession(id: string) {
    await fetch(`/api/admin/sessions?id=${encodeURIComponent(id)}`, { method: "DELETE" });
    void load();
  }

  return (
    <section>
      <h1>Admin panel</h1>
      {error && <p className="error">{error}</p>}
      <div className="card">
        <h2>Users</h2>
        <table>
          <thead>
            <tr>
              <th>Name</th>
              <th>Email</th>
              <th>Role</th>
              <th>Active</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {users.map((u) => (
              <tr key={u.id}>
                <td>{u.name}</td>
                <td>{u.email}</td>
                <td>{u.role}</td>
                <td>{u.active ? "yes" : "no"}</td>
                <td>
                  <button className="secondary" onClick={() => void toggleActive(u)}>
                    {u.active ? "Deactivate" : "Activate"}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="card">
        <h2>Sessions</h2>
        <table>
          <thead>
            <tr>
              <th>Subject</th>
              <th>Starts</th>
              <th>Status</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {sessions.map((s) => (
              <tr key={s.id}>
                <td>{s.subject}</td>
                <td>{new Date(s.startsAt).toLocaleString()}</td>
                <td>{s.status}</td>
                <td>
                  {s.status === "booked" && (
                    <button className="secondary" onClick={() => void cancelSession(s.id)}>
                      Cancel
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
