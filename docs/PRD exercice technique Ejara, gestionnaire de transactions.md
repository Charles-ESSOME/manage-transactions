# PRD : exercice technique Ejara, gestionnaire de transactions

Préparé pour Charles Essome · Stack imposée : NestJS (TypeScript), PostgreSQL, React · Délai : 5 jours à partir de l’envoi du 4 décembre 2026 · Effort estimé par Ejara : 4 à 6 h · Rendu : dépôt GitHub + README. À placer dans le dépôt sous `docs/PRD.md` et à donner en premier à l’agent (Claude Code, Codex).

## 0. Avant de coder (5 minutes)

- **Échéance** : cinq jours à partir du vendredi 4 décembre donnent probablement mardi 8 décembre. Le post-scriptum d’Ejara propose de s’adapter en cas de besoin : demander un court délai supplémentaire est légitime, et la qualité prime sur la vitesse.
- **Usage de l’IA** : l’énoncé n’en parle pas. Mentionne-le en une ligne dans le README et sois capable d’expliquer chaque choix : un entretien de suivi portera très probablement sur ton code. En cas de doute, pose la question à Adonis (adonis.simo@ejara.africa).
- **Dépôt** : crée un dépôt GitHub dès maintenant, avec de petits commits dès le début (l’historique est lu).

## 1. Objectif et lecture des critères

Livrer de bout en bout une petite application : **créer** des transactions, les **lister** (pagination et recherche), afficher le **détail**, **approuver ou rejeter** les transactions en attente, avec des **transitions de statut valides imposées côté serveur**. Ejara cherche un code propre, des choix solides et des décisions pragmatiques justifiées, pour 4 à 6 heures de travail : **peu de fonctionnalités, très bien faites**.

| Critère annoncé par Ejara | Ce que le correcteur regardera | Où c’est traité |
| --- | --- | --- |
| Architecture et implémentation de l’API (NestJS) | Modules, couches, DTO, filtre d’erreurs, configuration | §6, §8 |
| Conception de la base (relations, contraintes, intégrité) | Migrations, clés étrangères, CHECK, enums, index, transactions SQL | §5 |
| Dashboard React et architecture frontend | Structure, état serveur, formulaires, états d’interface | §7 |
| Logique métier, validation, gestion des erreurs | Machine à états, codes 400, 404, 409, messages | §4, §6 |
| Choix techniques, qualité, maintenabilité | README de décisions, tests, lint, commits | §3, §10, §15 |

## 2. Périmètre

**Obligatoire** (tiré de l’énoncé) : créer une transaction ; liste paginée avec recherche ; détail ; approuver ou rejeter une transaction en attente ; API REST avec validation ; transitions de statut valides imposées ; migrations et seed ; états de chargement, d’erreur et de liste vide ; README (installation, résumé des choix d’architecture et compromis, variables d’environnement).

**Valeur ajoutée, par ordre de priorité, si le temps le permet** : historique des changements de statut, filtre par statut, clé d’idempotence à la création, Swagger, tests de bout en bout, Docker Compose, CI GitHub Actions.

**Hors périmètre** (à écrire dans le README comme compromis) : authentification et rôles, conversion de devises, notifications, temps réel, déploiement, internationalisation complète.

## 3. Décisions d’architecture (à reprendre dans le README)

| Sujet | Décision | Pourquoi | Alternative |
| --- | --- | --- | --- |
| Dépôt | Monorepo `apps/api` et `apps/web` | Un seul lien à relire, un seul docker-compose | Deux dépôts |
| ORM | TypeORM avec migrations SQL écrites à la main, `synchronize: false` | Contraintes CHECK, enums et index explicites ; intégré à Nest | Prisma (CHECK en SQL brut) |
| Montant | `NUMERIC(18,2)` en base, **chaîne décimale** dans l’API | Jamais de flottant pour l’argent | Entiers en unité mineure |
| Identifiants | UUID (`gen_random_uuid()`) plus référence lisible `TXN-00000001` issue d’une séquence | Non devinable côté API, lisible pour le support | `bigserial` |
| Statuts | Enum PostgreSQL plus CHECK de cohérence | L’intégrité ne dépend pas que du code applicatif | Table de référence |
| Décision | `POST /transactions/:id/approve` et `/reject` | Intention explicite, motif obligatoire au rejet | `PATCH /:id/status` |
| Pagination | Offset plus total (page, limit, maximum 100), tri stable `created_at DESC, id DESC` | Un dashboard a besoin de numéros de page ; volumes modestes | Curseur (meilleur à grande échelle) |
| Recherche | `ILIKE` sur référence, contrepartie et description, jokers échappés | Simple et suffisant ; index trigram possible | Recherche plein texte |
| État serveur React | TanStack Query | Cache, chargement, erreurs, invalidation | Redux Toolkit / RTK Query |
| Erreurs | Format unique `{ error: { code, message, details, requestId } }` | Le frontend traite toutes les erreurs de la même façon | `problem+json` |
| Authentification | Absente | Hors énoncé ; documentée comme limite | JWT plus rôle « reviewer » |

