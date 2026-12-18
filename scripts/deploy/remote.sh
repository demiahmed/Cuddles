#!/bin/bash
# Server-side half of scripts/deploy-safe.sh. Runs ON the production server.
#
# Modes:
#   verify                 read-only smoke checks + data integrity of the live stack
#   rehearse <id>          snapshot + build in staging + test the release against a COPY of
#                          the prod database. Changes nothing that is live.
#   deploy <id>            rehearse, then cut over with automatic rollback
#   rollback <backup-dir>  put the previous release back (also usable by hand)
#
# Hard rules (prod data safety):
#   * never touches instance/, .env or ui/.env.local
#   * never deletes anything in the live folder except files THIS release added (rollback only)
#   * the database is never restored automatically; migrations are additive
set -u

MODE=${1:?mode required}
ARG=${2:-manual}
APP=${CUDDLES_APP_DIR:-$HOME/Apps/cuddles-new}
BK=$HOME/Apps/cuddles-backups
STG=$HOME/Apps/cuddles-staging
WORK=/tmp/cuddles-deploy/$ARG

say() { echo "[$(date +%T)] $*"; }
die() { say "ERROR: $*"; say "RESULT: FAILED_NO_CHANGE"; exit 2; }

# ----------------------------------------------------------------- checks ----
# Every check is a plain function that prints one line and returns 0/1, so the
# same code runs in `verify`, in the rehearsal and after the real cutover.

# HTTP status of a path inside a container, using node (the UI image has no curl,
# and busybox wget lacks --server-response). Prints 0 if unreachable.
ui_code() {
  docker exec "${2:-cuddles_ui}" node -e 'require("http").get("http://localhost:3000"+process.argv[1],r=>{console.log(r.statusCode);process.exit(0)}).on("error",()=>{console.log(0);process.exit(0)})' "$1" 2>/dev/null | tail -1
}
api_code() {
  docker exec "${2:-cuddles_api}" curl -s -o /dev/null -w '%{http_code}' -m 15 "localhost:8500$1" 2>/dev/null
}

expect_200() { # label code
  if [ "$2" = "200" ]; then say "  ok    $1 -> 200"; return 0; fi
  say "  FAIL  $1 -> ${2:-none}"; return 1
}

smoke_api() { # container
  local c=${1:-cuddles_api} bad=0 p
  for p in /health /api/entries /api/stats/periods /api/stats/sex /api/wellness /api/pregnancy; do
    expect_200 "api $p" "$(api_code "$p" "$c")" || bad=1
  done
  return $bad
}

smoke_ui() { # container, retries
  local c=${1:-cuddles_ui} tries=${2:-18} bad=0 code p
  for _ in $(seq 1 "$tries"); do code=$(ui_code / "$c"); [ "$code" = 200 ] && break; sleep 5; done
  expect_200 "ui /" "$code" || bad=1
  for p in /manifest.json /sw.js; do expect_200 "ui $p" "$(ui_code "$p" "$c")" || bad=1; done
  return $bad
}

# Data check: integrity ok and no table has fewer rows than in the snapshot.
data_check() { # rowcounts-file
  python3 - "$1" "$APP/instance/menses.db" <<'PY'
import sqlite3, sys
counts, db = sys.argv[1], sys.argv[2]
c = sqlite3.connect("file:%s?mode=ro" % db, uri=True)
ok = c.execute("pragma integrity_check").fetchone()[0] == "ok"
print("  integrity:", "ok" if ok else "FAILED")
for line in (open(counts) if counts else []):
    if not line.strip():
        continue
    t, n = line.split()
    now = c.execute("select count(*) from %s" % t).fetchone()[0]
    good = now >= int(n) or t == "subscription"  # subscriptions legitimately come and go
    ok = ok and good
    print("  %s: before=%s now=%s %s" % (t, n, now, "OK" if good else "LOST ROWS"))
sys.exit(0 if ok else 1)
PY
}

