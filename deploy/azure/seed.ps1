# Loads the fictitious seed into the Atlas database (server/scripts/seed-remote.ts): every account gets one random
# password, printed once. Refused on a database with accounts; -Force replaces its data. Atlas must accept this
# machine's IP (its network access list).
param([switch]$Force)
. (Join-Path $PSScriptRoot 'config.ps1')

$env:MONGO_URL = Get-MongoUrl
$env:MONGO_DB = $MongoDb
$arguments = @('--filter', '@keeptrack/server', 'exec', 'tsx', 'scripts/seed-remote.ts')
if ($Force) { $arguments += '--force' }
Push-Location $RepoRoot
try { pnpm @arguments } finally { Pop-Location }
