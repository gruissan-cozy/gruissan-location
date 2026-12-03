/**
 * Images optimisées : lecture du manifeste produit par
 * `scripts/build-images.mjs` et fabrication des attributs `srcset` / `sizes`.
 *
 * Aucune dépendance Astro : le module est importable par `Vitrine.astro` comme
 * par les tests Vitest. Il ne devine jamais un nom de fichier : les URL, les
 * largeurs et les hauteurs viennent toutes du manifeste.
 *
 * Règle : une image sans variante n'est pas rendue. Mieux vaut une galerie
 * incomplète qu'un `<img>` de 300 Ko sans `srcset` ni dimensions, qui décale la
 * page pendant son chargement (CLS) et repart en pleine résolution sur mobile.
 * `tests/images.test.ts` vérifie qu'aucune photo de `content/galerie.json`
 * n'est dans ce cas.
 */

import manifesteBrut from '../data/manifeste-images.json';
import apercusBrut from '../data/apercus.json';

/** Une largeur générée, dans les deux formats. */
export interface VarianteImage {
  largeur: number;
  hauteur: number;
  avif: string;
  webp: string;
}

/** Une photographie et ses variantes, telles que décrites par le manifeste. */
export interface ImageOptimisee {
  /** Chemin de la photo d'origine (JPEG), conservé pour la traçabilité. */
  source?: string;
  /** Dimensions du cadrage de référence (le plus souvent celles de la source). */
  largeur: number;
  hauteur: number;
  /** Variantes triées de la plus étroite à la plus large. */
  variantes: VarianteImage[];
}

/** Contenu de `src/data/manifeste-images.json`. */
export interface ManifesteImages {
  commentaire?: string;
  genere_le?: string;
  largeurs: number[];
  images: Record<string, ImageOptimisee>;
}

/** Format de fichier produit par le pipeline. */
export type FormatImage = 'avif' | 'webp';

/**
 * Clé du héros : un recadrage 4:5 du séjour, volontairement distinct des photos
 * de la galerie (une même source peut ainsi servir deux cadrages).
 */
export const CLE_HERO = 'hero';

/**
 * `sizes` de la galerie : une colonne sur mobile, deux sur tablette, trois au
 * delà de 1024 px (grille `sm:grid-cols-2 lg:grid-cols-3` de la vitrine).
 */
export const TAILLES_GALERIE = '(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw';

/**
 * `sizes` du héros : colonne de droite au-delà de 768 px (grille
 * `md:grid-cols-2` dans un conteneur `max-w-6xl`), pleine largeur en dessous.
 */
export const TAILLES_HERO = '(min-width: 768px) 45vw, 100vw';

/** `sizes` de la visionneuse plein écran : bornée à la largeur de la boîte. */
export const TAILLES_VISIONNEUSE = '(min-width: 1024px) 1024px, 100vw';

/** Le manifeste tel que livré par le pipeline. */
export const MANIFESTE_IMAGES = manifesteBrut as ManifesteImages;

/**
 * Entrée du manifeste pour une clé (`hero` ou le `src` d'une photo), ou `null`.
 *
 * Une entrée sans variante est traitée comme absente : elle ne permettrait pas
 * de construire un `srcset`.
 */
export function imageOptimisee(
  cle: string | undefined,
  manifeste: ManifesteImages = MANIFESTE_IMAGES,
): ImageOptimisee | null {
  if (!cle) return null;
  const image = manifeste?.images?.[cle];
  if (!image || !Array.isArray(image.variantes) || image.variantes.length === 0) return null;
  return image;
}

/** Variantes triées par largeur croissante, sans entrée incomplète. */
function variantesTriees(image: ImageOptimisee, format: FormatImage): VarianteImage[] {
  return image.variantes
    .filter((v) => typeof v?.[format] === 'string' && v[format])
    .slice()
    .sort((a, b) => a.largeur - b.largeur);
}

/**
 * Attribut `srcset` d'une image, dans un format donné.
 * Chaîne vide si le format n'a aucune variante : l'appelant omet alors l'attribut.
 */
