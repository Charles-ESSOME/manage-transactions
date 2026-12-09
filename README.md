# Gestionnaire de transactions Ejara

Dashboard responsive de gestion de transactions : création, recherche, consultation et décision.
L’interface React communique avec une API NestJS et une base PostgreSQL.

## Stack

- API : NestJS, TypeScript, TypeORM et PostgreSQL 16.
- Web : React, Vite, TypeScript, TanStack Query, React Router, React Hook Form et Zod.
- Tests : Jest/Supertest (API) et Vitest/Testing Library (web).

## Installation et démarrage

Prérequis : Node.js, npm et Docker Compose. Depuis la racine du dépôt :

```bash
npm install
cp .env.example .env && cp apps/web/.env.example apps/web/.env
docker compose up -d db
npm run migration:run && npm run seed
npm run dev
```

Attendez que PostgreSQL soit prêt (`docker compose ps` doit indiquer `healthy`) avant les migrations.
Le seed ajoute des données de démonstration et peut être rejoué sans doublons.

- Web : <http://127.0.0.1:5173>
- API : <http://localhost:3000/api/v1>
- Swagger : <http://localhost:3000/docs>

## Variables d’environnement

Les exemples sont dans `.env.example` à la racine et `apps/web/.env.example`.

| Variable | Exemple | Rôle |
|---|---|---|
| `DATABASE_URL` | `postgres://transactions:transactions@localhost:5432/transactions` | Connexion de l’API et des migrations |
| `PORT` | `3000` | Port HTTP de l’API |
| `CORS_ORIGIN` | `http://localhost:5173,http://127.0.0.1:5173` | Origines autorisées par l’API |
| `VITE_API_URL` | `http://localhost:3000/api/v1` | URL de base de l’API pour le web |
| `TEST_DATABASE_URL` | `postgres://transactions:transactions@localhost:5432/transactions_test` | Base des tests e2e ; son nom doit finir par `_test` |
| `POSTGRES_USER` | `transactions` | Rôle PostgreSQL utilisé par Docker Compose |
| `POSTGRES_PASSWORD` | `transactions` | Mot de passe PostgreSQL utilisé par Docker Compose |
| `POSTGRES_DB` | `transactions` | Base créée par Docker Compose |
| `POSTGRES_PORT` | `5432` | Port PostgreSQL exposé par Docker Compose |

## Commandes utiles

| Commande | Action |
|---|---|
| `npm run dev` | Lance l’API et le web en développement. |
| `npm run build` | Construit l’API et le web. |
| `npm run lint` | Vérifie le lint de l’API et du web. |
| `npm run typecheck` | Vérifie les types TypeScript de l’API et du web. |
| `npm test` | Lance les tests unitaires de l’API. |
| `npm run test:web` | Lance les tests du web. |
| `npm run test:e2e` | Crée la base `transactions_test` si nécessaire, applique les migrations et lance les tests e2e. |
| `npm run migration:run` / `npm run migration:revert` | Applique ou annule la dernière migration. |
| `npm run seed` | Insère les données de démonstration. |

Les tests e2e exigent le droit PostgreSQL `CREATEDB` pour le rôle de `TEST_DATABASE_URL`.

## API

Toutes les routes sont préfixées par `/api/v1`.

| Méthode | Route | Fonction |
|---|---|---|
| `GET` | `/transactions?page&limit&q&status&type` | Liste paginée et filtrée |
| `GET` | `/transactions/:id` | Détail et historique |
| `POST` | `/transactions` | Création avec `type`, `amount`, `currency`, `counterparty` et `description` facultative |
| `POST` | `/transactions/:id/approve` | Approbation d’une transaction en attente |
| `POST` | `/transactions/:id/reject` | Rejet avec un motif obligatoire |
| `GET`, `POST` | `/beneficiaries` | Liste et création de bénéficiaires |
| `GET`, `PATCH`, `DELETE` | `/beneficiaries/:id` | Consultation, modification et suppression |
| `GET` | `/health` | Vérifie la disponibilité de PostgreSQL (route complète : `/api/v1/health`) |

La création accepte une clé `Idempotency-Key` facultative de 1 à 128 caractères. La même clé et le même contenu renvoient la transaction existante (`200`) ; un contenu différent renvoie `422 IDEMPOTENCY_KEY_REUSED`. Sans clé, une nouvelle transaction renvoie `201`. Types : `DEPOSIT`, `WITHDRAWAL`, `TRANSFER`. Statuts : `PENDING`, `APPROVED`, `REJECTED`. Devises : `XAF`, `XOF`, `EUR`, `USD`.

Les erreurs suivent `{ "error": { "code", "message", "details", "requestId" } }`. Les messages de l’API sont en anglais.

## Choix et compromis

- Monorepo npm avec `apps/api` et `apps/web` pour partager les commandes de développement et de validation.
- Migrations SQL TypeORM écrites manuellement ; `synchronize` est désactivé. Les enums et contraintes `CHECK` protègent les règles en base.
- Le montant est stocké en `numeric(18,2)` et transporté comme chaîne afin d’éviter les pertes de précision.
- La création et son historique sont atomiques. Les décisions utilisent un `UPDATE` conditionnel sur `PENDING`, puis enregistrent l’historique dans la même transaction.
- TanStack Query gère le cache serveur du web ; les écritures invalident les listes et détails concernés.

Le projet n’inclut pas d’authentification ni de rôles. La pagination utilise `OFFSET` et la recherche `ILIKE` sans index trigram ; une transaction approuvée ne dispose pas d’opération de compensation.
