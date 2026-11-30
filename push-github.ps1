param(
  [Parameter(Position = 0)]
  [string]$RepoUrl
)

$ErrorActionPreference = "Stop"
Set-Location $PSScriptRoot

if (-not $RepoUrl) {
  $RepoUrl = Read-Host "URL repo GitHub (contoh: https://github.com/username/nama-repo.git)"
}
if (-not $RepoUrl) {
  Write-Error "URL repo kosong. Batalkan."
}

if (-not (git config user.name) -or -not (git config user.email)) {
  Write-Error "Git identity belum diset. Jalankan: git config --global user.name `"Nama`" dan git config --global user.email `"email`""
}

if (-not (Test-Path .git)) {
  Write-Host "Init repo git..."
  git init
}

Write-Host "Menambahkan file (menghormati .gitignore)..."
git add .

$staged = git diff --cached --name-only
if (-not $staged) {
  Write-Host "Tidak ada perubahan untuk di-commit."
} else {
  git commit -m "Update Si Lidya 2.0"
}

git branch -M main

$remotes = git remote
if ($remotes -contains "origin") {
  git remote set-url origin $RepoUrl
} else {
  git remote add origin $RepoUrl
}

Write-Host "Push ke: $RepoUrl"
git push -u origin main
