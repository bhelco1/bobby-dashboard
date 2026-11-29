#!/bin/bash
# deploy.sh — Test, build report, sync to Apache
# Usage: ./deploy.sh   (from a clean main that matches origin/main; changes reach main by PR)

SERVER="pi@192.168.1.190"
REMOTE_PATH="/var/www/html/"
LOCAL_PATH="$(cd "$(dirname "$0")" && pwd)/"

# ── Deploy only what is on GitHub's main ─────────────────────
if [ -n "$(git -C "$LOCAL_PATH" status --porcelain)" ]; then
  echo "❌ Working tree has uncommitted changes — deploy aborted."
  echo "   Land them on main through a PR (or stash them), then deploy."
  git -C "$LOCAL_PATH" status --short
  exit 1
fi
BRANCH="$(git -C "$LOCAL_PATH" rev-parse --abbrev-ref HEAD)"
if [ "$BRANCH" != "main" ]; then
  echo "❌ On branch '$BRANCH', not main — deploy aborted."
  exit 1
fi
if ! git -C "$LOCAL_PATH" fetch --quiet origin main; then
  echo "❌ Could not fetch origin/main — deploy aborted."
  exit 1
fi
if [ "$(git -C "$LOCAL_PATH" rev-parse main)" != "$(git -C "$LOCAL_PATH" rev-parse origin/main)" ]; then
  echo "❌ Local main ($(git -C "$LOCAL_PATH" rev-parse --short main)) differs from origin/main ($(git -C "$LOCAL_PATH" rev-parse --short origin/main)) — deploy aborted."
  echo "   Run 'git pull --ff-only' (or push your work through a PR), then deploy."
  exit 1
fi

# ── Generate a shared timestamp for this run ─────────────────
export TEST_TIMESTAMP=$(date '+%Y-%m-%d_%H-%M-%S')
echo "🕐 Run timestamp: $TEST_TIMESTAMP"
echo ""

# ── Clear port 3000 so Playwright owns a fresh server ────────
echo "🔧 Clearing port 3000..."
lsof -ti:3000 | xargs kill -9 2>/dev/null || true
sleep 1

# ── Run Playwright tests ─────────────────────────────────────
echo "🧪 Running tests..."
node --no-deprecation ./node_modules/.bin/playwright test 2>&1
TEST_EXIT=$?

# ── Parse results and update manifest (even on failure) ──────
if [ -f "playwright-results/$TEST_TIMESTAMP/results.json" ]; then
  echo ""
  echo "📊 Parsing results..."
  TEST_SOURCE=deploy node scripts/parse-results.js "$TEST_TIMESTAMP"
else
  echo "⚠️  No results file found — skipping report"
fi

# ── Abort deploy if tests failed ─────────────────────────────
if [ $TEST_EXIT -ne 0 ]; then
  echo ""
  echo "❌ Tests failed — deploy aborted."
  echo "   Run 'npm test' to see full details."
  exit 1
fi
echo "✅ All tests passed"
echo ""

# ── Merge manifest with Pi's current runs ────────────────────
echo "📥 Merging manifest with Pi's current runs..."
scp -q "$SERVER:${REMOTE_PATH}test-results/bobby-dashboard/manifest.json" /tmp/pi-manifest.json 2>/dev/null
if [ -f /tmp/pi-manifest.json ]; then
  node -e "
    const fs = require('fs');
    const mac = JSON.parse(fs.readFileSync('test-results/bobby-dashboard/manifest.json', 'utf8'));
    const pi  = JSON.parse(fs.readFileSync('/tmp/pi-manifest.json', 'utf8'));
    const seen = new Set();
    const merged = [...mac, ...pi]
      .filter(e => { if (seen.has(e.timestamp)) return false; seen.add(e.timestamp); return true; })
      .sort((a, b) => b.timestamp.localeCompare(a.timestamp))
      .slice(0, 100);
    fs.writeFileSync('test-results/bobby-dashboard/manifest.json', JSON.stringify(merged, null, 2));
    console.log('Merged: ' + merged.length + ' runs (' + mac.length + ' mac + ' + pi.length + ' pi, deduped)');
  "
  rm -f /tmp/pi-manifest.json
else
  echo "ℹ️  No Pi manifest found — using Mac manifest only"
fi

# ── Sync project to Pi ───────────────────────────────────────
echo "🚀 Deploying to $SERVER$REMOTE_PATH..."

rsync -avz --delete \
  --exclude='.git' \
  --exclude='.DS_Store' \
  --exclude='*.sh' \
  --exclude='README.md' \
  --exclude='node_modules' \
  --exclude='playwright-results' \
  --exclude='test-results' \
  --exclude='test-reports' \
  --exclude='project-status/status.json' \
  "$LOCAL_PATH" "$SERVER:$REMOTE_PATH"

# Sync test-results additively so Pi cron runs are never deleted
rsync -avz test-results/ "$SERVER:${REMOTE_PATH}test-results/"

if [ $? -eq 0 ]; then
  echo "✅ Deploy complete — $(date '+%H:%M:%S')"
else
  echo "❌ Deploy failed. Check SSH access to $SERVER"
  exit 1
fi

# Sync scripts to Pi project directory so Pi nightly always uses current code.
# deploy.sh excludes *.sh from the main rsync (targets /var/www/html/) but the
# Pi cron runs from /home/pi/Projects/bobby-dashboard/ and only gets updates
# via git pull, which often fails in cron due to missing SSH agent. This rsync
# bypasses that dependency.
echo "📜 Syncing scripts to Pi project..."
rsync -avz scripts/ "$SERVER:/home/pi/Projects/bobby-dashboard/scripts/"
echo "✅ Scripts synced"

# ── Refresh the Projects page data ───────────────────────────
echo "📋 Syncing project status..."
bash scripts/sync-status.sh

# ── Fix Apache permissions on Pi ─────────────────────────────
echo "🔒 Fixing permissions on Pi..."
ssh -t "$SERVER" "sudo chown -R pi:www-data /var/www/html/ && sudo chmod -R 755 /var/www/html/"
echo "✅ Permissions fixed"
