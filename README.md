# Gestionnaire de transactions Ejara

## Présentation

Application de gestion d’opérations financières : création, consultation, recherche et décision des transactions.

Elle associe une API NestJS/PostgreSQL à une interface React responsive.

## Stack

- API : NestJS, TypeScript, TypeORM et PostgreSQL 16.
- Web : React, Vite, TypeScript, React Router, TanStack Query, React Hook Form et Zod.
- Tests : Jest et Supertest côté API, Vitest et Testing Library côté web.

## Démarrage rapide

Depuis la racine du dépôt :

```bash
npm install
cp .env.example .env && cp apps/web/.env.example apps/web/.env
docker compose up -d db
npm run migration:run
npm run seed
npm run dev
```

`docker compose up -d db` démarre PostgreSQL 16 sur le port 5432 et crée la base, le rôle et le mot de passe attendus par le `DATABASE_URL` de `.env.example` ; attendez que le *healthcheck* passe (`docker compose ps` affiche `healthy`) avant la migration. `npm run seed` insère une soixantaine de transactions de démonstration et peut être rejoué sans créer de doublon.

- Web : <http://127.0.0.1:5173>
- API : <http://localhost:3000/api/v1>
- Swagger : <http://localhost:3000/docs>

## Variables d’environnement

| Variable | Exemple | Rôle | Application |
|---|---|---|---|
| `DATABASE_URL` | `postgres://transactions:transactions@localhost:5432/transactions` | Connexion PostgreSQL de l’API et des migrations | API |
| `PORT` | `3000` | Port HTTP de l’API | API |
| `CORS_ORIGIN` | `http://localhost:5173,http://127.0.0.1:5173` | Origines autorisées, séparées par des virgules | API |
| `VITE_API_URL` | `http://localhost:3000/api/v1` | URL de base des appels HTTP du web ; en développement, Vite relaie aussi `/api` vers le port 3000 | Web |
| `TEST_DATABASE_URL` | `postgres://transactions:transactions@localhost:5432/transactions_test` | URL facultative de la base e2e ; le nom doit finir par `_test` | Tests API |

Les exemples API sont dans `.env.example` à la racine. Celui du web est dans `apps/web/.env.example`. Sans `TEST_DATABASE_URL`, `test:e2e` utilise l’URL de test indiquée ci-dessus.

## Scripts utiles

| Commande | Action |
|---|---|
| `npm run dev` | Lance l’API et le web en mode développement. |
| `npm run build` | Construit l’API et le web. |
| `npm run lint` | Vérifie le lint de l’API et du web. |
| `npm run typecheck` | Lance `tsc --noEmit` pour l’API et le web. |
| `npm test` | Lance les tests unitaires de l’API (machine à états). |
| `npm run test:web` | Lance les tests du frontend (Vitest et Testing Library). |
| `npm run test:e2e` | Prépare la base `*_test`, applique les migrations et lance les tests e2e. |
| `npm run migration:run` | Applique les migrations à `DATABASE_URL`. |
| `npm run migration:revert` | Annule la dernière migration à `DATABASE_URL`. |
| `npm run seed` | Ajoute les données de démonstration ; le seed est rejouable. |
| `npm run preview --workspace apps/web` | Sert localement le build Vite du web après `npm run build`. |

## API

Toutes les routes métier sont préfixées par `/api/v1`.

| Méthode et route | Entrée | Résultat |
|---|---|---|
| `GET /transactions` | `page`, `limit`, `q`, `status`, `type` | `{ data, meta }` ; `page` commence à 1, `limit` vaut 20 par défaut et est plafonné à 100. |
| `GET /transactions/:id` | UUID | Transaction et historique. |
| `POST /transactions` | `type`, `amount` (chaîne décimale), `currency`, `counterparty`, `description` facultative | `201` et `Location` pour une nouvelle transaction. |
| `POST /transactions/:id/approve` | UUID, sans corps | `200` et transaction avec historique. |
| `POST /transactions/:id/reject` | UUID et `{ "reason": "…" }` | `200` et transaction avec historique ; motif nettoyé de 3 à 255 caractères. |
| `GET /health` | — | `{ "status": "ok" }` si PostgreSQL répond. |
| `GET /beneficiaries` | `page`, `limit`, `q`, `channel` | Carnet de bénéficiaires paginé. |
| `POST /beneficiaries` | `name`, `channel`, `accountNumber`, champs facultatifs | `201`. |
| `GET`, `PATCH`, `DELETE /beneficiaries/:id` | UUID | Détail, mise à jour, suppression. |

Types : `DEPOSIT`, `WITHDRAWAL`, `TRANSFER`. Statuts : `PENDING`, `APPROVED`, `REJECTED`. Devises : `XAF`, `XOF`, `EUR`, `USD`.

