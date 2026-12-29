[CmdletBinding()]
param(
    [string]$Tag = ""
)

$ErrorActionPreference = "Stop"
Set-StrictMode -Version Latest

$repoRoot = (Resolve-Path (Join-Path $PSScriptRoot "../..")).Path
Push-Location $repoRoot

try {
    if (-not (Get-Command docker -ErrorAction SilentlyContinue)) {
        throw "Docker CLI is not available. Start Docker Desktop and try again."
    }

    $dockerOs = (& docker info --format '{{.OSType}}').Trim()
    if ($LASTEXITCODE -ne 0 -or $dockerOs -ne "linux") {
        throw "Docker Desktop must be running with the Linux container engine."
    }

    $dirty = & git status --porcelain
    if ($LASTEXITCODE -ne 0) {
        throw "Unable to inspect Git working tree."
    }
    if ($dirty) {
        throw "Git working tree is not clean. Commit or stash local changes before building a release."
    }

    $commit = (& git rev-parse --short=12 HEAD).Trim()
    if ([string]::IsNullOrWhiteSpace($Tag)) {
        $Tag = "release-$(Get-Date -Format 'yyyyMMdd-HHmmss')-$commit"
    }

    if ($Tag -notmatch '^[A-Za-z0-9._-]+$') {
        throw "Tag may contain only letters, numbers, dot, underscore and hyphen."
    }

    $turnstileSiteKey = $env:NEXT_PUBLIC_TURNSTILE_SITE_KEY

    if ([string]::IsNullOrWhiteSpace($turnstileSiteKey) -and (Test-Path ".env")) {
        $line = Get-Content ".env" |
            Where-Object { $_ -match '^\s*NEXT_PUBLIC_TURNSTILE_SITE_KEY\s*=' } |
            Select-Object -First 1

        if ($line) {
            $turnstileSiteKey = ($line -split '=', 2)[1].Trim()
            $turnstileSiteKey = $turnstileSiteKey.Trim([char]34).Trim([char]39)
        }
    }

    if ([string]::IsNullOrWhiteSpace($turnstileSiteKey)) {
        throw "NEXT_PUBLIC_TURNSTILE_SITE_KEY was not found. Set it in .env or in the PowerShell environment before building."
    }

    if ($env:BORJAK_SHARP_CPU_COMPAT_CONFIRMED -ne "1") {
        throw "Release build blocked: the production VPS lacks SSE4.1/SSE4.2. Sharp's native x64 binary needs SSE4.2 and its WASM SIMD fallback needs SSE4.1 in Node. Do not set BORJAK_SHARP_CPU_COMPAT_CONFIRMED=1 until a baseline-compatible native Sharp build or a VPS CPU feature upgrade has been tested on the actual server."
    }

    $image = "borjak:$Tag"

    Write-Host "Building $image for linux/amd64 ..."
    & docker build --platform linux/amd64 --target runner --tag $image --build-arg "NEXT_PUBLIC_SITE_URL=https://borjak.site" --build-arg "NEXT_PUBLIC_TURNSTILE_SITE_KEY=$turnstileSiteKey" .

    if ($LASTEXITCODE -ne 0) {
        throw "Docker image build failed."
    }

    $platform = (& docker image inspect $image --format '{{.Os}}/{{.Architecture}}').Trim()
    if ($LASTEXITCODE -ne 0 -or $platform -ne "linux/amd64") {
        throw "Unexpected image platform: $platform"
    }

    $releaseDir = Join-Path $repoRoot "release"
    New-Item -ItemType Directory -Force -Path $releaseDir | Out-Null

    $archive = Join-Path $releaseDir "$Tag.tar"
    Write-Host "Exporting image to $archive ..."
    & docker save --output $archive $image

    if ($LASTEXITCODE -ne 0) {
        throw "docker save failed."
    }

    $sha256 = (Get-FileHash -Algorithm SHA256 $archive).Hash.ToLowerInvariant()
    $manifest = [ordered]@{
        image = $image
        platform = $platform
        commit = $commit
        sha256 = $sha256
        archive = (Resolve-Path $archive).Path
        builtAtUtc = (Get-Date).ToUniversalTime().ToString("o")
    }

    $manifestPath = "$archive.json"
    $manifest | ConvertTo-Json -Depth 4 |
        Set-Content -Path $manifestPath -Encoding utf8

    Write-Host ""
    Write-Host "Release image: $image"
    Write-Host "Archive:       $archive"
    Write-Host "SHA256:        $sha256"
    Write-Host "Manifest:      $manifestPath"
    Write-Host ""
    Write-Host "Next: copy the .tar archive to the VPS, verify its SHA256 there, then run docker load."
}
finally {
    Pop-Location
}
