import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import {
  fusionnerSectionsGuide,
  fusionnerTexte,
  fourchettePrixNuit,
  libelleTarif,
  prixDepartNuit,
  sectionsPubliees,
  type SectionGuideBrute,
} from '../src/lib/contenu';
import { LANGUAGES } from '../src/i18n';

const CONTENT = new URL('../content/', import.meta.url).pathname;
const guide = JSON.parse(readFileSync(`${CONTENT}guide.json`, 'utf8'));
const tarifs = JSON.parse(readFileSync(`${CONTENT}tarifs.json`, 'utf8'));

/** Ligne Supabase telle que la prod la renvoie : titres traduits, corps fr seul. */
const ligneProd: SectionGuideBrute = {
  slug: 'bienvenue',
  titre: { fr: 'Bienvenue & check-in', en: 'Welcome & check-in', es: 'Bienvenida y check-in', de: 'Willkommen & Check-in' },
  contenu: { fr: '<p>Bienvenue à Gruissan Plage !</p>' },
  icone: '👋',
  ordre: 1,
};

const statiques: SectionGuideBrute[] = guide.sections;

/** Section statique connue, avec ses textes garantis par content/guide.json. */
function statiqueDe(slug: string) {
  const section = statiques.find((s) => s.slug === slug);
  if (!section?.titre || !section.contenu) throw new Error(`section ${slug} incomplète`);
  return { titre: section.titre, contenu: section.contenu };
}

describe('fusionnerTexte', () => {
  it('prend la langue de la ligne distante quand elle existe', () => {
    expect(fusionnerTexte({ fr: 'fr', en: 'en' }, { fr: 'autre', en: 'statique' }, 'en')).toBe('en');
  });

  it('retombe sur le JSON statique de la même langue quand la ligne ne l’a pas', () => {
    const statique = statiqueDe('bienvenue');
    const attendu = statique.contenu.en;
    expect(fusionnerTexte({ fr: '<p>Bienvenue à Gruissan Plage !</p>' }, statique.contenu, 'en')).toBe(attendu);
    expect(attendu).not.toContain('Bienvenue');
  });

  it('ne retombe jamais sur le français de la ligne si le statique a la langue', () => {
    const statique = statiqueDe('bienvenue');
    const resultat = fusionnerTexte({ fr: 'FR LIGNE' }, statique.contenu, 'de');
    expect(resultat).toBe(statique.contenu.de);
    expect(resultat).not.toBe('FR LIGNE');
  });

  it('retombe sur le français quand ni la ligne ni le statique n’ont la langue', () => {
    expect(fusionnerTexte({ fr: 'fr ligne' }, { fr: 'fr statique' }, 'es')).toBe('fr ligne');
    expect(fusionnerTexte({}, { fr: 'fr statique' }, 'es')).toBe('fr statique');
  });

  it('renvoie une chaîne vide sans aucune donnée', () => {
    expect(fusionnerTexte(undefined, undefined, 'en')).toBe('');
    expect(fusionnerTexte({ en: '   ' }, null, 'en')).toBe('');
  });
});

describe('fusionnerSectionsGuide', () => {
  it('rend le corps de chaque section dans la langue demandée', () => {
    const affichees = fusionnerSectionsGuide([ligneProd], statiques, 'en');
    expect(affichees).toHaveLength(1);
    expect(affichees[0].slug).toBe('bienvenue');
    expect(affichees[0].contenu).toBe(statiqueDe('bienvenue').contenu.en);
    expect(affichees[0].titre).toBe('Welcome & check-in');
  });

  it('conserve l’ordre reçu et l’icône distante', () => {
    const affichees = fusionnerSectionsGuide(
      [
        { ...ligneProd, slug: 'wifi', icone: '📶', ordre: 2 },
        { ...ligneProd, icone: '👋', ordre: 1 },
      ],
      statiques,
      'fr',
    );
    expect(affichees.map((s) => s.slug)).toEqual(['wifi', 'bienvenue']);
    expect(affichees[0].icone).toBe('📶');
  });

  it('reprend le statique pour une section absente du JSON', () => {
    const affichees = fusionnerSectionsGuide(
      [{ slug: 'inconnue', contenu: { fr: 'corps' }, ordre: 9 }],
      statiques,
      'en',
    );
    expect(affichees[0].titre).toBe('inconnue');
    expect(affichees[0].contenu).toBe('corps');
  });
});

describe('sectionsPubliees', () => {
  it('ajoute les sections du catalogue absentes du back office', () => {
    const publiees = sectionsPubliees([ligneProd], statiques, guide.retirees ?? []);
    const slugs = publiees.map((s) => s.slug);
    expect(slugs).toContain('bienvenue');
    // Chaque section ajoutée à content/guide.json doit être publiée, sans quoi
    // l'enrichissement du guide resterait invisible en production.
    for (const section of statiques) {
      if ((guide.retirees ?? []).includes(section.slug)) continue;
      expect(slugs, `section « ${section.slug} » non publiée`).toContain(section.slug);
    }
    expect(publiees).toHaveLength(statiques.filter((s) => !(guide.retirees ?? []).includes(s.slug)).length);
  });

  it('garde la ligne du back office pour un slug du catalogue', () => {
    const publiees = sectionsPubliees([ligneProd], statiques, []);
    const bienvenue = publiees.filter((s) => s.slug === 'bienvenue');
    expect(bienvenue).toHaveLength(1);
    expect(bienvenue[0]).toBe(ligneProd);
  });

  it('ignore une section retirée, même si sa ligne subsiste dans le back office', () => {
    const publiees = sectionsPubliees(
      [{ slug: 'adresses', contenu: { fr: 'ancien texte' }, ordre: 12 }],
      statiques,
      ['adresses'],
    );
    expect(publiees.map((s) => s.slug)).not.toContain('adresses');
  });

  it('ignore une ligne hors catalogue : elle afficherait du français sur les autres langues', () => {
    const publiees = sectionsPubliees(
      [{ slug: 'section-libre', contenu: { fr: 'texte français seulement' }, ordre: 3 }],
      statiques,
      [],
    );
    expect(publiees.map((s) => s.slug)).not.toContain('section-libre');
  });
});