**Idempotence : implémentée.** `POST /transactions` accepte l’en-tête optionnel `Idempotency-Key` (1 à 128 caractères). Une répétition avec la même clé et le même contenu renvoie `200` avec la transaction existante ; un contenu différent renvoie `422 IDEMPOTENCY_KEY_REUSED`. Sans clé, la création renvoie `201`.

Les erreurs utilisent cette enveloppe :

```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "La requête est invalide.",
    "details": [{ "field": "amount", "message": "…" }],
    "requestId": "…"
  }
}
```

Codes utilisés : `VALIDATION_ERROR` (400, `details` liste `{ field, message }`), `NOT_FOUND` (404), `METHOD_NOT_ALLOWED` (405), `INVALID_STATUS_TRANSITION` (409, avec `details.currentStatus`), `PAYLOAD_TOO_LARGE` (413, corps au-delà de 64 ko), `IDEMPOTENCY_KEY_REUSED` (422), `RATE_LIMITED` (429, 120 requêtes par minute et par IP) et `INTERNAL_ERROR` (500, message générique).

Chaque réponse d’erreur porte un `requestId`, également renvoyé en en-tête `x-request-id`. Un `x-request-id` fourni par le client est repris s’il est alphanumérique et d’au plus 64 caractères, régénéré sinon.

Création :

```bash
curl -i -X POST http://localhost:3000/api/v1/transactions \
  -H 'Content-Type: application/json' \
  -H 'Idempotency-Key: demo-virement-001' \
  --data '{"type":"TRANSFER","amount":"12500.00","currency":"XAF","counterparty":"Awa Ndiaye","description":"Virement de test"}'
```

Décision : remplacez `ID_RENVOYÉ` par l’UUID reçu lors de la création. Une transaction ne peut être approuvée ou rejetée qu’une seule fois ; utilisez une transaction `PENDING` différente pour chaque exemple.

```bash
curl -i -X POST "http://localhost:3000/api/v1/transactions/ID_RENVOYÉ/approve"
curl -i -X POST "http://localhost:3000/api/v1/transactions/ID_RENVOYÉ/reject" \
  -H 'Content-Type: application/json' \
  --data '{"reason":"Justificatif manquant"}'
```

Documentation interactive : <http://localhost:3000/docs>.

## Modèle de données et machine à états

```mermaid
erDiagram
  TRANSACTIONS ||--o{ TRANSACTION_STATUS_HISTORY : historise
  TRANSACTIONS {
    uuid id PK
    string reference UK
    enum type
    numeric amount
    enum currency
    string counterparty
    string description "nullable"
    enum status
    string rejection_reason "nullable sauf rejet"
    string idempotency_key UK "nullable"
    timestamptz created_at
    timestamptz updated_at
    timestamptz decided_at "nullable en attente"
  }
  TRANSACTION_STATUS_HISTORY {
    bigint id PK
    uuid transaction_id FK
    enum from_status "nullable à la création"
    enum to_status
    string reason "nullable"
    timestamptz created_at
  }
```

```mermaid
stateDiagram-v2
  [*] --> PENDING
  PENDING --> APPROVED : approve
  PENDING --> REJECTED : reject avec motif
  APPROVED --> [*]
  REJECTED --> [*]
```

## Un ajout au-delà de l’énoncé : le carnet de bénéficiaires

L’énoncé demande de saisir une `counterparty` en texte libre. En pratique, une console d’opérations
ressaisit les mêmes bénéficiaires (Orange Money, MTN MoMo, un compte bancaire) à longueur de journée,
avec les fautes de frappe que cela implique — et une contrepartie mal orthographiée casse la recherche
et le rapprochement. Le dépôt ajoute donc un carnet de bénéficiaires réutilisables, relié aux
transactions par une clé étrangère `beneficiary_id` nullable en `ON DELETE RESTRICT`.

**C’est un ajout assumé, pas une exigence de l’énoncé.** Le compromis est posé ainsi : `counterparty`
reste obligatoire et la transaction fonctionne sans bénéficiaire, de sorte que le périmètre demandé est
livré entier et testé indépendamment ; le carnet n’est qu’un raccourci de saisie qui pré-remplit la
contrepartie. Si l’on devait revenir à la lettre de l’énoncé, supprimer le module et sa migration ne
toucherait aucune règle métier des transactions.

## Architecture et décisions

