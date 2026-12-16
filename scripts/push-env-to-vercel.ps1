# Copies the VITE_* values from .env into the linked Vercel project (production).
# Run from the project root:  powershell -File scripts\push-env-to-vercel.ps1
# Values go straight from the file to Vercel; nothing is printed.

$envFile = Join-Path $PSScriptRoot "..\.env"
if (-not (Test-Path $envFile)) { Write-Error ".env not found"; exit 1 }

$count = 0
foreach ($line in Get-Content $envFile) {
  if ($line -match '^\s*(VITE_[A-Za-z0-9_]+)\s*=\s*(.*)$') {
    $name = $Matches[1]
    $value = $Matches[2].Trim().Trim('"').Trim("'")
    if (-not $value) { Write-Host "skipped $name (empty)"; continue }
    # --type config: these keys are meant to be bundled into the browser app (VITE_), so Vercel must be told they are public
    $value | npx vercel env add $name --environment production --type config --force | Out-Null
    if ($LASTEXITCODE -eq 0) { Write-Host "set $name"; $count++ } else { Write-Host "FAILED $name" }
  }
}
Write-Host "Done: $count variable(s) set. Redeploy for them to take effect."