describe('libelleTarif', () => {
  it('rend la langue demandée d’un libellé multilingue', () => {
    expect(libelleTarif({ fr: 'Draps', en: 'Linen', es: 'Ropa de cama', de: 'Bettwäsche' }, 'de')).toBe('Bettwäsche');
  });

  it('retombe sur le français quand la langue manque', () => {
    expect(libelleTarif({ fr: 'Draps' }, 'es')).toBe('Draps');
  });

  it('rend une ancienne chaîne plate telle quelle', () => {
    expect(libelleTarif('Ménage de fin de séjour', 'en')).toBe('Ménage de fin de séjour');
  });
});

describe('content/tarifs.json multilingue', () => {
  it('porte les inclus dans les 4 langues', () => {
    expect(Array.isArray(tarifs.inclus)).toBe(true);
    expect(tarifs.inclus.length).toBeGreaterThan(0);
    for (const item of tarifs.inclus) {
      expect(typeof item, 'chaîne plate interdite').toBe('object');
      for (const lang of LANGUAGES) {
        expect(item[lang], `inclus[${lang}] manquant`).toBeTruthy();
      }
    }
  });

  it('porte les options dans les 4 langues sans changer les prix', () => {
    expect(tarifs.options.map((o: any) => o.prix)).toEqual([65, 45, 70]);
    for (const opt of tarifs.options) {
      expect(typeof opt.nom, 'chaîne plate interdite').toBe('object');
      for (const lang of LANGUAGES) {
        expect(opt.nom[lang], `option ${opt.prix} : nom[${lang}] manquant`).toBeTruthy();
      }
    }
  });

  it('marque le ménage de fin de séjour comme prestation payante obligatoire', () => {
    const menage = tarifs.options.find((o: any) => o.prix === 65);
    expect(menage, 'ménage à 65 € absent des options').toBeDefined();
    expect(menage.obligatoire, 'le ménage doit être signalé obligatoire').toBe(true);
    const autres = tarifs.options.filter((o: any) => o.prix !== 65);
    expect(autres.every((o: any) => o.obligatoire !== true)).toBe(true);
  });

  it('aucune traduction anglaise ne laisse une phrase française des listes', () => {
    const en = JSON.stringify(tarifs.inclus.map((i: any) => i.en));
    expect(en).not.toMatch(/Ménage|Draps|Location|Forfait/);
  });

  it('porte aussi périodes et notes de saison dans les 4 langues', () => {
    for (const saison of tarifs.saisons) {
      for (const champ of ['periode_i18n', 'note_i18n']) {
        for (const lang of LANGUAGES) {
          expect(saison[champ]?.[lang], `${saison.id}.${champ}[${lang}] manquant`).toBeTruthy();
        }
        // La clé française d'origine reste en place (rétrocompatibilité).
        expect(saison[champ].fr).toBe(saison[champ === 'periode_i18n' ? 'periode' : 'note']);
      }
    }
  });
});

describe('prixDepartNuit — prix d’appel de la section « réserver en direct »', () => {
  it('retient la plus basse des nuits minimales publiées', () => {
    expect(prixDepartNuit(tarifs.saisons)).toBe(120);
  });

  it('ignore les valeurs absentes, nulles ou aberrantes', () => {
    expect(
      prixDepartNuit([
        { prix_nuit_min: 240 },
        { prix_nuit_min: null },
        { prix_nuit_min: 0 },
        { prix_nuit_min: -50 },
        { prix_nuit_min: Number.NaN },
        {},
        { prix_nuit_min: 180 },
      ]),
    ).toBe(180);
  });

  it('ne fabrique aucun prix quand aucune saison n’en porte', () => {
    expect(prixDepartNuit([])).toBeNull();
    expect(prixDepartNuit(null)).toBeNull();
    expect(prixDepartNuit(undefined)).toBeNull();
    expect(prixDepartNuit([{ prix_semaine: 690 }])).toBeNull();
  });
});

describe('fourchettePrixNuit — priceRange des données structurées', () => {
  it('encadre les prix réellement publiés', () => {
    expect(fourchettePrixNuit(tarifs.saisons)).toEqual({ min: 120, max: 240 });
  });

  it('ignore les valeurs absentes, nulles ou aberrantes', () => {
    expect(
      fourchettePrixNuit([
        { prix_nuit_min: 180 },
        { prix_nuit_min: null },
        { prix_nuit_min: 0 },
        { prix_nuit_min: -50 },
        { prix_nuit_min: Number.NaN },
        {},
        { prix_nuit_min: 240 },
      ]),
    ).toEqual({ min: 180, max: 240 });
  });

  it('ne fabrique aucune fourchette sans prix exploitable', () => {
    expect(fourchettePrixNuit([])).toBeNull();
    expect(fourchettePrixNuit(null)).toBeNull();
    expect(fourchettePrixNuit(undefined)).toBeNull();
    expect(fourchettePrixNuit([{ prix_semaine: 690 }])).toBeNull();
  });
});
