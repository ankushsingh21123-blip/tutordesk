import { errorResponse, json, requirePermission } from "@/lib/http";
import { getStore } from "@/lib/store";

export async function GET(req: Request): Promise<Response> {
  try {
    await requirePermission(req, "tutors:search");
    const url = new URL(req.url);
    const maxRateRaw = url.searchParams.get("maxRateInr");
    const maxRateInr = maxRateRaw === null ? undefined : Number(maxRateRaw);
    const tutors = await getStore().searchTutors({
      subject: url.searchParams.get("subject") ?? undefined,
      language: url.searchParams.get("language") ?? undefined,
      query: url.searchParams.get("q") ?? undefined,
      maxRateInr: maxRateInr !== undefined && Number.isFinite(maxRateInr) ? maxRateInr : undefined,
    });
    // Listing exposes profile + display name only — no account internals.
    return json({
      tutors: tutors.map((t) => ({
        tutorId: t.profile.userId,
        name: t.name,
        subjects: t.profile.subjects,
        bio: t.profile.bio,
        hourlyRateInr: t.profile.hourlyRateInr,
        rating: t.profile.rating,
        languages: t.profile.languages,
      })),
    });
  } catch (err) {
    return errorResponse(err);
  }
}