## 4. Modèle de domaine et règles métier

**Transaction** : `id`, `reference`, `type` (DEPOSIT, WITHDRAWAL, TRANSFER), `amount`, `currency` (XAF, XOF, EUR, USD), `counterparty` (2 à 100 caractères), `description` (optionnelle, 255 maximum), `status`, `rejection_reason`, `created_at`, `updated_at`, `decided_at`.

**Machine à états**

- `PENDING` → `APPROVED`
- `PENDING` → `REJECTED` (motif obligatoire, 3 à 255 caractères)
- `APPROVED` et `REJECTED` sont **terminaux** : aucune sortie, même vers le même statut.

**Règles**

1. À la création, le statut est toujours `PENDING` ; le client ne peut pas le fournir.
2. Montant strictement positif, 2 décimales au plus, 12 chiffres avant la virgule au plus.
3. Devise dans la liste autorisée ; type dans l’enum.
4. Approuver ou rejeter uniquement depuis `PENDING` ; sinon réponse **409** `INVALID_STATUS_TRANSITION` avec le statut courant.
5. Une décision est **atomique** : mise à jour conditionnelle `WHERE status = 'PENDING'` et ligne d’historique dans la même transaction SQL (tout ou rien, voir section 5 bis). Deux décisions simultanées : une réussit, l’autre reçoit 409.
6. Montant, devise, type et contrepartie sont **immuables** après création (aucun endpoint de modification).
7. Chaque changement de statut écrit une ligne d’historique (de, vers, motif, date).
8. `decided_at` est renseigné si et seulement si le statut n’est plus `PENDING` ; `rejection_reason` si et seulement si le statut est `REJECTED` (contraintes CHECK).
9. **Idempotence** (valeur ajoutée) : en-tête `Idempotency-Key` optionnel ; même clé et même contenu renvoie la transaction existante (200) ; même clé et contenu différent renvoie 422.

## 5. Base de données

Une migration (ou deux) avec `up` et `down`, jouée par la CLI, jamais `synchronize`.

```sql
CREATE TYPE transaction_type   AS ENUM ('DEPOSIT', 'WITHDRAWAL', 'TRANSFER');
CREATE TYPE transaction_status AS ENUM ('PENDING', 'APPROVED', 'REJECTED');
CREATE SEQUENCE transaction_reference_seq;

CREATE TABLE transactions (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  reference        text NOT NULL
                   DEFAULT 'TXN-' || lpad(nextval('transaction_reference_seq')::text, 8, '0')
                   UNIQUE,
  type             transaction_type   NOT NULL,
  amount           numeric(18,2)      NOT NULL CHECK (amount > 0),
  currency         char(3)            NOT NULL CHECK (currency IN ('XAF','XOF','EUR','USD')),
  counterparty     text               NOT NULL CHECK (char_length(counterparty) BETWEEN 2 AND 100),
  description      text               CHECK (char_length(description) <= 255),
  status           transaction_status NOT NULL DEFAULT 'PENDING',
  rejection_reason text,
  idempotency_key  text UNIQUE,
  created_at       timestamptz        NOT NULL DEFAULT now(),
  updated_at       timestamptz        NOT NULL DEFAULT now(),
  decided_at       timestamptz,
  CONSTRAINT chk_decided_consistency CHECK (
    (status = 'PENDING' AND decided_at IS NULL)
    OR (status <> 'PENDING' AND decided_at IS NOT NULL)),
  CONSTRAINT chk_rejection_reason CHECK (
    (status = 'REJECTED' AND rejection_reason IS NOT NULL)
    OR (status <> 'REJECTED' AND rejection_reason IS NULL))
);

CREATE TABLE transaction_status_history (
  id             bigserial PRIMARY KEY,
  transaction_id uuid NOT NULL REFERENCES transactions(id) ON DELETE RESTRICT,
  from_status    transaction_status,
  to_status      transaction_status NOT NULL,
  reason         text,
  created_at     timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_transactions_created        ON transactions (created_at DESC, id DESC);
CREATE INDEX idx_transactions_status_created ON transactions (status, created_at DESC);
CREATE INDEX idx_history_transaction         ON transaction_status_history (transaction_id, created_at);
```

**Justifications à écrire dans le README** : `ON DELETE RESTRICT` car l’historique est un journal d’audit et aucune suppression n’est exposée ; `timestamptz` pour éviter les ambiguïtés de fuseau ; CHECK de cohérence pour que la base refuse un état impossible même si le code a un bug ; index adaptés au tri et au filtre par statut. Optionnel : extension `pg_trgm` et index GIN pour accélérer `ILIKE`.

