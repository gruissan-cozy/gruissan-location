/**
 * Carte de l'emplacement — intégration OpenStreetMap, sans clé d'API.
 *
 * Le service est ouvert et gratuit (données sous licence ODbL) : aucun compte,
 * aucun secret en dur, ce que le dépôt exige. Les coordonnées viennent de
 * `content/site.json` (les mêmes que le `geo` du JSON-LD), jamais du composant.
 *
 * L'iframe de la vitrine est chargée en `loading="lazy"` : aucun appel tiers
 * avant que le visiteur n'atteigne la section « Emplacement ».
 */

/** Point géographique publié par `content/site.json`. */
export interface Coordonnees {
  latitude: number;
  longitude: number;
}

/**
 * Demi-côté de la fenêtre d'intégration, en degrés (~ 0,006° ≈ 700 m) :
 * assez large pour situer la plage et le village, assez serré pour que la
 * résidence reste lisible.
 */
export const DEMI_COTE_CARTE = 0.006;

/** Zoom du lien plein écran : le quartier, pas le département. */
export const ZOOM_CARTE = 17;

/**
 * Coordonnées exploitables : deux nombres finis dans les bornes terrestres.
 * Une valeur absente ou aberrante ne produit aucune carte (pas de carte vide).
 */
export function coordonneesValides(
  coordonnees: Partial<Coordonnees> | null | undefined,
): coordonnees is Coordonnees {
  const latitude = coordonnees?.latitude;
  const longitude = coordonnees?.longitude;
  return (
    typeof latitude === 'number' &&
    Number.isFinite(latitude) &&
    latitude >= -90 &&
    latitude <= 90 &&
    typeof longitude === 'number' &&
    Number.isFinite(longitude) &&
    longitude >= -180 &&
    longitude <= 180
  );
}

/** Côté de la fenêtre : une valeur aberrante retombe sur `DEMI_COTE_CARTE`. */
function coteValide(demiCote: number | undefined): number {
  return typeof demiCote === 'number' && Number.isFinite(demiCote) && demiCote > 0
    ? demiCote
    : DEMI_COTE_CARTE;
}

/**
 * URL de la carte intégrée (`<iframe>`), centrée sur le point avec un marqueur.
 * Chaîne vide si les coordonnées ne sont pas exploitables.
 */
export function urlCarteOsm(
  coordonnees: Partial<Coordonnees> | null | undefined,
  demiCote: number = DEMI_COTE_CARTE,
): string {
  if (!coordonneesValides(coordonnees)) return '';
  const cote = coteValide(demiCote);
  const { latitude, longitude } = coordonnees;
  const bbox = [longitude - cote, latitude - cote, longitude + cote, latitude + cote]
    .map((valeur) => valeur.toFixed(5))
    .join('%2C');
  return `https://www.openstreetmap.org/export/embed.html?bbox=${bbox}&layer=mapnik&marker=${latitude}%2C${longitude}`;
}

/**
 * Lien vers la carte complète, dans un nouvel onglet (repli de l'intégration
 * et sortie pour les lecteurs d'écran). Chaîne vide sans coordonnées.
 */
export function lienCarteOsm(
  coordonnees: Partial<Coordonnees> | null | undefined,
  zoom: number = ZOOM_CARTE,
): string {
  if (!coordonneesValides(coordonnees)) return '';
  const { latitude, longitude } = coordonnees;
  const niveau = Number.isInteger(zoom) && zoom >= 1 && zoom <= 19 ? zoom : ZOOM_CARTE;
  return `https://www.openstreetmap.org/?mlat=${latitude}&mlon=${longitude}#map=${niveau}/${latitude}/${longitude}`;
}
