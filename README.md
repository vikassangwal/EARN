# BriefHarbor

A remote project board for clients, freelancers and an owner who reviews work before delivery. Includes private requests and replies, attachments, search, an admin dashboard, a work board and an AI workspace.

## Build and test

Use Node.js 24 or newer. No npm dependencies are required.

```sh
node build.mjs
node test.mjs
node test-studio.mjs
```

The tests use an in-memory SQLite database and mock object storage. The UI test simulates both model engines and a failed network save. It does not measure model quality or browser compatibility. They never contact clients or write production data.

## Hosting

The build produces a Worker in `dist/server/index.js`. The app requires a trusted Sites gateway, a D1 binding named `DB`, a private R2 bucket named `BUCKET`, and the owner email in the server secret `OWNER_EMAIL`. Set up these bindings on your own deployment. Copy `.openai/hosting.example.json` to `.openai/hosting.json` and replace the placeholder project ID before publishing. The example manifest enables local tests only.

Requests rely on identity headers supplied and sanitized by the Sites gateway. Never expose this Worker directly to clients that can set their own identity headers. Keep secrets, generated alert scripts, runtime data and uploads out of Git. Attachments are not virus-scanned. Verify the recipient and inspect submissions before approval.

## Workflow

1. A signed-in client submits a brief for private review.
2. The owner can publish an edited listing or assign work to a specific sign-in email.
3. The worker submits a result. The owner can request changes or release it to the designated client.
4. Open `/admin/ai` as the owner to prepare project briefs. Check for confidential content before sharing.

This repository is a source snapshot. A GitHub push does not update a hosted Sites deployment.

## Automatic text drafts

In **Admin → AI workspace → Run on device**, select a project or type a brief. Pick a local engine and choose **Generate & save to admin**. Keep the page open while it runs. The generated answer is saved to **Admin → AI drafts**. The owner can send a linked task draft into review. The client only sees it after the separate approval step.

- The small English model uses [SmolLM2-135M-Instruct](https://huggingface.co/HuggingFaceTB/SmolLM2-135M-Instruct) via Transformers.js in a browser worker. Allow roughly 145 MB for initial downloads and additional runtime memory. Downloads use Hugging Face and jsDelivr. A metered connection can incur data charges. The model can make mistakes and is best suited to short requests.
- The browser model uses the built-in LanguageModel API when available. Some browsers require a separate model download. Model and language support depend on the browser.
- No hosted inference key or paid API is used. The device runs text inference. The admin saves the result and project metadata on the server. Only the latest 50 drafts are retained. Retry a failed save before closing the tab.
- ChatGPT, Gemini's website, Antigravity and Claude are still manual links. This code does not automate provider logins, submit files, or run unattended after the tab closes.
