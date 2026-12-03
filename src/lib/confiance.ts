/**
 * Logique des sections de confiance — avis clients, FAQ, conditions d'annulation.
 * Aucune dépendance Astro : importable par `Vitrine.astro` comme par les tests Vitest.
 */
import type { Lang } from '../i18n';

/** Noms des mois par langue (partagés avec l'affichage des disponibilités). */
export const MOIS_PAR_LANGUE: Record<Lang, string[]> = {
  fr: ['Janvier','Février','Mars','Avril','Mai','Juin','Juillet','Août','Septembre','Octobre','Novembre','Décembre'],
  en: ['January','February','March','April','May','June','July','August','September','October','November','December'],
  es: ['Enero','Febrero','Marzo','Abril','Mayo','Junio','Julio','Agosto','Septiembre','Octubre','Noviembre','Diciembre'],
  de: ['Januar','Februar','März','April','Mai','Juni','Juli','August','September','Oktober','November','Dezember'],
};

/** Sources d'avis reconnues (utilisées pour les libellés traduits). */
export const SOURCES_AVIS = ['airbnb', 'booking', 'abritel', 'direct', 'google'] as const;

export interface Avis {
  note: number;
  auteur: string;
  /** Date de l'avis au format YYYY-MM-DD. */
  date: string;
  /** Origine de l'avis : airbnb, booking, abritel, direct, google… */
  source: string;
  /** Texte de l'avis traduit (fr, en, es, de). */
  texte: Record<string, string>;
}

export interface FaqEntree {
  id: string;
  /** true tant que le propriétaire n'a pas confirmé la réponse. */
  a_valider: boolean;
  question: Record<string, string>;
  reponse: Record<string, string>;
}

const DATE_ISO = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;

/**
 * Durée de publication d'un avis, en mois.
 * Règle d'édition de `content/avis.json` : « ne gardez que des avis datant de
 * moins de 24 mois ». Elle est appliquée ici plutôt que laissée à la main :
 * un avis trop ancien disparaît tout seul, sans retouche du contenu.
 */
export const AVIS_FRAICHEUR_MOIS = 24;

/** Date réellement existante au format YYYY-MM-DD (rejette le 30 février). */
export function estDateIsoValide(iso: string): boolean {
  if (typeof iso !== 'string' || !DATE_ISO.test(iso)) return false;
  const [a, m, j] = iso.split('-').map(Number);
  const d = new Date(Date.UTC(a, m - 1, j));
  return d.getUTCFullYear() === a && d.getUTCMonth() === m - 1 && d.getUTCDate() === j;
}

/** Jour courant au format YYYY-MM-DD (UTC), référence par défaut des contrôles de date. */
export function jourIso(reference: Date = new Date()): string {
  return reference.toISOString().slice(0, 10);
}

/**
 * Date ISO reculée de `mois` mois, bornée au dernier jour du mois visé
 * (le 31 mars moins un mois donne le 28 ou 29 février).
 */
export function moisAvant(iso: string, mois: number): string {
  if (!estDateIsoValide(iso)) return '';
  const [a, m, j] = iso.split('-').map(Number);
  const cible = new Date(Date.UTC(a, m - 1 - mois, 1));
  const annee = cible.getUTCFullYear();
  const moisCible = cible.getUTCMonth() + 1;
  const dernierJour = new Date(Date.UTC(annee, moisCible, 0)).getUTCDate();
  const jour = String(Math.min(j, dernierJour)).padStart(2, '0');
  return `${annee}-${String(moisCible).padStart(2, '0')}-${jour}`;
}

/**
 * Un avis reste publiable moins de `AVIS_FRAICHEUR_MOIS` mois, et jamais dans
 * le futur : une date à venir trahit un avis fabriqué (pratique commerciale
 * trompeuse, art. L121-2 du Code de la consommation).
 */
export function estAvisRecent(date: string, aujourdHui: string = jourIso()): boolean {
  if (!estDateIsoValide(date) || !estDateIsoValide(aujourdHui)) return false;
  if (date > aujourdHui) return false;
  return date >= moisAvant(aujourdHui, AVIS_FRAICHEUR_MOIS);
}

/**
 * Un avis n'est publiable que s'il est complet et cohérent : note entière de 1 à 5,
 * auteur non vide, date réelle et récente, et texte présent dans la langue affichée.
 * Un avis fabriqué, périmé ou incomplet ne doit jamais apparaître en ligne.
 */
export function estAvisPubliable(avis: Avis, lang: Lang, aujourdHui: string = jourIso()): boolean {
  const texte = avis?.texte?.[lang];
  return (
    Number.isInteger(avis?.note) &&
    avis.note >= 1 &&
    avis.note <= 5 &&
    typeof avis.auteur === 'string' &&
    avis.auteur.trim().length > 0 &&
    estAvisRecent(avis.date, aujourdHui) &&
    typeof texte === 'string' &&
    texte.trim().length > 0
  );
}

