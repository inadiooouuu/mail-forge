# Project Agent Instructions (`mail-forge`)

Extends global `~/.pi/agent/AGENTS.md`.

## Plans & Memory
- **Plans (`.agents/plans/`)**: write all new implementation/migration plans inside `.agents/plans/<name>.md`.
- **Memory (`.agents/memory/`)**: read `.agents/memory/MEMORY.md` before starting multi-step work; update it when architecture, env vars, DB/KV setup, or key commands change.

## Repo Boundaries
- Active apps: `mail-react/` (frontend) and `worker/` (backend), orchestrated from root `./` (`package.json`, `wrangler.jsonc`, `docker-compose.yml`).
- **Upstream reference bound to `/home/inadio/personals/cloud-mail-reference`**: the `maillab/cloud-mail` reference (`mail-vue/`, `mail-worker/`, `doc/`, `.github/`) is checked out there (Git branch `upstream-main`), NOT in this worktree. Any upstream lookup MUST go to `/home/inadio/personals/cloud-mail-reference`. Read-only reference; never pull from upstream and never push it to `origin`.
- `wrangler.jsonc` is gitignored (local/deploy secrets); keep `wrangler.example.jsonc` in sync for non-secret structure.
