# Shared settings of the Azure test deployment (dot-sourced by the other scripts): Azure Container Apps (consumption,
# scaled to zero), MongoDB Atlas M0, Azure Files. The personal Azure CLI profile is kept apart from the work one:
# `AZURE_CONFIG_DIR="$HOME/.azure-perso" az login --tenant <Tenant>` once.
$ErrorActionPreference = 'Stop'
$PSNativeCommandUseErrorActionPreference = $true

$env:AZURE_CONFIG_DIR = Join-Path $HOME '.azure-perso'
$Tenant = 'ff48fcab-b881-434d-81f4-8caecbea64e7'
$Subscription = 'c1f42a11-1b23-42c4-b19f-a37528d09d7a'

$Rg = 'rg-keeptrack'
$Location = 'canadacentral'
$Environment = 'cae-keeptrack'
$App = 'keeptrack'
# Globally unique. Shares: `app` (release archives, read at start), `uploads` (UPLOAD_ROOT).
$Storage = 'stkeeptrackeacgw'

$RepoRoot = Resolve-Path (Join-Path $PSScriptRoot '..\..')
# The Atlas connection string (mongodb+srv://user:password@…), git-ignored: never in a script or the chat.
$MongoUrlFile = Join-Path $PSScriptRoot 'mongo-url.local'
$MongoDb = 'keeptrack'

az account set --subscription $Subscription

function Get-MongoUrl {
  if (-not (Test-Path $MongoUrlFile)) { throw "missing $MongoUrlFile (the Atlas connection string)" }
  (Get-Content $MongoUrlFile -Raw).Trim()
}

function Get-StorageKey { az storage account keys list -g $Rg -n $Storage --query '[0].value' -o tsv }
