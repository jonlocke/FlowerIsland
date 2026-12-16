param(
    [Parameter(Mandatory, Position = 0)]
    [ValidateSet('Build', 'Start', 'Verify', 'Stop', 'AllowLan')]
    [string]$Action,

    [ValidateSet('0.0.0.0', '127.0.0.1')]
    [string]$BindAddress = '0.0.0.0'
)

$ErrorActionPreference = 'Stop'
$project = Split-Path -Parent $PSScriptRoot
$compose = @('--project-directory', $project, '-f', (Join-Path $project 'compose.yaml'))
$gamePort = if ($env:GAME_PORT) { [int]$env:GAME_PORT } else { 5176 }

switch ($Action) {
    'Build'  { docker compose @compose build }
    'Start'  {
        $oldBindAddress = $env:GAME_BIND_ADDRESS
        try {
            $env:GAME_BIND_ADDRESS = $BindAddress
            docker compose @compose up --build --detach --wait
        }
        finally {
            if ($null -eq $oldBindAddress) {
                Remove-Item Env:GAME_BIND_ADDRESS -ErrorAction SilentlyContinue
            }
            else {
                $env:GAME_BIND_ADDRESS = $oldBindAddress
            }
        }
    }
    'Verify' { docker build --target build --output type=cacheonly $project }
    'Stop'   { docker compose @compose down }
    'AllowLan' {
        $ruleName = 'Flower Island LAN TCP ' + $gamePort
        $existingRule = Get-NetFirewallRule -DisplayName $ruleName -ErrorAction SilentlyContinue
        if ($existingRule) {
            Set-NetFirewallRule -DisplayName $ruleName -Enabled True -Action Allow -Profile Private
            $existingRule | Get-NetFirewallAddressFilter | Set-NetFirewallAddressFilter -RemoteAddress LocalSubnet
            $existingRule | Get-NetFirewallPortFilter | Set-NetFirewallPortFilter -Protocol TCP -LocalPort $gamePort
        }
        else {
            New-NetFirewallRule -DisplayName $ruleName -Direction Inbound -Action Allow -Protocol TCP -LocalPort $gamePort -RemoteAddress LocalSubnet -Profile Private | Out-Null
        }
    }
}

if ($Action -ne 'AllowLan' -and $LASTEXITCODE -ne 0) {
    throw "Docker Compose $Action failed with exit code $LASTEXITCODE."
}