export function srcset(image: ImageOptimisee | null, format: FormatImage): string {
  if (!image) return '';
  return variantesTriees(image, format)
    .map((v) => `${v[format]} ${v.largeur}w`)
    .join(', ');
}

/**
 * URL de repli pour l'attribut `src` : la plus grande variante du format.
 *
 * Les navigateurs qui comprennent `srcset` ne la téléchargent jamais ; les
 * autres (et les aperçus de lien) obtiennent une image fonctionnelle.
 */
export function urlSource(image: ImageOptimisee | null, format: FormatImage): string {
  if (!image) return '';
  const variantes = variantesTriees(image, format);
  return variantes.length ? variantes[variantes.length - 1][format] : '';
}

/**
 * Dimensions intrinsèques d'une image (rapport largeur / hauteur).
 *
 * C'est le cadrage de référence qui fait foi, pas la plus grande variante : le
 * héros est un 4:5 alors que les photos de la galerie sont en 4:3.
 */
export function dimensions(image: ImageOptimisee | null): { largeur: number; hauteur: number } {
  if (!image) return { largeur: 0, hauteur: 0 };
  if (image.largeur > 0 && image.hauteur > 0) {
    return { largeur: image.largeur, hauteur: image.hauteur };
  }
  const derniere = variantesTriees(image, 'webp').pop();
  return derniere ? { largeur: derniere.largeur, hauteur: derniere.hauteur } : { largeur: 0, hauteur: 0 };
}

/**
 * Photographies de la galerie prêtes à publier : celles qui ont une entrée dans
 * le manifeste, avec leur `srcset` déjà calculé.
 *
 * Le tri conserve l'ordre du fichier de contenu : la visionneuse et les
 * numéros d'ouverture restent stables.
 */
export function photosPubliees<T extends { src: string }>(
  photos: T[],
  manifeste: ManifesteImages = MANIFESTE_IMAGES,
): Array<T & { image: ImageOptimisee; srcsetWebp: string; srcsetAvif: string; tailles: string; largeur: number; hauteur: number }> {
  const resultat = [];
  for (const photo of photos) {
    const image = imageOptimisee(photo.src, manifeste);
    if (!image) continue;
    const { largeur, hauteur } = dimensions(image);
    resultat.push({
      ...photo,
      image,
      srcsetWebp: srcset(image, 'webp'),
      srcsetAvif: srcset(image, 'avif'),
      tailles: TAILLES_GALERIE,
      largeur,
      hauteur,
    });
  }
  return resultat;
}

/**
 * Aperçu social (`og:image`) : une image matricielle 1200×630 par page.
 *
 * Les réseaux sociaux refusent l'AVIF, le WebP et le SVG : l'aperçu est un JPEG
 * produit par `scripts/build-images.mjs`, recadré dans une photographie réelle
 * du logement. Le manifeste `src/data/apercus.json` fait foi — une page dont la
 * clé n'y figure pas n'affiche aucun aperçu plutôt qu'une image cassée.
 */
export interface ApercuSocial {
  url: string;
  largeur: number;
  hauteur: number;
  /** Photographie d'origine, conservée pour la traçabilité. */
  source?: string;
}

/** Aperçus produits par le pipeline, indexés par clé de page (`accueil`, `guide`…). */
export const APERCUS_SOCIAUX: Record<string, ApercuSocial> =
  (apercusBrut as { apercus?: Record<string, ApercuSocial> }).apercus ?? {};

/** Clé de repli : l'aperçu de l'accueil sert les pages sans photographie propre. */
export const CLE_APERCU_DEFAUT = 'accueil';

/** Aperçu d'une clé de page, ou `null` quand le pipeline ne l'a pas produit. */
export function apercuSocial(
  cle: string | undefined,
  apercus: Record<string, ApercuSocial> = APERCUS_SOCIAUX,
): ApercuSocial | null {
  if (!cle) return null;
  const apercu = apercus[cle];
  return apercu?.url ? apercu : null;
}
