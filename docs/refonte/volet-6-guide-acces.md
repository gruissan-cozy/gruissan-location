# Refonte — volet 6 : guide local enrichi et page « Accès & arrivée »

**Date** : 2026-12-03 · **Périmètre** : `content/guide.json`, `content/acces.json`
(nouveau), `content/tarifs.json`, `content/faq.json`, `content/modeles-reponse.json`,
`src/components/Guide.astro`, `src/components/Acces.astro`, `src/components/acces/*`,
`src/pages/acces.astro` + `/en/`, `/es/`, `/de/`, `src/lib/acces.ts`,
`src/lib/contenu.ts`, `src/i18n/acces.ts`, `src/i18n.ts`, `src/layouts/Layout.astro`,
`src/components/Vitrine.astro`, `src/lib/seo.ts`, `scripts/generate-sitemap.mjs`, `tests/`.
**Audit de départ** : [`audit-prod-2026-12.md`](./audit-prod-2026-12.md), §4 ligne 10
(« Guide local enrichi 4 langues + page accès/arrivée »).

## Ce qui change

| Avant | Après |
|---|---|
| Guide : 12 sections d'intérieur (Wi-Fi, compteurs, poubelles) + « Bonnes adresses » en quatre puces, dont une distance non sourcée (« supérette à 200 m ») | 16 sections : les 11 d'origine, puis **plages**, **marchés**, **restaurants**, **activités**, **arriver sans voiture**, plus trois **blocs pratiques** rendus depuis les fichiers de contenu |
| Aucune page dédiée à l'arrivée : le visiteur devait ouvrir le guide puis le formulaire | Page **`/acces/`** (et `/en/`, `/es/`, `/de/`) : adresse, carte, itinéraire routier, gares et aéroports mesurés, stationnement, accès à la résidence, horaires, ménage, caution |
| Distances du quartier affichées uniquement sur l'accueil | Même source (`content/proximite.json`) reprise dans le guide et sur la page accès, jamais recopiée |
| Transports absents | 4 liaisons mesurées (Narbonne, Béziers, Béziers-Cap d'Agde, Montpellier-Méditerranée) + la ligne 12 Citibus |
| Horaires 16 h / 11 h publiés dans le guide mais « non fixés » dans la FAQ, et « 10 h » dans le modèle de réponse | `content/acces.json → horaires` devient la référence ; la page accès et le modèle de réponse l'utilisent. **Le guide garde encore ses heures en dur** (« à partir de 16 h », « départ avant 11 h ») : la déduplication reste à faire |

## Ce que l'audit reprochait

- **§4 ligne 10** : guide local pauvre et aucune page d'accès. C'est l'objet de ce volet.
- **§3.3 (contenu)** : le site ne disait pas comment on arrive, alors que les deux
  concurrents locaux en font un argument. La page accès répond aux cinq questions
  d'un voyageur qui a déjà choisi le logement : quelle adresse, quelle sortie,
  quelle gare, où se garer, à quelle heure entrer.
- **Distance inventée** : « supérette et boulangerie à 200 m » n'était adossée à
  aucune mesure. La section a été remplacée par les sections plages / marchés /
  restaurants / activités, qui ne citent que des points présents dans
  `content/proximite.json` (distances mesurées) ou des commerces sans distance.

## Distances : d'où elles viennent, comment les recalculer

Aucune distance n'est saisie à la main. Deux sources, toutes deux vérifiables :

1. **Cheminements du quartier** — `content/proximite.json` (déjà publié sur
   l'accueil) : plage du Grazel 450 m à pied, place du Cadran Solaire 180 m,
   Chalet 700 m, port 1,7 km, village 2 km, étang de l'Ayrolle 7,1 km, plage des
   Chalets 4,6 km.
2. **Liaisons gare / aéroport** — calcul d'itinéraire OSRM sur les données
   OpenStreetMap, depuis les coordonnées de `content/site.json` :

| Liaison | Distance | Durée |
|---|---|---|
| Gare de Narbonne (43.1905, 3.0051) | 14,2 km | 17 min |
| Gare de Béziers (43.3363, 3.2191) | 42,5 km | 35 min |
| Aéroport Béziers Cap d'Agde (43.3227, 3.3554) | 54,8 km | 43 min |
| Aéroport Montpellier-Méditerranée (43.5798, 3.9679) | 108,4 km | 77 min |

Recalcul (sans clé d'API, service public OSRM, données ODbL) :

```bash
# origine : coordonnées de content/site.json (Résidence Les Régates, 160 place de la Bonance)
# destination : coordonnées du transport
curl -s "https://router.project-osrm.org/route/v1/driving/3.1017,43.10959;3.0051,43.1905?overview=false&steps=false"
```

Arrondi à 100 m et à la minute, sans trafic. `content/acces.json → mesure` garde
la source et la date, affichées sous le tableau : une distance publiée sans sa
provenance ne se distingue pas d'une estimation.

Les coordonnées des gares et aéroports viennent de Nominatim (OpenStreetMap).
Les faits des sections marchés / restaurants / activités viennent de la page
« Les marchés à Gruissan » de l'office de tourisme
(`gruissan-mediterranee.com/activites-gruissan/les-marches/`) : marché du
village place Gibert lundi-mercredi-samedi 8 h-13 h, halle de la pêche tous les
matins, marchés de quartier du vendredi (Cadran Solaire), jeudi (Ayguades),
dimanche (Chalets) en été, nocturne du port le vendredi soir. Aucune adresse de
restaurant n'est citée nommément : elles changent d'une saison à l'autre, la page
renvoie à la liste tenue par l'office de tourisme.

## Sources uniques (aucune valeur dupliquée)

| Donnée | Fichier | Consommateur |
|---|---|---|
| Distances du quartier | `content/proximite.json` | accueil, guide, page accès (`lignesDistances`) |
| Liaisons gare / aéroport | `content/acces.json → transports` | guide, page accès (`TableTransports`) |
| Horaires arrivée / départ | `content/acces.json → horaires` (référence ; le guide et la FAQ portent encore la valeur en dur, déduplication à faire) | page accès, guide, FAQ |
| Ménage et caution | `content/tarifs.json` (`options[].id = menage`, clé `caution`) | devis, page accès, guide (`BlocPratique`) |
| Parking inclus | `content/tarifs.json` (`inclus[].id = parking`) | accueil, guide, page accès |

Les identifiants `id` ajoutés aux entrées `inclus` et `options` de
`content/tarifs.json` servent uniquement à cela : renommer une option dans les
quatre langues ne doit pas faire disparaître la mention du ménage d'une page.

## Sections du guide : qui fait foi

En production, les textes du guide viennent de la table `guide_sections`
(Supabase) — et la colonne `contenu` n'y porte que le français. La page
`/guide/` fusionne donc trois choses :

1. `content/guide.json` décide de la **liste** des sections publiées :
   `sectionsPubliees()` y ajoute les sections absentes du back office et écarte
   celles listées dans `retirees` ;
2. une ligne Supabase écrase les textes du même slug, langue par langue ;
3. pour les autres langues, le JSON statique fournit le corps traduit.

Deux conséquences, voulues :

- les cinq nouvelles sections apparaissent **sans migration** : elles n'existent
  pas dans `guide_sections`, elles sont servies par le JSON, dans les 4 langues ;
- l'ancienne section « Bonnes adresses » (slug `adresses`) est **retirée** :
  sans ce retrait, la ligne française du back office continuait d'afficher
  « supérette à 200 m » sur `/guide/` alors que les trois autres langues
  affichaient déjà le texte corrigé. `retirees` rend le retrait versionné et
  testé (`tests/contenu.test.ts`) au lieu de dépendre d'une manipulation dans
  `/admin/guide/`.
- une ligne du back office dont le slug n'est pas au catalogue est ignorée :
  sans ce filtre, une section créée dans l'admin avec un corps français seul
  afficherait du français sur `/en/`, `/es/` et `/de/`.

Les sections d'origine restent éditables dans `/admin/guide/` : leur slug est au
catalogue, donc leur ligne continue d'écraser le JSON.

## Textes

Tout passe par `src/i18n/acces.ts` (35 clés × 4 langues) et `src/i18n.ts` pour
la navigation (`nav.acces`). `npm run validate:i18n` est vert : 8 fichiers de
dictionnaire, parité stricte fr/en/es/de.

Aucune chaîne française ne subsiste sur `/en/`, `/es/`, `/de/` : vérifié sur le
`dist/` du build local page par page (recherche des marqueurs français
« Arrivée », « Départ », « Ménage », « Caution », « à pied », « Tarifs »,
« Mentions légales »…). Les seules occurrences de « Résidence » sont l'adresse
« Résidence Les Régates », nom propre publié dans les 4 langues.

## Détails d'implémentation

- `src/lib/acces.ts` (pur, testé dans `tests/acces.test.ts`) : formatage des
  distances (`14,2 km` en fr/es/de, `14.2 km` en en) et des durées, lien
  d'itinéraire OpenStreetMap (aucune clé d'API), lignes du tableau des distances,
  validation d'un horaire `HH:MM`, lecture du ménage / parking / caution depuis
  `tarifs.json` **par identifiant**, et `ID_BLOCS_GUIDE`, les ancres des blocs.
- Les ancres des blocs du guide sont exportées pour être testées : le tableau
  des transports a d'abord occupé `id="transports"`, déjà pris par la section
  éditoriale « Arriver sans voiture » — deux identifiants identiques dans la même
  page cassent le sommaire. Elles sont désormais `distances`,
  `gares-aeroports` et `pratique`, et un test échoue si un slug du guide les
  reprend.
- Une valeur douteuse ne s'affiche pas : horaire mal formé → ligne absente,
  coordonnée invalide → aucun lien d'itinéraire, option absente de
  `tarifs.json` → bloc masqué (jamais de « 0 € » ni d'heure inventée).
- Navigation : « Accès & arrivée » apparaît dans le menu à partir de `lg`
  seulement (à 768 px, sept entrées déborderaient), dans le pied de page partout,
  et dans le bloc « Guide » de l'accueil.
- SEO : `/acces/` est déclarée multilingue (`SECTIONS_MULTILINGUES`) donc reçoit
  ses variantes `hreflang` ; priorité 0.7 dans le sitemap, qui la découvre seul
  (28 adresses).

## Vérifications

```
npm run validate:i18n   ✅ 8 dictionnaires × 4 langues
npm run security:check  ✅
npm run check           ✅ 0 erreur
npm test                ✅ 1026 tests
npm run build           ✅ 39 pages, sitemap 28 adresses
```

Contrôles sur le `dist/` : valeurs identiques dans les 4 langues (450 m,
14,2 / 14.2 km, 42,5 / 42.5 km, 54,8 / 54.8 km, 108,4 / 108.4 km, 16:00,
11:00, 65 €, 800 €), sections `plages`, `marches`, `restaurants`, `activites`
présentes dans les 4 langues, `adresses` absente, aucun identifiant dupliqué.

## Reste à faire (hors volet, côté propriétaire)

- **Modalités d'accès** : bâtiment, étage, code d'entrée, emplacement de la place
  de parking et boîte à clés restent « à compléter » dans
  `content/acces.json → residence.acces` — un agent ne peut pas les inventer.
- **Horaires** : 16 h / 11 h sont ceux déjà publiés dans le guide ; la FAQ garde
  son badge « à valider » tant que le propriétaire ne les a pas confirmés.
- **Wifi** : nom du réseau et mot de passe toujours à saisir dans
  `/admin/guide/` (section `wifi`).
- **Photos** salle de bain / terrasse / extérieur : inchangé, volet 1.