**Décision atomique** (à reproduire dans le service, dans une transaction) :

```sql
UPDATE transactions
   SET status = 'APPROVED', decided_at = now(), updated_at = now()
 WHERE id = $1 AND status = 'PENDING'
RETURNING *;
-- 0 ligne : relire pour distinguer 404 (absente) et 409 (déjà décidée), puis ROLLBACK (version complète en section 5 bis)
INSERT INTO transaction_status_history (transaction_id, from_status, to_status)
VALUES ($1, 'PENDING', 'APPROVED');
```

## 5 bis. Transactions SQL : tout ou rien, retour à l’état initial

Toute opération qui écrit dans plusieurs tables s’exécute dans **une transaction SQL** : si une étape échoue, PostgreSQL annule tout ce qui précède (`ROLLBACK`) et les données reviennent exactement à leur état initial. Cette notion est au cœur du critère « intégrité des données » et de la règle 5.

**Deux notions à ne pas confondre.** La *transaction financière* du métier est une ligne de la table `transactions`, avec son statut. La *transaction SQL* est le mécanisme tout ou rien de la base. `PENDING` est un **état métier durable** (en attente de décision) : ce n’est pas une opération SQL interrompue, donc aucun rollback ne l’efface. Un rejet est une **décision** enregistrée avec son motif et son historique, pas un rollback. Le rollback intervient quand une **opération** (création, approbation, rejet) échoue en cours de route : exception applicative, contrainte violée, coupure de connexion, arrêt du serveur.

| Opération | Écritures regroupées dans une transaction | Si une étape échoue |
| --- | --- | --- |
| Création | Insertion dans `transactions` et ligne d’historique (de `null` vers `PENDING`) | Aucune ligne créée, ni transaction ni historique |
| Approbation ou rejet | Mise à jour conditionnelle du statut et ligne d’historique | Statut inchangé (`PENDING`), aucun historique |
| Seed | Insertions d’un lot | Le lot entier est annulé ou entièrement appliqué |
| Migration | PostgreSQL exécute les DDL dans une transaction ; TypeORM garde `migrationsTransactionMode` à `all` | Schéma inchangé si la migration échoue |

**Règles d’implémentation**

1. Une transaction par opération métier, ouverte dans le **service**, jamais dans le contrôleur. Avec TypeORM : `dataSource.transaction(async (manager) => { ... })`. La transaction est validée si la fonction se termine, annulée automatiquement si elle lève une exception, et la connexion est libérée dans tous les cas.
2. Toutes les écritures passent par le **`manager` transactionnel**. Piège : utiliser le dépôt injecté (`this.repo`) dans le callback écrit **hors** transaction, donc sans retour arrière.
3. Ne jamais avaler une erreur : un `try/catch` qui capture et continue provoque une validation partielle. Si on capture, on relance.
4. Transaction courte : aucun appel réseau ni attente à l’intérieur. Il n’y en a pas dans cet exercice ; avec un fournisseur de paiement réel, on ne garde pas une transaction ouverte pendant l’appel.
5. Niveau d’isolation par défaut (`READ COMMITTED`) suffisant : la décision repose sur une mise à jour conditionnelle atomique, donc deux décisions simultanées ne peuvent pas réussir toutes les deux. À justifier dans le README, sans passer en `SERIALIZABLE`.
6. Traduire les erreurs SQL : violation d’unicité (SQLSTATE `23505`) en 422 ou renvoi de l’existant pour l’idempotence ; violation de CHECK (`23514`) ou de clé étrangère (`23503`) en 400 ou 500 selon la cause, sans jamais exposer le message SQL ; le filtre global formate la réponse.
7. Idempotence : après une erreur d’unicité, PostgreSQL met la transaction en état avorté et refuse toute commande suivante. Utiliser `INSERT ... ON CONFLICT (idempotency_key) DO NOTHING RETURNING *`, puis lire la ligne existante si aucune ligne n’est renvoyée.

```ts
// Décision : statut et historique réussissent ensemble ou pas du tout
async decide(id: string, target: 'APPROVED' | 'REJECTED', reason?: string) {
  return this.dataSource.transaction(async (manager) => {
    const result = await manager
      .createQueryBuilder()
      .update(Transaction)
      .set({ status: target, rejectionReason: reason ?? null, decidedAt: () => 'now()', updatedAt: () => 'now()' })
      .where('id = :id AND status = :pending', { id, pending: 'PENDING' })
      .returning('*')
      .execute();

    if (result.raw.length === 0) {
      const current = await manager.findOne(Transaction, { where: { id } });
      if (!current) throw new NotFoundException();
      throw new ConflictException({ code: 'INVALID_STATUS_TRANSITION', currentStatus: current.status });
    }

    await manager.insert(TransactionStatusHistory, {
      transactionId: id, fromStatus: 'PENDING', toStatus: target, reason: reason ?? null,
    });
    return result.raw[0]; // toute exception ci-dessus annule la transaction : statut inchangé
  });
}

// Création : la transaction et sa première ligne d’historique, ensemble
async create(dto: CreateTransactionDto) {
  return this.dataSource.transaction(async (manager) => {
    const tx = await manager.save(manager.create(Transaction, dto));
    await manager.insert(TransactionStatusHistory, {
      transactionId: tx.id, fromStatus: null, toStatus: 'PENDING',
    });
    return tx;
  });
}
```

