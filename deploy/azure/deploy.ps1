# Builds the working tree (`pnpm release`), uploads it as one archive to the `app` share, then creates or updates the
# container app on it: a new revision (RELEASE) unpacks the archive at start, runs initdb, then the server. No image
# to build: the public node:24-slim. The JWT secret is generated on the first deploy and kept afterwards.
. (Join-Path $PSScriptRoot 'config.ps1')

Push-Location $RepoRoot
try { pnpm release } finally { Pop-Location }

$release = 'release-' + (Get-Date -Format 'yyyyMMdd-HHmmss')
$archive = Join-Path ([IO.Path]::GetTempPath()) "$release.tgz"
# Git's GNU tar: Windows' bsdtar crashes on a non-ASCII file name (a fixture of @fastify/send). --force-local: `C:` is
# not a remote host. Its gzip is beside it.
$gitUsrBin = Join-Path (Split-Path (Split-Path (Get-Command git).Source)) 'usr\bin'
$env:PATH = "$gitUsrBin;$env:PATH"
& (Join-Path $gitUsrBin 'tar.exe') --force-local -czf $archive -C (Join-Path $RepoRoot 'release') server web
$key = Get-StorageKey
az storage file upload --account-name $Storage --account-key $key -s app --source $archive -o none
Remove-Item $archive

$exists = (az containerapp list -g $Rg --query "[?name=='$App'] | length(@)" -o tsv) -eq '1'
$jwtSecret = if ($exists) {
  az containerapp secret show -g $Rg -n $App --secret-name jwt-secret --query value -o tsv
} else {
  -join ((1..32) | ForEach-Object { '{0:x2}' -f (Get-Random -Maximum 256) })
}
$environmentId = az containerapp env show -g $Rg -n $Environment --query id -o tsv

$spec = [ordered]@{
  location   = $Location
  properties = [ordered]@{
    managedEnvironmentId = $environmentId
    configuration        = [ordered]@{
      activeRevisionsMode = 'Single'
      ingress             = [ordered]@{ external = $true; targetPort = 5050; transport = 'auto'; allowInsecure = $false }
      secrets             = @(
        @{ name = 'mongo-url'; value = (Get-MongoUrl) },
        @{ name = 'jwt-secret'; value = $jwtSecret }
      )
    }
    template             = [ordered]@{
      containers = @(
        [ordered]@{
          name         = 'app'
          image        = 'docker.io/library/node:24-slim'
          command      = @('sh', '-c')
          args         = @('mkdir -p /app && tar -xzf "/mnt/app/$RELEASE.tgz" -C /app && cd /app/server && node dist/initdb.js && exec node dist/main.js')
          resources    = @{ cpu = 0.5; memory = '1Gi' }
          env          = @(
            @{ name = 'RELEASE'; value = $release },
            @{ name = 'PORT'; value = '5050' },
            @{ name = 'MONGO_URL'; secretRef = 'mongo-url' },
            @{ name = 'MONGO_DB'; value = $MongoDb },
            @{ name = 'JWT_SECRET'; secretRef = 'jwt-secret' },
            @{ name = 'SESSION_HOURS'; value = '24' },
            @{ name = 'RECHECK_MINUTES'; value = '5' },
            # TLS ends at the Container Apps ingress (Envoy): one proxy.
            @{ name = 'HTTPS_ONLY'; value = 'true' },
            @{ name = 'TRUST_PROXY'; value = '1' },
            @{ name = 'SIGN_IN_RATE_LIMIT'; value = '10' },
            @{ name = 'UPLOAD_ROOT'; value = '/data/public' },
            @{ name = 'STATIC_DIR'; value = '../web' },
            @{ name = 'MAX_UPLOAD_MB'; value = '25' },
            @{ name = 'LOG_LEVEL'; value = 'info' }
          )
          volumeMounts = @(
            @{ volumeName = 'app'; mountPath = '/mnt/app' },
            @{ volumeName = 'uploads'; mountPath = '/data/public' }
          )
        }
      )
      scale      = @{ minReplicas = 0; maxReplicas = 1 }
      volumes    = @(
        @{ name = 'app'; storageType = 'AzureFile'; storageName = 'app' },
        @{ name = 'uploads'; storageType = 'AzureFile'; storageName = 'uploads' }
      )
    }
  }
}
# JSON is YAML: az reads it as the --yaml spec.
$specFile = Join-Path ([IO.Path]::GetTempPath()) 'keeptrack-app.yaml'
$spec | ConvertTo-Json -Depth 10 | Set-Content $specFile
try {
  if ($exists) { az containerapp update -g $Rg -n $App --yaml $specFile -o none }
  else { az containerapp create -g $Rg -n $App --yaml $specFile -o none }
} finally { Remove-Item $specFile }

# Older archives: the running revision uses the new one only.
az storage file list --account-name $Storage --account-key $key -s app --query "[?name!='$release.tgz'].name" -o tsv |
  ForEach-Object { az storage file delete --account-name $Storage --account-key $key -s app -p $_ -o none }

$fqdn = az containerapp show -g $Rg -n $App --query properties.configuration.ingress.fqdn -o tsv
Write-Host "deployed ${release}: https://$fqdn"
