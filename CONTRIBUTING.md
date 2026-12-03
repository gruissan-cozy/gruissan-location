# Contribuer — harnais de développement

Ce document décrit **comment travailler sur ce dépôt** : les commandes du
harnais, les règles à respecter et la définition de « terminé ». À lire avant
toute modification, par un humain comme par un agent de développement.

---

## 1. Le harnais : une seule commande fait foi

```bash
npm ci              # installe les dépendances (lock à jour avec npm 10)
npm run dev         # serveur de développement (http://localhost:4321/gruissan-location/)
npm run check       # diagnostics LSP Astro/TypeScript — DOIT afficher 0 erreur
npm test            # tests unitaires Vitest — DOIT être tout vert
npm run verify      # LE GATE COMPLET : i18n → sécurité → LSP → tests → build
npm run images:build # régénère les variantes AVIF/WebP après un ajout de photo
```

**Règle d'or : `npm run verify` doit passer avant chaque push.** C'est
exactement ce que la CI exécute. Si ça passe en local, ça passe en CI.

Détail de `verify` (dans cet ordre) :

| Étape | Commande | Ce qu'elle garantit |
|---|---|---|
| 1. i18n | `npm run validate:i18n` | Parité stricte des clés entre fr/en/es/de |
| 2. Sécurité | `npm run security:check` | OWASP : secrets, RLS, injections, `npm audit` |
| 3. LSP | `npm run check` | 0 erreur de type dans les `.astro` et `.ts` |
| 4. Tests | `npm test` | Comportement vérifié (pricing, i18n, contenu, helpers) |
| 5. Build | `npm run build` | Le site se compile (17 pages) |

---

## 2. Règles non négociables

1. **Quatre langues, toujours.** Toute chaîne visible par un visiteur doit
   exister en `fr`, `en`, `es` **et** `de`. Le script de validation bloque le
   build sinon. Ne jamais laisser une langue de côté « pour plus tard ».
2. **Aucun secret dans le code.** Jamais de token, clé ou mot de passe en dur.
   Les secrets vivent dans les *GitHub Secrets* et sont injectés au build.
   Le scanner de sécurité échoue si un secret apparaît.
3. **Open source uniquement.** Pas de dépendance propriétaire ni de service
   externe payant. Le back office repose sur Supabase (offre gratuite).
4. **La branche `main` est protégée.** Tout passe par une pull request avec la
   CI verte. Le push direct est refusé, même pour l'administrateur.
5. **Commentaires et messages en français.** Le code (identifiants, API) reste
   en anglais ; les commentaires, les commits et l'interface en français.
6. **Ne jamais affaiblir la garde admin.** `ALLOWED_EMAIL` dans
   `src/layouts/AdminLayout.astro` et `src/pages/admin/index.astro`, ainsi que
   les politiques RLS (migrations), verrouillent l'accès à
   `gruissancozy@gmail.com`. Toute modification de ces fichiers doit être
   justifiée et testée.

---

## 3. Méthode de travail (workflow PR)

```bash
# 1. Partir de main à jour
git fetch origin main && git checkout -b feat/ma-fonctionnalite origin/main

# 2. Développer, en vérifiant souvent
npm run check && npm test

# 3. Gate complet avant de pousser
npm run verify

# 4. Pousser et ouvrir la PR
git push -u origin feat/ma-fonctionnalite
gh pr create --base main --fill

# 5. Attendre la CI verte, puis merger en squash
gh pr checks --watch
gh pr merge --squash --delete-branch
```

Le merge sur `main` déclenche automatiquement le déploiement GitHub Pages.

**Nommage des branches** : `feat/…` (fonctionnalité), `fix/…` (correctif),
`docs/…`, `chore/…`, `security/…`.

---

## 4. Où se trouve quoi