Le format de retour d’un `UPDATE ... RETURNING` varie selon la version de TypeORM : vérifie-le par un test plutôt que de le supposer.

**Prouver le retour à l’état initial**

- **Panne injectée à la décision** : faire échouer l’écriture d’historique (faux dépôt qui lève une exception, ou contrainte violée) pendant une approbation. Attendu : réponse en erreur, transaction toujours `PENDING`, `decided_at` vide, aucune ligne d’historique.
- **Panne injectée à la création** : même scénario ; attendu : aucune ligne dans `transactions`.
- **Concurrence** : deux décisions simultanées donnent une seule ligne d’historique.
- **Migration** : `up`, `down`, `up` sans erreur ; une migration qui échoue ne laisse aucune table à moitié créée.

**Limite assumée (à écrire dans le README)** : pas de saga ni de compensation (annuler une transaction déjà approuvée, remboursement). Un statut `CANCELLED` ou une écriture inverse est une piste d’amélioration, hors du périmètre de l’énoncé.

## 6. API REST

Préfixe `/api/v1`.

| Méthode | Route | Rôle | Succès | Erreurs |
| --- | --- | --- | --- | --- |
| POST | `/transactions` | Créer | 201 plus en-tête `Location` | 400, 422 |
| GET | `/transactions` | Lister (`page`, `limit`, `q`, `status`, `type`) | 200 | 400 |
| GET | `/transactions/:id` | Détail plus historique | 200 | 400 (UUID invalide), 404 |
| POST | `/transactions/:id/approve` | Approuver | 200 | 400, 404, 409 |
| POST | `/transactions/:id/reject` | Rejeter (corps : `reason`) | 200 | 400, 404, 409 |
| GET | `/health` | Santé, base incluse | 200 | 503 |
| GET | `/docs` | Swagger | 200 | — |

**Création** : corps `{ "type": "DEPOSIT", "amount": "15000.50", "currency": "XAF", "counterparty": "Orange Money", "description": "Dépôt agence Akwa" }`. Réponse : la transaction avec `id`, `reference`, `status: "PENDING"`, dates ; le montant est renvoyé en **chaîne**.

**Liste** : `{ "data": [...], "meta": { "page": 1, "limit": 20, "total": 57, "totalPages": 3 } }`. Règles : `page` ≥ 1 (défaut 1), `limit` de 1 à 100 (défaut 20), `q` nettoyé et limité à 100 caractères, `status` et `type` dans leurs enums. Une page au-delà de la dernière renvoie une liste vide, pas une erreur.

**Format d’erreur unique**

```json
{ "error": {
    "code": "INVALID_STATUS_TRANSITION",
    "message": "Impossible de rejeter une transaction déjà approuvée",
    "details": { "currentStatus": "APPROVED" },
    "requestId": "b2f1c7d0" } }
```

Codes : `VALIDATION_ERROR` (400, `details` liste des champs et messages), `NOT_FOUND` (404), `INVALID_STATUS_TRANSITION` (409), `IDEMPOTENCY_KEY_REUSED` (422), `INTERNAL_ERROR` (500, message générique sans détail interne).

**Validation des DTO** : `amount` chaîne conforme à `^\d{1,12}(\.\d{1,2})?$` et supérieure à 0 ; `currency` et `type` dans leurs enums ; `counterparty` nettoyée, 2 à 100 caractères ; `description` optionnelle, 255 maximum ; `ValidationPipe` avec `whitelist`, `forbidNonWhitelisted` et `transform` : un client qui envoie `status` ou `id` à la création reçoit 400. Identifiant de route validé par `ParseUUIDPipe`.

**Recherche** : requête paramétrée, jamais de concaténation ; échapper les caractères `\\`, `%` et `_` avant l’`ILIKE` pour qu’ils soient cherchés littéralement ; recherche et filtres combinables avec la pagination, le total reflétant les filtres.

## 7. Dashboard React

**Stack** : React, TypeScript, Vite, React Router, TanStack Query, React Hook Form avec zod, Tailwind (ou CSS Modules). Pas de Redux : l’état est surtout de l’état serveur.

**Écrans**

