import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import tarifsData from '../content/tarifs.json';
import siteData from '../content/site.json';
import { LANGUAGES, t } from '../src/i18n';
import type { Lang } from '../src/i18n';
import { booking as bookingTr } from '../src/i18n/booking';
import { calendrier as calendrierTr } from '../src/i18n/calendrier';
import { devis as devisTr } from '../src/i18n/devis';
import { configDevis, devisInstantane } from '../src/lib/devis-site';
import { nuitsMinDepuisSaisons, sejourPreselectionne } from '../src/lib/sejour-preselection';

/**
 * Recette de non-régression de la refonte (volet 7).
 *
 * Ces tests verrouillent ce que la refonte a apporté au visiteur, et non le
 * détail de son implémentation :
 *
 *  1. le devis instantané de l'accueil — chiffré par la bibliothèque partagée,
 *     jamais recopié, avec ses champs étiquetés ;
 *  2. la présélection des dates depuis le calendrier — un séjour type, et une
 *     page /reserver qui accepte exactement ce que le lien lui passe ;
 *  3. le rendu multilingue des sections nouvelles — aucune clé orpheline dans
 *     l'une des quatre langues ;
 *  4. les sections clés et les repères d'accessibilité mesurés en recette
 *     (contrastes de la palette, cibles tactiles, régions défilantes, focus).
 *
 * Défauts visés : une section retirée sans que le build s'en aperçoive, une
 * couleur ramenée à une teinte illisible, un prix réécrit à la main, une clé
 * de traduction ajoutée en français seulement.
 */

const ROOT = new URL('../', import.meta.url).pathname;
const lire = (chemin: string) => readFileSync(join(ROOT, chemin), 'utf8');
const vitrine = lire('src/components/Vitrine.astro');
const layout = lire('src/layouts/Layout.astro');
const reservation = lire('src/components/Reservation.astro');
const guide = lire('src/components/Guide.astro');
const globalCss = lire('src/styles/global.css');

const LANG_LIST = LANGUAGES as readonly Lang[];

/** Contenu d'une section de la vitrine, délimité par son ouverture. */
function section(ouverture: string, suivante: string): string {
  const debut = vitrine.indexOf(ouverture);
  expect(debut, `section ${ouverture} absente`).toBeGreaterThan(-1);
  const fin = vitrine.indexOf(suivante, debut);
  return fin === -1 ? vitrine.slice(debut) : vitrine.slice(debut, fin);
}

// --- 1. Devis instantané de l'accueil --------------------------------------

describe('Devis instantané de l’accueil', () => {
  const hero = section('<!-- Devis instantané', '<section id="accueil"');

  it('pose un formulaire nommé, traduit, dans le héro', () => {
    expect(hero).toContain('id="devis-form"');
    expect(hero).toContain("aria-label={dv['devis.aria.formulaire']}");
  });

  it('étiquette chaque champ par un <label for> qui pointe sur son champ', () => {
    const idsChamps = [...hero.matchAll(/<(?:input|select)\s[^>]*id="([^"]+)"/g)].map((m) => m[1]);
    const idsLabels = [...hero.matchAll(/<label[^>]*for="([^"]+)"/g)].map((m) => m[1]);
    expect(idsChamps.sort()).toEqual(['devis-adultes', 'devis-arrivee', 'devis-depart', 'devis-mineurs']);
    expect(idsLabels.sort()).toEqual(idsChamps);
  });

  it('affiche un total calculé, jamais un montant écrit en dur', () => {
    expect(hero).toContain('data-devis-total');
    // Le montant est produit par la bibliothèque partagée : aucun « 1 450 € »
    // ne doit apparaître dans le gabarit.
    expect(hero).not.toMatch(/\d[\d\s ]*\s*€/);
    expect(vitrine).toContain("from '../lib/devis-site'");
    expect(vitrine).toContain('devisInstantane(');
  });

  it('annonce le détail du prix aux lecteurs d’écran', () => {
    expect(hero).toContain('role="status"');
    expect(hero).toContain('aria-live="polite"');
  });

  it('emmène vers /reserver avec les dates déjà saisies', () => {
    expect(hero).toContain('?arrivee=${sejourDefaut.arrivee}&depart=${sejourDefaut.depart}');
  });

  it('chiffre le même montant dans les quatre langues', () => {
    const config = LANG_LIST.map((lang) => configDevis(tarifsData, siteData.capacite, lang));
    const demandes = config.map((c) =>
      devisInstantane(c, { arrivee: '2027-07-10', depart: '2027-07-17', adultes: 2 }),
    );
    for (const devis of demandes) {
      expect(devis, 'devis incalculable').not.toBeNull();
      expect(devis!.nights).toBe(7);
    }
    const totaux = new Set(demandes.map((d) => d!.total));
    expect(totaux.size, 'un montant diffère selon la langue').toBe(1);
    expect([...totaux][0]).toBeGreaterThan(0);
  });
});

// --- 2. Présélection des dates depuis le calendrier ------------------------

