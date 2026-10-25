export type Learner = {
  name: string;
  dueAt: string;
  submittedAt?: string;
};

export type CourseWatchRequest = {
  courseId: string;
  courseTitle: string;
  pageUrl: string;
  previousSnapshot: string;
  currentSnapshot: string;
  learners: Learner[];
  alertTo: string;
};

export type CourseChangeDecision = {
  changed: boolean;
  diff: string;
  overdueLearners: string[];
};

export function decideCourseChange(input: CourseWatchRequest, now = new Date()): CourseChangeDecision {
  const changed = input.previousSnapshot !== input.currentSnapshot;
  const overdueLearners = input.learners
    .filter((learner) => !learner.submittedAt && new Date(learner.dueAt) < now)
    .map((learner) => learner.name);
  return {
    changed,
    diff: changed ? `Previous page:\n${input.previousSnapshot}\n\nCurrent page:\n${input.currentSnapshot}` : "",
    overdueLearners,
  };
}
