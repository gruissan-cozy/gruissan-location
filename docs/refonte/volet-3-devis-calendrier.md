# Refonte — volet 3 : devis instantané sur l'accueil et présélection correcte des dates

**Date** : 2026-12-04 · **Périmètre** : `src/components/Vitrine.astro`,
`src/components/Reservation.astro`, `src/lib/sejour-preselection.ts`,
`src/lib/devis-site.ts`, `src/lib/pricing.ts` (type du taux), `src/i18n/devis.ts`,
`src/i18n/calendrier.ts`, `tests/`.
**Audit de départ** : [`audit-prod-2026-12.md`](./audit-prod-2026-12.md), §2 ligne
« Calendrier », §3.3 écarts 4 et 6, §4 corrections 2 et 6.

## 1. Défaut corrigé : 31 liens identiques dans le calendrier

Mesure de l'audit : chaque jour libre pointait vers `/reserver/?arrivee=<début>&depart=<fin>`
de **toute la plage libre**. En décembre, les 31 jours renvoyaient donc vers la
même demande du 1er au 31 — 31 nuits, aucun séjour plausible.

Règle appliquée désormais (`src/lib/sejour-preselection.ts`) : un clic sur un
jour libre propose un séjour type de **7 nuits** à partir de ce jour, borné

- vers le haut par la **fin de la plage libre réelle** (jamais une nuit
  occupée) : `construireMois` découpe `plageLibre` aux jours du mois rendu, donc
  `plageEtendue` la repousse sur la plage réellement libre (même source de
  disponibilités) avant de la borner — sinon un clic le 31 janvier proposait
  1 nuit alors que février est libre, sous le minimum de 2 nuits de la basse
  saison ;
- vers le bas par les **nuits minimum de la saison** du jour d'arrivée
  (`content/tarifs.json` : 7 en haute, 3 en moyenne, 2 en basse).

| Jour cliqué | Avant | Après |
|---|---|---|
| 1er décembre 2026 | 1er → 31 déc. (31 nuits) | 1er → 8 déc. (7 nuits) |
| 10 décembre 2026 | 1er → 31 déc. (31 nuits) | 10 → 17 déc. (7 nuits) |
| 28 décembre 2026 (janvier libre) | 1er → 31 déc. (31 nuits) | 28 déc. → 4 janv. (7 nuits) |
| 31 décembre 2026 (janvier libre) | 1er → 31 déc. (31 nuits) | 31 déc. → 7 janv. (7 nuits) |
| 31 janvier 2027 (février libre) | 31 janv. → 1er févr. (1 nuit) | 31 janv. → 7 févr. (7 nuits) |

Plage libre plus courte que le minimum de la saison → la plage entière est
proposée ; le formulaire `/reserver/` affiche alors son avertissement « séjour
minimum de N nuits », ce qui reste plus honnête qu'un lien mort. L'extension
s'arrête sur la première nuit occupée **ou « sur demande »** (partiel), et
jamais au-delà du séjour type : elle ne peut donc pas transformer un clic en
séjour d'un mois. Le libellé accessible du jour annonce le séjour proposé
(`calendrier.choisirSejourAccessible`, 4 langues), et la même règle tourne côté
serveur (rendu du mois) et côté client (bascule de mois sans rechargement) :
`nuitsMinDepuisSaisons` est sérialisé dans `calendrier-cfg` et `plageEtendue`
reçoit les plages occupées déjà présentes dans cette configuration.

## 2. Devis instantané sur l'accueil

Un bandeau de devis est rendu juste sous le héros : **arrivée, départ, adultes,
mineurs → total affiché sans changer de page**, plus un bouton
« Réserver ces dates » qui préremplit `/reserver/`.

- Dates par défaut : **aucune date en dur**. `premierSejourLibre` prend le
  premier jour libre à partir d'aujourd'hui et applique la même règle de séjour
  type. À défaut (tout occupé sur l'horizon d'un an), les champs restent vides
  et le message « choisissez vos dates » s'affiche.
