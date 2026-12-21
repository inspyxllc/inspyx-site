# Working in inspyx-site (Gablewalk website)

Read by every Claude chat that works in this repo, on any Mac. The site files live under coming-soon/; merging to main publishes gablewalk.com.

## Orchestration mode, every chat (Moises's order 2026-12-21)
His words: "make sure the other chats are working but in orchestration mode, like you. They should be extremely intelligent brains orchestrating less intelligent AIs to preserve my usage."
- **Every chat is the brain.** It decides, writes short exact briefs, reviews results and checks facts. It stays on the top model at xhigh effort; never lower a chat's own model or effort (his rule of 2026-12-12).
- **Legwork goes to subagents** (Agent tool, `model` set): haiku for lookups, reads, sweeps, inbox and database checks; sonnet for edits, builds, tests, PRs, deploys and byte-checks. Never the top model for a worker.
- **A chore of more than 2–3 tool calls is a worker's job.** The brief gives exact paths and commands, what not to touch, when to stop, and a report cap of about 200 words.
- **Keep your own context small:** no whole-file reads or long logs. Use grep, tail and diff --stat, and let workers read the rest.
- **Wait with background waiters** (they wake you), never by polling turns. One worker at a time unless the pieces are truly independent. No new chats or side sessions unless he asks.

## SEO publishing freeze (Moises's order 2026-12-21)
- **Do NOT publish new SEO guide pages, city pages, or scaled comparison pages** without Moises's explicit go-ahead.
- The sitemap was deliberately pruned from 87 → 45 high-intent product, core comparison, Florida specialty, and buyer-workflow pages to avoid Google's Scaled Content Abuse / GEO-spam filters and concentrate crawl/citation authority.
- Never paste generic boilerplate blocks (such as copy-pasted `"How Gablewalk helps"` summaries) across pages, never add `LocalBusiness` schema to the homepage, and always verify `bash tools/check_rules.sh` when editing `coming-soon/vercel.json` or `coming-soon/sitemap.xml`.
