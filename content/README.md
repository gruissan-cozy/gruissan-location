# Contenu du site — modifiez ces fichiers pour mettre à jour le site
# Aucune connaissance technique nécessaire : ce sont de simples fichiers texte structurés.

## site.json
Identité du bien, coordonnées, réseaux/plateformes de réservation.

## tarifs.json
Tarification par saison (haute / moyenne / basse), en euros par semaine ou par nuit.

Les listes `inclus` et `options[].nom` sont **multilingues** : chaque entrée est
un objet `{ "fr": …, "en": …, "es": …, "de": … }`. Il en va de même pour
`periode_i18n` et `note_i18n` de chaque saison (les clés `periode` et `note`
d'origine restent en place, en français, pour les consommateurs historiques).
Le site affiche la langue de la page, avec repli sur le français ; les anciennes
chaînes françaises plates restent acceptées telles quelles (rien n'est inventé).
Seuls les montants (`prix_semaine`, `prix_nuit_min`, `prix`) restent des nombres :
ils ne changent jamais selon la langue.

La taxe de séjour figure à deux clés, toutes deux **provisoires et marquées
`a_valider: true`** tant que le propriétaire n'a pas confirmé le barème
communal de Gruissan auprès de la mairie :

- `taxe_sejour_par_nuit_personne` : le taux appliqué (adultes seulement, les
  mineurs sont exonérés) ;
- `plafond_par_nuit_et_personne` : le plafond « catégorie la plus basse » du
  régime **non classé**. Le calcul retient `min(taux, plafond)` par nuit et par
  personne : si le taux communal dépasse ce plafond, c'est le plafond qui
  s'applique. Le détail du récapitulatif de `/reserver` l'indique.

Cette clé est **optionnelle** : si le plafond est retiré du fichier, aucun
plafonnement n'est inventé, le taux brut s'applique tel quel et le site continue
de se construire normalement (aucune modification du code n'est nécessaire).

## disponibilites.json
Calendrier des disponibilités, mois par mois (à jour à la main).

## galerie/
Déposez vos photos dans public/images/galerie/ puis listez-les dans galerie.json,
et lancez `npm run images:build` : le script fabrique les variantes AVIF et WebP
(480/768/1200/1600 px) que le site sert sur mobile comme sur ordinateur, ainsi
que le recadrage 4:5 de la photo de héros. Une photo non déclinée n'est pas
publiée — c'est volontaire, pour ne jamais envoyer un JPEG de 300 Ko.

Chaque photo appartient à une pièce déclarée dans `categories` (séjour, chambres,
cuisine, salle-de-bain, terrasse, vue, exterieur). Une photo sans pièce reconnue
est rangée dans la catégorie de repli « autre » : aucune photo n'est perdue.
Les légendes (`alt`, `legende`) sont renseignées dans les 4 langues directement
dans le fichier. Le fichier reste modifiable sans toucher au code.

## site.json
Identité du bien, coordonnées, réseaux/plateformes de réservation.
`telephone`, `telephone_display` et `whatsapp` peuvent rester vides : les boutons
d'appel et WhatsApp sont alors masqués automatiquement (aucun faux numéro n'est affiché).
Pour WhatsApp, `whatsapp` accepte un numéro distinct du téléphone.

## proximite.json
Points d'intérêt à proximité avec leur distance en mètres depuis l'appartement.
Chaque point a un nom et une description dans les 4 langues.

## modeles-reponse.json
Réponses types insérables en un clic dans le champ de réponse de la messagerie
du back office (disponibilité, tarif, conditions…). Éditables ici, sans toucher
au code. Chaque modèle porte un `id`, une `categorie`, un `nom` en 4 langues et
un `texte` contenant des variables entre accolades (`{nom}`, `{dates}`…) :
une variable absente du message reste affichée telle quelle dans le texte,
elle n'est jamais remplacée par une valeur inventée.

## guide.json
Sections du guide d'accueil numérique (`/guide/`). Ce fichier fait foi sur la
**liste** des sections publiées :

- une section ajoutée ici est publiée même quand Supabase est configuré : les
  lignes de la table `guide_sections` n'écrasent que les textes des slugs déjà
  présents (le back office reste le lieu d'édition des textes, pas du sommaire) ;
- le tableau `retirees` liste les sections retirées : elles ne sont plus
  publiées, même si une ligne subsiste dans le back office.

Chaque section porte un `slug` (ancre du sommaire), un `titre` et un `contenu`
HTML dans les quatre langues, une `icone` et un `ordre`.

## acces.json
Page « Accès & arrivée » (`/acces/`) et blocs pratiques du guide. Deux natures
de données :

- **textes de l'hôte**, éditables dans les quatre langues : `residence.acces`
  (bâtiment, étage, code d'entrée, boîte à clés), `voiture.etapes` (itinéraire
  routier) et `voiture.sans_voiture` (train, avion, bus) ;
- **itinéraires mesurés** (`transports[]`) : distance routière et durée depuis
  la résidence, calculées sur les données OpenStreetMap (OSRM) — jamais saisies
  à la main. `mesure` conserve la source et la date du calcul, affichées sous le
  tableau ; la commande de recalcul est dans
  `docs/refonte/volet-6-guide-acces.md`.

`horaires.arrivee` et `horaires.depart` (format `HH:MM`) sont la **seule**
source des heures d'arrivée et de départ : la page, le guide et la FAQ les
reprennent. Une valeur mal formée n'est pas affichée.

Le ménage de fin de séjour et la caution ne sont pas dupliqués ici : ils restent
dans `tarifs.json` (option `menage`, clé `caution`), la même source que le devis.