wait_healthy() { # container, tries
  local h=none
  for _ in $(seq 1 "${2:-36}"); do
    h=$(docker inspect -f '{{.State.Health.Status}}' "$1" 2>/dev/null); [ "$h" = healthy ] && break; sleep 5
  done
  [ "$h" = healthy ]
}

# --------------------------------------------------------------- snapshot ----
snapshot() { # sets B
  local ts; ts=$(date +%Y%m%d_%H%M%S)
  B=$BK/predeploy-$ARG-$ts; TAG=pre-$ts
  mkdir -p "$B" || die "cannot create $B"
  python3 - "$B" "$APP/instance/menses.db" <<'PY' || die "database snapshot failed"
import sqlite3, sys
B, db = sys.argv[1], sys.argv[2]
s = sqlite3.connect("file:%s?mode=ro" % db, uri=True)
d = sqlite3.connect(B + "/menses.db")
s.backup(d)
tabs = [r[0] for r in s.execute("select name from sqlite_master where type='table' order by 1")]
print("  integrity live/snapshot:", s.execute("pragma integrity_check").fetchone()[0], "/", d.execute("pragma integrity_check").fetchone()[0])
ok, lines = True, []
for t in tabs:
    a = s.execute("select count(*) from %s" % t).fetchone()[0]
    b = d.execute("select count(*) from %s" % t).fetchone()[0]
    print("  %s: live=%s snapshot=%s %s" % (t, a, b, "OK" if a == b else "MISMATCH"))
    ok = ok and a == b
    lines.append("%s %s" % (t, a))
open(B + "/rowcounts.txt", "w").write("\n".join(lines) + "\n")
sys.exit(0 if ok else 1)
PY
  cp -a "$APP/instance" "$B/instance-copy" || die "instance copy failed"
  cp -a "$APP/.env" "$B/dotenv"; cp -a "$APP/ui/.env.local" "$B/ui.env.local" 2>/dev/null
  ( cd "$APP" && tar czf "$B/code-before.tar.gz" --exclude=node_modules --exclude=.next --exclude=instance --exclude=__pycache__ app ui scripts docker-compose.yml .env.example ) || die "code tarball failed"
  tar tzf "$B/code-before.tar.gz" | sort > "$B/code-before.list"
  docker tag cuddles-new-api:latest "cuddles-new-api:$TAG" && docker tag cuddles-new-ui:latest "cuddles-new-ui:$TAG" || die "image tagging failed"
  cp "$0" "$B/remote.sh"
  printf 'TAG=%s\nB=%s\n' "$TAG" "$B" > "$B/meta.env"
  printf '#!/bin/bash\nexec bash "%s/remote.sh" rollback "%s"\n' "$B" "$B" > "$B/rollback.sh"; chmod +x "$B/rollback.sh"
  echo "$B" > "$BK/LATEST_PREDEPLOY"
  say "snapshot ready: $B  (rollback by hand: $B/rollback.sh)"
}

