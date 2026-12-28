#!/usr/bin/env bash
# Runs a Playwright install command, given as arguments, with 5 minutes a try and 3 tries: now and then apt stalls on
# the runner's mirror. Playwright runs apt through sudo, and that apt-get can outlive `timeout` and keep dpkg's lock,
# which fails every later try at once. So it's stopped before trying again.
set -u

busy() { pgrep -x 'apt-get|dpkg' >/dev/null; }

free_apt() {
	sudo pkill -TERM -x apt-get || true
	for _ in $(seq 30); do
		busy || break
		sleep 1
	done
	if busy; then
		sudo pkill -KILL -x 'apt-get|dpkg' || true
		sleep 1
	fi
	# Finish anything that was stopped halfway through unpacking.
	sudo dpkg --configure -a || true
}

for try in 1 2 3; do
	timeout -k 15 "${TRY_SECONDS:-300}" "$@" && exit 0
	echo "::warning::Playwright install try $try failed or stalled"
	if [ "$try" -lt 3 ]; then free_apt; fi
done
exit 1
