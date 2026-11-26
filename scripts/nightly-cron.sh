#!/usr/bin/env bash
export PATH="/home/tom/.nvm/versions/node/v22.22.0/bin:/usr/local/bin:/usr/bin:/bin:$PATH"
export CI=1

mkdir -p /home/tom/Repositories/testing/test-results
cd /home/tom/Repositories/testing || exit 1

echo "==================================================" >> /home/tom/Repositories/testing/test-results/nightly.log
echo "Starting Nightly Test Run at $(date -u)" >> /home/tom/Repositories/testing/test-results/nightly.log
echo "==================================================" >> /home/tom/Repositories/testing/test-results/nightly.log

node scripts/run-nightly-tests.mjs >> /home/tom/Repositories/testing/test-results/nightly.log 2>&1
EXIT_CODE=$?

# Copy summary to dashboard data for the live overview tile
cp -f /home/tom/Repositories/testing/test-results/latest-summary.json /home/tom/Repositories/dashboard/data/testing-results.json 2>/dev/null || true

echo "Finished Nightly Test Run at $(date -u) with exit code $EXIT_CODE" >> /home/tom/Repositories/testing/test-results/nightly.log
exit $EXIT_CODE