/** Avis publiables, du plus récent au plus ancien. */
export function avisVisibles(avis: Avis[], lang: Lang, aujourdHui: string = jourIso()): Avis[] {
  if (!Array.isArray(avis)) return [];
  return avis
    .filter((a) => estAvisPubliable(a, lang, aujourdHui))
    .slice()
    .sort((x, y) => y.date.localeCompare(x.date));
}

/**
 * La section « Avis clients » n'est rendue que s'il existe au moins un avis publiable.
 * Une liste vide (ou ne contenant que des avis incomplets) masque toute la section :
 * aucun avis inventé n'est jamais affiché.
 */
export function afficherSectionAvis(avis: Avis[], lang: Lang, aujourdHui: string = jourIso()): boolean {
  return avisVisibles(avis, lang, aujourdHui).length > 0;
}

/** Note moyenne arrondie au dixième, ou null sans avis publiable. */
export function noteMoyenne(avis: Avis[], lang: Lang, aujourdHui: string = jourIso()): number | null {
  const visibles = avisVisibles(avis, lang, aujourdHui);
  if (!visibles.length) return null;
  const somme = visibles.reduce((acc, a) => acc + a.note, 0);
  return Math.round((somme / visibles.length) * 10) / 10;
}

/**
 * Note prête à afficher : virgule décimale en français, en espagnol et en
 * allemand, point en anglais. Une note entière s'écrit sans décimale.
 */
export function noteAffichee(note: number, lang: Lang): string {
  if (typeof note !== 'number' || !Number.isFinite(note)) return '';
  const arrondie = Math.round(note * 10) / 10;
  const texte = Number.isInteger(arrondie) ? String(arrondie) : arrondie.toFixed(1);
  return lang === 'en' ? texte : texte.replace('.', ',');
}

/** Note agrégée et volume, exactement ce qu'affiche la preuve sociale. */
export interface ResumeAvis {
  note: number;
  /** Note déjà formatée pour la langue (voir `noteAffichee`). */
  affichee: string;
  volume: number;
}

/**
 * Preuve sociale « note + volume » de la langue affichée, ou null sans avis
 * publiable : le badge de l'accueil et l'en-tête de la section lisent le même
 * objet, donc ne peuvent pas annoncer deux chiffres différents.
 */
export function resumeAvis(
  avis: Avis[],
  lang: Lang,
  aujourdHui: string = jourIso(),
): ResumeAvis | null {
  const note = noteMoyenne(avis, lang, aujourdHui);
  if (note === null) return null;
  return { note, affichee: noteAffichee(note, lang), volume: avisVisibles(avis, lang, aujourdHui).length };
}

/** Date au format « 18 juillet 2026 » ; chaîne vide si la date est invalide. */
export function dateAffichee(iso: string, lang: Lang): string {
  if (!estDateIsoValide(iso)) return '';
  const [a, m, j] = iso.split('-').map(Number);
  const mois = MOIS_PAR_LANGUE[lang][m - 1] ?? '';
  return `${j} ${mois} ${a}`;
}

/** Clé i18n du libellé de source (« avis.source.direct ») ou null si la source est inconnue. */
export function cleSourceAvis(source: string): string | null {
  return (SOURCES_AVIS as readonly string[]).includes(source) ? `avis.source.${source}` : null;
}

/** Balisage structuré JSON-LD « FAQPage » construit depuis les données du site. */
export function faqJsonLd(entrees: FaqEntree[], lang: Lang) {
  const questions = (entrees ?? []).filter(
    (e) => e?.question?.[lang]?.trim() && e?.reponse?.[lang]?.trim(),
  );
  return {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    inLanguage: lang,
    mainEntity: questions.map((e) => ({
      '@type': 'Question',
      name: e.question[lang],
      acceptedAnswer: { '@type': 'Answer', text: e.reponse[lang] },
    })),
  };
}

/**
 * Balisage structuré JSON-LD des avis (« AggregateRating » + une entrée « Review » par avis).
 * Renvoie null sans avis publiable : aucune donnée d'avis n'est émise pour une liste vide.
 */
export function avisJsonLd(
  avis: Avis[],
  lang: Lang,
  nomBien = 'Gruissan Cozy',
  aujourdHui: string = jourIso(),
) {
  const visibles = avisVisibles(avis, lang, aujourdHui);
  if (!visibles.length) return null;
  const itemReviewed = { '@type': 'LodgingBusiness', name: nomBien };
  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'AggregateRating',
        itemReviewed,
        ratingValue: noteMoyenne(avis, lang, aujourdHui),
        bestRating: 5,
        worstRating: 1,
        reviewCount: visibles.length,
      },
      ...visibles.map((a) => ({
        '@type': 'Review',
        itemReviewed,
        author: { '@type': 'Person', name: a.auteur },
        datePublished: a.date,
        reviewBody: a.texte[lang],
        reviewRating: { '@type': 'Rating', ratingValue: a.note, bestRating: 5, worstRating: 1 },
      })),
    ],
  };
}

/**
 * Sérialisation d'un balisage JSON-LD adaptée à une injection dans le HTML :
 * les « < » sont échappés pour éviter toute fermeture prématurée de la balise <script>.
 */
export function jsonLd(donnees: unknown): string {
  return JSON.stringify(donnees).replace(/</g, '\\u003c');
}
