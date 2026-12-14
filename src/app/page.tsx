import Link from "next/link";

export default function HomePage() {
  return (
    <section>
      <h1>TutorDesk</h1>
      <p>
        An end-to-end tutoring platform built as a proof project: tutor profiles with
        search and filters, session booking with double-booking conflict checks, a
        learner dashboard, a tutor schedule view, and an admin panel — behind
        three-role authentication (learner / tutor / admin) with permission checks on
        every API route.
      </p>
      <div className="card">
        <h2>Try the demo</h2>
        <p className="muted">
          All data is fictional. Demo accounts (see README): learner{" "}
          <code>rohan@tutordesk.example</code>, tutor <code>meera@tutordesk.example</code>,
          admin <code>admin@tutordesk.example</code>.
        </p>
        <p>
          <Link href="/login">Sign in</Link> · <Link href="/tutors">Browse tutors</Link>
        </p>
      </div>
    </section>
  );
}
