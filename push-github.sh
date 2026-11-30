#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "$0")"

REPO_URL="${1:-}"
if [ -z "$REPO_URL" ]; then
  read -rp "URL repo GitHub (contoh: https://github.com/username/nama-repo.git): " REPO_URL
fi

if [ -z "$REPO_URL" ]; then
  echo "URL repo kosong. Batalkan." >&2
  exit 1
fi

if ! git config user.name >/dev/null 2>&1 || ! git config user.email >/dev/null 2>&1; then
  echo "Git identity belum diset. Jalankan dulu:" >&2
  echo "  git config --global user.name \"Nama Kamu\"" >&2
  echo "  git config --global user.email \"email@kamu.com\"" >&2
  exit 1
fi

if [ ! -d .git ]; then
  echo "Init repo git..."
  git init
fi

echo "Menambahkan file (menghormati .gitignore)..."
git add .

if git diff --cached --quiet; then
  echo "Tidak ada perubahan untuk di-commit."
else
  git commit -m "Update Si Lidya 2.0"
fi

git branch -M main

if git remote get-url origin >/dev/null 2>&1; then
  git remote set-url origin "$REPO_URL"
else
  git remote add origin "$REPO_URL"
fi

echo "Push ke: $REPO_URL"
git push -u origin main
