# CrAIshPad (server + shared code) — rescued from Replit

Copied read-only from the Replit app CrAIshPad (server + shared code) on 2026-11-15 (America/Chicago) after the Replit Core plan lapsed.
Files were read one at a time through Replit's file API; nothing on Replit was changed.

## Not copied (grab from Replit by hand if needed)
- artifacts/craishpad/ and artifacts/personal-app/ (web apps; out of scope for this server/shared-code rescue)
- artifacts/mockup-sandbox/ (Replit design sandbox template)
- pnpm-lock.yaml (>100KB; regenerate with pnpm install)
- .agents/ (Replit agent config) and .conversation/ (Replit agent chat history)
- attached_assets/ (uploads and screenshots)
- *.tsbuildinfo / .tsbuildinfo (build output)

## Notes
- artifacts/craishpad and artifacts/personal-app are still listed in pnpm-workspace.yaml via artifacts/*; they were not copied, so this repo holds the server, lib/*, scripts and research/ only. Several research/sources/*.md files are ~44 KB scraped web pages and may end mid-sentence as they do on Replit.
- gitleaks flagged 1 generic-api-key in research/sources/locomo-acl.md line 22; reviewed: it is citation-export UI text from the public ACL Anthology page (false positive).
- No secrets are in this repo. Replit **Secrets** (env vars) were not copied — re-enter them on the new host.
- Lockfiles over ~100 KB could not be read; run `pnpm install` / `npm install` / `uv lock` to regenerate.
- Database contents were not touched or exported.
