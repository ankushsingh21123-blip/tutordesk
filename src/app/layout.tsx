import type { Metadata } from "next";
import Link from "next/link";
import "./globals.css";

export const metadata: Metadata = {
  title: "TutorDesk — tutoring platform proof project",
  description:
    "End-to-end tutoring platform: tutor search, session booking with conflict checks, three-role auth, admin panel. Fictional demo data.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <header className="nav">
          <Link className="brand" href="/">
            TutorDesk
          </Link>
          <Link href="/tutors">Find a tutor</Link>
          <Link href="/dashboard">Learner dashboard</Link>
          <Link href="/schedule">Tutor schedule</Link>
          <Link href="/admin">Admin</Link>
          <Link href="/login">Sign in</Link>
        </header>
        <main>{children}</main>
      </body>
    </html>
  );
}
