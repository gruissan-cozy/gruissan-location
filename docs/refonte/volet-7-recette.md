# Refonte — volet 7 : recette accessibilité et performance, tests de non-régression

**Date** : 2026-12-04 · **Périmètre** : `src/styles/global.css` (palette, focus,
mouvement réduit), `src/components/Vitrine.astro`, `Reservation.astro`,
`Guide.astro`, `Acces.astro`, `acces/*.astro`, `ConditionsGenerales.astro`,
`MentionsLegales.astro`, `PolitiqueConfidentialite.astro`,
`src/layouts/Layout.astro`, `tests/recette-vitrine.test.ts` (nouveau).
**Audit de départ** : [`audit-prod-2026-12.md`](./audit-prod-2026-12.md), §1
(méthode) et §4 (corrections priorisées : contrastes, cibles tactiles, poids).

## 1. Ce qui a été mesuré, et comment

L'audit de départ signalait lui-même la limite : « Non fait ici : Lighthouse/axe
(aucun Chrome sur l'hôte headless) ». La recette comble ce trou avec des mesures
reproductibles, sur le **build de production** servi localement.

| Outil | Version | Réglage |
|---|---|---|
| Lighthouse | 12.8 | profil mobile par défaut (Moto G4 émulé, réseau 4G lent), catégories `performance` + `accessibility` |
| axe-core | 4.14 | règles `wcag2a`, `wcag2aa`, `wcag21a`, `wcag21aa`, `wcag22aa`, `best-practice` |
| Chromium | 156 | `/usr/bin/chromium`, `--headless=new` |

Deux précautions rendent la mesure honnête :

- **Le serveur local compresse comme GitHub Pages.** Sans `gzip`, chaque page
  perdait 5 à 6 points de performance sur des octets que la production
  n'envoie jamais tels quels (`curl -I` sur le site public renvoie
  `content-encoding: gzip`, 18 Ko de HTML, 10,8 Ko de CSS). Serveur de recette :
  [`outils/recette-a11y.mjs`](./outils/recette-a11y.mjs) + le serveur statique
  décrit au §6.
- **Les captures sont prises au même viewport** (412 × 823, mobile) avant et
  après, sur le même build.

## 2. Résultat mesuré

### 2.1 Lighthouse mobile, quatre langues

| Langue | Performance avant | Performance après | Accessibilité avant | Accessibilité après |
|---|---|---|---|---|
| FR `/` | 99 | **99** | 96 | **100** |
| EN `/en/` | 99 | **99** | 96 | **100** |
| ES `/es/` | 99 | **99** | 96 | **100** |
| DE `/de/` | 99 | **99** | **93** | **100** |

Objectif de la tâche : ≥ 95 dans les deux catégories, sur les quatre langues.
Atteint. Les valeurs avant/après ci-dessus sont celles du même serveur
compressé. Sur un serveur **non** compressé (mesure de contrôle), le même code
donnait 93 à 95 en performance : l'écart venait entièrement de l'absence de
`gzip`, pas du site. La performance était donc déjà au niveau exigé par les
volets 1 à 6 (photos WebP/AVIF responsives, police auto-hébergée préchargée,
image LCP préchargée avec `imagesrcset`) ; **ce volet n'a pas eu à la corriger**.

Métriques après (identiques à 0,1 s près sur les quatre langues) :

| Métrique | Valeur |
|---|---|
| First Contentful Paint | 1,3 – 1,6 s |
| Largest Contentful Paint | 2,0 s |
| Total Blocking Time | 0 ms |
| Cumulative Layout Shift | 0 |
| Speed Index | 1,3 – 1,6 s |

### 2.2 axe-core : douze pages publiques

| Page | Violations avant | Violations après |
|---|---|---|
| Accueil FR / EN / ES | 1 (`color-contrast`, 93 nœuds) + 1 (`scrollable-region-focusable`, 2 nœuds) | **0** |
| Accueil DE | idem + 1 (`target-size`) | **0** |
| `/reserver/` FR / EN | 1 (`color-contrast`, 18 nœuds) | **0** |
| `/guide/` FR / DE | 1 (`color-contrast`, 18 / 13 nœuds) (+ 1 région défilante en DE) | **0** |
| `/acces/` FR / ES | 1 (`color-contrast`, 20 nœuds) | **0** |
| `/mentions-legales/` | 1 (`color-contrast`, 3 nœuds) | **0** |
| `/conditions-generales/` | 1 (`color-contrast`, 8 nœuds) + 1 région défilante | **0** |
| **Total** | **19 groupes de violations** | **0** |