1. **Liste** `/transactions` : tableau (référence, date, type, contrepartie, montant formaté, badge de statut), recherche avec délai de 300 ms, filtre de statut, pagination (précédent, suivant, page x sur y, total), bouton « Nouvelle transaction ». L’état vit dans l’URL : `?page=2&q=mtn&status=PENDING`.
2. **Détail** `/transactions/:id` : toutes les informations, historique en chronologie, actions Approuver et Rejeter **actives seulement si le statut est PENDING** ; rejet via une boîte de dialogue avec motif obligatoire ; confirmation avant approbation.
3. **Création** (modale ou `/transactions/new`) : formulaire validé avec les mêmes règles que le serveur, erreurs par champ, erreurs 400 du serveur rattachées aux champs, bouton désactivé pendant l’envoi, puis redirection vers le détail.

**États obligatoires**

| Zone | États à gérer |
| --- | --- |
| Liste | Chargement (squelette) ; erreur avec bouton « Réessayer » ; vide « aucune transaction » avec appel à l’action ; vide « aucun résultat pour cette recherche » avec bouton de réinitialisation |
| Détail | Chargement ; 404 « transaction introuvable » ; erreur réseau |
| Mutations | En cours (bouton désactivé) ; succès (notification) ; échec (message du serveur) ; 409 : rafraîchir la transaction et expliquer qu’elle a déjà été traitée |

**Comportements** : conserver la page précédente affichée pendant le chargement de la suivante ; revenir à la page 1 quand la recherche ou le filtre change ; invalider liste et détail après une mutation ; montants formatés avec `Intl.NumberFormat` et la devise, dates avec `Intl.DateTimeFormat` en français ; accessibilité de base (libellés de champs, gestion du focus dans la boîte de dialogue, erreurs annoncées, statut en texte et pas seulement en couleur).

**Structure** : `src/app`, `src/features/transactions/{api,hooks,components,pages,schemas}`, `src/shared/{http,ui,utils}`. Un client HTTP typé unique qui transforme toutes les erreurs en un type `ApiError`.

## 8. Architecture backend et dépôt

```
.
├── apps/
│   ├── api/
│   │   ├── src/
│   │   │   ├── main.ts                 # ValidationPipe global, helmet, CORS, Swagger, arrêt propre
│   │   │   ├── app.module.ts
│   │   │   ├── config/                 # variables d’environnement validées au démarrage
│   │   │   ├── common/                 # filtre d’exceptions, requestId, pagination
│   │   │   ├── database/               # DataSource, migrations/, seeds/
│   │   │   └── transactions/
│   │   │       ├── transactions.controller.ts
│   │   │       ├── transactions.service.ts
│   │   │       ├── transaction-status.machine.ts   # fonction pure canTransition()
│   │   │       ├── entities/
│   │   │       └── dto/
│   │   └── test/                       # tests de bout en bout
│   └── web/
├── docker-compose.yml
├── .env.example
├── docs/PRD.md
└── README.md
```

**Principes** : contrôleur fin (HTTP uniquement) ; service = règles métier et transaction SQL ; machine à états pure, testée à part ; entité jamais exposée telle quelle (mapper vers un DTO de réponse) ; configuration validée au démarrage (l’application refuse de démarrer si une variable manque) ; `enableShutdownHooks` pour l’arrêt propre.

**Sécurité minimale** : `helmet`, CORS limité à `CORS_ORIGIN`, taille de corps limitée, limitation de débit (`ThrottlerModule`), requêtes paramétrées, aucun détail interne dans les erreurs, aucun secret dans le dépôt.

## 9. Données de test (seed)

- Commande `npm run seed`, **rejouable sans doublon** : insertion avec `ON CONFLICT (idempotency_key) DO NOTHING` et des clés fixes (`seed-0001`, `seed-0002`, …).
- Environ **60 transactions** : 40 % `PENDING`, 35 % `APPROVED`, 25 % `REJECTED` ; trois types ; quatre devises ; dates étalées sur 60 jours ; historique cohérent pour les transactions décidées.
- **Cas limites volontaires** : contrepartie avec accents et apostrophe ; description contenant `%` et `_` (teste l’échappement de la recherche) ; montants `0.01` et très élevé ; description de 255 caractères ; plus de 20 transactions `PENDING` pour tester la pagination.
- Le seed n’est **pas** dans une migration.

## 10. Tests attendus (par priorité)

1. **Machine à états** (unitaire) : les neuf paires de statuts ; seules `PENDING → APPROVED` et `PENDING → REJECTED` sont valides.
2. **Service** (unitaire, dépôt simulé) : création, décision, motif obligatoire au rejet.
3. **API de bout en bout** (`supertest`, base de test) : création (201) ; validation (400 : montant négatif, devise inconnue, champ interdit `status`) ; liste paginée (méta correctes, page hors limites = liste vide) ; recherche, y compris un `%` littéral ; détail 404 et UUID invalide 400 ; approuver puis ré-approuver (409) ; rejeter sans motif (400) ; **deux approbations simultanées** avec `Promise.all` (un 200, un 409) ; idempotence (même clé deux fois, une seule ligne).
4. **Frontend** (optionnel) : composant de liste dans ses quatre états, avec Testing Library et MSW.

