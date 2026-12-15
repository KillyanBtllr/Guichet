# Construit les images, les charge sur les workers (pas de registre dans le cluster) et applique les manifestes.
#
# PC a court de memoire : lancer d'abord avec -Preparer, fermer Docker Desktop, puis relancer avec -Installer.
param(
    [switch]$Preparer,
    [switch]$Installer,
    # Dossier Ansible du cluster (ansible.cfg et inventaire avec un groupe "workers").
    [string]$Ansible = (Join-Path $PSScriptRoot '..\..\Vagrant2\ansible'),
    [string]$Kubeconfig = (Join-Path $env:USERPROFILE '.kube\vagrant-config')
)
$ErrorActionPreference = 'Stop'
if (-not $Preparer -and -not $Installer) { $Preparer = $true; $Installer = $true }
$racine = Split-Path $PSScriptRoot
$secret = Join-Path $PSScriptRoot 'secret.env'

function Invoke-Etape($titre, [scriptblock]$commande) {
    Write-Host "== $titre" -ForegroundColor Cyan
    & $commande
    if ($LASTEXITCODE -ne 0) { throw "Echec : $titre" }
}

function ConvertTo-CheminWsl($chemin) {
    $complet = (Resolve-Path $chemin).ProviderPath -replace '\\', '/'
    (wsl -d Ubuntu -- wslpath -a $complet).Trim()
}

function New-MotDePasse {
    $octets = New-Object byte[] 24
    $alea = [Security.Cryptography.RandomNumberGenerator]::Create()
    $alea.GetBytes($octets)
    -join ($octets | ForEach-Object { $_.ToString('x2') })
}

if ($Installer) {
    if (-not (Test-Path $Ansible)) { throw "Dossier Ansible introuvable : $Ansible. Indique-le avec -Ansible." }
    if (-not (Test-Path $Kubeconfig)) { throw "Kubeconfig introuvable : $Kubeconfig. Indique-le avec -Kubeconfig." }
    if (-not (Test-Path $secret)) {
        [IO.File]::WriteAllText($secret, "DB_PASSWORD=$(New-MotDePasse)`nADMIN_API_KEY=$(New-MotDePasse)`n")
        Write-Host 'Mots de passe generes dans k8s\secret.env (a garder, a ne pas publier)' -ForegroundColor Yellow
    }
}

if ($Preparer) {
    Invoke-Etape 'Construction des images' { docker compose --project-directory $racine build }
    Invoke-Etape 'Export des images' { docker save -o "$PSScriptRoot\images.tar" guichet/catalogue:0.1.0 guichet/front:0.1.0 }
}
if (-not $Installer) { return }

Invoke-Etape 'Chargement sur les workers' { wsl -d Ubuntu --cd (ConvertTo-CheminWsl $Ansible) -- ansible-playbook "$(ConvertTo-CheminWsl $PSScriptRoot)/charger-images.yml" }
Remove-Item "$PSScriptRoot\images.tar"
Invoke-Etape 'Application des manifestes' { kubectl --kubeconfig $Kubeconfig apply -k $PSScriptRoot }
# La premiere fois, worker2 telecharge l'image PostgreSQL : plusieurs minutes si le reseau est lent.
Invoke-Etape 'Attente de la base' { kubectl --kubeconfig $Kubeconfig -n guichet rollout status statefulset/catalogue-db --timeout=900s }
# Le numero de version ne change pas entre deux constructions : on force la reprise de la nouvelle image.
Invoke-Etape 'Redemarrage des applications' { kubectl --kubeconfig $Kubeconfig -n guichet rollout restart deployment/catalogue deployment/front }
Invoke-Etape 'Attente du catalogue' { kubectl --kubeconfig $Kubeconfig -n guichet rollout status deployment/catalogue --timeout=300s }
Invoke-Etape 'Attente du front' { kubectl --kubeconfig $Kubeconfig -n guichet rollout status deployment/front --timeout=300s }
Write-Host 'Guichet est en ligne : http://192.168.245.11:30080' -ForegroundColor Green