Résumé machine : [`lighthouse-volet-7.json`](./lighthouse-volet-7.json)
(scores, métriques et audits en échec, avant/après, par langue).

## 3. Défauts trouvés et corrigés

### 3.1 Contrastes : une palette, pas cinquante correctifs

Les 93 nœuds en défaut de l'accueil se ramenaient à cinq teintes. Corriger
chaque usage aurait laissé le prochain composant réintroduire le défaut ; les
jetons de `global.css` ont donc été ajustés, avec la hiérarchie conservée.

| Jeton | Avant | Après | Contraste sur blanc | Usage |
|---|---|---|---|---|
| `--color-ink-400` | `#7a81a0` | `#5c6484` | 3,8 → **5,8:1** | texte secondaire, étiquettes de formulaire |
| `--color-ink-500` | `#6b7394` | `#4f5675` | 4,7 → **7,2:1** | texte courant, liens de navigation |
| `--color-mint-600` | `#059669` | `#047857` | 3,8 → **5,5:1** | sur-titres, texte vert, boutons |
| `--color-mint-700` | `#047857` | `#036048` | 5,5 → **7,6:1** | survol des boutons (toujours plus sombre que l'état normal) |
| `--color-sky-600` | `#0284c7` | `#0273ad` | 4,1 → **5,2:1** | liens « ciel », étiquette de saison basse |

Corrections d'usage qui ne pouvaient pas passer par un jeton :

- **Boutons d'action** : les 16 `bg-mint-500` portant du texte blanc (2,5:1)
  passent en `bg-mint-600` / `hover:bg-mint-700`. `mint-500` ne porte plus que
  des aplats décoratifs (pastilles, icônes), jamais de texte.
- **Barre de contact mobile et CTA d'appel** : `emerald-500` (2,5:1) et le vert
  WhatsApp `#25D366` (1,9:1) remplacés par `mint-600` et `#0b6b45`. Ces boutons
  n'apparaissent qu'une fois le téléphone renseigné dans `content/site.json` :
  ils étaient donc invisibles aux mesures, mais l'étaient aussi pour la recette —
  d'où la correction préventive.
- **Texte sur fond teinté** : `text-ink-700/60`, `/70`, `/80`, `text-ink-500/80`
  (opacités à 3,2 – 4,4:1) remplacés par `text-ink-500`, sur les cartes
  `sky-50`, `mint-50`, `blush-100`, `amber-100`.
- **Étiquettes de saison** : `text-amber-600` (3,2:1) → `text-amber-800` (7,1:1).
- **Carte tarifaire mise en avant** : le dégradé `mint-500 → sky-500` portait du
  texte blanc à 70 / 80 / 90 % d'opacité. Le dégradé passe en
  `mint-700 → sky-600` et les textes atténués en `text-mint-100` / blanc.
- **`text-ink-300` sur fond clair** (`#a8adc4`, 2,2:1) : remplacé par
  `text-ink-400` partout où le fond est clair. Il ne subsiste que sur les
  bandeaux `bg-ink-900` (7,0:1), où il est légitime.

### 3.2 Cibles tactiles

- Les flèches du calendrier (`w-10 h-10`, réduites à **18 × 40 px** dans leur
  conteneur flex, seul défaut `target-size` mesuré, en allemand) passent en
  `w-11 h-11 shrink-0` : 44 × 44 px, plus aucun écrasement.
- Barre d'action mobile : boutons de 48 px de haut.
- Sélecteur de langue : `min-h-9 min-w-9` autour de chaque lien.

### 3.3 Focus, régions défilantes, mouvement

- **Anneau de focus homogène** : `:where(a, button, summary, select, input,
  textarea, [tabindex]):focus-visible` (spécificité nulle, donc les composants
  qui dessinent déjà leur anneau gardent la main) — 55 `focus:outline-none`
  laissaient des liens et boutons entièrement sans repère au clavier.
- **Régions défilantes nommées** : la grille du calendrier, le barème
  d'annulation, les tableaux distances/transports et le barème des CGV
  deviennent `role="region"` + `tabindex="0"` + `aria-label` (titre du
  tableau). Sans cela, le contenu débordant n'était atteignable qu'à la souris.
- **`prefers-reduced-motion`** : défilement doux et transitions désactivés pour
  qui les a refusés.
- **Étiquettes de formulaire** : le `<select>` de quantité des packs, sur
  `/reserver/`, n'avait aucun nom accessible (les cases à cocher étaient
  étiquetées implicitement, lui non) ; il reçoit un `aria-label` construit sur
  le nom du pack et le libellé de quantité de la langue courante.

