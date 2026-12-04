# Midyearreview — Express backend

One Node.js/Express backend for Angular 22 Midyearreview. Supports demo users, templates, review assignments, manager and employee responses, peer-feedback requests/responses, notifications, and Gemini AI summaries.

## Local setup

Requires Node.js >=20 and pnpm.

```bash
cd backend
pnpm install
cp .env.example .env
# Set GEMINI_API_KEY in .env to enable AI
pnpm migrate  # optional, BEFORE pnpm seed, only if frontend/db.json exists
pnpm seed     # idempotent demo profiles and active example templates
pnpm dev
```

If you do not have `frontend/db.json`, **skip `pnpm migrate`**. Do not run migrate after data has been created; the script intentionally refuses to overwrite an existing DB. On Windows PowerShell, use `Copy-Item .env.example .env` instead of `cp`.

- Health: http://localhost:3001/health
- Users: http://localhost:3001/users
- Data file: `backend/data/db.json` (excluded from Git)
- Angular runs at http://localhost:4200
- Remove `pnpm mock:api`: JSON Server is no longer needed.

**Every state-changing workflow request must include `x-demo-user-id`**, one of: `mock-manager-1`, `mock-employee-1`, or `mock-employee-2`. Read-only templates and demo users can be accessed without identity. For Angular, add an `HttpInterceptor` to attach this header from the selected demo session to **all API requests except /users and /health**. Using a header is deliberately a *demo-only imitation of login*, not authentication. Anyone can forge it. Never deploy with real personnel data.

## API overview

`GET /users`, `GET /users/:id`

`GET /templates`, `GET /templates/:id`, `POST /templates`, `PATCH /templates/:id`

`GET /review-assignments?revieweeId=...`, `GET /review-assignments/:id`, `GET /review-assignments/:id/details`, `POST /review-assignments`, `PATCH /review-assignments/:id` (cancel or due date)

`GET /review-responses?reviewAssignmentId=...`, `GET /review-responses/:id`, `POST /review-responses`, `PATCH /review-responses/:id` (draft -> submitted)

`GET /feedback-requests?respondentId=...`, `GET /feedback-requests/:id`, `POST /feedback-requests`, `PATCH /feedback-requests/:id` (decline/cancel)

`GET /feedback-responses?feedbackRequestId=...`, `GET /feedback-responses/:id`, `POST /feedback-responses`, `PATCH /feedback-responses/:id`

`POST /api/review-assignments/:assignmentId/ai-summary` (Gemini, manager only); `GET /ai-summaries?reviewAssignmentId=...`, `GET /ai-summaries/:id`, `PATCH /ai-summaries/:id` (edit `content`, `status:"approved"`, `share:true`)

`GET /notifications?isRead=false`, `PATCH /notifications/:id` with `{ "isRead": true }`

Legacy compatibility: `GET /responses`, `GET /responses/:id`, `POST /responses`. Existing `FormSubmission` entries are preserved separately, and **not** interpreted as ReviewResponses/FeedbackResponses until explicitly migrated to review assignments. Switch Angular to the new endpoints.

## Example full workflow

Request headers for every example:

```http
Content-Type: application/json
x-demo-user-id: mock-manager-1
```

1. Manager creates assignment:

```http
POST /review-assignments
{"templateId":"demo-performance-review","revieweeId":"mock-employee-1"}
```

2. Manager requests peer feedback (use `id` from step 1):

```http
POST /feedback-requests
{"reviewAssignmentId":"<assignmentId>","feedbackTemplateId":"demo-peer-feedback","respondentId":"mock-employee-2"}
```

3. Employee 1 submits self-review using `x-demo-user-id: mock-employee-1`:

```http
POST /review-responses
{"reviewAssignmentId":"<assignmentId>","respondentRole":"reviewee","status":"submitted","answers":[{"questionId":"self-achievements","questionType":"text","value":"Delivered new UI"},{"questionId":"self-growth","questionType":"text","value":"Communication"}]}
```

4. Manager submits assessment:

```http
POST /review-responses
{"reviewAssignmentId":"<assignmentId>","respondentRole":"manager","status":"submitted","answers":[{"questionId":"manager-achievements","questionType":"text","value":"Delivered UI"},{"questionId":"manager-performance","questionType":"rating","value":4}]}
```

5. Employee 2 submits peer feedback using `x-demo-user-id: mock-employee-2`:

```http
POST /feedback-responses
{"feedbackRequestId":"<feedbackRequestId>","status":"submitted","answers":[{"questionId":"peer-strengths","questionType":"text","value":"Good collaboration"}]}
```

6. Manager generates summary (requires `GEMINI_API_KEY`):

```http
POST /api/review-assignments/<assignmentId>/ai-summary
{}
```

Response is `AiSummary` with `sources`, structured `content` and `status:"generated"`. Manager can `PATCH /ai-summaries/:id` with `{ "status":"approved" }`, then `{ "share":true }`.

## Storage and Railway

JSON file storage is appropriate for a **single Express replica demo** only. The store serializes writes within one process and writes using atomic rename. It does not provide cross-instance locking. On Railway set:

- Root Directory: `/backend`
- Start Command: `pnpm start`
- `GEMINI_API_KEY` and optionally `GEMINI_MODEL`
- `FRONTEND_ORIGIN`: your deployed Angular domain (comma-separated if multiple)
- `DATA_FILE=/data/db.json`
- Mount a persistent Volume at `/data`
- One replica only.

Railway volume must be mounted before creating or seeding data. For initial demo records, run `pnpm seed` against the mounted volume. A normal ephemeral deployment filesystem does **not** preserve stored JSON across deployments. Use a real database and server-side authentication before handling confidential employee reviews.

## Security limitations

This version uses identity headers for demo workflow only, **not secure authentication**. CORS is not an authorization boundary. Do not publish a publicly usable Gemini endpoint without real auth, proper per-user rate limiting and quotas. API keys stay server-side; never include employee personal data in testing. Generated review summaries are drafts for human review, never automated employment decisions.
