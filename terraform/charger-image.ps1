# Construit l'image d'une application et la charge sur les workers (pas de registre dans le cluster).
# Exemple : .\terraform\charger-image.ps1 catalogue 0.2.0
param(
    [Parameter(Mandatory)][ValidateSet('catalogue', 'front')][string]$Application,
    [Parameter(Mandatory)][ValidatePattern('^\d+\.\d+\.\d+$')][string]$Version,
    # Dossier Ansible du cluster (ansible.cfg et inventaire avec un groupe "workers").
    [string]$Ansible
)
$ErrorActionPreference = 'Stop'
$racine = Split-Path $PSScriptRoot
if (-not $Ansible) { $Ansible = Join-Path $racine '..\Vagrant2\ansible' }
if (-not (Test-Path $Ansible)) { throw "Dossier Ansible introuvable : $Ansible. Indique-le avec -Ansible." }

$sources = @{ catalogue = 'services\catalogue'; front = 'front' }
$image = "guichet/${Application}:$Version"
$archive = Join-Path $PSScriptRoot 'image.tar'

function Invoke-Etape($titre, [scriptblock]$commande) {
    Write-Host "== $titre" -ForegroundColor Cyan
    & $commande
    if ($LASTEXITCODE -ne 0) { throw "Echec : $titre" }
}

function ConvertTo-CheminWsl($chemin) {
    $complet = (Resolve-Path $chemin).ProviderPath -replace '\\', '/'
    (wsl -d Ubuntu -- wslpath -a $complet).Trim()
}

Invoke-Etape "Construction de $image" { docker build -t $image (Join-Path $racine $sources[$Application]) }
Invoke-Etape 'Export' { docker save -o $archive $image }
try {
    Invoke-Etape 'Chargement sur les workers' { wsl -d Ubuntu --cd (ConvertTo-CheminWsl $Ansible) -- ansible-playbook "$(ConvertTo-CheminWsl $PSScriptRoot)/charger-image.yml" }
} finally {
    Remove-Item $archive
}
Write-Host "$image est sur les workers. Mets cette version dans terraform\$Application\variables.tf puis lance terraform apply." -ForegroundColor Green
