param(
    [Parameter(Mandatory, Position = 0)]
    [ValidateSet('Build', 'Start', 'Verify', 'Stop')]
    [string]$Action
)

$ErrorActionPreference = 'Stop'
$project = Split-Path -Parent $PSScriptRoot
$compose = @('--project-directory', $project, '-f', (Join-Path $project 'compose.yaml'))

switch ($Action) {
    'Build'  { docker compose @compose build }
    'Start'  { docker compose @compose up --build --detach --wait }
    'Verify' { docker compose @compose run --rm --build game npm run build }
    'Stop'   { docker compose @compose down }
}

if ($LASTEXITCODE -ne 0) {
    throw "Docker Compose $Action failed with exit code $LASTEXITCODE."
}
