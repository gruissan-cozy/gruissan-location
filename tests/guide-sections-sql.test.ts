import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { construireSql, genererSql, LANGUES } from '../scripts/generate-guide-sections-sql.mjs';

const ROOT = new URL('../', import.meta.url).pathname;
const CHEMIN_GUIDE = join(ROOT, 'content', 'guide.json');
const CHEMIN_SQL = join(ROOT, 'docs', 'guide-sections-contenu-4-langues.sql');

const guide = JSON.parse(readFileSync(CHEMIN_GUIDE, 'utf8'));
const slugsAttendus: string[] = guide.sections.map((s: any) => s.slug);
const sql = readFileSync(CHEMIN_SQL, 'utf8');

describe('docs/guide-sections-contenu-4-langues.sql — fichier livré', () => {
  it('existe et n’est pas vide', () => {
    expect(sql.length).toBeGreaterThan(0);
  });

  it('couvre les 12 slugs de content/guide.json', () => {
    expect(slugsAttendus.length).toBe(12);
    for (const slug of slugsAttendus) {
      expect(sql, `slug absent du SQL : ${slug}`).toContain(`'${slug}'`);
    }
  });

  it('porte les 4 langues dans titre et contenu', () => {
    for (const lang of LANGUES) {
      const re = new RegExp(`"${lang}"`, 'g');
      const nb = (sql.match(re) ?? []).length;
      expect(nb, `trop peu d'occurrences de "${lang}"`).toBeGreaterThanOrEqual(24);
    }
  });

  it('est un upsert idempotent sur slug', () => {
    expect(sql.toLowerCase()).toContain('on conflict (slug) do update');
  });

  it('ne contient aucun secret en clair', () => {
    expect(sql).not.toMatch(/sbp_[A-Za-z0-9]{20,}/);
    expect(sql).not.toMatch(/re_[A-Za-z0-9]{20,}/);
    expect(sql).not.toMatch(/eyJ[A-Za-z0-9_-]{40,}/);
  });
});

describe('scripts/generate-guide-sections-sql.mjs — générateur', () => {
  it('produit exactement le fichier livré', () => {
    expect(genererSql(CHEMIN_GUIDE)).toBe(sql);
  });

  it('échoue si une langue manque', () => {
    const clone = JSON.parse(JSON.stringify(guide));
    delete clone.sections[0].contenu.en;
    expect(() => construireSql(clone.sections)).toThrow();
  });

  it('expose les 4 langues', () => {
    expect(LANGUES).toEqual(['fr', 'en', 'es', 'de']);
  });
});