**Atomicité** (à ajouter aux tests de bout en bout) : panne injectée pendant la création et pendant une décision ; vérifier qu’aucune écriture partielle ne subsiste (section 5 bis).

Commandes : `npm test`, `npm run test:e2e`, plus lint et vérification de types. Mieux vaut dix tests ciblés et fiables qu’un grand nombre superficiels.

## 11. Pièges attendus par le concepteur

Chaque piège est suivi de la parade.

**Base de données et intégrité**

- **Se reposer uniquement sur les DTO** : la base doit refuser seule un état impossible. *Parade* : CHECK (montant, cohérence statut/date/motif), enums, clés étrangères, unicité.
- **`synchronize: true`** au lieu de migrations. *Parade* : migrations écrites à la main, avec `down`, testées en `up`, `down`, `up`.
- **Montant en flottant** ou en `number` JavaScript ; `numeric` renvoyé en chaîne par le pilote puis converti sans précaution. *Parade* : `numeric(18,2)`, chaîne décimale dans l’API, validation du nombre de décimales, plafond avant le dépassement de colonne (qui provoquerait un 500).
- **Seed non rejouable** ou placé dans une migration. *Parade* : clés fixes et `ON CONFLICT DO NOTHING`.
- **Dates sans fuseau**. *Parade* : `timestamptz`, affichage localisé côté React.
- **Écritures multiples sans transaction** : statut modifié mais historique absent si la seconde écriture échoue. *Parade* : une transaction SQL par opération (section 5 bis) et un test de panne injectée.
- **Écrire hors transaction sans le voir** : dépôt injecté utilisé à la place du `manager` transactionnel, ou erreur avalée par un `try/catch`. *Parade* : tout passe par le `manager`, les erreurs sont relancées.
- **Erreur d’unicité dans la transaction** qui la laisse avortée. *Parade* : `ON CONFLICT DO NOTHING RETURNING *`.

**Logique métier**

- **Transitions vérifiées seulement dans le frontend**, ou dans le service avec un « lire puis écrire » exposé aux accès concurrents. *Parade* : mise à jour conditionnelle `WHERE status = 'PENDING'` dans une transaction, 409 sinon, test de concurrence.
- **Transitions oubliées** : ré-approuver, approuver une transaction rejetée, rejeter sans motif, passer au même statut. *Parade* : fonction pure `canTransition`, testée sur toutes les paires.
- **Le client peut fixer `status`, `id` ou `created_at` à la création** (affectation de masse). *Parade* : `whitelist` et `forbidNonWhitelisted`, statut forcé à `PENDING`.
- **Logique dans le contrôleur** ou service « fourre-tout ». *Parade* : contrôleur fin, règles dans le service, machine à états isolée.
- **Entité exposée telle quelle** dans les réponses. *Parade* : DTO de réponse.

**API, erreurs, liste**

- **Codes de statut approximatifs** (200 avec corps d’erreur, 500 pour une entrée invalide, 400 et 409 confondus). *Parade* : 400 validation, 404 absent, 409 conflit d’état, 422 clé d’idempotence réutilisée.
- **UUID invalide qui provoque un 500** de PostgreSQL. *Parade* : `ParseUUIDPipe`.
- **Fuite d’informations** : trace d’appels, message SQL, nom de table dans la réponse. *Parade* : filtre global d’exceptions, message générique pour les erreurs inattendues, détail dans les journaux seulement.
- **Formats d’erreur incohérents** d’une route à l’autre. *Parade* : un seul format, un seul filtre.
- **Pagination fragile** : pas de maximum de `limit`, `page` ou `limit` non numériques, tri sans départage (doublons ou trous entre les pages), total qui ignore les filtres. *Parade* : bornes validées, tri `created_at DESC, id DESC`, total calculé avec les mêmes filtres.
- **Recherche dangereuse** : concaténation SQL (injection), jokers `%` et `_` non échappés, recherche vide mal gérée. *Parade* : paramètres liés, échappement, test avec un `%` dans une description.

**Frontend**