describe('Présélection des dates depuis le calendrier', () => {
  it('construit chaque lien de jour par la fonction de séjour, pas à la main', () => {
    expect(vitrine).toContain('href={lienReserver(j)}');
    expect(vitrine).toContain('?arrivee=${sejour.arrivee}&depart=${sejour.depart}');
  });

  it('passe à /reserver des dates que la page accepte', () => {
    const nuitsMin = nuitsMinDepuisSaisons(tarifsData.saisons);
    const sejour = sejourPreselectionne('2026-12-01', { debut: '2026-12-01', fin: '2026-12-31' }, { nuitsMin });
    expect(sejour).not.toBeNull();
    const url = `/gruissan-location/reserver/?arrivee=${sejour!.arrivee}&depart=${sejour!.depart}`;

    // Contrat de la page /reserver : ces deux paramètres, au format ISO, avec
    // un départ postérieur à l'arrivée (Reservation.astro).
    const params = new URL(url, 'https://exemple.test').searchParams;
    const arrivee = params.get('arrivee') ?? '';
    const depart = params.get('depart') ?? '';
    expect(arrivee).toMatch(/^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/);
    expect(depart).toMatch(/^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/);
    expect(depart > arrivee).toBe(true);
    expect(sejour!.nuits).toBeGreaterThanOrEqual(nuitsMin(sejour!.arrivee));

    // La page lit bien ces deux paramètres et rejette le reste.
    expect(reservation).toContain("searchParams.get('arrivee')");
    expect(reservation).toContain("searchParams.get('depart')");
    expect(reservation).toContain('departInitial > arriveeInitiale');
  });

  it('n’envoie jamais un jour du calendrier vers la plage entière', () => {
    const nuitsMin = nuitsMinDepuisSaisons(tarifsData.saisons);
    const plage = { debut: '2026-12-01', fin: '2026-12-31' };
    const liens = new Set<string>();
    for (let jour = 1; jour <= 31; jour++) {
      const sejour = sejourPreselectionne(`2026-12-${String(jour).padStart(2, '0')}`, plage, { nuitsMin });
      liens.add(`?arrivee=${sejour?.arrivee}&depart=${sejour?.depart}`);
    }
    // Le défaut mesuré en production : 31 liens identiques préremplissant le
    // mois entier. Un séjour type produit des liens distincts.
    expect(liens.size).toBeGreaterThan(1);
    expect(liens.has('?arrivee=2026-12-01&depart=2027-01-01')).toBe(false);
  });
});

// --- 3. Rendu multilingue des sections nouvelles ---------------------------

describe('Rendu i18n des sections nouvelles', () => {
  /** Clés référencées dans la vitrine, par dictionnaire. */
  const cles = (prefixe: string): string[] => [
    ...new Set([...vitrine.matchAll(new RegExp(`\\b${prefixe}\\['([^']+)'\\]`, 'g'))].map((m) => m[1])),
  ];

  const dictionnaires: Array<[string, string, Record<string, Record<string, string>>]> = [
    ['tr', 't', t as unknown as Record<string, Record<string, string>>],
    ['b', 'booking', bookingTr as unknown as Record<string, Record<string, string>>],
    ['dv', 'devis', devisTr as unknown as Record<string, Record<string, string>>],
    ['calTr', 'calendrier', calendrierTr as unknown as Record<string, Record<string, string>>],
  ];

  it.each(dictionnaires)('chaque clé de %s existe dans les quatre langues', (prefixe, nom, dico) => {
    const references = cles(prefixe);
    expect(references.length, `aucune clé ${prefixe}[…] trouvée`).toBeGreaterThan(0);
    for (const lang of LANG_LIST) {
      expect(dico[lang], `dictionnaire ${nom} absent pour ${lang}`).toBeDefined();
      for (const cle of references) {
        const valeur = dico[lang][cle];
        expect(valeur, `${nom}['${cle}'] manque en ${lang}`).toBeTypeOf('string');
        expect(valeur.trim(), `${nom}['${cle}'] est vide en ${lang}`).not.toBe('');
      }
    }
  });

  it('traduit réellement les sur-titres des sections nouvelles', () => {
    const nouvelles = [
      'direct.sansCommission.titre',
      'direct.contact.titre',
      'direct.prixDepuis',
      'usages.tag',
      'accueil.tag',
      'avis.nb',
      'guide.teaser.tag',
    ];
    for (const cle of nouvelles) {
      const valeurs = LANG_LIST.map((lang) => t[lang][cle]);
      expect(valeurs.every((v) => typeof v === 'string' && v.trim() !== ''), `clé absente : ${cle}`).toBe(
        true,
      );
      expect(new Set(valeurs).size, `« ${cle} » n’est pas traduite`).toBeGreaterThan(1);
    }
  });
});

// --- 4. Sections clés et repères d'accessibilité ---------------------------

