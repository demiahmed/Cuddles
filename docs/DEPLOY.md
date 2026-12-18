# Deploying Cuddles

One command, run from your PC (Git Bash) in the repo root. It deploys a commit that is already pushed to GitHub.

```bash
scripts/deploy-safe.sh --verify     # read-only health + integrity check of prod, safe any time
scripts/deploy-safe.sh --rehearse   # everything except the swap: snapshot, build, test on a COPY of the prod DB
scripts/deploy-safe.sh              # full deploy of origin/main, auto-rollback on failure
scripts/deploy-safe.sh --ref <branch|sha>   # deploy something other than main
```

SSH uses `CUDDLES_HOST` (default `192.168.1.8`). If `~/Desktop/pw.txt` exists (override with
`CUDDLES_PW_FILE`) it supplies the SSH password; otherwise ssh prompts as normal.

## What it does

1. **Local checks**: tracked files clean, the commit is pushed, Python compiles, TypeScript type-checks,
   the archive contains no `.env`/database files.
2. **Snapshot** on the server into `~/Apps/cuddles-backups/predeploy-<sha>-<time>/`: a consistent copy of
   `menses.db` (SQLite backup API, integrity + row counts verified), a copy of `instance/` and `.env`, the old
   code, and the running images re-tagged `pre-<time>`.
3. **Rehearsal**: builds the release in `~/Apps/cuddles-staging` and runs it against a copy of the prod
   database with push subscriptions stripped (so no real notifications), including the migration.
4. **Cutover**: copy the new files over the live folder (adds/overwrites only), run migrations (they take their
   own backup first), recreate only `api` and `ui`, then smoke-check the API and UI and verify the data.
5. **Automatic rollback** if anything after the swap fails: old code, old images, containers recreated.
   The database is never restored automatically (migrations only add tables); the snapshot is kept.

Never touched by a deploy: `instance/`, `.env`, `ui/.env.local`, `scripts/` on the server, the `backup` container.

## Rolling back by hand

Each deploy leaves a ready-made rollback:

```bash
ssh demi@192.168.1.8 "$(cat ~/Apps/cuddles-backups/LATEST_PREDEPLOY)/rollback.sh"
```

## How prod actually runs (why things behave the way they do)

- The API container takes its `app` Python package from the bind-mounted host folder `~/Apps/cuddles-new/app`;
  the image only supplies dependencies and `wsgi.py`. API code rollback means restoring those files.
- The UI is baked into its image, so UI rollback means re-tagging the previous image.
- `/api/*` is only reachable from the LAN/VPN (Caddy), but the site shell loads publicly.
- The server folder is not a git checkout; deploys ship a `git archive` of the commit.

## Lessons baked into the scripts

- The UI image has only busybox `wget` (no `--server-response`) and no `curl`; checks use `node` instead.
- Checks are shared functions used by `--verify`, the rehearsal and the cutover, so a check that works in one works in all.
- Rehearsal mounts `./app` exactly like prod; without it the API can't even import.
- Tailwind opacity modifiers (`bg-accent/40`) don't work with this theme's CSS-variable colours; use `color-mix`.