- **États manquants** : chargement, erreur, liste vide, et surtout **différence entre « aucune donnée » et « aucun résultat pour cette recherche »**. *Parade* : les quatre états de la section 7.
- **Recherche à chaque frappe** sans délai, réponses qui arrivent dans le désordre, page non remise à 1, état perdu au rafraîchissement. *Parade* : délai de 300 ms, TanStack Query, état dans l’URL.
- **Données serveur copiées dans `useState`** ou récupérées avec un `useEffect` fait main sans annulation. *Parade* : TanStack Query, invalidation de la liste et du détail après chaque mutation.
- **Actions disponibles sur une transaction déjà décidée**, rejet sans motif, aucune confirmation, double clic. *Parade* : boutons actifs uniquement en `PENDING`, dialogue de rejet, bouton désactivé pendant l’envoi, et le serveur reste la référence (gérer le 409).
- **Types fragiles** : `any`, réponses non vérifiées, types dupliqués qui divergent. *Parade* : client HTTP typé, schémas zod pour les formulaires.
- **Accessibilité ignorée** : champs sans libellé, statut uniquement en couleur.

**Livraison**

- **README qui ne fonctionne pas sur un clone neuf** : c’est le piège le plus fréquent et le plus coûteux, car le correcteur lance le projet. *Parade* : tester à partir d’un clone propre et d’un volume Docker vierge (section 15).
- **Secrets ou `.env` dans le dépôt**, `node_modules` versionné, un seul énorme commit. *Parade* : `.gitignore`, `.env.example`, petits commits.
- **CORS non configuré** : le front ne parle pas à l’API. *Parade* : `CORS_ORIGIN` dans les variables d’environnement.
- **Sur-ingénierie** (Redux, microservices, authentification complète, temps réel) ou **sous-livraison** (pas de tests, pas de README, choix non justifiés). *Parade* : respecter le périmètre de la section 2 et expliquer les compromis.

## 12. Liste du nécessaire pour l’implémentation

**Prérequis machine** : Node.js LTS (22 ou 24), npm ou pnpm, Git, Docker avec Docker Compose, un compte GitHub, un client SQL (psql ou DBeaver) pour vérifier les contraintes, un agent de code (Claude Code ou Codex) lancé à la racine du dépôt. PostgreSQL via l’image `postgres:16-alpine`.

**Dépendances backend** : `@nestjs/common`, `@nestjs/core`, `@nestjs/platform-express`, `@nestjs/config`, `@nestjs/typeorm`, `typeorm`, `pg`, `class-validator`, `class-transformer`, `@nestjs/swagger`, `@nestjs/throttler`, `@nestjs/terminus` (santé), `helmet`, une validation d’environnement (`zod` ou `joi`), journaux structurés (`nestjs-pino`, optionnel). En développement : `@nestjs/testing`, `jest`, `ts-jest`, `supertest`, `eslint`, `prettier`, `ts-node`.

**Dépendances frontend** : `react`, `react-dom`, `react-router-dom`, `@tanstack/react-query`, `react-hook-form`, `zod`, `@hookform/resolvers`, `tailwindcss`. En développement : `vite`, `typescript`, `vitest`, `@testing-library/react`, `msw` (optionnel), `eslint`. À la racine : `concurrently` pour lancer l’API et le front ensemble. Utilise des versions stables récentes, de préférence pas publiées depuis moins de deux semaines.

**Variables d’environnement**

| Variable | Exemple | Utilisée par |
| --- | --- | --- |
| `DATABASE_URL` | `postgres://ejara:ejara@localhost:5432/transactions` | API |
| `PORT` | `3000` | API |
| `CORS_ORIGIN` | `http://localhost:5173` | API |
| `NODE_ENV`, `LOG_LEVEL` | `development`, `info` | API |
| `VITE_API_URL` | `http://localhost:3000/api/v1` | Front |
| `POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_DB` | `ejara`, `ejara`, `transactions` | Docker Compose |

**Scripts attendus** : à la racine `dev`, `build`, `lint`, `typecheck`, `test` ; dans l’API `migration:run`, `migration:revert`, `seed`, `test`, `test:e2e` ; dans le front `dev`, `build`, `test`.

**Docker Compose minimal** (la base ; l’API et le front peuvent suivre si le temps le permet) :

```yaml
services:
  db:
    image: postgres:16-alpine
    environment:
      POSTGRES_USER: ${POSTGRES_USER:-ejara}
      POSTGRES_PASSWORD: ${POSTGRES_PASSWORD:-ejara}
      POSTGRES_DB: ${POSTGRES_DB:-transactions}
    ports: ['5432:5432']
    volumes: [pgdata:/var/lib/postgresql/data]
    healthcheck:
      test: ['CMD-SHELL', 'pg_isready -U $${POSTGRES_USER:-ejara}']
      interval: 5s
      timeout: 3s
      retries: 10
volumes:
  pgdata:
```

## 13. Plan de réalisation (4 à 6 heures)

