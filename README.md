# BriefHarbor

A remote project board for clients, freelancers and an owner who reviews work before delivery. Includes private requests and replies, attachments, search, an admin dashboard, a work board and an AI workspace.

## Build and test

Use Node.js 24 or newer. No npm dependencies are required.

```sh
node build.mjs
node test.mjs
```

The tests use an in-memory SQLite database and mock object storage. They never contact clients or write production data.

## Hosting

The build produces a Worker in `dist/server/index.js`. The app requires a trusted Sites gateway, a D1 binding named `DB`, a private R2 bucket named `BUCKET`, and the owner email in the server secret `OWNER_EMAIL`. Set up these bindings on your own deployment. Copy `.openai/hosting.example.json` to `.openai/hosting.json` and replace the placeholder project ID before publishing. The example manifest enables local tests only.

Requests rely on identity headers supplied and sanitized by the Sites gateway. Never expose this Worker directly to clients that can set their own identity headers. Keep secrets, generated alert scripts, runtime data and uploads out of Git. Attachments are not virus-scanned. Verify the recipient and inspect submissions before approval.

## Workflow

1. A signed-in client submits a brief for private review.
2. The owner can publish an edited listing or assign work to a specific sign-in email.
3. The worker submits a result. The owner can request changes or release it to the designated client.
4. Open `/admin/ai` as the owner to prepare project briefs. Check for confidential content before sharing.

This repository is a source snapshot. A GitHub push does not update a hosted Sites deployment.
