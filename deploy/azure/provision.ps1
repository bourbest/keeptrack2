# Creates the test deployment's Azure resources once: storage account and its two shares, Container Apps environment
# (no Log Analytics: `az containerapp logs show` still streams). Then deploy.ps1 creates or updates the app.
. (Join-Path $PSScriptRoot 'config.ps1')

az group create -n $Rg -l $Location -o none
az storage account create -g $Rg -n $Storage -l $Location --sku Standard_LRS --kind StorageV2 --min-tls-version TLS1_2 `
  --allow-blob-public-access false -o none
$key = Get-StorageKey
foreach ($share in 'app', 'uploads') {
  az storage share create --account-name $Storage --account-key $key -n $share --quota 5 -o none
}

az containerapp env create -g $Rg -n $Environment -l $Location --logs-destination none -o none
foreach ($share in 'app', 'uploads') {
  az containerapp env storage set -g $Rg -n $Environment --storage-name $share --azure-file-account-name $Storage `
    --azure-file-account-key $key --azure-file-share-name $share --access-mode ReadWrite -o none
}
Write-Host 'provisioned: run deploy.ps1'