```
content/*.json          Contenu éditable (site, tarifs, dispos, galerie, packs, guide, proximité)
src/i18n.ts             Traductions principales (fr/en/es/de) + SEO
src/i18n/{admin,booking,guide}.ts   Traductions par domaine (mêmes 4 langues)
src/pages/              Pages (index, guide, reserver, admin/*)
src/components/         Composants (Vitrine, Reservation)
src/layouts/            Layouts (Layout vitrine, AdminLayout back office)
src/lib/                Logique réutilisable (supabase, admin-runtime, pricing)
scripts/                Outils du harnais (validate-i18n, security-check, build-images)
src/data/               Manifeste généré des images optimisées (ne pas éditer)
public/images/          Photos d'origine + variantes générées (optimisees/)
tests/                  Tests unitaires Vitest
migrations/             Schéma Supabase + politiques RLS
.github/workflows/      CI (ci.yml) et déploiement (deploy.yml)
```

**Principe** : le contenu éditorial vit dans `content/*.json` (jamais en dur
dans les composants) ; la logique testable vit dans `src/lib/` ; les pages
assemblent.

---

## 5. Tests

- Framework : **Vitest** (`npm test`). Les tests sont dans `tests/*.test.ts`.
- **Toute logique nouvelle doit être testée.** Une fonction dans `src/lib/`
  sans test est considérée comme incomplète.
- Privilégier des tests rapides et déterministes : pas de réseau, pas de
  dépendance à l'horloge réelle ou au système de fichiers.
- Tester aussi les **cas limites** (valeurs vides, dates inversées, calculs à
  zéro) et pas seulement le chemin nominal.
- Avant d'écrire une fonctionnalité, écrire le test qui échoue (TDD) est la
  méthode recommandée.

---

## 6. Pièges connus (à ne pas redécouvrir)

- **Lock et npm 10.** La CI utilise Node 22 → npm 10. Régénérer le lock avec
  `npx -y npm@10 install` ; un lock produit par npm 11 casse `npm ci`.
- **`prebuild` lance `validate:i18n`.** Un `npm run build` échoue si les clés
  i18n ne sont pas alignées — c'est voulu.
- **`astro check` fait partie du gate.** Une erreur de type non détectée par le
  build fait échouer la CI : lancer `npm run check` régulièrement.
- **Le nom du job CI est `build`** et il est référencé par la protection de
  branche. Ne pas le renommer.
- **Le contenu admin est masqué par défaut dans le HTML.** Ne pas retirer les
  classes `hidden` initiales : c'est la défense en profondeur côté interface.
- **Toute photo ajoutée passe par `npm run images:build`.** Le script
  (`scripts/build-images.mjs`, `sharp`, open source) décline chaque photo de
  `content/galerie.json` en AVIF et WebP aux largeurs 480/768/1200/1600, plus
  un recadrage 4:5 pour le héros, et réécrit `src/data/manifeste-images.json`.
  Sans lui, `tests/images.test.ts` échoue : une photo sans variante n'est pas
  publiée (pas de JPEG de 300 Ko sur mobile).

---

## 7. Notifications des nouvelles demandes

Le back office suit les demandes **non lues** (colonne `messages.lu_at`,
migration `migrations/0005_demandes_lues.sql`) : badge dans la navigation,
carte de comptage au tableau de bord, filtre « Non lues » et marquage lu /
non lu persistant dans `/admin/messages/`. Logique pure dans `src/lib/lu.ts`
(testée dans `tests/lu.test.ts`).

> ⚠️ **Migration 0005 à appliquer à la main** (SQL Editor de Supabase).
> Le token d'administration n'est pas disponible pour les agents de code.
> Sans elle, le suivi dégrade proprement (bandeau explicite, compteur
> masqué) et le reste du back office reste utilisable.

**Alerter le propriétaire en dehors de `/admin/`** (Telegram, e-mail,
notification GitHub) : le site est statique, rien ne tourne en permanence.
Les options possibles, leurs prérequis (token de bot, clé d'API, fournisseur
SMTP, clé Supabase de lecture) et leurs limites sont détaillées dans
[`docs/notifications.md`](docs/notifications.md). Aucune n'est implémentée :
aucun identifiant n'est disponible et le propriétaire a exclu tout service
payant. **Toute nouvelle option doit être documentée avant d'être codée.**

---

## 8. Suivi des revenus et exports (issue #20)