describe('Sections clés de l’accueil', () => {
  const cles = ['accueil', 'appart', 'galerie', 'usages', 'equipements', 'proxi', 'direct', 'dispo', 'tarifs', 'guide', 'faq', 'annulation', 'contact'];

  it.each(cles)('la section #%s est rendue', (id) => {
    expect(vitrine).toContain(`<section id="${id}"`);
  });

  it('garde le devis instantané dans le héro, avant le récit d’accueil', () => {
    expect(vitrine.indexOf('id="devis-form"')).toBeLessThan(vitrine.indexOf('<section id="accueil"'));
  });

  it('déclare la grille du calendrier comme région défilante nommée', () => {
    const dispo = section('<section id="dispo"', '<section id="tarifs"');
    expect(dispo).toContain('role="region"');
    expect(dispo).toContain('tabindex="0"');
    expect(dispo).toContain("aria-label={calTr['calendrier.aria.table']}");
    expect(dispo).toContain('<caption class="sr-only">');
  });

  it('laisse les flèches du calendrier à 44 px même dans un conteneur flex', () => {
    const dispo = section('<section id="dispo"', '<section id="tarifs"');
    const boutons = [...dispo.matchAll(/class="([^"]*w-11 h-11[^"]*)"/g)].map((m) => m[1]);
    expect(boutons.length).toBe(2);
    for (const classe of boutons) expect(classe).toContain('shrink-0');
  });

  it('n’affiche jamais de texte blanc sur un aplat menthe clair', () => {
    for (const [nom, source] of [
      ['Vitrine.astro', vitrine],
      ['Reservation.astro', reservation],
      ['Guide.astro', guide],
      ['Layout.astro', layout],
    ] as const) {
      const attributs = [...source.matchAll(/class(?::list)?=(?:"([^"]*)"|'([^']*)')/g)].map((m) => m[1] ?? m[2]);
      for (const classe of attributs) {
        if (/\bbg-mint-500\b/.test(classe) && /\btext-white\b/.test(classe)) {
          throw new Error(`${nom} : « ${classe} » remet du blanc sur mint-500 (2,5:1)`);
        }
      }
    }
  });
});

describe('Palette accessible (WCAG AA, texte normal)', () => {
  const tokens = new Map<string, string>(
    [...globalCss.matchAll(/--color-([a-z]+-\d{2,3}):\s*(#[0-9a-f]{6})/gi)].map((m) => [m[1], m[2]]),
  );

  const luminance = (hex: string): number => {
    const [r, g, b] = [1, 3, 5].map((i) => {
      const c = parseInt(hex.slice(i, i + 2), 16) / 255;
      return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };

  const contraste = (a: string, b: string): number => {
    const [haut, bas] = [luminance(a), luminance(b)].sort((x, y) => y - x);
    return (haut + 0.05) / (bas + 0.05);
  };

  const teinte = (nom: string, defaut?: string): string => {
    const valeur = nom === 'white' ? '#ffffff' : (tokens.get(nom) ?? defaut);
    expect(valeur, `token --color-${nom} introuvable`).toBeDefined();
    return valeur!;
  };

  /**
   * Couples texte/fond réellement utilisés par la vitrine. `mint-500` en est
   * absent volontairement : il ne porte plus de texte (aplats décoratifs).
   */
  const couples: Array<[string, string, string, string]> = [
    ['ink-400', 'texte secondaire', 'white', 'fond blanc'],
    ['ink-400', 'texte secondaire', 'ink-50', 'fond ink-50'],
    ['ink-400', 'texte secondaire', 'mint-50', 'fond menthe'],
    ['ink-500', 'texte courant', 'sky-50', 'fond ciel'],
    ['ink-500', 'texte courant', 'mint-50', 'fond menthe'],
    ['mint-600', 'sur-titre vert', 'white', 'fond blanc'],
    ['mint-600', 'sur-titre vert', 'mint-100', 'pastille menthe'],
    ['mint-600', 'sur-titre vert', 'sky-50', 'fond ciel'],
    ['mint-600', 'sur-titre vert', 'mint-50', 'fond menthe'],
    ['sky-600', 'lien ciel', 'sky-100', 'pastille ciel'],
    ['white', 'texte des boutons', 'mint-600', 'bouton menthe'],
    ['white', 'texte des boutons', 'mint-700', 'bouton menthe survolé'],
    ['mint-100', 'texte atténué', 'mint-700', 'carte tarifaire mise en avant'],
  ];

  it.each(couples)('%s sur %s (%s / %s) atteint 4,5:1', (texte, _roleTexte, fond, _roleFond) => {
    const ratio = contraste(teinte(texte), teinte(fond));
    expect(ratio, `contraste ${ratio.toFixed(2)}:1`).toBeGreaterThanOrEqual(4.5);
  });

  it('garde un anneau de focus visible défini pour les liens et boutons', () => {
    expect(globalCss).toMatch(/:where\(a, button[^)]*\):focus-visible/);
    expect(globalCss).toContain('outline: 2px solid var(--color-mint-600)');
  });

  it('respecte prefers-reduced-motion', () => {
    expect(globalCss).toContain('@media (prefers-reduced-motion: reduce)');
  });
});
