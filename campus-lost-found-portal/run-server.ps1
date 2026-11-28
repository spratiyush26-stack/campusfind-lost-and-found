param(
    [int]$Port = 3000
)

$ErrorActionPreference = "Stop"
$Root = $PSScriptRoot
if (-not $Root) { $Root = (Get-Location).Path }

Add-Type -AssemblyName System.Web.Extensions
Add-Type -Path @(
    (Join-Path $Root "Models.cs"),
    (Join-Path $Root "SeedData.cs"),
    (Join-Path $Root "MatchingEngine.cs"),
    (Join-Path $Root "Server.cs")
) -ReferencedAssemblies @("System.Web.Extensions")

[CampusTrace.Program]::Main(@("--port", "$Port", "--dir", "$Root"))