# --------------------------------------------------------------- rehearse ----
rehearse() {
  local T c_api=cuddles-stage-api-test c_ui=cuddles-stage-ui-test bad=0
  [ -f "$WORK/release.tar.gz" ] || die "release archive missing in $WORK"
  [ "$(docker inspect -f '{{.State.Health.Status}}' cuddles_api 2>/dev/null)" = healthy ] || die "live api is not healthy; not deploying onto a sick stack"
  local free; free=$(df --output=avail -BG "$HOME" | tail -1 | tr -dc 0-9)
  [ "${free:-0}" -ge 3 ] || die "less than 3 GB free"

  say "== snapshot"; snapshot

  say "== stage + build (live stack untouched)"
  case "$STG" in "$HOME"/Apps/cuddles-staging) rm -rf "$STG";; *) die "bad staging path";; esac
  mkdir -p "$STG" && tar xzf "$WORK/release.tar.gz" -C "$STG" || die "extract to staging failed"
  cp "$APP/.env" "$STG/.env"; cp "$APP/ui/.env.local" "$STG/ui/.env.local" 2>/dev/null
  ( cd "$STG" && docker compose -p cuddles-stage build > "$WORK/stage-build.log" 2>&1 ) || { tail -20 "$WORK/stage-build.log"; die "staging build failed"; }

  say "== rehearse on a COPY of the prod database (push subscriptions stripped)"
  T=$(mktemp -d /tmp/cuddles-rehearse.XXXXXX); chmod 777 "$T"
  cp "$B/menses.db" "$T/menses.db"; chmod 666 "$T/menses.db"
  python3 -c "import sqlite3,sys; c=sqlite3.connect(sys.argv[1]); c.execute('delete from subscription'); c.commit()" "$T/menses.db"
  cleanup() { docker rm -f "$c_api" "$c_ui" >/dev/null 2>&1; rm -rf "$T"; }
  docker rm -f "$c_api" "$c_ui" >/dev/null 2>&1
  # NOTE: the API loads its `app` package from the bind-mounted ./app, exactly like prod
  docker run -d --name "$c_api" --env-file "$STG/.env" -e FLASK_ENV=production \
    -v "$T:/app/instance" -v "$STG/app:/app/app" cuddles-stage-api >/dev/null || { cleanup; die "could not start test api"; }
  for _ in $(seq 1 12); do [ "$(api_code /health "$c_api")" = 200 ] && break; sleep 5; done
  docker exec "$c_api" python -m app.migrations.run --dry-run | tail -3
  docker exec "$c_api" python -m app.migrations.run | tail -2 || bad=1
  docker exec "$c_api" python -m app.migrations.run | tail -1
  smoke_api "$c_api" || bad=1
  cp "$B/rowcounts.txt" "$T/rowcounts.txt"
  python3 - "$T/menses.db" "$B/rowcounts.txt" <<'PY' || bad=1
import sqlite3, sys
c = sqlite3.connect(sys.argv[1]); ok = c.execute("pragma integrity_check").fetchone()[0] == "ok"
print("  copy integrity:", "ok" if ok else "FAILED")
for line in open(sys.argv[2]):
    if not line.strip(): continue
    t, n = line.split()
    if t == "subscription": continue  # stripped on purpose
    now = c.execute("select count(*) from %s" % t).fetchone()[0]
    ok = ok and now >= int(n); print("  %s: before=%s after-migration=%s %s" % (t, n, now, "OK" if now >= int(n) else "LOST ROWS"))
sys.exit(0 if ok else 1)
PY
  docker run -d --name "$c_ui" --memory 256m --cpus 0.25 -e NODE_ENV=production cuddles-stage-ui >/dev/null || bad=1
  smoke_ui "$c_ui" 12 || bad=1
  cleanup
  [ $bad = 0 ] || { say "rehearsal FAILED - nothing live was touched"; say "RESULT: REHEARSAL_FAILED_NO_CHANGE"; exit 2; }
  say "rehearsal passed"
}

# --------------------------------------------------------------- rollback ----
do_rollback() { # backup-dir
  local dir=$1
  [ -f "$dir/meta.env" ] || die "no meta.env in $dir"
  # shellcheck disable=SC1090
  . "$dir/meta.env"
  say "== ROLLBACK to $dir"
  tar xzf "$dir/code-before.tar.gz" -C "$APP" --exclude=scripts
  if [ -f "$dir/release.list" ]; then
    grep -vE '/$' "$dir/release.list" | sort > /tmp/rb.rel
    grep -vE '/$' "$dir/code-before.list" | sort > /tmp/rb.old
    # only files the release ADDED under app/ or ui/ (never instance/.env/scripts)
    comm -23 /tmp/rb.rel /tmp/rb.old | grep -E '^(app|ui)/' | while read -r f; do rm -f "${APP:?}/$f"; done
  fi
  docker tag "cuddles-new-api:$TAG" cuddles-new-api:latest
  docker tag "cuddles-new-ui:$TAG" cuddles-new-ui:latest
  ( cd "$APP" && docker compose up -d --no-deps --force-recreate api ui )
  wait_healthy cuddles_api 36
  say "after rollback: api=$(docker inspect -f '{{.State.Health.Status}}' cuddles_api) ui=$(docker inspect -f '{{.State.Status}}' cuddles_ui)"
  say "database untouched (migrations only add tables). Snapshot: $dir/menses.db"
}

