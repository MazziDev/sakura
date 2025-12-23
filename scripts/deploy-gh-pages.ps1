$ErrorActionPreference = 'Stop'

# Deploy Vite build output to GitHub Pages using "Deploy from a branch".
# This script:
# 1) Builds to dist/
# 2) Uses a git worktree for gh-pages
# 3) Copies dist/* into the gh-pages worktree root
# 4) Commits and pushes

function Assert-Command($name) {
  $cmd = Get-Command $name -ErrorAction SilentlyContinue
  if (-not $cmd) { throw "Required command not found: $name" }
}

Assert-Command git
Assert-Command npm

Push-Location (Split-Path -Parent $PSCommandPath)
Pop-Location

$repoRoot = (git rev-parse --show-toplevel)
Push-Location $repoRoot

Write-Host "Building..." -ForegroundColor Cyan
npm run build

$worktreeDir = Join-Path $repoRoot '.worktrees\gh-pages'

Write-Host "Preparing gh-pages worktree..." -ForegroundColor Cyan
if (Test-Path $worktreeDir) {
  # Ensure it's clean-ish
  try { git -C $worktreeDir reset --hard | Out-Null } catch {}
} else {
  New-Item -ItemType Directory -Force -Path $worktreeDir | Out-Null
}

# Create or update local gh-pages branch
$hasRemote = $false
try {
  git ls-remote --exit-code --heads origin gh-pages | Out-Null
  $hasRemote = $true
} catch { $hasRemote = $false }

if ($hasRemote) {
  # Track remote branch
  git fetch origin gh-pages | Out-Null
  # Recreate worktree pointing to gh-pages
  try { git worktree remove --force $worktreeDir | Out-Null } catch {}
  git worktree add -B gh-pages $worktreeDir origin/gh-pages | Out-Null
} else {
  # New gh-pages branch
  try { git worktree remove --force $worktreeDir | Out-Null } catch {}
  git worktree add -B gh-pages $worktreeDir | Out-Null
}

Write-Host "Copying dist -> gh-pages..." -ForegroundColor Cyan

# Remove everything in worktree except .git
Get-ChildItem -Force $worktreeDir | Where-Object { $_.Name -ne '.git' } | Remove-Item -Recurse -Force

Copy-Item -Path (Join-Path $repoRoot 'dist\*') -Destination $worktreeDir -Recurse -Force

# Add .nojekyll to avoid Jekyll processing
$noJekyll = Join-Path $worktreeDir '.nojekyll'
New-Item -ItemType File -Force -Path $noJekyll | Out-Null

Push-Location $worktreeDir

git add -A

$status = git status --porcelain
if (-not $status) {
  Write-Host "No changes to deploy." -ForegroundColor Yellow
  Pop-Location
  Pop-Location
  exit 0
}

$msg = "Deploy $(Get-Date -Format 'yyyy-MM-dd HH:mm')"
git commit -m $msg | Out-Null
git push -u origin gh-pages

Pop-Location
Pop-Location

Write-Host "Done. Configure GitHub Pages to use branch 'gh-pages' and folder '/'." -ForegroundColor Green