`/admin/revenus/` affiche quatre indicateurs calculés sur les séjours
**confirmés et terminés** : chiffre d'affaires (par mois, par saison, par
année), taux d'occupation (par mois et sur l'année), prix moyen par nuit,
et part des séjours sans prix renseigné. La page exporte les séjours et
les messages en CSV.

Logique pure dans `src/lib/revenus.ts` (testée dans
`tests/revenus.test.ts` et `tests/revenus-export.test.ts`). Points
importants :

- **Répartition au prorata des nuits** : un séjour à cheval sur deux mois
  n'est pas compté en entier dans le premier mois. Les centimes perdus
  par les arrondis sont repris sur le dernier mois.
- **Un prix absent n'est jamais inventé** : le séjour reste visible et
  compté dans « sans prix », mais ne contribue ni au chiffre d'affaires
  ni au prix moyen — sinon les totaux seraient faussés.
- **CSV** : séparateur `;` (Excel français), BOM UTF-8 (sinon les accents
  sont relus en Windows-1252), guillemets doublés, fin de ligne Windows.
- **Injection de formules** : toute valeur commençant par `=`, `+`, `-`,
  `@` ou une tabulation est préfixée d'une apostrophe — sans cela, un nom
  de client saisi comme `=HYPERLINK(...)` s'exécuterait à l'ouverture du
  tableur.

> ⚠️ **Migration 0003 à appliquer à la main** (SQL Editor de Supabase).
> Tant que la table `sejours` n'existe pas, `/admin/revenus/` affiche un
> bandeau explicite, la carte de chiffre d'affaires du tableau de bord
> reste masquée et les autres compteurs fonctionnent toujours.

---

## 9. Taxe de séjour, tâches entre séjours et modèles de réponse (issue #22)

Trois fonctions du back office, chacune adossée à une logique **pure**
testée (`tests/*.test.ts`) :

**1. Taxe de séjour — `/admin/taxe-sejour/`.** Montant par séjour =
`nuits × personnes × taux`, le taux étant lu dans `content/tarifs.json`
(`taxe_sejour_par_nuit_personne`) et **jamais codé en dur**. La page
affiche aussi un récapitulatif par année (total collecté, séjours
assujettis, nuits) pour la déclaration en mairie, avec un filtre par
année et un export CSV.

Côté **devis de la page `/reserver`** (`src/lib/pricing.ts`), le calcul est
distinct : la taxe ne s'applique qu'aux **adultes** — les mineurs sont
exonérés. Le formulaire collecte donc adultes et mineurs séparément, et le
récapitulatif affiche le détail `adultes × nuits × taux`. Le taux vient de
l'unique constante `TAUX_TAXE_SEJOUR_PAR_NUIT_PERSONNE` (lue dans
`content/tarifs.json`) ; sa valeur actuelle est provisoire et reste à
confirmer auprès de la mairie de Gruissan.

Le meublé étant **non classé** (DA-2), le taux est en plus **plafonné au tarif
de la catégorie la plus basse** : `content/tarifs.json` porte
`plafond_par_nuit_et_personne` (marqué `a_valider: true`), et le calcul retient
`min(taux, plafond)` par nuit et par personne assujettie (`tauxPlafonne`). Le
détail exporté (`taxeSejourDetail.tauxApplique`, `.plafond`,
`.plafondApplique`) permet au récapitulatif d'afficher le taux réellement
appliqué et de mentionner le plafond quand il mord, dans les 4 langues. Sans
plafond exploitable, le taux brut s'applique : aucune valeur légale n'est
inventée.

Le devis public applique en plus la **capacité du logement**
(`content/site.json`, clé `capacite`) : `computeQuote` retourne `null` dès que
`adultes + mineurs` la dépasse, et le formulaire plafonne les options
« Mineurs » à ce qu'il reste de capacité. Un devis sans `capacite` fournie
n'est pas plafonné (le calcul ne l'invente pas).

- Un taux absent n'est **jamais remplacé par une valeur approchante** :
  le séjour reste visible, le montant est « non calculable » et le cas
  est signalé au propriétaire.
- Seuls les séjours « confirmé » et « terminé » sont assujettis.
- Un séjour à cheval sur deux années est **ventilé nuit par nuit**
  (`repartirNuitsParAnnee`) ; chaque année est arrondie au centime et le
  solde est repris sur la dernière.
