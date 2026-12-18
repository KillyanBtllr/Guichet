# Guichet

Billetterie de spectacles (concerts, théâtre, danse, opéra…), découpée en services. On choisit ses places sur le plan
de la salle, on paie par carte avec Stripe et on reçoit son billet par email, sans créer de compte.

![Page d'accueil de Guichet](docs/accueil.jpg)

## Démarrer

Il faut seulement [Docker](https://docs.docker.com/get-started/get-docker/) et Git.

```
git clone https://github.com/KillyanBtllr/Guichet.git
cd Guichet
docker compose up -d
```

Ouvre ensuite http://localhost:3000. Le premier lancement télécharge environ 475 Mo d'images. Des spectacles fictifs
sont chargés automatiquement.

Les emails ne partent nulle part : ils se lisent dans une boîte d'essai, sur http://localhost:8025.

### Payer en ligne (facultatif)

Sans réglage, les places sont réservées tout de suite et se règlent sur place. Pour essayer le paiement par carte :

1. Copier `.env.example` en `.env` (Git ignore ce fichier).
2. Y coller la clé secrète (`sk_test_…`) et la clé publique (`pk_test_…`) de **test** d'un compte Stripe
   ([tableau de bord Stripe](https://dashboard.stripe.com/test/apikeys)). Sans la clé publique, on paie sur la page de
   Stripe au lieu du formulaire intégré au site.
3. Relancer `docker compose up -d`.

La carte de test est `4242 4242 4242 4242`, avec une date future et un code au choix. Aucun argent ne circule.
Le même fichier permet d'indiquer un vrai serveur d'envoi d'emails.

### Surveiller (facultatif)

Pour ajouter Prometheus (métriques), Loki et Alloy (logs), le tableau de bord personnalisé et Grafana :

```
docker compose --profile supervision up -d
```

Le tableau de bord est sur http://localhost:3002, sans mot de passe : SLO/SLA, services, CPU/RAM, pods et logs.
Grafana reste sur http://localhost:3001, avec le compte `admin` et le mot de passe `admin`, pour Explorer, les alertes
et les sources de données. Ses tableaux de bord ne sont plus provisionnés : ils sont remplacés par le tableau de bord
personnalisé.

### Arrêter, mettre à jour

Pour arrêter : `docker compose down` (ajouter `-v` pour effacer aussi les bases, et `--profile supervision` si la
supervision tourne). Pour passer à la dernière version :
`git pull`, `docker compose pull`, puis `docker compose up -d`.

## Contenu

| Dossier | Rôle | Technique |
|---|---|---|
| `services/catalogue` | Événements, séances, salles et tarifs affichés | Spring Boot 4.2, Java 25, PostgreSQL 18 |
| `services/reservation` | Places prises, billets, paiement Stripe, emails à envoyer | Spring Boot 4.2, Java 25, PostgreSQL 18 |
| `services/notification` | Mise en forme et envoi des emails | Python 3.14, FastAPI |
| `front` | Site public | Next.js 16, React Three Fiber, Motion |
| `terraform/*` | Déploiement, un projet par application | Terraform |
| `supervision` | Réglages de Prometheus, des règles SLO et du collecteur de logs (Alloy) pour Docker Compose | Prometheus, Loki, Alloy |
| `tableau` | Tableau de bord personnalisé : SLO/SLA, services, CPU/RAM, pods, logs | Node.js 24, sans dépendance |

Les photos des spectacles viennent d'[Unsplash](https://unsplash.com/license). Leur origine est notée dans
`front/lib/photos.ts`.

Comment une réservation se déroule :

- Les places sont bloquées dès l'envoi du formulaire. PostgreSQL refuse de vendre deux fois la même place.
- Avec Stripe, elles sont gardées 31 minutes, le temps de payer dans le formulaire affiché par Stripe sur le site. Le
  service demande ensuite à Stripe si le paiement est fait, même si l'acheteur a quitté la page. Il n'y a donc pas de
  webhook à régler.
- Le billet confirmé porte un QR code, à l'écran et dans l'email. Il contient le code de réservation.
- Le code du billet permet de le retrouver. Pour l'annuler, il faut aussi l'email donné à la réservation. Un billet
  payé en ligne est remboursé.
- Un email part à la confirmation, la veille du spectacle et à l'annulation. Si l'envoi échoue, il est retenté.

## Développer

Pour essayer du code modifié, construire les images au lieu de les télécharger : `docker compose up -d --build`.
À chaque changement sur `master`, GitHub publie les nouvelles images
([workflow](.github/workflows/images.yml)).

Pour modifier le front avec rechargement automatique (Node.js 24), lancer les services dans Docker et arrêter seulement
le front :

```
docker compose up -d --build
docker compose stop front
cd front
npm ci
npm run dev
```

Le site est sur http://localhost:3000, l'API du catalogue sur http://localhost:8080 et celle des réservations sur
http://localhost:8081.

Les tests passent par Docker, sans installer Java, Maven ni Python (commandes pour PowerShell et Docker Desktop, depuis
la racine du projet). Ceux du catalogue et des réservations démarrent un vrai PostgreSQL. Pour les réservations,
remplacer `services/catalogue` par `services/reservation` :

```powershell
docker run --rm -v "${PWD}/services/catalogue:/src:ro" -v guichet-m2:/root/.m2 -v /var/run/docker.sock:/var/run/docker.sock -e TESTCONTAINERS_HOST_OVERRIDE=host.docker.internal maven:3.9-eclipse-temurin-25 sh -c "cp -r /src /app && cd /app && mvn -B test"
```

Ceux des notifications :

```powershell
docker run --rm -v "${PWD}/services/notification:/src:ro" python:3.14-slim sh -c "cp -r /src /app && cd /app && pip install -q -r requirements-dev.txt && python -m pytest"
```

## API du catalogue

| Route | Usage |
|---|---|
| `GET /api/v1/evenements` | Liste paginée. Filtres : `genre`, `ville`, `q`, `du`, `au`, `aLaUne`, `page`, `taille` |
| `GET /api/v1/evenements/{slug}` | Détail, séances à venir et tarifs |
| `GET /api/v1/seances/{id}` | Une séance, sa salle et ses tarifs par rangée |
| `GET /api/v1/villes`, `GET /api/v1/lieux` | Villes ayant une date à venir, lieux |
| `GET, POST /api/v1/admin/evenements` | Lister (brouillons compris), créer |
| `PUT, DELETE /api/v1/admin/evenements/{id}` | Modifier, supprimer |
| `POST /api/v1/admin/evenements/{id}/seances` | Ajouter une séance et ses tarifs |
| `DELETE /api/v1/admin/seances/{id}` | Supprimer une séance |
| `POST /api/v1/admin/lieux` | Ajouter un lieu |

Les routes `admin` exigent l'en-tête `X-API-Key` (`local` avec Docker Compose, `cle_admin` de
`terraform/catalogue/secrets.auto.tfvars` sur le cluster).
Les prix sont en centimes et les dates en UTC.

## API des réservations

| Route | Usage |
|---|---|
| `GET /api/v1/seances/{id}/disponibilite` | Places prises, et si le paiement en ligne est actif |
| `POST /api/v1/reservations` | Réserver de 1 à 6 places. 409 si l'une d'elles vient d'être prise |
| `GET /api/v1/reservations/{code}` | Le billet |
| `POST /api/v1/reservations/{code}/annulation` | Annuler, avec l'email donné à la réservation |

## Déployer avec Terraform

Un projet Terraform correspond à une seule application. Chacun a son namespace et son état (gardé dans le cluster) :
on peut déployer, mettre à jour ou détruire une application sans toucher aux autres.

Cette partie est écrite pour un cluster précis : trois VMs Vagrant (`master1`, `worker1`, `worker2`) installées avec
Ansible depuis WSL, en suivant [ce tutoriel](https://nouvy.fr/wiki/cluster-kubernetes-vagrant-ansible-debian-13).

Il faut Terraform 1.11 ou plus, et un accès au cluster dans `~/.kube/vagrant-config`. Pour un autre cluster, adapter
les valeurs par défaut dans le `variables.tf` de chaque projet, et le `config_path` du `versions.tf`.

Les images viennent de GHCR, où GitHub les publie à chaque changement sur `master`.

1. Dans `terraform/catalogue` et dans `terraform/reservation`, copier `secrets.auto.tfvars.example` en
   `secrets.auto.tfvars` et y mettre des valeurs longues et aléatoires. Les clés Stripe, facultatives, vont dans celui de
   `terraform/reservation`. Git ignore ces fichiers.

2. Déployer, depuis `terraform/catalogue`, `terraform/notification`, `terraform/reservation`, puis
   `terraform/front` :

   ```
   terraform init
   terraform apply
   ```

Le site est ensuite sur le port 30080 de chaque nœud, et la boîte d'essai des emails sur le port 30025. Pour envoyer de
vrais emails à la place, indiquer un serveur dans `terraform/notification/secrets.auto.tfvars`.

Si l'adresse du site n'est pas `http://192.168.245.11:30080`, changer `url_site` dans `terraform/reservation` : elle
sert au retour de Stripe et aux liens des emails.

### Supervision

Cinq projets de plus, facultatifs, à déployer de la même façon : `terraform/prometheus`, `terraform/loki`,
`terraform/alloy`, `terraform/grafana`, puis `terraform/tableau`. Prometheus et Loki n'ont pas de mot de passe : ils ne
sont accessibles que dans le cluster.

- **Métriques** : Prometheus lit tout pod qui porte l'annotation `prometheus.io/scrape`, la consommation de chaque
  conteneur auprès des nœuds, et évalue les règles SLO de `regles.yml`.
- **Logs** : Alloy lit ceux des applications Guichet et les envoie à Loki.
- **Tableau de bord personnalisé** : sur le port 30031 de chaque nœud, sans mot de passe. Il remplace les tableaux de
  bord de Grafana : SLO/SLA/SLI, services, CPU/RAM/disque des serveurs, pods et logs. Son code vient du dossier
  `tableau/` : `terraform apply` applique directement les modifications, sans image à publier.
- **Grafana** : reste sur le port 30030 de chaque nœud, avec le compte `admin` et le mot de passe `admin`, pour
  Explorer, les alertes et les sources de données. Ses tableaux de bord ne sont plus provisionnés. Si le cluster est
  exposé, changer le mot de passe dans `terraform/grafana/secrets.auto.tfvars` avant le premier déploiement.

### SLO, SLA et SLI

Objectif : **99,9 % de disponibilité** par service et pour la plateforme, sur **30 jours glissants**.

- **SLI** : Prometheus interroge chaque service toutes les 30 s (`up`). La règle d'enregistrement
  `guichet:service_en_marche` vaut 1 si le service répond (au moins un pod), 0 sinon. La règle
  `guichet:plateforme_en_marche` vaut 1 si tous les services répondent en même temps. Le SLI est la moyenne de ces
  valeurs sur la fenêtre.
- **SLO** : 99,9 % sur 30 jours glissants, par service et pour la plateforme.
- **Budget d'erreur** : 0,1 % de 30 jours = 43 min 12 s de coupure autorisée (44 min 38 s sur un mois de 31 jours).
  Le tableau de bord montre le budget consommé, restant, et le burn rate (1 h, 6 h, 24 h).
- **SLA** : engagement de 99,9 % ; il est « respecté » tant que le SLI 30 jours reste au-dessus de 99,9 %.

- Avant 30 jours d'historique, le SLI baisse vite (4 min de coupure sur 5 h mesurées = 98,7 %). Le SLO et le SLA
  sont donc jugés sur le budget : respectés tant que les coupures cumulées restent sous 43 min 12 s.

**Tester** : dans la vue « Disponibilité » du tableau de bord, l'interrupteur d'un service le coupe (son déploiement
passe à 0 exemplaire, ou son conteneur s'arrête en local) puis le rétablit (nombre d'exemplaires d'origine). Le service
passe à « Coupé » au relevé suivant de Prometheus (30 s au plus), la plateforme devient indisponible, le ruban se colore
en rouge et le budget d'erreur fond d'une minute par minute de coupure. Le tableau de bord se rafraîchit alors toutes
les 10 s. Seuls les déploiements `front`, `catalogue`, `reservation` et `notification` peuvent être modifiés, et un
`terraform apply` du service remet son nombre d'exemplaires. Le tableau de bord n'a pas de mot de passe : sur un cluster
exposé, n'importe qui pourrait couper un service.

La vue « Disponibilité » du tableau de bord affiche tout cela. Les valeurs brutes sont disponibles en JSON sur
`http://<nœud>:30031/api/slo`, et les règles Prometheus sont dans `terraform/prometheus/regles.yml`.

La mesure se fait pendant que Prometheus tourne : une période sans données (cluster éteint) n'est pas comptée.
Métriques conservées 35 jours (pour la fenêtre SLO de 30 jours), logs 15 jours. L'ensemble de la supervision demande
environ 600 Mo de mémoire.

### Mettre à jour, supprimer

Pour passer à la dernière version publiée, relancer `terraform apply`. Pour revenir à une ancienne, indiquer
l'identifiant complet de son commit : `terraform apply -var version_image=…`.

Après un changement dans un `secrets.auto.tfvars`, augmenter `revision_secrets` dans le `variables.tf` du projet, sinon
Terraform ne le voit pas.

`terraform destroy` supprime l'application, mais laisse ses données sur le nœud, dans `/var/lib/guichet/`. Un nouveau
déploiement les retrouve. Pour PostgreSQL, il faut garder le même mot de passe.
