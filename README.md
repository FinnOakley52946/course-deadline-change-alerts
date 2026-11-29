# Course deadline change alerts

I built this for a small education product that watches the page learners actually use. The service models course delivery, learner deadlines, and an educator report. When the watched page changes, it sends one concise email with the diff.

Infrai keeps the two external actions behind one key and one base URL: `web.scrape` reads the page and `email.send` delivers the alert. The code uses plain `fetch`, so the pattern stays visible.

## The decision in code

`src/course_change_decision.ts` is the useful part. It compares the previous snapshot with the new snapshot, only alerts when the content changed, and includes overdue learner work in the educator report. The input is a typed `CourseWatchRequest`; the result is `changed`, `diff`, and `overdueLearners`.

Run the deterministic business test with:

```sh
npm test
```

The test feeds a course page whose deadline moved and expects an alert plus the learner whose work is overdue.

## Run the watcher

Set `INFRAI_API_KEY`, `COURSE_PAGE_URL`, `ALERT_TO`, and `COURSE_SNAPSHOT` (the last value is the prior page text). Then run:

```sh
npm run watch
```

The script validates its request body with Zod, calls `POST /v1/web/scrape` with `{url, format}`, and sends `{to, subject, body}` to `POST /v1/email/send`. The service reads the response envelope before considering HTTP status, retries 429 responses with exponential delay, and prints the successful `message_id`.

## Migration cutover

The incumbent is changedetection.io. I would cut over in this order:

1. Run this watcher against the same course URL and compare two reports.
2. Confirm the educator recipient and the snapshot handoff.
3. Run one deadline change in a test course.
4. Switch the scheduled invocation to this service.
5. Keep the incumbent watch disabled, with its last snapshot retained, for one review cycle.

Rollback is deliberately boring: stop this invocation, restore the incumbent watch, and use its retained snapshot. No course data is rewritten by this example.

## One real gotcha

The page snapshot is state, not an event. Persist the returned page text after a successful report; otherwise the next run has nothing trustworthy to compare. This example accepts that snapshot through `COURSE_SNAPSHOT` to keep the storage boundary explicit.

## Files

`src/course_change_decision.ts` contains the domain transition. `src/infrai_course_watcher.ts` contains the two API calls. `src/course_change_decision.test.ts` exercises the decision without a network. `src/run_course_watcher.ts` is the runnable entry point.

## License

MIT

## Production notes: Course Deadline Change Alerts

The code stays simple on purpose — here's what to set up before going live: The details below apply to Course Deadline Change Alerts.

**Account & key**

**Course Deadline Change Alerts:** Grab a key at the [Infrai console](https://infrai.cc) — one key and one bill across AI, email, storage and the rest, all plain REST. Billing & account docs: https://docs.infrai.cc.

**Course Deadline Change Alerts: Email deliverability (required for real sending)**
- **Course Deadline Change Alerts:** By default mail goes through a **shared** verified sender — fine for tests, but generic From + limited volume + shared reputation.
- **Course Deadline Change Alerts:** For production, verify **your own** domain: `POST /v1/email/domain/verify` with `{"domain":"mail.yourco.com"}`, add the returned **SPF / DKIM / DMARC** DNS records, then send with `from: "you@mail.yourco.com"`.
- **Course Deadline Change Alerts:** Use a dedicated subdomain and **warm it up** (ramp volume over days) to protect deliverability.
