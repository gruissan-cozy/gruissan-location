#!/usr/bin/env node
/**
 * Génération du SQL de réaligment des sections du guide (guide_sections).
 *
 * La colonne `contenu` de `guide_sections` en production ne porte souvent que
 * `fr` (initialisation historique). Ce script produit un fichier SQL prêt à
 * coller dans le SQL Editor Supabase :
 *
 *   insert into public.guide_sections (slug, titre, contenu, icone, ordre)
 *   values (...)
 *   on conflict (slug) do update set titre = excluded.titre, ...
 *
 * Les 12 sections de `content/guide.json` sont réalignées avec leurs 4 langues
 * (fr, en, es, de), sans toucher à `actif` ni à `visibilite` (choix de
 * l'administrateur préservés).
 *
 * Fichier généré — ne pas éditer à la main. Régénérer avec :
 *   npm run guide-sections:sql
 *
 * Aucun secret : le fichier ne contient que du contenu éditorial.
 */

import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

/** Langues obligatoires du site. */
export const LANGUES = ['fr', 'en', 'es', 'de'];
export const LANGUAGES = LANGUES;
export const LANGS = LANGUES;

/** Chemin du fichier livré, relatif à la racine du dépôt. */
export const FICHIER_SQL = 'docs/guide-sections-contenu-4-langues.sql';
export const FILE_SQL = FICHIER_SQL;
export const OUTPUT_FILE = FICHIER_SQL;

/** En-tête du fichier généré. */
export const ENTETE = `-- ============================================================
-- Gruissan Cozy — réaligment de guide_sections (contenu 4 langues)
--
-- BUT : mettre à jour les 12 sections du guide d'accueil pour qu'elles
-- portent leurs 4 langues (fr, en, es, de) dans les colonnes \`titre\` et
-- \`contenu\`. En production, ces colonnes ne contiennent souvent que le
-- français (initialisation historique) ; toute édition via le back office
-- repartait alors d'une base fr-only.
--
-- EFFET : pour chaque slug présent dans content/guide.json, on insère la
-- ligne si elle manque, sinon on met à jour titre / contenu / icone / ordre.
-- Les colonnes \`actif\` et \`visibilite\` ne sont PAS touchées : les choix
-- de l'administrateur sont préservés.
--
-- MODE D'EMPLOI : docs/runbook-guide-sections-4-langues.md
--   Dashboard Supabase → SQL Editor → New query → coller CE FICHIER ENTIER
--   → Run, une seule fois. Rejouer est sans danger (upsert idempotent).
--
-- SOURCE : content/guide.json (les textes sont repris tels quels, échappés
-- pour SQL). Fichier GÉNÉRÉ — ne pas éditer à la main.
-- Régénérer avec : npm run guide-sections:sql
-- (scripts/generate-guide-sections-sql.mjs ; tests/guide-sections-sql.test.ts
--  rougit si ce fichier diverge de content/guide.json).
-- ============================================================
`;

/** Séparateur commenté (informatif) entre l'en-tête et l'instruction. */
export function separateur() {
  return '';
}

/** Échappe une chaîne SQL (apostrophes doublées). */
export function sqlString(valeur) {
  return "'" + String(valeur).replace(/'/g, "''") + "'";
}

/** Sérialise un objet JSON en littéral jsonb SQL. */
export function jsonbLiteral(objet) {
  return sqlString(JSON.stringify(objet)) + '::jsonb';
}

/** Construit le SQL d'upsert à partir des sections de content/guide.json. */
export function construireSql(sections) {
  if (!Array.isArray(sections) || sections.length === 0) {
    throw new Error('aucune section à générer');
  }
  for (const section of sections) {
    if (!section?.slug) throw new Error('section sans slug');
    for (const langue of LANGUES) {
      if (!section?.titre?.[langue]) {
        throw new Error(`${section.slug} : titre[${langue}] manquant`);
      }
      if (!section?.contenu?.[langue]) {
        throw new Error(`${section.slug} : contenu[${langue}] manquant`);
      }
    }
  }

  const lignes = sections.map((section) => {
    const icone = section.icone == null ? 'null' : sqlString(section.icone);
    const ordre = Number.isFinite(section.ordre) ? Math.trunc(section.ordre) : 0;
    return `  (${sqlString(section.slug)}, ${jsonbLiteral(section.titre)}, ${jsonbLiteral(section.contenu)}, ${icone}, ${ordre})`;
  });

  return `${ENTETE}
insert into public.guide_sections (slug, titre, contenu, icone, ordre)
values
${lignes.join(',\n')}
on conflict (slug) do update set
  titre = excluded.titre,
  contenu = excluded.contenu,
  icone = excluded.icone,
  ordre = excluded.ordre;
`;
}

/** Alias pour compatibilité. */
export const construireUpsert = construireSql;
export const construireUpsertGuideSections = construireSql;
export const buildSql = construireSql;
export const buildUpsert = construireSql;
export const buildUpsertGuideSections = construireSql;

/** Lit content/guide.json et retourne le SQL. */
export function genererSql(cheminGuide) {
  const brut = readFileSync(cheminGuide, 'utf8');
  const donnees = JSON.parse(brut);
  const sections = Array.isArray(donnees?.sections) ? donnees.sections : [];
  return construireSql(sections);
}

/** Alias pour compatibilité. */
export const genererSqlGuideSections = genererSql;
export const generer = genererSql;
export const generateSql = genererSql;
export const generateSqlGuideSections = genererSql;
export const generate = genererSql;

const RACINE_DEPOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');

function main() {
  try {
    const sql = genererSql(join(RACINE_DEPOT, 'content', 'guide.json'));
    const sortie = join(RACINE_DEPOT, FICHIER_SQL);
    writeFileSync(sortie, sql, 'utf8');
    const nb = JSON.parse(readFileSync(join(RACINE_DEPOT, 'content', 'guide.json'), 'utf8')).sections.length;
    console.log(`${FICHIER_SQL} — ${nb} section(s), ${Buffer.byteLength(sql, 'utf8')} octets`);
  } catch (erreur) {
    console.error(`[guide-sections:sql] échec : ${erreur.message}`);
    process.exitCode = 1;
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main();
}
