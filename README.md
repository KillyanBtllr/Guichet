# Guichet

Billetterie de spectacles (concerts, théâtre, danse, opéra…), découpée en services.

![Page d'accueil de Guichet](docs/accueil.jpg)

## Démarrer

Il faut seulement [Docker](https://docs.docker.com/get-started/get-docker/) et Git.

```
git clone https://github.com/KillyanBtllr/Guichet.git
cd Guichet
docker compose up -d --build
```

Ouvre ensuite http://localhost:3000. La première construction prend plusieurs minutes. Des spectacles fictifs sont
chargés automatiquement.

Pour arrêter : `docker compose down` (ajouter `-v` pour effacer aussi la base).

## Contenu

| Dossier | Rôle | Technique |
|---|---|---|
| `services/catalogue` | Événements, séances, lieux et tarifs affichés | Spring Boot 4.2, Java 25, PostgreSQL 18 |
| `front` | Site public | Next.js 16, Motion |
| `k8s` | Déploiement sur Kubernetes | Kustomize, Ansible |

Le catalogue ne gère ni les places restantes, ni les réservations, ni les paiements, ni les comptes :
ce sera le rôle d'autres services, qui s'appuieront sur les identifiants de séance et de tarif.

## Développer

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

Les routes `admin` exigent l'en-tête `X-API-Key` (`local` avec Docker Compose, `k8s/secret.env` sur le cluster).
Les prix sont en centimes et les dates en UTC.

## Déployer sur Kubernetes

Cette partie est écrite pour un cluster précis : trois VMs Vagrant (`master1`, `worker1`, `worker2`) installées avec
Ansible depuis WSL, en suivant [ce tutoriel](https://nouvy.fr/wiki/cluster-kubernetes-vagrant-ansible-debian-13).
Sur un autre cluster, il faut adapter le nœud de stockage dans `k8s/catalogue-db.yaml` et la façon de fournir les images.

Avec les VMs et Docker Desktop démarrés :

```powershell
powershell -ExecutionPolicy Bypass -File k8s\deployer.ps1 -Ansible C:\chemin\vers\ansible -Kubeconfig C:\chemin\vers\kubeconfig
```

Sans ces deux options, le script cherche `..\Vagrant2\ansible` à côté du projet et `.kube\vagrant-config` dans le
dossier personnel. Le site est ensuite sur le port 30080 de chaque nœud, par exemple http://192.168.245.11:30080.

Au premier déploiement, le script crée `k8s/secret.env` avec des mots de passe aléatoires. Ce fichier est ignoré par
Git : garde-le, car PostgreSQL conserve le mot de passe de sa création.

Si la mémoire manque, faire les deux moitiés séparément : ajouter `-Preparer`, fermer Docker Desktop, puis relancer
avec `-Installer`.
