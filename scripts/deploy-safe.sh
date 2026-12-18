#!/bin/bash
# One-command, safe production deploy for Cuddles.
#
#   scripts/deploy-safe.sh --verify            read-only health + data check of prod (safe any time)
#   scripts/deploy-safe.sh --rehearse          snapshot + build + test on a COPY of the prod DB; nothing live changes
#   scripts/deploy-safe.sh                     full deploy of origin/main with automatic rollback
#   scripts/deploy-safe.sh --ref <branch|sha>  deploy something other than main
#
# What it protects (see scripts/deploy/remote.sh): instance/, .env and ui/.env.local are never touched;
# the database is snapshotted first and never restored automatically; migrations are additive;
# anything that fails after the live swap rolls the old code and images back by itself.
#
# SSH: set CUDDLES_HOST (default 192.168.1.8). If ~/Desktop/pw.txt exists (override with
# CUDDLES_PW_FILE) it is used for the SSH password via SSH_ASKPASS; otherwise ssh prompts normally.
set -u

HOST=${CUDDLES_HOST:-192.168.1.8}
PWFILE=${CUDDLES_PW_FILE:-$HOME/Desktop/pw.txt}
REF=origin/main
MODE=deploy
QUICK=0

while [ $# -gt 0 ]; do
  case "$1" in
    --verify) MODE=verify;;
    --rehearse) MODE=rehearse;;
    --ref) REF=${2:?--ref needs a value}; shift;;
    --quick) QUICK=1;;   # skip local type-check/compile
    -h|--help) sed -n '2,15p' "$0"; exit 0;;
    *) echo "unknown option $1"; exit 2;;
  esac
  shift
done

ROOT=$(cd "$(dirname "$0")/.." && pwd)
HERE=$ROOT/scripts/deploy
cd "$ROOT" || exit 2
say() { echo "[deploy] $*"; }
die() { echo "[deploy] ERROR: $*" >&2; exit 2; }

# ---- ssh plumbing (password via SSH_ASKPASS, never on a command line)
TMPD=$(mktemp -d); trap 'rm -rf "$TMPD"' EXIT
SSHO=()
if [ -f "$PWFILE" ]; then
  printf '#!/bin/sh\ntr -d "\\r\\n" < "%s"\n' "$PWFILE" > "$TMPD/askpass.sh"; chmod +x "$TMPD/askpass.sh"
  export SSH_ASKPASS="$TMPD/askpass.sh" SSH_ASKPASS_REQUIRE=force DISPLAY=${DISPLAY:-x}
  # shellcheck disable=SC2054
  SSHO=(-o PreferredAuthentications=password,keyboard-interactive)
fi
SSHO+=(-o ConnectTimeout=10 -o ServerAliveInterval=15)
rssh() { ssh "${SSHO[@]}" "$HOST" "$@"; }
rscp() { scp -q "${SSHO[@]}" "$@"; }

rssh 'echo connected to $(hostname)' >/dev/null || die "cannot reach $HOST over ssh"

if [ "$MODE" = verify ]; then
  rscp "$HERE/remote.sh" "$HOST:/tmp/cuddles-remote.sh" && rssh 'bash /tmp/cuddles-remote.sh verify'
  exit $?
fi

# ---- local preflight: refuse to ship something broken or unpushed
[ -z "$(git status --porcelain --untracked-files=no)" ] || die "uncommitted changes to tracked files; commit or stash first"
git fetch -q origin || die "git fetch failed"
SHA=$(git rev-parse --verify -q "$REF^{commit}") || die "cannot resolve $REF"
git branch -r --contains "$SHA" | grep -q . || die "$REF ($SHA) is not pushed to origin; push it first so prod == a commit on GitHub"
ID=$(git rev-parse --short "$SHA")
say "release $ID ($REF)"

if [ $QUICK = 0 ]; then
  say "local checks: python compile + typescript"
  python -m compileall -q app >/dev/null || die "python compile failed"
  ( cd ui && npx tsc --noEmit -p . ) || die "typescript errors"
fi

git archive --format=tar.gz -o "$TMPD/release.tar.gz" "$SHA" || die "git archive failed"
tar tzf "$TMPD/release.tar.gz" | sort > "$TMPD/release.list"
if grep -nE '(^|/)(\.env|\.env\.local|menses\.db|[^/]*\.db|instance/.+)$' "$TMPD/release.list"; then die "release archive contains secrets or data files (listed above)"; fi

# ---- ship and run on the server (detached, so a dropped ssh can't interrupt a cutover)
W=/tmp/cuddles-deploy/$ID
rssh "rm -rf '$W'; mkdir -p '$W'" || die "cannot create $W on server"
rscp "$TMPD/release.tar.gz" "$TMPD/release.list" "$HERE/remote.sh" "$HOST:$W/" || die "upload failed"
rssh "cd '$W' && nohup bash remote.sh $MODE '$ID' > out.log 2>&1 < /dev/null & echo started" >/dev/null

seen=0
while :; do
  sleep 6
  chunk=$(rssh "tail -n +$((seen + 1)) '$W/out.log' 2>/dev/null" 2>/dev/null)
  if [ -n "$chunk" ]; then echo "$chunk"; seen=$((seen + $(echo "$chunk" | wc -l))); fi
  echo "$chunk" | grep -q 'RESULT: ' && break
  # the [r] trick stops pgrep from matching its own command line
  alive=$(rssh "pgrep -f '[r]emote.sh $MODE $ID' >/dev/null && echo y || echo n" 2>/dev/null)
  if [ "$alive" = n ]; then
    rssh "tail -n +$((seen + 1)) '$W/out.log' 2>/dev/null" 2>/dev/null
    break
  fi
done

RESULT=$(rssh "grep -h 'RESULT: ' '$W/out.log' | tail -1" 2>/dev/null)
case "$RESULT" in
  *SUCCESS*|*REHEARSAL_PASSED*) say "OK: $RESULT"; exit 0;;
  *ROLLED_BACK*) say "FAILED but prod was rolled back automatically and is serving the previous version. $RESULT"; exit 1;;
  *) say "NOT OK: $RESULT. Check with: scripts/deploy-safe.sh --verify"; exit 1;;
esac