- Le prix est chiffré côté client à chaque changement, avec la **même fonction**
  que la page de réservation ; le rendu serveur affiche déjà un montant, donc la
  page reste lisible sans JavaScript.
- Le minimum de nuits de la saison est signalé, comme sur `/reserver/` — dès le
  **premier rendu serveur**, pas seulement après une interaction.
- La taxe de séjour suit la même règle que `/reserver/` : taux absent →
  « Taxe de séjour à confirmer », montant jamais remplacé par « 0,00 € », et la
  mention finale (`devis.mentionSansTaxe`) annonce un prix hors taxe au lieu de
  prétendre la taxe incluse. Le bandeau, son détail et sa mention sont mis à
  jour par le même script client : le premier rendu et l'état après interaction
  affichent le même discours.

## 3. Prix identique sur l'accueil, le calendrier et `/reserver/`

Le calcul vivait déjà dans `src/lib/pricing.ts`, mais **chaque surface
construisait ses propres entrées** (saisons, taux de taxe, plafond, caution,
capacité) : deux constructions qui dérivent d'un cheveu annoncent deux prix pour
les mêmes dates.

`src/lib/devis-site.ts` porte désormais la construction unique :

- `configDevis(tarifs, capacite, lang)` → configuration sérialisable (saisons
  avec libellés déjà dans la langue de la page, caution, taux, plafond,
  capacité) ;
- `devisInstantane(config, demande)` → devis, par `computeQuote`.

`Vitrine.astro` (bandeau + dates préremplies par le calendrier) et
`Reservation.astro` appellent tous les deux ces fonctions. `tests/devis-site.test.ts`
vérifie le résultat (mêmes totaux que `computeQuote`, mêmes montants dans les 4
langues, dates issues du calendrier chiffrées à l'identique) **et** la source des
deux composants, pour qu'aucune surface ne réintroduise son propre mapping.

Type ajusté au passage : `DevisInput.taxeSejourParNuitPersonne` accepte
explicitement `null` (taux volontairement absent = montant « non calculable »,
jamais 0 €) — c'était déjà le comportement documenté et implémenté.

## 4. Aucune troisième source de disponibilités

Décision inchangée (`docs/roadmap/2026-11-reservation-disponibilites.md`, DA-1) :
le site est la source de vérité, lue par `plagesOccupees` — `sejours`
(`depart` exclusif) + `calendar_blocks` (`fin` inclusive).

Le bandeau de devis **ne lit aucune disponibilité** : il ne chiffre que des
dates et des voyageurs. Les seules dates proposées par défaut viennent de
`chargerDisponibilites`, donc de la même source que le calendrier (repli JSON
conservateur inclus). `tests/vitrine.test.ts` verrouille l'absence de retour de
la table `availability` et de tout import direct de `content/disponibilites.json`
dans le composant.

## 5. Recette

- `tests/sejour-preselection.test.ts` — 27 tests : séjour type, bornes de plage,
  minimum de saison, plages courtes, dates invalides, premier jour libre,
  extension au-delà du mois (`plageEtendue`, dont l'intégration
  `construireMois` → présélection sur le repli JSON livré).
- `tests/devis-site.test.ts` — 9 tests : construction de la configuration,
  identité des montants (surfaces et langues), garde de source des composants.
- `tests/vitrine.test.ts`, `tests/scripts-client.test.ts` — présélection côté
  serveur et côté client (`plageEtendue` aux deux endroits), configuration du
  bandeau sérialisée en JSON, annonce du minimum de nuits et de la taxe non
  calculable dès le rendu serveur.
- `npm run verify` (i18n → sécurité → `astro check` → tests → build).

Clé i18n morte retirée au passage : `calendrier.choisirAccessible` (remplacée
par `calendrier.choisirSejourAccessible`) disparaît de
`src/i18n/calendrier.ts` et de `tests/i18n.test.ts`.