### 3.4 Ce qui n'a pas été touché

`/admin/` et `/tenant/` gardent leur palette (`bg-mint-500` y porte encore du
texte blanc). Ce sont des surfaces authentifiées, hors périmètre de la refonte
publique ; elles méritent leur propre passe, tracée en §5.

## 4. Tests de non-régression

`tests/recette-vitrine.test.ts` — 46 tests, sur trois familles :

1. **Devis instantané de l'accueil** : formulaire nommé et traduit, chaque
   `<label for>` pointant sur un champ existant (`devis-arrivee`,
   `devis-depart`, `devis-adultes`, `devis-mineurs`), total rendu par
   `devisInstantane` (aucun montant en dur, pas un seul `€` dans le gabarit),
   détail annoncé en `role="status"` + `aria-live`, CTA qui transmet les dates,
   et **même montant dans les quatre langues** pour un séjour donné.
2. **Présélection des dates depuis le calendrier** : chaque jour libre est un
   lien construit par `lienReserver` ; les deux paramètres produits sont au
   format ISO, avec `depart > arrivee` et au moins les nuits minimum de la
   saison — contrat que `/reserver/` lit et valide. Le défaut mesuré en
   production (31 liens identiques préremplissant le mois entier) est
   explicitement interdit.
3. **Rendu i18n et sections clés** : les 191 clés référencées par la vitrine
   (152 `tr`, 16 `b`, 5 `dv`, 18 `calTr`) existent et sont non vides dans les
   quatre langues ; les nouvelles sections sont réellement traduites et pas
   recopiées ; les 13 sections clés
   sont présentes, le devis reste dans le héro avant le récit d'accueil, la
   grille du calendrier est une région défilante nommée, les flèches restent à
   44 px avec `shrink-0`, et **aucune combinaison `bg-mint-500` + `text-white`
   ne peut revenir**.
4. **Palette accessible** : les jetons sont relus dans `global.css` et treize
   couples texte/fond réellement utilisés doivent atteindre 4,5:1. Revenir à
   l'ancienne palette casse le test, pas seulement la recette.

## 5. Ce qui reste ouvert

| Sujet | Mesure | Décision |
|---|---|---|
| CSS bloquant le rendu | 65 Ko (10,8 Ko compressés), ~450 ms sur 4G lente | non traité : l'inliner alourdirait les 28 pages ; à réévaluer si le CSS dépasse 80 Ko |
| Image LCP | 41 Ko (AVIF 768 px) pour 364 × 455 affichés, 48 Ko de marge estimée | marge faible, la variante 480 px est déjà proposée ; le gain réel serait < 40 ms |
| DOM | 894 éléments | sous le seuil d'alerte de Lighthouse (1 400) ; surveiller si des sections s'ajoutent |
| `/admin/` et `/tenant/` | `bg-mint-500` + texte blanc, `text-ink-*` opaques | hors périmètre : passe d'accessibilité dédiée à planifier |
| Émojis des saisons | ☀️ / 🍂 / 🌸 non rendus sur un hôte sans police émoji | choix de contenu assumé (repli texte présent) |

## 6. Rejouer la recette

```bash
# 1. build de production et service local compressé (comme GitHub Pages)
npm run build
node docs/refonte/outils/serveur-recette.mjs dist 4321

# 2. Lighthouse mobile, quatre langues
for L in "" en/ es/ de/; do
  npx --yes lighthouse "http://127.0.0.1:4321/gruissan-location/$L" \
    --only-categories=performance,accessibility \
    --chrome-flags="--headless=new --no-sandbox" --output=json --quiet \
    --output-path="/tmp/lighthouse-$L.json"
done

# 3. axe-core sur les douze pages publiques + captures mobile
npm i --prefix /tmp/audit --no-save axe-core puppeteer-core
RECETTE_DEPS=/tmp/audit/node_modules \
AXE_CORE=/tmp/audit/node_modules/axe-core/axe.min.js \
  node docs/refonte/outils/recette-a11y.mjs http://127.0.0.1:4321 /tmp/captures
```

Aucun de ces outils n'entre dans `package.json` : le lockfile npm 10 de la CI
reste intact, et la garde durable est le test Vitest (§4), pas la recette.

Les tests de non-régression, eux, tournent avec le harnais du dépôt :
`npx vitest run tests/recette-vitrine.test.ts`.
