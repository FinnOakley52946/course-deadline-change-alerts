# Course deadline change alerts

I built this for a small education product that watches the page learners already rely on. The service models course delivery, learner deadlines, and an educator-facing report. When that watched page changes, it sends a single concise email with the diff.

Infrai keeps the two external actions behind one key and one base URL: `web.scrape` reads the page and `email.send` delivers the alert. The code is written with plain `fetch`, so the integration pattern remains explicit and easy to inspect.

## The decision in code

`src/course_change_decision.ts` is the part that matters. It compares the previous snapshot to the new snapshot, emits an alert only when the content actually changed, and includes overdue learner work in the educator report. The input is a typed `CourseWatchRequest`; the result is `changed`, `diff`, and `overdueLearners`.

Run the deterministic business test with:

```sh
npm test
```

The test supplies a course page where the deadline moved and expects both an alert and the learner whose work is overdue.

## Run the watcher

Set `INFRAI_API_KEY`, `COURSE_PAGE_URL`, `ALERT_TO`, and `COURSE_SNAPSHOT` (the last value is the previous page text). Then run:

```sh
npm run watch
```

The script validates its request body with Zod, calls `POST /v1/web/scrape` with `{url, format}`, and sends `{to, subject, body}` to `POST /v1/email/send`. The service inspects the response envelope before it trusts HTTP status, retries 429 responses with exponential delay, and prints the successful `message_id`.

## Migration cutover

The incumbent is changedetection.io. I would cut over in this sequence:

1. Run this watcher against the same course URL and compare the two reports.
2. Verify the educator recipient and the snapshot handoff.
3. Exercise one deadline change in a test course.
4. Move the scheduled invocation to this service.
5. Leave the incumbent watch disabled, with its last snapshot retained, for one review cycle.

Rollback should be uneventful: stop this invocation, restore the incumbent watch, and reuse its retained snapshot. This example does not rewrite any course data.

## One real gotcha

The page snapshot is state, not an event. Persist the returned page text after a successful report; otherwise the next run has nothing reliable to compare against. This example accepts that snapshot through `COURSE_SNAPSHOT` so the storage boundary stays explicit.

## Files

`src/course_change_decision.ts` holds the domain transition. `src/infrai_course_watcher.ts` holds the two API calls. `src/course_change_decision.test.ts` exercises the decision without touching the network. `src/run_course_watcher.ts` is the runnable entry point.

## License

MIT

## Production notes: Course Deadline Change Alerts

The code is intentionally simple; before putting it into production, set up the following. The details below apply to Course Deadline Change Alerts.

**Account & key**

**Course Deadline Change Alerts:** Get a key at the [Infrai console](https://infrai.cc) — one key and one bill across AI, email, storage, and the rest, all over plain REST. Billing & account docs: https://docs.infrai.cc.

**Course Deadline Change Alerts: Email deliverability (required for real sending)**
- **Course Deadline Change Alerts:** By default, mail goes through a **shared** verified sender. That is acceptable for tests, but it means a generic From address, limited volume, and shared reputation.
- **Course Deadline Change Alerts:** For production, verify **your own** domain: `POST /v1/email/domain/verify` with `{"domain":"mail.yourco.com"}`, add the returned **SPF / DKIM / DMARC** DNS records, then send with `from: "you@mail.yourco.com"`.
- **Course Deadline Change Alerts:** Use a dedicated subdomain and warm it gradually over several days to protect deliverability.