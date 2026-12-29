#!/bin/sh
# Firefox needs somewhere to play the sound. This is an output that nobody hears.
set -e

# The packages come from servers of Ubuntu, which are sometimes very slow. Each try has a
# limit, and the next one continues from what already arrived.
download() {
  timeout 60 sudo apt-get update \
    -o Dir::Etc::sourcelist=/etc/apt/sources.list.d/ubuntu.sources \
    -o Dir::Etc::sourceparts=- &&
    timeout 60 sudo apt-get install --yes --no-install-recommends --download-only pulseaudio
}
download || download || download

sudo apt-get install --yes --no-install-recommends pulseaudio
pulseaudio --start --exit-idle-time=-1
