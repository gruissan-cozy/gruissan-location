import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

/**
 * Garde de l'ordre des sections de l'accueil (refonte, volet 2).
 *
 * L'audit `docs/refonte/audit-prod-2026-12.md` (§3.2) relève que les sites de
 * location directe suivent tous le même parcours de décision : héro, récit
 * d'accueil, logement, cas d'usage, équipements, emplacement, « pourquoi
 * réserver en direct », disponibilités, tarifs, guide, FAQ, contact. C'est cet
 * ordre qui est verrouillé ici : une section déplacée casse le test.
 */

const ROOT = new URL('../', import.meta.url).pathname;
const lire = (chemin: string) => readFileSync(join(ROOT, chemin), 'utf8');
const vitrine = lire('src/components/Vitrine.astro');

/** Identifiants des `<section>` de l'accueil, dans l'ordre du rendu. */
function sections(): string[] {
  return [...vitrine.matchAll(/<section\s+id="([^"]+)"/g)].map((m) => m[1]);
}

describe('Vitrine.astro — ordre des sections de l’accueil', () => {
  it('suit l’ordre du benchmark sectoriel', () => {
    expect(sections()).toEqual([
      'accueil',
      'appart',
      'galerie',
      'usages',
      'equipements',
      'proxi',
      'direct',
      'dispo',
      'tarifs',
      'guide',
      'avis',
      'faq',
      'annulation',
      'contact',
    ]);
  });

  it('conserve les ancres de la navigation du layout', () => {
    // Layout.astro pointe ces ancres depuis le menu : les renommer couperait
    // le lien sans erreur de compilation.
    const layout = lire('src/layouts/Layout.astro');
    const ancres = [...layout.matchAll(/ancreVitrine\('([^']+)'/g)].map((m) => m[1]);
    expect(ancres.length).toBeGreaterThan(0);
    for (const ancre of ancres) {
      expect(sections(), `ancre « ${ancre} » absente de l’accueil`).toContain(ancre);
    }
  });

  it('garde le H1 sur une clé traduite, jamais sur du texte en dur', () => {
    const h1 = vitrine.match(/<h1[^>]*>([\s\S]*?)<\/h1>/);
    expect(h1, 'aucun <h1> dans la vitrine').not.toBeNull();
    expect(h1![1].trim()).toBe("{tr['hero.title']}");
  });
});

describe('Vitrine.astro — section « réserver en direct »', () => {
  it('affiche le prix d’appel calculé, jamais un montant écrit en dur', () => {
    const section = vitrine.slice(
      vitrine.indexOf('<section id="direct"'),
      vitrine.indexOf('<section id="dispo"'),
    );
    expect(section).toContain("tr['direct.sansCommission.titre']");
    expect(section).toContain("tr['direct.contact.titre']");
    expect(section).toContain("tr['direct.flexibilite.titre']");
    expect(section).toContain("tr['direct.prixDepuis'].replace('{0}', String(prixDepart))");
    expect(section, 'aucun montant en dur toléré').not.toMatch(/\d+\s*€/);
  });
});

describe('Vitrine.astro — carte de l’emplacement', () => {
  it('intègre la carte construite depuis content/site.json, en chargement différé', () => {
    const section = vitrine.slice(
      vitrine.indexOf('<section id="proxi"'),
      vitrine.indexOf('<section id="direct"'),
    );
    expect(section).toContain('src={carteUrl}');
    expect(section).toContain('title={tr[\'proxi.carte.titre\']}');
    expect(section).toContain('loading="lazy"');
    expect(section, 'aucune coordonnée en dur dans le gabarit').not.toMatch(/\d+\.\d{4,}\s*,/);
  });
});

describe('Vitrine.astro — calendrier au chargement', () => {
  it('n’ajoute pas #dispo à l’URL au premier rendu', () => {
    // Chromium fait défiler la page jusqu'au fragment dès qu'un `replaceState`
    // introduit un `#ancre` : le visiteur atterrissait sur le calendrier, sans
    // jamais voir le haut de l'accueil. Le fragment n'est écrit que sur action.
    expect(vitrine).toContain('if (ancre) url.hash');
    expect(vitrine).toContain('rendre(slugCourant, false)');
  });

  it('présélectionne un séjour plausible au clic, jamais toute la plage libre', () => {
    // Défaut mesuré en production : les 31 jours de décembre pointaient vers la
    // même demande de 31 nuits. La présélection passe par la logique testée de
    // src/lib/sejour-preselection.ts, côté serveur ET côté client.
    expect(vitrine.match(/sejourPreselectionne\(/g)?.length ?? 0).toBeGreaterThanOrEqual(2);
    expect(vitrine).toContain('nuitsMinDepuisSaisons(');
    expect(vitrine).not.toMatch(/arrivee=\$\{plage\.debut\}&depart=\$\{plage\.fin\}/);
  });

  it('repousse la plage libre au-delà du mois affiché avant de présélectionner', () => {
    // `construireMois` coupe `plageLibre` au dernier jour du mois rendu : sans
    // `plageEtendue`, un clic le 31 janvier proposait 1 nuit alors que février
    // est libre — sous le minimum de la saison. Une fois côté serveur, une fois
    // dans le script client (bascule de mois sans rechargement).
    expect(vitrine.match(/plageEtendue\(/g)?.length ?? 0).toBeGreaterThanOrEqual(2);
  });

  it('annonce le minimum de nuits et la taxe non calculable dès le rendu serveur', () => {
    // Mêmes trois cas que le récapitulatif de /reserver : le premier rendu ne
    // doit pas différer de l'état après interaction, et une taxe de séjour au
    // taux absent s'annonce « à confirmer » — jamais « 0,00 € ».
    expect(vitrine).toContain('if (devis.tooShort)');
    expect(vitrine).toContain('detailDevis(devisDefaut)');
    expect(vitrine).toContain('taxeSejourDetail.calculable');
    expect(vitrine).toContain('data-devis-mention');
    expect(vitrine).toContain("b['booking.toConfirm']");
  });

  it('ne lit aucune troisième source de disponibilités', () => {
    // Source de vérité unique (docs/roadmap/2026-11-reservation-disponibilites.md) :
    // sejours + calendar_blocks, via src/lib/disponibilites.ts. La table
    // `availability` (mensuelle) ne doit pas revenir dans le calendrier.
    expect(vitrine).not.toMatch(/from\(\s*['"]availability['"]\s*\)/);
    // Le repli JSON reste lu par src/lib/disponibilites.ts, jamais importé ici.
    expect(vitrine).not.toMatch(/import\s+\w+\s+from\s+['"][^'"]*disponibilites\.json['"]/);
    expect(vitrine).toContain('chargerDisponibilites(');
  });
});

describe('Vitrine.astro — chaînes visibles', () => {
  it('aucun texte en dur dans les nouvelles sections', () => {
    for (const id of ['accueil', 'usages', 'equipements', 'direct']) {
      const debut = vitrine.indexOf(`<section id="${id}"`);
      expect(debut, `section ${id} introuvable`).toBeGreaterThan(0);
      const fin = vitrine.indexOf('</section>', debut);
      const section = vitrine.slice(debut, fin);
      // Tout le texte passe par tr['...'] : on ne tolère que les éléments
      // décoratifs (chevrons, flèche, ponctuation des libellés calculés).
      const textes = [...section.matchAll(/>([^<>{}]+)</g)]
        .map((m) => m[1].trim())
        .filter((texte) => /[A-Za-zÀ-ÿ]{2,}/.test(texte));
      expect(textes, `texte en dur dans #${id}`).toEqual([]);
    }
  });
});

describe('preuve sociale et réassurance (refonte, volet 4)', () => {
  it('affiche la note agrégée et le volume depuis un seul résumé calculé', () => {
    expect(vitrine).toContain('resumeAvis(avisListe, lang, aujourdHui)');
    expect(vitrine).toContain('preuveSociale.affichee');
    expect(vitrine).toContain('preuveSociale.volume');
    expect(vitrine, 'aucune note écrite en dur').not.toMatch(/\b[45][.,]\d\s*\/\s*5/);
  });

  it('n’affiche aucune preuve sociale sans avis publiable', () => {
    // Badge du héros et section sont tous deux conditionnés : sans avis réel
    // publié avec accord écrit, rien ne s'affiche (art. L121-2).
    expect(vitrine).toContain('{montrerAvis && preuveSociale && (');
    expect(vitrine).toContain('{montrerAvis && (');
  });

  it('passe la date de référence aux contrôles de fraîcheur des avis', () => {
    expect(vitrine).toContain('avisVisibles(avisListe, lang, aujourdHui)');
    expect(vitrine).toContain('afficherSectionAvis(avisListe, lang, aujourdHui)');
    expect(vitrine).toContain('avisJsonLd(avisListe, lang, site.nom, aujourdHui)');
  });

  it('affiche le prix d’appel dans le héros, calculé depuis content/tarifs.json', () => {
    const hero = vitrine.slice(vitrine.indexOf('<section class="pt-28'), vitrine.indexOf('<section id="appart"'));
    expect(hero).toContain("tr['direct.prixDepuis'].replace('{0}', String(prixDepart))");
    expect(hero, 'aucun montant écrit en dur').not.toMatch(/\d+\s*€/);
  });
});

describe('Layout.astro — réassurance mobile et données structurées', () => {
  const layout = lire('src/layouts/Layout.astro');

  it('ajoute une barre d’appel mobile, gardée par une coordonnée réelle', () => {
    expect(layout).toContain('data-contact-mobile');
    expect(layout).toMatch(/class="md:hidden fixed bottom-0/);
    expect(layout).toContain('{montrerContactMobile && (');
    // Aucun numéro en dur : les liens sont construits depuis content/site.json.
    expect(layout, 'aucun numéro en dur').not.toMatch(/\+33\s?\d/);
  });

  it('délègue les données structurées à src/lib/donnees-structurees.ts', () => {
    expect(layout).toContain('grapheJsonLd({');
    expect(layout).toContain('saisons: tarifsData.saisons');
    expect(layout).toContain('inclus: tarifsData.inclus');
    expect(layout).toContain('horaires: accesData.horaires');
    expect(layout).toContain('jsonLd(donneesStructurees)');
    // Le symbole « €€ », le prix et les équipements ne sont plus dans le gabarit.
    expect(layout, 'le symbole « €€ » est encore là').not.toContain('€€');
    expect(layout, 'le prix reste écrit en dur').not.toContain('priceRange');
    expect(layout, 'les équipements sont encore recopiés').not.toContain("'Wi-Fi'");
  });

  it('n’émet le téléphone que lorsqu’il est renseigné', () => {
    const lib = lire('src/lib/donnees-structurees.ts');
    expect(lib).toContain('const telephone = site.telephone?.trim();');
    expect(lib).toContain('...(telephone ? { telephone } : {})');
  });

  it('garde la mention d’enregistrement mairie dans le pied de page', () => {
    expect(layout).toContain('htmlEnregistrement(site.numero_enregistrement_mairie, lang)');
    expect(layout).toContain('{enregistrementHtml && <Fragment set:html={enregistrementHtml} />}');
  });
});
