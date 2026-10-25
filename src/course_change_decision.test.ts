import assert from "node:assert/strict";
import { decideCourseChange } from "./course_change_decision.ts";

const result = decideCourseChange({
  courseId: "course-101",
  courseTitle: "Intro to TypeScript",
  pageUrl: "https://school.example/course-101",
  previousSnapshot: "Lab due Friday",
  currentSnapshot: "Lab due Thursday",
  learners: [
    { name: "Ari", dueAt: "2025-01-01T00:00:00.000Z" },
    { name: "Bo", dueAt: "2025-01-01T00:00:00.000Z", submittedAt: "2024-12-20T00:00:00.000Z" },
  ],
  alertTo: "educator@example.com",
}, new Date("2025-01-02T00:00:00.000Z"));

assert.equal(result.changed, true);
assert.match(result.diff, /Thursday/);
assert.deepEqual(result.overdueLearners, ["Ari"]);
console.log("course change decision: pass");
