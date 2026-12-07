#!/usr/bin/env bash
# Jekyll setup: apt packages, bundle install and a first jekyll build.
#
# Kept on purpose for manual use (`.devcontainer/post-start.sh`, see .devcontainer/README.md).
# It is NOT wired as postStartCommand: running it there broke the container build (see the
# comment in devcontainer.json). No `set -e`: the build's exit code is checked explicitly below.

export MAKEFLAGS=-j1


echo "=== System setup starting ==="
sudo apt-get update || true
sudo apt-get install -y build-essential || true
echo "=== System setup completed ==="

echo "=== Bundle install starting ==="
bundle install
echo "=== Bundle install completed ==="

echo "=== Jekyll build starting ==="
bundle exec jekyll build
JEKYLL_EXIT=$?
echo "=== Jekyll build completed ==="

if [ $JEKYLL_EXIT -ne 0 ]; then
  echo "Jekyll build failed with exit code $JEKYLL_EXIT"
  exit $JEKYLL_EXIT
fi
