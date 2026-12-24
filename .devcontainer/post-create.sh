#!/usr/bin/env bash
# postCreateCommand (devcontainer.json): fixes ownership of the mounted volumes and links the
# Claude Code, GitHub CLI, Cline and Kilo state into them.
set -euo pipefail

echo "=== Claude code persistence setup starting ==="
sudo chown -R vscode:vscode ~/.claude
# The claude-code feature installs the npm package as root at build time; hand it to vscode so
# `claude update` and auto-updates can replace it without sudo.
sudo chown -R vscode:nvm "$(npm root -g)/@anthropic-ai" || true
echo "=== Claude code persistence setup completed ==="

# GitHub CLI: the login (hosts.yml) lives in the gh-config volume, mounted root-owned
echo "=== GitHub CLI persistence setup ==="
sudo chown -R vscode:vscode /home/vscode/.config/gh || true

echo "=== Cline persistence setup starting ==="

# Fix ownership on mounted volumes (Docker volumes are usually root:root)
sudo chown -R vscode:vscode /home/vscode/.cline || true
sudo chown -R vscode:vscode /home/vscode/.cline-history || true

# Ensure all needed subdirectories exist in the persistent volume
mkdir -p /home/vscode/.cline-history/{cache,checkpoints,settings,state,tasks}

# Ensure the target globalStorage directory exists. Newer Dev Containers versions make
# globalStorage a symlink into the /vscode-state volume, and `chown -R` does not follow it, so
# resolve the real path and fix ownership there.
sudo mkdir -p /home/vscode/.vscode-server/data/User/globalStorage
sudo chown -R vscode:vscode /home/vscode/.vscode-server/data || true
CLINE_STORAGE="$(readlink -f /home/vscode/.vscode-server/data/User/globalStorage)/saoudrizwan.claude-dev"
sudo mkdir -p "$CLINE_STORAGE"
sudo chown -R vscode:vscode "$CLINE_STORAGE"

# Create symlinks so Cline writes/reads from the persistent volume
for d in cache checkpoints settings state tasks; do
  ln -sfn "/home/vscode/.cline-history/$d" "$CLINE_STORAGE/$d"
done
ls -l "$CLINE_STORAGE"

echo "Persisted directories:"
ls -ld /home/vscode/.cline-history/* 2>/dev/null || true

echo "=== Cline persistence setup completed ==="

# SSH keys
echo "=== SSH setup ==="
sudo chown -R vscode:vscode /home/vscode/.ssh || true

# Kilo persistence setup
echo "=== Kilo persistence setup ==="
sudo chown -R vscode:vscode /home/vscode/.config/kilo || true
sudo chown -R vscode:vscode /home/vscode/.local || true

# Ensure Kilo cache subdirectory exists
mkdir -p /home/vscode/.cache/kilo/bin

echo "Persisted Kilo directories:"
ls -ld /home/vscode/.config/kilo /home/vscode/.local/share/kilo /home/vscode/.cache/kilo 2>/dev/null || true
echo "=== Kilo persistence setup completed ==="
