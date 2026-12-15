# Guichet

Billetterie de spectacles (concerts, théâtre, danse, opéra…), découpée en services.

![Page d'accueil de Guichet](docs/accueil.jpg)

## Démarrer

Il faut seulement [Docker](https://docs.docker.com/get-started/get-docker/) et Git.

```
git clone https://github.com/KillyanBtllr/Guichet.git
cd Guichet
docker compose up -d
```

Ouvre ensuite http://localhost:3000. Le premier lancement télécharge environ 350 Mo d'images. Des spectacles fictifs
sont chargés automatiquement.

Pour arrêter : `docker compose down` (ajouter `-v` pour effacer aussi la base). Pour passer à la dernière version :
`git pull`, `docker compose pull`, puis `docker compose up -d`.

## Contenu

| Dossier | Rôle | Technique |
|---|---|---|
| `services/catalogue` | Événements, séances, lieux et tarifs affichés | Spring Boot 4.2, Java 25, PostgreSQL 18 |
| `front` | Site public | Next.js 16, Motion |
| `terraform/catalogue` | Déploiement du catalogue et de sa base | Terraform |
| `terraform/front` | Déploiement du front | Terraform |

Le catalogue ne gère ni les places restantes, ni les réservations, ni les paiements, ni les comptes :
ce sera le rôle d'autres services, qui s'appuieront sur les identifiants de séance et de tarif.

## Développer

Pour essayer du code modifié, construire les images au lieu de les télécharger : `docker compose up -d --build`.
À chaque changement sur `master`, GitHub publie les nouvelles images
([workflow](.github/workflows/images.yml)).

Pour modifier le front avec rechargement automatique (Node.js 24), lancer le catalogue seul dans Docker :

```
docker compose stop front
docker compose up -d --build catalogue
cd front
npm ci
npm run dev
```

Le site est sur http://localhost:3000 et l'API sur http://localhost:8080.

Les tests du catalogue démarrent un vrai PostgreSQL. Ils passent par Docker, sans installer Java ni Maven
(commande pour PowerShell et Docker Desktop, depuis la racine du projet) :

```powershell
docker run --rm -v "${PWD}/services/catalogue:/src:ro" -v guichet-m2:/root/.m2 -v /var/run/docker.sock:/var/run/docker.sock -e TESTCONTAINERS_HOST_OVERRIDE=host.docker.internal maven:3.9-eclipse-temurin-25 sh -c "cp -r /src /app && cd /app && mvn -B test"
```

## API du catalogue

| Route | Usage |
|---|---|
| `GET /api/v1/evenements` | Liste paginée. Filtres : `genre`, `ville`, `q`, `du`, `au`, `aLaUne`, `page`, `taille` |
| `GET /api/v1/evenements/{slug}` | Détail, séances à venir et tarifs |
| `GET /api/v1/villes`, `GET /api/v1/lieux` | Villes ayant une date à venir, lieux |
| `GET, POST /api/v1/admin/evenements` | Lister (brouillons compris), créer |
| `PUT, DELETE /api/v1/admin/evenements/{id}` | Modifier, supprimer |
| `POST /api/v1/admin/evenements/{id}/seances` | Ajouter une séance et ses tarifs |
| `DELETE /api/v1/admin/seances/{id}` | Supprimer une séance |
| `POST /api/v1/admin/lieux` | Ajouter un lieu |

Les routes `admin` exigent l'en-tête `X-API-Key` (`local` avec Docker Compose, `cle_admin` de
`terraform/catalogue/secrets.auto.tfvars` sur le cluster).
Les prix sont en centimes et les dates en UTC.

## Déployer avec Terraform

Un projet Terraform correspond à une seule application. Chacun a son namespace et son état (gardé dans le cluster) :
on peut déployer, mettre à jour ou détruire une application sans toucher aux autres.

Cette partie est écrite pour un cluster précis : trois VMs Vagrant (`master1`, `worker1`, `worker2`) installées avec
Ansible depuis WSL, en suivant [ce tutoriel](https://nouvy.fr/wiki/cluster-kubernetes-vagrant-ansible-debian-13).

Il faut Terraform 1.11 ou plus, et un accès au cluster dans `~/.kube/vagrant-config`. Pour un autre cluster, adapter
les valeurs par défaut dans le `variables.tf` de chaque projet, et le `config_path` du `versions.tf`.

1. Charger l'image sur les workers, une fois par version (le cluster n'a pas de registre) :

   ```powershell
   powershell -ExecutionPolicy Bypass -File terraform\charger-image.ps1 catalogue 0.1.0
   ```

   Le script cherche le dossier Ansible dans `..\Vagrant2\ansible`, à côté du projet. Sinon, l'indiquer avec `-Ansible`.

2. Pour le catalogue seulement, copier `secrets.auto.tfvars.example` en `secrets.auto.tfvars` et y mettre deux valeurs
   longues et aléatoires. Git ignore ce fichier.

3. Déployer, depuis `terraform/catalogue` puis depuis `terraform/front` :

   ```
   terraform init
   terraform apply
   ```

Le site est ensuite sur le port 30080 de chaque nœud.

Pour publier une nouvelle version : charger l'image avec un nouveau numéro, changer `version_image` dans
`variables.tf`, puis relancer `terraform apply`.

`terraform destroy` supprime l'application, mais laisse les données de PostgreSQL sur le nœud, dans
`/var/lib/guichet/catalogue`. Un nouveau déploiement les retrouve si le mot de passe n'a pas changé.
