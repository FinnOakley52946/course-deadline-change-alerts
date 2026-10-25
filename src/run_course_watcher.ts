import { z } from "zod";
import { watchCourse } from "./infrai_course_watcher.ts";
import type { CourseWatchRequest } from "./course_change_decision.ts";

const requestBody = z.object({
  courseId: z.string().min(1),
  courseTitle: z.string().min(1),
  pageUrl: z.string().url(),
  previousSnapshot: z.string(),
  currentSnapshot: z.string(),
  learners: z.array(z.object({ name: z.string(), dueAt: z.string().datetime(), submittedAt: z.string().datetime().optional() })),
  alertTo: z.string().email(),
});

const key = process.env.INFRAI_API_KEY;
const pageUrl = process.env.COURSE_PAGE_URL;
const to = process.env.ALERT_TO;
if (!key || !pageUrl || !to) throw new Error("Set INFRAI_API_KEY, COURSE_PAGE_URL, and ALERT_TO");

const body = requestBody.parse({
  courseId: "course-101",
  courseTitle: "Intro to TypeScript",
  pageUrl,
  previousSnapshot: process.env.COURSE_SNAPSHOT ?? "",
  currentSnapshot: "fetched by web.scrape",
  learners: [{ name: "Ari", dueAt: "2025-01-01T00:00:00.000Z" }],
  alertTo: to,
}) as CourseWatchRequest;
const result = await watchCourse(body, key);
console.log(JSON.stringify({ to, message_id: result.messageId, snapshotLength: result.snapshot.length }));
