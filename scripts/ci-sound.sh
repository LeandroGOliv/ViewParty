#!/bin/sh
# Firefox needs somewhere to play the sound. This is an output that nobody hears.
set -e

# A slow server of Ubuntu must not take the time of the tests. What already arrived is kept.
download() {
  timeout 60 sudo apt-get install --yes --download-only pulseaudio
}
download || { timeout 60 sudo apt-get update; download; }

sudo apt-get install --yes pulseaudio
pulseaudio --start --exit-idle-time=-1
