import { z } from "zod";
import { decideCourseChange, type CourseWatchRequest } from "./course_change_decision.ts";

const envelope = z.object({
  ok: z.boolean(),
  data: z.unknown().optional(),
  error: z.unknown().optional(),
  metadata: z.unknown().optional(),
});

export class InfraiRequestError extends Error {}

async function request(path: string, body: Record<string, unknown>, key: string, attempt = 0): Promise<Record<string, unknown>> {
  const response = await fetch(`https://api.infrai.cc${path}`, {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const raw: unknown = await response.json();
  const parsed = envelope.parse(raw);
  if (!parsed.ok) throw new InfraiRequestError(JSON.stringify(parsed.error));
  if (response.status === 429 && attempt < 3) {
    const retryAfter = Number(response.headers.get("retry-after") ?? "0");
    const delay = retryAfter > 0 ? retryAfter * 1000 : 250 * 2 ** attempt;
    await new Promise((resolve) => setTimeout(resolve, delay));
    return request(path, body, key, attempt + 1);
  }
  if (response.status >= 500) throw new InfraiRequestError(`Infrai request failed with HTTP ${response.status}`);
  return parsed as Record<string, unknown>;
}

export async function watchCourse(input: CourseWatchRequest, key: string): Promise<{ messageId?: string; snapshot: string }> {
  const scraped = await request("/v1/web/scrape", { url: input.pageUrl, format: "text" }, key);
  const data = (scraped.data ?? {}) as { text?: string; content?: string };
  const snapshot = data.text ?? data.content ?? "";
  const decision = decideCourseChange({ ...input, currentSnapshot: snapshot });
  if (!decision.changed) return { snapshot };
  const email = await request("/v1/email/send", {
    to: input.alertTo,
    subject: `Course page changed: ${input.courseTitle}`,
    body: `${decision.diff}\n\nOverdue learners: ${decision.overdueLearners.join(", ") || "none"}`,
  }, key);
  const emailData = (email.data ?? {}) as { message_id?: string };
  return { messageId: emailData.message_id, snapshot };
}