| Sujet | Décision | Pourquoi | Alternative |
|---|---|---|---|
| Monorepo | Workspaces npm avec `apps/api` et `apps/web` | Scripts et dépendances gérés au même endroit | Dépôts séparés |
| Accès aux données | TypeORM et migrations SQL écrites manuellement ; `synchronize` désactivé | Contrôle explicite du schéma et des contraintes | Synchronisation automatique ou migrations générées |
| Montant | `numeric(18,2)` en base, chaîne dans l’API et le web | Éviter la perte de précision des flottants | Nombre flottant ou unités mineures entières |
| Identifiants | UUID interne et référence lisible `TXN-…` unique | UUID non séquentiel pour les routes, référence pratique à communiquer | Référence séquentielle comme identifiant public |
| État et contraintes | Enums PostgreSQL et contraintes `CHECK` | Protéger les invariants même hors API | Validation uniquement dans l’application |
| Décision | Routes `approve` et `reject` dédiées | Distinguer clairement les commandes et leurs validations | `PATCH` générique du statut |
| Pagination | Décalage `page`/`limit`, tri `created_at DESC, id DESC` | Parcours simple et tri stable entre pages | Pagination par curseur |
| Recherche | `ILIKE` paramétré avec échappement de `\`, `%` et `_` | Recherche partielle sans interpréter ces caractères comme jokers | Index trigram ou recherche plein texte |
| État serveur web | TanStack Query, avec invalidation après mutation | Cache, revalidation et synchronisation des écrans | Copies manuelles en état local |
| Erreurs | Enveloppe JSON unique et `ApiError` côté web | Contrat commun pour validation et erreurs serveur | Formats par contrôleur ou réponse Nest par défaut |
| Écritures liées | `dataSource.transaction` et manager transactionnel | Transaction et historique restent atomiques | Écritures indépendantes via dépôts |
| Bénéficiaires | Table dédiée, `beneficiary_id` nullable sur `transactions`, `ON DELETE RESTRICT` | Éviter la ressaisie et les fautes de frappe sur la contrepartie, sans rendre le carnet obligatoire | Garder `counterparty` en texte libre uniquement |

## Transactions SQL et concurrence

La création insère la transaction et son événement initial dans la même transaction SQL. Une décision exécute un `UPDATE` conditionnel sur `id` et `status = 'PENDING'`, puis insère l’historique avec le manager transactionnel. En isolation PostgreSQL `READ COMMITTED`, les mises à jour concurrentes de la même ligne sont sérialisées : une seule réussit, l’autre constate le statut déjà traité et reçoit `409`.

Les tests e2e installent un déclencheur PostgreSQL qui force l’insertion d’historique à échouer. Ils vérifient qu’une création laisse zéro transaction et qu’une décision conserve le statut `PENDING` ainsi que son seul événement initial.

## Tests

- `npm test` couvre les neuf paires de statuts de `canTransition`.
- `npm run test:web` couvre la page de liste dans ses quatre états : chargement, erreur, aucune donnée et aucun résultat pour la recherche.
- `npm run test:e2e` utilise une vraie base PostgreSQL `*_test` : décisions, validations, statuts interdits à la création, UUID invalides ou absents, pagination et recherche, idempotence, concurrence et rollback après échec injecté.

`test:e2e` crée `transactions_test` si elle est absente, puis applique ses migrations. **Le rôle PostgreSQL doit avoir le droit `CREATEDB`** : c'est le cas du rôle créé par `docker compose`, mais pas forcément celui d'une installation PostgreSQL locale, auquel cas lancez `ALTER ROLE transactions CREATEDB;` en tant que superutilisateur. Ne pointez jamais `TEST_DATABASE_URL` vers une base de développement ou de production : le script refuse d'ailleurs toute URL dont le nom de base ne finit pas par `_test`.

## Compromis et limites

- Pas d’authentification ni de rôles : les commandes de reviewer ne sont pas protégées. L’historique
  enregistre donc *quand* et *pourquoi* une décision a été prise, jamais *par qui* : la colonne acteur
  arrivera avec l’authentification.
- La limitation de débit est globale (120 requêtes par minute et par IP) et comptée en mémoire : elle
  suppose un seul processus et une IP client fiable. Derrière un reverse proxy, il faudrait configurer `trust proxy`
  et un store partagé (Redis).
- Le carnet de bénéficiaires dépasse l’énoncé (voir la section dédiée) : il allonge la surface à
  relire. Le périmètre demandé reste livrable et testable sans lui.
- La référence publique `TXN-…` est séquentielle : elle révèle le volume d’activité. Acceptable pour un
  back-office interne, à dériver si elle devait être exposée publiquement.
- La pagination par décalage devient coûteuse sur de très grands volumes ; une pagination par curseur serait préférable à grande échelle.
- La recherche `ILIKE` n’a pas d’index trigram.
- Aucune opération de compensation n’annule une transaction déjà approuvée.

## Pistes d’amélioration

Authentification et rôle reviewer ; pagination par curseur ; index trigram ou recherche plein texte ;
observabilité avec journaux structurés et métriques ; intégration continue.

Dette assumée côté interface, hors du périmètre des 4 à 6 heures : la feuille de style n’est pas encore
tokenisée de bout en bout (les couleurs sémantiques le sont, pas toutes les nuances de gris), les icônes
sont des glyphes Unicode plutôt qu’un jeu vectoriel, et il n’y a pas de thème sombre.

## Usage de l’IA

Ce projet a été réalisé avec l'aide d'un assistant IA ; chaque partie a été relue, testée et est comprise par l'auteur.