- **Cas particuliers signalés mais non tranchés** : exonérations
  possibles, plafond de nuits par personne. Ce que le propriétaire doit
  vérifier (barème communal, code communal des communes touristiques) est
  détaillé sur la page et dans `src/lib/taxe-sejour.ts`.
- Dégradation : bandeau « migration requise » si `sejours` (0003)
  manque, bandeau dédié si le taux manque dans `tarifs.json`.

**2. Tâches entre séjours — `/admin/taches/`.** Liste type (ménage,
remise des clés, état des lieux…) rattachée à un séjour, case à cocher,
horodatage de réalisation (`fait_le`), libellé libre, progression par
séjour et filtre « tâches restantes ».

- Stockage : **table dédiée `sejour_taches`** (migration
  `0006_sejour_taches.sql`), et non colonne `jsonb` sur `sejours` — la
  justification (clé étrangère + cascade, politiques RLS propres,
  interrogations par ligne) est écrite dans l'en-tête de la migration.
- Le libellé de la liste type est **dupliqué** dans `libelles` au moment
  de la création : une tâche reste lisible si la liste type change.
- Contraintes : une tâche non faite ne peut pas porter d'horodatage ;
  la suppression d'un séjour emporte ses tâches.
- Dégradation : bandeau « migration requise » (0006) ; la case reste
  cochable localement mais n'est pas persistée.

**3. Modèles de réponse — messagerie `/admin/messages/`.** Sélecteur
insérable en un clic dans le champ de réponse, substitution de
`{nom}` / `{dates}` / `{email}` / `{telephone}` / `{statut}`.

- Les variables **non connues ne sont jamais remplacées par une valeur
  inventée** : elles restent affichées telles quelles et sont listées
  comme « à compléter ».
- Contenu éditable dans `content/modeles-reponse.json` (aucune table,
  aucun objet SQL) : un modèle cassé est désactivé, jamais inséré.
- Le rendu est du texte brut (aucune balise HTML ajoutée) et les
  accolades contenues dans une valeur sont échappées.

> ⚠️ **Migration 0006 à appliquer à la main** (SQL Editor de Supabase).
> Le token d'administration n'est pas disponible pour les agents de code.
> Sans elle, `/admin/taches/` affiche un bandeau explicite et le reste du
> back office reste utilisable (la case est cochable sans persistance).

---

## 10. Définition de « terminé »

Une tâche est terminée quand :

- [ ] `npm run verify` passe intégralement ;
- [ ] les textes existent dans les 4 langues ;
- [ ] la logique nouvelle est couverte par des tests ;
- [ ] la PR est ouverte, la CI verte, puis mergée en squash ;
- [ ] le déploiement GitHub Pages a réussi et le site répond en 200.

---

## 11. Exécution autonome d’un lot d’issues demandé

Quand le propriétaire demande explicitement de traiter un lot d’issues en autonomie,
continuer sans attendre une nouvelle consigne entre les issues :

1. Lire les issues ouvertes du lot et leurs critères d’acceptation, puis les ordonner
   par dépendances.
2. Pour chaque issue, développer et tester le livrable, lancer `npm run verify`,
   ouvrir une PR qui référence l’issue avec `Closes #N`, attendre les contrôles CI,
   puis merger la PR avant de commencer l’issue suivante.
3. Après chaque merge, synchroniser la branche de travail avec `origin/main` et
   relancer le gate complet avant la PR suivante.
4. Ne demander une décision que si une information métier essentielle manque,
   si un secret doit être fourni, ou si une opération de production/destructive
   exige une validation humaine.
5. Si un déploiement ou une configuration manuelle bloque la production, finir et
   merger tout ce qui peut l’être sans risque, puis remettre au propriétaire une
   liste exacte des étapes manuelles restantes. Ne jamais présenter le code livré
   comme une fonctionnalité déployée ou opérationnelle avant vérification réelle.
6. Prévenir le propriétaire quand toutes les issues du lot sont terminées, ou dès
   qu’un blocage réel empêche de poursuivre ; ne pas s’arrêter simplement après
   avoir rédigé un plan ou ouvert une PR.
