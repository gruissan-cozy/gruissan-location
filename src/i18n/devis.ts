import type { Lang } from '../i18n';

/**
 * Textes du bandeau de devis instantané de l'accueil (refonte, volet 3).
 *
 * Les libellés de champs (arrivée, départ, adultes, mineurs) et ceux du
 * récapitulatif (total, taxe, nuits, minimum de nuits) sont repris de
 * `src/i18n/booking.ts` : c'est le MÊME devis que la page /reserver, il ne doit
 * pas être nommé différemment d'une page à l'autre.
 *
 * Parité stricte des 4 langues — vérifiée par scripts/validate-i18n.mjs.
 */
export const devis: Record<Lang, Record<string, string>> = {
  fr: {
    'devis.aria.formulaire': 'Devis instantané : dates et voyageurs',
    'devis.cta': 'Réserver ces dates',
    'devis.mention':
      'Prix estimé, taxe de séjour incluse pour les adultes (mineurs exonérés). La disponibilité est confirmée sur la page de réservation.',
    'devis.mentionSansTaxe':
      'Prix estimé, hors taxe de séjour : son taux communal reste à confirmer. La disponibilité est confirmée sur la page de réservation.',
    'devis.invalide': 'Choisissez une arrivée puis un départ pour voir le prix.',
  },
  en: {
    'devis.aria.formulaire': 'Instant quote: dates and guests',
    'devis.cta': 'Book these dates',
    'devis.mention':
      'Estimated price, tourist tax included for adults (minors exempt). Availability is confirmed on the booking page.',
    'devis.mentionSansTaxe':
      'Estimated price, excluding tourist tax: its local rate is still to be confirmed. Availability is confirmed on the booking page.',
    'devis.invalide': 'Pick an arrival date, then a departure date, to see the price.',
  },
  es: {
    'devis.aria.formulaire': 'Presupuesto instantáneo: fechas y viajeros',
    'devis.cta': 'Reservar estas fechas',
    'devis.mention':
      'Precio estimado, tasa turística incluida para los adultos (menores exentos). La disponibilidad se confirma en la página de reserva.',
    'devis.mentionSansTaxe':
      'Precio estimado, sin tasa turística: su tarifa municipal está aún por confirmar. La disponibilidad se confirma en la página de reserva.',
    'devis.invalide': 'Elige una fecha de llegada y después una de salida para ver el precio.',
  },
  de: {
    'devis.aria.formulaire': 'Sofortangebot: Daten und Gäste',
    'devis.cta': 'Diese Daten buchen',
    'devis.mention':
      'Geschätzter Preis, Kurtaxe für Erwachsene enthalten (Minderjährige befreit). Die Verfügbarkeit wird auf der Buchungsseite bestätigt.',
    'devis.mentionSansTaxe':
      'Geschätzter Preis, ohne Kurtaxe: Der Gemeindesatz ist noch zu bestätigen. Die Verfügbarkeit wird auf der Buchungsseite bestätigt.',
    'devis.invalide': 'Wählen Sie zuerst die Anreise, dann die Abreise, um den Preis zu sehen.',
  },
};
