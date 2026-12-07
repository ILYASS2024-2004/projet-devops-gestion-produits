# NOVA STOCK — Application Web Multi-Conteneurs de Gestion des Produits (Docker Compose)

> **Projet DevOps 1** : Développement et déploiement d'une application Web créative multi-services (**Frontend Nginx** + **Backend API REST Python/Flask** + **Base de données MySQL 8.0**) orchestrée avec **Docker Compose**, réseau bridge dédié et volume persistant `mysql-data`.

---

## Table des matières

1. [Architecture globale & Livrables](#architecture-globale--livrables)
2. [Étape 1 — Choix de l'application : NOVA STOCK (Gestion des Produits)](#étape-1--choix-de-lapplication--nova-stock-gestion-des-produits)
3. [Étape 2 — Développement de l'application (Frontend, Backend, Database)](#étape-2--développement-de-lapplication-frontend-backend-database)
4. [Étape 3 — Création du Dockerfile Backend (Python + Flask)](#étape-3--création-du-dockerfile-backend-python--flask)
5. [Étape 4 — Création du Dockerfile Frontend (Nginx)](#étape-4--création-du-dockerfile-frontend-nginx)
6. [Étape 5 — Ajout et initialisation de MySQL 8.0](#étape-5--ajout-et-initialisation-de-mysql-80)
7. [Étape 6 — Création du fichier `compose.yaml`](#étape-6--création-du-fichier-composeyaml)
8. [Étape 7 — Configuration et vérification du réseau Docker (`DB_HOST=db`)](#étape-7--configuration-et-vérification-du-réseau-docker-db_hostdb)
9. [Étape 8 — Ajout du volume persistant `mysql-data`](#étape-8--ajout-du-volume-persistant-mysql-data)
10. [Étape 9 — Construction et démarrage (`docker compose up -d --build`)](#étape-9--construction-et-démarrage-docker-compose-up--d---build)
11. [Étape 10 — Tests fonctionnels de l'application & Captures d'écran](#étape-10--tests-fonctionnels-de-lapplication--captures-décran)
12. [Étape 11 — Tests et inspections Docker (`ps`, `logs`, `exec`, `network`, `volume`)](#étape-11--tests-et-inspections-docker-ps-logs-exec-network-volume)
13. [Étape 12 — Tests de persistance (`down` vs `down -v`) et explication](#étape-12--tests-de-persistance-down-vs-down--v-et-explication)
14. [Étape 13 — Checklist complète des livrables](#étape-13--checklist-complète-des-livrables)

---

## Architecture globale & Livrables

### Schéma d'architecture multi-conteneurs

```mermaid
flowchart LR
    U["Navigateur Web<br/>http://localhost:8080"] -->|HTTP :8080 -> :80| FE["Conteneur Frontend<br/>novastock-frontend<br/>Nginx 1.27 Alpine<br/>172.19.0.4"]
    FE -->|Reverse Proxy /api/<br/>http://backend:5000| BE["Conteneur Backend<br/>novastock-backend<br/>Python 3.11 + Flask + Gunicorn<br/>172.19.0.3"]
    BE -->|TCP :3306<br/>DB_HOST=db| DB["Conteneur Base de données<br/>novastock-db<br/>MySQL 8.0.46<br/>172.19.0.2"]
    DB <--> VOL[("Volume Docker nommé<br/>mysql-data<br/>/var/lib/mysql")]
```

### Arborescence du projet

```text
projet-devops-gestion-produits/
├── compose.yaml                         # Orchestration des 3 services, réseau & volume mysql-data
├── README.md                            # Documentation détaillée étapes 1 à 13 + résultats
├── frontend/
│   ├── Dockerfile                       # Image personnalisée Nginx 1.27 Alpine
│   ├── nginx.conf                       # Serveur statique + Reverse proxy /api/ -> backend:5000
│   ├── index.html                       # Interface Web créative NOVA STOCK
│   ├── style.css                        # Design system moderne (thème sombre/clair, responsive)
│   └── app.js                           # Logique CRUD REST, KPIs temps réel, aperçu en direct
├── backend/
│   ├── Dockerfile                       # Image personnalisée Python 3.11 + Flask + Gunicorn
│   ├── requirements.txt                 # Dépendances Python (Flask, PyMySQL, Gunicorn...)
│   └── app.py                           # API REST complète (GET/POST/PUT/DELETE + /health + /stats)
├── database/
│   └── init.sql                         # Schéma MySQL 8.0 (UTF-8) + 8 produits initiaux
└── captures/
    ├── 01_dashboard_initial.png         # Tableau de bord initial (8 produits, KPIs, statut vert)
    ├── 02_diagnostic_docker.png         # Modale de diagnostic réseau (DB_HOST=db, MySQL 8.0.46)
    ├── 03_modal_ajout_apercu.png        # Modale d'ajout avec aperçu carte produit temps réel
    ├── 04_apres_ajout.png               # Résultat après POST /api/products (9 produits)
    ├── 05_apres_modification.png        # Résultat après PUT /api/products/9 (prix & stock modifiés)
    ├── 06_modal_suppression.png         # Modale de confirmation avant DELETE /api/products/10
    └── 07_vue_tableau.png               # Vue tableau compacte avec contrôle rapide du stock
```

---

## Étape 1 — Choix de l'application : NOVA STOCK (Gestion des Produits)

Le sujet retenu est **Gestion des produits**, décliné sous la forme d'une application Web créative et moderne baptisée **NOVA STOCK — Studio de Gestion des Produits**.

### Fonctionnalités créatives intégrées
- **Tableau de bord analytique (KPIs temps réel)** : références actives, nombre total d'unités en stock, valorisation financière totale de l'inventaire et compteur d'alertes (stock faible & ruptures) calculés directement par MySQL.
- **Barre proportionnelle de répartition par catégorie** : visualisation interactive des catégories (`Audio`, `Informatique`, `Éclairage`, `Mobilier`, `Accessoires`, `Autre`) servant aussi de filtre en un clic.
- **Contrôle rapide de stock (`−` / `+`)** : ajustement instantané des quantités depuis chaque carte ou ligne du tableau via `PUT /api/products/:id`, avec jauge colorée dynamique (`En stock`, `Stock faible`, `Rupture`).
- **Modale d'ajout / édition avec aperçu temps réel** : la carte produit s'actualise en direct à droite du formulaire (y compris la couleur d'accentuation et la jauge de stock) au fur et à mesure de la saisie.
- **Double mode d'affichage & double thème** : bascule instantanée entre **Vue Grille Créative** et **Vue Tableau Compact**, ainsi qu'entre **Thème Sombre** et **Thème Clair**.
- **Pastille de diagnostic DevOps en direct** : indique en temps réel l'état de la chaîne `Frontend Nginx → Backend Flask → MySQL 8.0` via `GET /api/health` (`DB_HOST=db`).

---

## Étape 2 — Développement de l'application (`frontend/`, `backend/`, `database/`)

Les trois dossiers imposés ont été créés pour séparer proprement les responsabilités :

| Dossier | Rôle | Fichiers principaux |
| :--- | :--- | :--- |
| `frontend/` | Interface utilisateur statique HTML5/CSS3/JS + reverse proxy Nginx | `index.html`, `style.css`, `app.js`, `nginx.conf`, `Dockerfile` |
| `backend/` | API REST Python / Flask exposée sur le port interne `5000` | `app.py`, `requirements.txt`, `Dockerfile` |
| `database/` | Script SQL d'initialisation de la base MySQL `products_db` | `init.sql` |

### Endpoints de l'API REST Flask (`backend/app.py`)

| Méthode | Endpoint | Description | Code HTTP |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/health` | Vérifie la connexion active `Backend → MySQL` (`DB_HOST=db`, version MySQL, nb produits) | `200` / `503` |
| `GET` | `/api/stats` | Calcule les KPIs globaux et la répartition par catégorie via agrégations SQL | `200` |
| `GET` | `/api/products` | Liste les produits avec support `?search=`, `?category=`, `?status=`, `?sort=` | `200` |
| `GET` | `/api/products/<id>` | Retourne le détail d'un produit précis | `200` / `404` |
| `POST` | `/api/products` | Crée un nouveau produit (validation, génération auto de SKU, détection doublons) | `201` / `400` / `409` |
| `PUT` | `/api/products/<id>` | Met à jour un produit (complète ou partielle, ex. incrémentation du stock) | `200` / `404` |
| `DELETE` | `/api/products/<id>` | Supprime définitivement un produit dans MySQL | `200` / `404` |

---

## Étape 3 — Création du Dockerfile Backend (`backend/Dockerfile`)

Une image personnalisée `novastock-backend:1.0` est construite à partir de `python:3.11-slim` :

```dockerfile
FROM python:3.11-slim

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1

WORKDIR /app

COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

COPY app.py .

EXPOSE 5000

CMD ["gunicorn", "--bind", "0.0.0.0:5000", "--workers", "2", "--threads", "4", "--access-logfile", "-", "app:app"]
```

**Choix techniques :**
- Copie séparée de `requirements.txt` avant `app.py` afin de tirer parti du cache des couches Docker lors des modifications du code source.
- Utilisation de **Gunicorn** (serveur WSGI de production) avec `--access-logfile -` afin que chaque requête HTTP (`GET`, `POST`, `PUT`, `DELETE`) soit visible dans `docker compose logs`.
- Inclusion de `PyMySQL` + `cryptography` pour supporter nativement l'authentification `caching_sha2_password` de MySQL 8.0.

---

## Étape 4 — Création du Dockerfile Frontend (`frontend/Dockerfile`)

Une image légère `novastock-frontend:1.0` est construite à partir de `nginx:1.27-alpine` :

```dockerfile
FROM nginx:1.27-alpine

COPY nginx.conf /etc/nginx/conf.d/default.conf

COPY index.html /usr/share/nginx/html/index.html
COPY style.css /usr/share/nginx/html/style.css
COPY app.js /usr/share/nginx/html/app.js

EXPOSE 80

CMD ["nginx", "-g", "daemon off;"]
```

Dans `frontend/nginx.conf`, Nginx joue un double rôle :
1. Servir les fichiers statiques (`index.html`, `style.css`, `app.js`).
2. Agir en **reverse proxy** pour tout appel vers `/api/` en le transférant au conteneur backend sur le réseau Docker interne : `proxy_pass http://backend:5000/api/;`.

---

## Étape 5 — Ajout et initialisation de MySQL 8.0 (`database/init.sql`)

Le service `db` utilise l'image officielle `mysql:8.0` et monte `./database/init.sql` dans `/docker-entrypoint-initdb.d/init.sql:ro`.

Au premier démarrage (lorsque le volume `mysql-data` est vide), MySQL exécute automatiquement `init.sql` :
- Force l'encodage UTF-8 complet (`SET NAMES utf8mb4;`, `CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`) pour afficher proprement les accents français (`Éclairage`, `Mérinos`, `Écran 4K`...).
- Crée la base `products_db` et la table `products` avec contraintes d'intégrité (`UNIQUE` sur `sku`, `CHECK (price >= 0)`, `CHECK (stock >= 0)`, index sur `category` et `name`).
- Insère **8 produits réalistes** couvrant tous les états de stock (en stock, stock faible et rupture de stock).

---

## Étape 6 — Création du fichier `compose.yaml`

Le fichier `compose.yaml` orchestre les 3 services (`db`, `backend`, `frontend`) en utilisant l'ensemble des directives demandées : `build`, `image`, `ports`, `environment`, `depends_on`, `volumes`, `networks` et `healthcheck`.

Points clés de `compose.yaml` :
- **`db`** : `image: mysql:8.0`, commande `--character-set-server=utf8mb4 --collation-server=utf8mb4_unicode_ci`, `healthcheck` via `mysqladmin ping`, volumes `mysql-data:/var/lib/mysql` et `./database/init.sql:/docker-entrypoint-initdb.d/init.sql:ro`.
- **`backend`** : `build: ./backend`, `image: novastock-backend:1.0`, `environment: DB_HOST=db`, `depends_on: db (condition: service_healthy)` garantissant que Flask ne démarre qu'une fois MySQL prêt à accepter les connexions.
- **`frontend`** : `build: ./frontend`, `image: novastock-frontend:1.0`, `ports: "8080:80"`, `depends_on: backend`.

---

## Étape 7 — Configuration et vérification du réseau Docker (`DB_HOST=db`)

Tous les services sont rattachés au réseau bridge `app-network` (`projet-devops-gestion-produits_app-network`). Docker fournit un serveur DNS interne permettant aux conteneurs de se résoudre par leur nom de service :

- Le navigateur appelle `http://localhost:8080` → atteint `novastock-frontend` (`172.19.0.4`).
- `novastock-frontend` relaie `/api/*` vers `http://backend:5000/api/` → atteint `novastock-backend` (`172.19.0.3`).
- `novastock-backend` se connecte à MySQL via **`DB_HOST=db`** (et non `localhost`) → atteint `novastock-db` (`172.19.0.2:3306`).

### Preuve d'exécution de la chaîne réseau

```bash
# Vérification de la variable DB_HOST dans le conteneur backend
$ docker compose exec -T backend printenv DB_HOST
db

# Test direct frontend -> backend -> db depuis le conteneur Nginx
$ docker compose exec -T frontend wget -qO- http://backend:5000/api/health
{"db_host":"db","db_name":"products_db","mysql_version":"8.0.46","product_count":9,"service":"backend-flask","status":"healthy","timestamp":"2026-12-07T20:38:00.982642+00:00"}
```

---

## Étape 8 — Ajout du volume persistant `mysql-data`

Dans `compose.yaml`, un volume Docker nommé est explicitement déclaré et monté sur `/var/lib/mysql` :

```yaml
volumes:
  mysql-data:
    name: mysql-data
```

Grâce à ce volume, les fichiers de données InnoDB de MySQL sont stockés en dehors du cycle de vie éphémère du conteneur `novastock-db`.

---

## Étape 9 — Construction et démarrage (`docker compose up -d --build`)

### Commandes exécutées

```bash
docker compose up -d --build
docker compose ps
```

### Résultat réel obtenu

```text
 Image novastock-backend:1.0 Built
 Image novastock-frontend:1.0 Built
 Network projet-devops-gestion-produits_app-network Created
 Volume mysql-data Created
 Container novastock-db Started
 Container novastock-db Healthy
 Container novastock-backend Started
 Container novastock-frontend Started

NAME                 IMAGE                    COMMAND                  SERVICE    CREATED          STATUS                    PORTS
novastock-backend    novastock-backend:1.0    "gunicorn --bind 0.0…"   backend    16 seconds ago   Up Less than a second     5000/tcp
novastock-db         mysql:8.0                "docker-entrypoint.s…"   db         16 seconds ago   Up 16 seconds (healthy)   3306/tcp, 33060/tcp
novastock-frontend   novastock-frontend:1.0   "/docker-entrypoint.…"   frontend   16 seconds ago   Up Less than a second     0.0.0.0:8080->80/tcp, [::]:8080->80/tcp
```

Les 3 conteneurs sont actifs (`Up`), `novastock-db` est `healthy`, et seul le port `8080` du frontend est exposé sur l'hôte (le backend `5000` et MySQL `3306` restent isolés dans le réseau Docker interne).

---

## Étape 10 — Tests fonctionnels de l'application & Captures d'écran

L'application a été testée en conditions réelles dans le navigateur à l'adresse **`http://localhost:8080`** (`1440×900`, `0` erreur réseau/console sur l'ensemble des requêtes API).

### 10.1 Affichage initial des données (`GET /api/products` & `GET /api/stats`)
- Les **8 produits initiaux** issus de MySQL s'affichent proprement avec tous les accents UTF-8 (`Éclairage`, `Tapis de Bureau Feutre Mérinos`, `Clavier Mécanique Kroma 75%`, `Écran 4K UltraSharp 27" Vision`).
- KPIs vérifiés : **8 références**, **104 unités**, **19 423,80 €** de valorisation, **3 alertes** (`2` stocks faibles + `1` rupture).
- La pastille supérieure passe au vert : **`API & MySQL connectés (db)`**.

![Tableau de bord initial NOVA STOCK](./captures/01_dashboard_initial.png)

### 10.2 Vérification de la communication `Frontend → Backend → MySQL` (`GET /api/health`)
Un clic sur la pastille verte ouvre la modale de diagnostic réseau confirmant en temps réel : `Opérationnel (200 OK)`, `Service API: backend-flask`, `Hôte MySQL (DB_HOST): db`, `Base de données: products_db`, `Version MySQL: 8.0.46` et `8` produits en base.

![Diagnostic réseau Docker](./captures/02_diagnostic_docker.png)

### 10.3 Ajout d'un produit (`POST /api/products` — HTTP `201 Created`)
Ouverture de la modale **Ajouter un nouveau produit** avec saisie de **`Enceinte Monitoring Nova Studio`** (`NV-AUD-999`, `Audio`, `349,90 €`, `12 unités`, seuil `4`). L'aperçu à droite se met à jour instantanément pendant la frappe.

![Modale d'ajout avec aperçu temps réel](./captures/03_modal_ajout_apercu.png)

Après validation, le produit apparaît immédiatement en tête du catalogue, une notification toast confirme la création, et les KPIs passent à **9 références**, **116 unités**, **23 622,60 €**.

![Catalogue après ajout du produit](./captures/04_apres_ajout.png)

### 10.4 Modification d'un produit (`PUT /api/products/9` — HTTP `200 OK`)
Modification de `Enceinte Monitoring Nova Studio` : prix ramené de `349,90 €` à **`319,90 €`** et stock augmenté de `12` à **`15 unités`**. La carte, la valorisation du stock (`4 798,50 €`) et les KPIs globaux (`119 unités`, `24 222,30 €`) se mettent à jour instantanément dans MySQL.

![Catalogue après modification du produit](./captures/05_apres_modification.png)

### 10.5 Suppression d'un produit (`DELETE /api/products/10` — HTTP `200 OK`)
Ajout d'un produit temporaire `Câble Test Suppression` (`NV-DEL-001`, faisant passer le compteur à `10`), puis clic sur **Supprimer** : ouverture de la modale de confirmation puis suppression effective dans MySQL (retour à `9` références).

![Modale de confirmation de suppression](./captures/06_modal_suppression.png)

### 10.6 Vue Tableau Compacte
Bascule vers la **Vue Tableau** confirmant l'affichage structuré des 9 références avec boutons d'ajustement rapide du stock (`−` / `+`), édition et suppression.

![Vue tableau compacte NOVA STOCK](./captures/07_vue_tableau.png)

---

## Étape 11 — Tests et inspections Docker

Toutes les commandes de vérification Docker demandées ont été exécutées sur la stack en fonctionnement :

### 1. `docker compose ps`
```text
NAME                 IMAGE                    COMMAND                  SERVICE    CREATED         STATUS                   PORTS
novastock-backend    novastock-backend:1.0    "gunicorn --bind 0.0…"   backend    2 minutes ago   Up About a minute        5000/tcp
novastock-db         mysql:8.0                "docker-entrypoint.s…"   db         2 minutes ago   Up 2 minutes (healthy)   3306/tcp, 33060/tcp
novastock-frontend   novastock-frontend:1.0   "/docker-entrypoint.…"   frontend   2 minutes ago   Up About a minute        0.0.0.0:8080->80/tcp, [::]:8080->80/tcp
```

### 2. `docker compose logs --tail=10 backend frontend`
Les journaux confirment le trafic réel transitant de l'hôte (`172.19.0.1`) vers `novastock-frontend` (`172.19.0.4`), puis vers `novastock-backend` (`172.19.0.3`) :
```text
novastock-frontend  | 172.19.0.1 - - [07/Dec/2026:20:37:12 +0000] "POST /api/products HTTP/1.1" 201 312 "http://localhost:8080/"
novastock-backend   | 172.19.0.4 - - [07/Dec/2026:20:37:12 +0000] "POST /api/products HTTP/1.1" 201 312 "http://localhost:8080/"
novastock-backend   | 172.19.0.4 - - [07/Dec/2026:20:37:13 +0000] "DELETE /api/products/10 HTTP/1.1" 200 406 "http://localhost:8080/"
novastock-backend   | 172.19.0.4 - - [07/Dec/2026:20:37:13 +0000] "GET /api/products?sort=newest HTTP/1.1" 200 3840 "http://localhost:8080/"
novastock-backend   | 172.19.0.4 - - [07/Dec/2026:20:37:13 +0000] "GET /api/health HTTP/1.1" 200 176 "http://localhost:8080/"
```

### 3. `docker compose exec` (interrogation directe de MySQL dans `db`)
```bash
$ docker compose exec -T db mysql --default-character-set=utf8mb4 -u appuser -papppassword products_db -e "SELECT id, sku, name, price, stock FROM products;"
```
```text
id	sku	name	price	stock
1	NV-AUD-001	Casque Studio Aether Pro	289.90	24
2	NV-INF-002	Clavier Mécanique Kroma 75%	169.00	14
3	NV-ECL-003	Lampe Architecte Lumina Arc	119.50	4
4	NV-INF-004	Écran 4K UltraSharp 27" Vision	549.00	9
5	NV-MOB-005	Support Bureau Noyer Massif	145.00	3
6	NV-ACC-006	Hub Thunderbolt 4 Dock Pro	219.00	0
7	NV-AUD-007	Microphone USB-C Pulse Voice	139.90	18
8	NV-ACC-008	Tapis de Bureau Feutre Mérinos	54.00	32
9	NV-AUD-999	Enceinte Monitoring Nova Studio	319.90	15
```

### 4. `docker network ls`
```text
NETWORK ID     NAME                                         DRIVER    SCOPE
cb4f6fd0b55f   bridge                                       bridge    local
b6d15b701750   host                                         host      local
49ec437cabb9   none                                         null      local
b4ad798f96f0   projet-devops-gestion-produits_app-network   bridge    local
```

### 5. `docker network inspect projet-devops-gestion-produits_app-network`
Sous-réseau attribué : **`172.19.0.0/16`** (passerelle `172.19.0.1`), réunissant nos 3 conteneurs :
```text
novastock-db       -> 172.19.0.2/16
novastock-backend  -> 172.19.0.3/16
novastock-frontend -> 172.19.0.4/16
```

### 6. `docker volume ls`
```text
DRIVER    VOLUME NAME
local     mysql-data
```

---

## Étape 12 — Tests de persistance (`down` vs `down -v`) et explication

### Test A : Arrêt et redémarrage classique (`docker compose down` puis `docker compose up -d`)

```bash
docker compose down
docker volume ls --filter name=mysql-data
docker compose up -d
docker compose exec -T db mysql --default-character-set=utf8mb4 -u appuser -papppassword products_db -e "SELECT COUNT(*) AS total_produits FROM products; SELECT id, sku, name, price, stock FROM products WHERE sku='NV-AUD-999';"
```

**Résultat observé :**
```text
Container novastock-frontend Removed
Container novastock-backend Removed
Container novastock-db Removed
Network projet-devops-gestion-produits_app-network Removed

DRIVER    VOLUME NAME
local     mysql-data

total_produits
9
id	sku	name	price	stock
9	NV-AUD-999	Enceinte Monitoring Nova Studio	319.90	15
```
**Conclusion Test A** : Même après la suppression complète des 3 conteneurs et du réseau, le volume nommé `mysql-data` est conservé. Au redémarrage, les **9 produits** (incluant notre ajout + modification `NV-AUD-999`) sont **intégralement préservés**.

---

### Test B : Arrêt avec suppression des volumes (`docker compose down -v` puis `docker compose up -d`)

```bash
docker compose down -v
docker volume ls --filter name=mysql-data
docker compose up -d
docker compose exec -T db mysql --default-character-set=utf8mb4 -u appuser -papppassword products_db -e "SELECT COUNT(*) AS total_produits FROM products; SELECT id, sku, name, price, stock FROM products WHERE sku='NV-AUD-999';"
```

**Résultat observé :**
```text
Container novastock-frontend Removed
Container novastock-backend Removed
Container novastock-db Removed
Volume mysql-data Removed
Network projet-devops-gestion-produits_app-network Removed

DRIVER    VOLUME NAME
(aucun volume mysql-data)

# Après docker compose up -d :
Volume mysql-data Created
total_produits
8
(aucune ligne pour NV-AUD-999)
```

### Pourquoi les données ont-elles été supprimées avec `docker compose down -v` ?

1. Sans l'option `-v`, `docker compose down` supprime uniquement les **conteneurs** et le **réseau** créés par Compose, mais **préserve volontairement les volumes nommés** (`mysql-data`) afin d'éviter toute perte de données en production ou lors de mises à jour.
2. Avec l'option **`-v` (`--volumes`)**, Docker Compose supprime explicitement les **volumes nommés déclarés dans `compose.yaml`** — donc `mysql-data`, qui contenait tout le répertoire `/var/lib/mysql` (tablespace InnoDB, données insérées et modifiées).
3. Lors du redémarrage suivant (`docker compose up -d`), Docker crée un volume `mysql-data` totalement **vierge**. L'entrypoint officiel de `mysql:8.0` détecte que `/var/lib/mysql` est vide, réinitialise le serveur MySQL de zéro et ré-exécute le script `/docker-entrypoint-initdb.d/init.sql`, ramenant la table `products` à son état initial de **8 produits** (le produit `NV-AUD-999` a donc définitivement disparu).

---

## Étape 13 — Checklist complète des livrables

| Livrable exigé | Emplacement dans le projet | Statut |
| :--- | :--- | :---: |
| `README.md` | [`README.md`](./README.md) | ✅ Complet (Étapes 1 à 13 + résultats réels) |
| `compose.yaml` | [`compose.yaml`](./compose.yaml) | ✅ 3 services, réseau `app-network`, volume `mysql-data` |
| `Dockerfile` frontend | [`frontend/Dockerfile`](./frontend/Dockerfile) | ✅ Image Nginx 1.27 Alpine + reverse proxy |
| `Dockerfile` backend | [`backend/Dockerfile`](./backend/Dockerfile) | ✅ Image Python 3.11 + Flask + Gunicorn |
| Code source frontend | [`frontend/`](./frontend/) (`index.html`, `style.css`, `app.js`, `nginx.conf`) | ✅ Interface créative NOVA STOCK |
| Code source backend | [`backend/`](./backend/) (`app.py`, `requirements.txt`) | ✅ API REST CRUD complète |
| `database/init.sql` | [`database/init.sql`](./database/init.sql) | ✅ Base `products_db` UTF-8 + 8 produits |
| Captures des tests | [`captures/`](./captures/) (`01` à `07`) | ✅ 7 captures haute résolution `1440×900` |

---

## Guide de démarrage rapide

```bash
# 1. Se placer dans le dossier du projet
cd projet-devops-gestion-produits

# 2. Construire les images et démarrer la stack en arrière-plan
docker compose up -d --build

# 3. Vérifier l'état des conteneurs
docker compose ps

# 4. Ouvrir l'application dans le navigateur
#    http://localhost:8080

# 5. Arrêter en conservant les données (volume mysql-data préservé)
docker compose down

# 6. Arrêter et réinitialiser complètement la base de données
docker compose down -v
```
