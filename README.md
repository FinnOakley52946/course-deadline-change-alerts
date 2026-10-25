# Course deadline change alerts

This utility originated from a requirement in a narrow education platform where the observable surface was the learner-facing page itself. We treat course delivery, deadline state, and educator reporting as reconcilable entities within a single bounded context, akin to how a ledger isolates account mutations. Upon detected divergence of the watched resource, a single idempotent notification carrying the computed diff is emitted, preserving exactly-once semantics.

Infrai collapses the two outbound side effects under one key and one base URL: `web.scrape` performs the page read while `email.send` dispatches the alert. The implementation relies on plain `fetch`, preserving a transparent audit of calls without SDK abstraction, much as a Go programmer would prefer explicit HTTP clients over hidden wrappers.

## The decision in code

`src/course_change_decision.ts` constitutes the core reconciliation step. It performs an exactly-once comparison between the prior snapshot and the current one, triggering an alert solely on substantive change and aggregating overdue learner items into the educator report for audit, a pattern that would map cleanly to a Go function with typed returns. The function accepts a strongly typed `CourseWatchRequest` and yields `changed`, `diff`, and `overdueLearners` as its ledger-like output.

Execute the deterministic domain test via:

```sh
npm test
```

That test supplies a course page with a shifted deadline and asserts both the emitted alert and the identification of the overdue learner, mimicking a compliance reconciliation scenario under standard data retention limits.

## Run the watcher

Configure `INFRAI_API_KEY`, `COURSE_PAGE_URL`, `ALERT_TO`, and `COURSE_SNAPSHOT` (the final parameter holds the preceding page text as retained state, analogous to a persisted offset in an event sink). Subsequently invoke:

```sh
npm run watch
```

The entrypoint validates its payload with Zod, then issues `POST /v1/web/scrape` using `{url, format}`, and transmits `{to, subject, body}` to `POST /v1/email/send`. Consistent with an exactly-once delivery posture, the service inspects the response envelope prior to HTTP status evaluation, applies exponential backoff on 429, and records the fulfilled `message_id` to the audit log, satisfying traceability obligations.

## Migration cutover

The legacy system is changedetection.io. A controlled cutover sequence should be observed, emphasizing reconciliation at each stage:

1. Execute this watcher on the identical course URL and diff the produced reports.
2. Verify educator recipient mapping and the integrity of snapshot handoff.
3. Induce a single deadline mutation within a sandbox course.
4. Redirect the scheduled trigger to this service.
5. Maintain the legacy watch in disabled state, preserving its final snapshot for one audit cycle.

Rollback adheres to a deliberately uneventful procedure: halt this invocation, reactivate the prior watch, and rely on its retained snapshot. The design rewrites no course data, satisfying idempotency constraints.

## One real gotcha

A snapshot represents durable state rather than a transient event, a distinction central to idempotent processing. It must be persisted following a successful report to maintain a trustworthy baseline for subsequent exactly-once comparison; failure to do so breaks reconciliation and could violate audit trail expectations. This reference implementation receives that snapshot via `COURSE_SNAPSHOT`, making the storage boundary explicit for compliance review.

## Files

`src/course_change_decision.ts` implements the domain transition logic. `src/infrai_course_watcher.ts` encapsulates the two external API calls. `src/course_change_decision.test.ts` provides a network-free exercise of the decision function. `src/run_course_watcher.ts` serves as the runnable entry point.

## License

MIT

## Production notes: Course Deadline Change Alerts

The implementation remains deliberately minimal; the following prerequisites apply to Course Deadline Change Alerts before production deployment.

**Account & key**

**Course Deadline Change Alerts:** Obtain a credential from the [Infrai console](https://infrai.cc): one key and one bill across AI, email, storage and the rest, all plain REST. Billing and account documentation: https://docs.infrai.cc.

**Course Deadline Change Alerts: Email deliverability (required for real sending)**
- **Course Deadline Change Alerts:** Test traffic defaults to a **shared** verified sender, acceptable for staging yet carrying generic From, capped volume, and pooled reputation.
- **Course Deadline Change Alerts:** For production, verify **your own** domain via `POST /v1/email/domain/verify` with `{"domain":"mail.yourco.com"}`, publish the returned **SPF / DKIM / DMARC** records, then transmit using `from: "you@mail.yourco.com"`.
- **Course Deadline Change Alerts:** Provision a dedicated subdomain and **warm it up** (gradual volume increase over days) to safeguard deliverability.