# ---------------------------------------------------------------- cutover ----
cutover() {
  local fail=0
  cp "$WORK/release.list" "$B/release.list"
  cd "$APP" || die "no app dir"
  say "== extract release (adds/overwrites files only; scripts/ excluded)"
  tar xzf "$WORK/release.tar.gz" -C "$APP" --exclude=scripts || { do_rollback "$B"; say "RESULT: ROLLED_BACK"; exit 1; }
  [ -f instance/menses.db ] && [ -f .env ] || { do_rollback "$B"; say "RESULT: ROLLED_BACK"; exit 1; }

  say "== build live images (cached from rehearsal)"
  docker compose build api ui > "$WORK/live-build.log" 2>&1 || { tail -15 "$WORK/live-build.log"; do_rollback "$B"; say "RESULT: ROLLED_BACK"; exit 1; }

  say "== migrate (takes its own backup first)"
  docker compose run --rm --no-deps api python -m app.migrations.run || { do_rollback "$B"; say "RESULT: ROLLED_BACK"; exit 1; }

  say "== swap api + ui"
  docker compose up -d --no-deps api ui || { do_rollback "$B"; say "RESULT: ROLLED_BACK"; exit 1; }
  wait_healthy cuddles_api 36 || { docker logs --tail 30 cuddles_api; do_rollback "$B"; say "RESULT: ROLLED_BACK"; exit 1; }

  say "== smoke checks (read-only)"
  smoke_api cuddles_api || fail=1
  smoke_ui cuddles_ui 18 || fail=1
  if [ $fail != 0 ]; then
    say "-- diagnostics: ui state: $(docker inspect -f 'state={{.State.Status}} oom={{.State.OOMKilled}} exit={{.State.ExitCode}}' cuddles_ui)"
    docker logs --tail 25 cuddles_ui 2>&1 | cut -c1-200
    do_rollback "$B"; say "RESULT: ROLLED_BACK"; exit 1
  fi

  say "== data verification"
  if ! data_check "$B/rowcounts.txt"; then
    say "DATA CHECK FAILED. Stack left as-is for a human decision. Snapshot: $B/menses.db  Rollback code: $B/rollback.sh"
    say "RESULT: DATA_CHECK_FAILED"; exit 3
  fi
  echo "$ARG $(date -Is)" > "$APP/.release"
  say "RESULT: SUCCESS"
}

# ------------------------------------------------------------------- main ----
case "$MODE" in
  verify)
    say "== verify live stack (read-only)"; bad=0
    smoke_api cuddles_api || bad=1
    smoke_ui cuddles_ui 3 || bad=1
    data_check "" || bad=1   # integrity only: row counts legitimately change as the app is used
    [ -f "$APP/.release" ] && say "deployed release: $(cat "$APP/.release")"
    [ $bad = 0 ] && say "RESULT: SUCCESS" || { say "RESULT: VERIFY_FAILED"; exit 1; }
    ;;
  rehearse)
    mkdir -p "$WORK"; rehearse; say "RESULT: REHEARSAL_PASSED"
    ;;
  deploy)
    mkdir -p "$WORK"
    mkdir "/tmp/cuddles-deploy.lock" 2>/dev/null || die "another deploy is running (remove /tmp/cuddles-deploy.lock if stale)"
    trap 'rmdir /tmp/cuddles-deploy.lock 2>/dev/null' EXIT
    rehearse
    cutover
    ;;
  rollback)
    do_rollback "$ARG"; say "RESULT: ROLLED_BACK"
    ;;
  *) echo "unknown mode $MODE"; exit 2 ;;
esac
