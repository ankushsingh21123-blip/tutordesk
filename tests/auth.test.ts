import { describe, expect, it } from "vitest";
import { hashPassword, verifyPassword } from "@/lib/password";
import {
  createSessionToken,
  sessionCookieHeader,
  sessionFromCookieHeader,
  verifySessionToken,
} from "@/lib/session";

describe("password hashing (scrypt)", () => {
  it("verifies the correct password", () => {
    expect(verifyPassword("correct horse", hashPassword("correct horse"))).toBe(true);
  });

  it("rejects a wrong password", () => {
    expect(verifyPassword("wrong horse", hashPassword("correct horse"))).toBe(false);
  });

  it("uses a random salt — same password hashes differently", () => {
    expect(hashPassword("same-password")).not.toBe(hashPassword("same-password"));
  });

  it("never stores the plaintext password", () => {
    expect(hashPassword("my-secret-password")).not.toContain("my-secret-password");
  });

  it("rejects malformed stored hashes instead of throwing", () => {
    expect(verifyPassword("x", "not-a-hash")).toBe(false);
    expect(verifyPassword("x", "scrypt::")).toBe(false);
    expect(verifyPassword("x", "")).toBe(false);
  });
});

describe("signed session tokens", () => {
  it("round-trips userId and role", () => {
    const token = createSessionToken("user-1", "tutor");
    expect(verifySessionToken(token)).toMatchObject({ userId: "user-1", role: "tutor" });
  });

  it("rejects a tampered payload (role escalation attempt)", () => {
    const token = createSessionToken("user-1", "learner");
    const [, sig] = token.split(".");
    const forgedBody = Buffer.from(
      JSON.stringify({ userId: "user-1", role: "admin", exp: 9999999999 }),
    ).toString("base64url");
    expect(verifySessionToken(`${forgedBody}.${sig}`)).toBeNull();
  });

  it("rejects a tampered signature", () => {
    const token = createSessionToken("user-1", "learner");
    expect(verifySessionToken(`${token}x`)).toBeNull();
  });

  it("rejects an expired token", () => {
    const issuedLongAgo = Date.now() - 8 * 24 * 60 * 60 * 1000;
    const token = createSessionToken("user-1", "learner", issuedLongAgo);
    expect(verifySessionToken(token)).toBeNull();
  });

  it("rejects missing/malformed tokens", () => {
    expect(verifySessionToken(undefined)).toBeNull();
    expect(verifySessionToken("")).toBeNull();
    expect(verifySessionToken("no-dot-here")).toBeNull();
  });

  it("parses the session out of a Cookie header among other cookies", () => {
    const token = createSessionToken("user-9", "admin");
    const header = `theme=dark; ${sessionCookieHeader(token).split(";")[0]}; other=1`;
    expect(sessionFromCookieHeader(header)).toMatchObject({ userId: "user-9", role: "admin" });
    expect(sessionFromCookieHeader("theme=dark")).toBeNull();
    expect(sessionFromCookieHeader(null)).toBeNull();
  });

  it("session cookie is HttpOnly and SameSite=Lax", () => {
    const header = sessionCookieHeader("tok");
    expect(header).toContain("HttpOnly");
    expect(header).toContain("SameSite=Lax");
  });
});