| Phase | Durée | Livrable | Vérification |
| --- | --- | --- | --- |
| 0. Mise en place | 30 min | Monorepo, base Docker, `.env.example`, lint, premier commit | `docker compose up -d db` fonctionne |
| 1. Base de données | 45 min | Migrations `up` et `down`, seed | Contraintes testées avec psql |
| 2. API | 90 min | Module transactions, DTO, machine à états, décisions atomiques, filtre d’erreurs, Swagger | Parcours complet avec curl |
| 3. Tests backend | 45 min | Tests unitaires et e2e prioritaires | Tous verts, dont la concurrence |
| 4. Frontend | 90 min | Liste, détail, création, tous les états | Parcours manuel complet |
| 5. Finition | 45 min | README, clone propre, relecture, commits | Check-list de la section 15 |

**Règle** : d’abord une tranche verticale complète (créer, lister, détail, décider) avant tout raffinement. Si le temps manque, couper dans cet ordre : démo en ligne, CI, filtre de type, tests frontend.

## 14. Travailler avec l’agent (Claude Code, Codex)

Mets ce fichier de règles à la racine : `CLAUDE.md` pour Claude Code, `AGENTS.md` pour Codex.

```
# Règles du projet
- Lire docs/PRD.md avant toute modification ; ne pas ajouter de fonctionnalité hors PRD.
- TypeScript strict, pas de any. ESLint et Prettier doivent passer.
- Migrations SQL écrites à la main (synchronize: false) ; chaque migration a un down.
- Aucune logique métier dans les contrôleurs ; les transitions passent par transaction-status.machine.ts.
- Montants : numeric en base, chaîne décimale dans l’API, jamais de number pour l’argent.
- Après chaque étape : lancer lint, typecheck et tests, et corriger avant de continuer.
- Petits commits (Conventional Commits). Ne jamais committer de .env ni de secrets.
- Si un choix est ambigu : prendre le plus simple et l’écrire dans le README (section Décisions).
```

**Cinq prompts, un par étape** (relis chaque diff avant de passer à la suite) :

1. *Base* : « Lis docs/PRD.md, sections 3, 5, 8 et 9. Crée le monorepo, le docker-compose avec la base, le `.env.example`, la migration (avec `down`) et le seed rejouable. Vérifie avec psql que les contraintes refusent un montant négatif et un statut incohérent. »
2. *API* : « Lis les sections 4 et 6. Implémente le module transactions : DTO validés, machine à états pure, décision atomique par mise à jour conditionnelle et historique dans la même transaction, transactions SQL explicites avec retour arrière complet en cas d’erreur (section 5 bis), filtre d’erreurs au format du PRD, pagination et recherche avec échappement des jokers, Swagger. »
3. *Tests* : « Lis la section 10. Écris les tests unitaires de la machine à états et du service, puis les tests de bout en bout, dont la double approbation simultanée. Fais-les passer. »
4. *Frontend* : « Lis la section 7. Construis liste, détail et création avec TanStack Query, état dans l’URL, recherche avec délai, et les quatre états de la liste. Gère le 409 sur les décisions. »
5. *Revue* : « Lis la section 11 et fais une revue critique du dépôt contre chaque piège ; liste les écarts, corrige-les. Rédige le README selon la section 15, puis vérifie les commandes depuis un clone propre. »

## 15. README attendu et vérification finale

**Plan du README** : 1. Présentation en deux lignes. 2. Stack. 3. Démarrage rapide (cinq commandes au plus). 4. Variables d’environnement (tableau). 5. Scripts. 6. API (résumé, lien Swagger, exemples `curl`). 7. **Architecture et décisions** (reprendre la section 3). 8. **Compromis et limites connues** (authentification absente, pagination par décalage, recherche `ILIKE`). 9. Tests. 10. Pistes d’amélioration (rôles et authentification, pagination par curseur, recherche trigram ou plein texte, observabilité). 11. Usage de l’IA, en une ligne.

```
cp .env.example .env
docker compose up -d db
npm install
npm run migration:run -w apps/api
npm run seed -w apps/api
npm run dev
```

**Vérification finale, avant l’envoi**

- Cloner le dépôt dans un autre dossier, suivre le README mot pour mot : l’application démarre.
- `docker compose down -v`, puis migrations et seed sur une base vierge ; relancer le seed sans doublon.
- Lint, vérification de types et tests au vert ; migrations `up`, `down`, `up` sans erreur.
- Parcours manuel : créer, rechercher un `%`, paginer, détail, approuver, ré-approuver (409 bien affiché), rejeter sans motif (refusé), liste vide, erreur (API arrêtée).
- Aucun secret dans l’historique ; `.env.example` présent ; `node_modules` ignoré.
- Dépôt accessible au correcteur (public, ou accès accordé).

**Message de rendu** (à adapter) :

> Bonjour, voici le lien du dépôt : \[URL\]. Le README détaille l’installation, les variables d’environnement, mes principaux choix d’architecture et les compromis. J’ai utilisé un assistant de code, en relisant et en testant chaque partie. Je reste disponible pour en discuter. Cordialement, Charles
