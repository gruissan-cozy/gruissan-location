import type { Lang } from '../i18n';

/**
 * Textes d'interface de la page « Accès & arrivée » (page /acces/ et blocs
 * pratiques du guide).
 *
 * Les chiffres ne sont pas ici : distances mesurées dans `content/acces.json`
 * et `content/proximite.json`, ménage et caution dans `content/tarifs.json`,
 * horaires dans `content/acces.json`. Ce fichier ne porte que les libellés
 * d'interface, dans les quatre langues.
 */
export const accesT: Record<Lang, Record<string, string>> = {
  fr: {
    'acces.title': 'Accès & arrivée',
    'acces.subtitle':
      "Comment rejoindre la résidence Les Régates, où se garer, à quelle heure arriver et partir : distances mesurées, transports et modalités de remise des clés.",
    'acces.sommaire': 'Sommaire',
    'acces.adresse.titre': 'Adresse & carte',
    'acces.adresse.note':
      "Le code d'entrée et l'emplacement de la boîte à clés sont transmis avec les modalités d'arrivée, la veille du séjour.",
    'acces.voiture.titre': 'En voiture',
    'acces.sansVoiture.titre': 'Sans voiture',
    'acces.transports.titre': 'Gares et aéroports',
    'acces.transports.note':
      "Distances routières mesurées sur les données OpenStreetMap (calcul d'itinéraire OSRM), sans trafic. Les durées sont celles du moteur, pas une promesse.",
    'acces.transports.liaison': 'Liaison',
    'acces.transports.distance': 'Distance',
    'acces.transports.duree': 'Durée',
    'acces.transports.itineraire': 'Itinéraire',
    'acces.parking.titre': 'Stationnement',
    'acces.parking.texte':
      "Une place de parking est incluse dans la location, dans la résidence. L'emplacement exact vous est confirmé avec les modalités d'arrivée.",
    'acces.residence.titre': 'Accès à la résidence',
    'acces.horaires.titre': 'Arrivée et départ',
    'acces.horaires.arrivee': 'Arrivée à partir de',
    'acces.horaires.depart': 'Départ avant',
    'acces.horaires.note':
      "Les horaires vous sont confirmés la veille de votre arrivée. Un départ plus tardif reste possible lorsque le séjour suivant le permet : demandez-le.",
    'acces.menage.titre': 'Ménage',
    'acces.menage.texte':
      'Le ménage de fin de séjour figure au devis comme option obligatoire ; il est réglé avec le séjour. Le détail est sur la page Tarifs.',
    'acces.caution.titre': 'Caution',
    'acces.caution.texte':
      "Une caution est demandée à l'arrivée. Elle ne fait pas partie du prix du séjour : elle est rendue après l'état des lieux de sortie, déduction faite des éventuels dommages.",
    'acces.montant': 'Montant',
    'acces.distances.titre': 'Plages & distances réelles',
    'acces.distances.lieu': 'Lieu',
    'acces.distances.aPied': 'À pied',
    'acces.distances.velo': 'À vélo',
    'acces.distances.voiture': 'En voiture',
    'acces.distances.note':
      'Cheminements calculés depuis la résidence Les Régates. Les temps à pied sont donnés à allure normale, sans pause.',
    'acces.pratique.titre': 'Arrivée, ménage & caution',
    'acces.page.lien': "Tout sur l'accès et l'arrivée",
    'acces.guide.lien': "Voir le guide d'accueil complet",
    'acces.urgence.lien': 'Guide du séjour',
  },
  en: {
    'acces.title': 'Getting here & arrival',
    'acces.subtitle':
      'How to reach the Les Régates residence, where to park, when to arrive and leave: measured distances, transport and key handover details.',
    'acces.sommaire': 'Contents',
    'acces.adresse.titre': 'Address & map',
    'acces.adresse.note':
      'The door code and the key box location are sent with your arrival details, the day before your stay.',
    'acces.voiture.titre': 'By car',
    'acces.sansVoiture.titre': 'Without a car',
    'acces.transports.titre': 'Stations and airports',
    'acces.transports.note':
      'Road distances measured on OpenStreetMap data (OSRM routing), without traffic. The durations come from the engine, not from a promise.',
    'acces.transports.liaison': 'Connection',
    'acces.transports.distance': 'Distance',
    'acces.transports.duree': 'Duration',
    'acces.transports.itineraire': 'Route',
    'acces.parking.titre': 'Parking',
    'acces.parking.texte':
      'One parking space is included in the rental, inside the residence. We confirm its exact location together with your arrival details.',
    'acces.residence.titre': 'Access to the residence',
    'acces.horaires.titre': 'Arrival and departure',
    'acces.horaires.arrivee': 'Arrival from',
    'acces.horaires.depart': 'Departure before',
    'acces.horaires.note':
      'We confirm the times the day before your arrival. A later departure is possible when the next stay allows it: just ask.',
    'acces.menage.titre': 'Cleaning',
    'acces.menage.texte':
      'End-of-stay cleaning appears in the quote as a mandatory option; it is paid with the stay. Details are on the Rates page.',
    'acces.caution.titre': 'Security deposit',
    'acces.caution.texte':
      'A security deposit is required on arrival. It is not part of the price of the stay: it is returned after the check-out inventory, less any damage found.',
    'acces.montant': 'Amount',
    'acces.distances.titre': 'Beaches & real distances',
    'acces.distances.lieu': 'Place',
    'acces.distances.aPied': 'On foot',
    'acces.distances.velo': 'By bike',
    'acces.distances.voiture': 'By car',
    'acces.distances.note':
      'Routes computed from the Les Régates residence. Walking times are given at a normal pace, without stops.',
    'acces.pratique.titre': 'Arrival, cleaning & deposit',
    'acces.page.lien': 'Everything about getting here and arriving',
    'acces.guide.lien': 'Read the full welcome guide',
    'acces.urgence.lien': 'Stay guide',
  },
  es: {
    'acces.title': 'Acceso y llegada',
    'acces.subtitle':
      'Cómo llegar a la residencia Les Régates, dónde aparcar y a qué hora llegar y salir: distancias medidas, transportes y entrega de llaves.',
    'acces.sommaire': 'Índice',
    'acces.adresse.titre': 'Dirección y mapa',
    'acces.adresse.note':
      'El código de entrada y la ubicación de la caja de llaves se envían con las indicaciones de llegada, la víspera de la estancia.',
    'acces.voiture.titre': 'En coche',
    'acces.sansVoiture.titre': 'Sin coche',
    'acces.transports.titre': 'Estaciones y aeropuertos',
    'acces.transports.note':
      'Distancias por carretera medidas sobre los datos de OpenStreetMap (cálculo de ruta OSRM), sin tráfico. Las duraciones son las del motor, no una promesa.',
    'acces.transports.liaison': 'Enlace',
    'acces.transports.distance': 'Distancia',
    'acces.transports.duree': 'Duración',
    'acces.transports.itineraire': 'Ruta',
    'acces.parking.titre': 'Aparcamiento',
    'acces.parking.texte':
      'Una plaza de aparcamiento está incluida en el alquiler, dentro de la residencia. Te confirmamos su ubicación exacta junto con las indicaciones de llegada.',
    'acces.residence.titre': 'Acceso a la residencia',
    'acces.horaires.titre': 'Llegada y salida',
    'acces.horaires.arrivee': 'Llegada a partir de',
    'acces.horaires.depart': 'Salida antes de',
    'acces.horaires.note':
      'Te confirmamos los horarios la víspera de tu llegada. Una salida más tarde es posible cuando la siguiente estancia lo permite: solo tienes que pedirlo.',
    'acces.menage.titre': 'Limpieza',
    'acces.menage.texte':
      'La limpieza de fin de estancia figura en el presupuesto como opción obligatoria; se paga con la estancia. El detalle está en la página Tarifas.',
    'acces.caution.titre': 'Fianza',
    'acces.caution.texte':
      'Se pide una fianza a la llegada. No forma parte del precio de la estancia: se devuelve tras el inventario de salida, descontados los posibles daños.',
    'acces.montant': 'Importe',
    'acces.distances.titre': 'Playas y distancias reales',
    'acces.distances.lieu': 'Lugar',
    'acces.distances.aPied': 'A pie',
    'acces.distances.velo': 'En bici',
    'acces.distances.voiture': 'En coche',
    'acces.distances.note':
      'Recorridos calculados desde la residencia Les Régates. Los tiempos a pie se dan a paso normal, sin paradas.',
    'acces.pratique.titre': 'Llegada, limpieza y fianza',
    'acces.page.lien': 'Todo sobre el acceso y la llegada',
    'acces.guide.lien': 'Ver la guía de bienvenida completa',
    'acces.urgence.lien': 'Guía de la estancia',
  },
  de: {
    'acces.title': 'Anfahrt & Ankunft',
    'acces.subtitle':
      'So erreichen Sie die Wohnanlage Les Régates, wo Sie parken, wann Sie anreisen und abreisen: gemessene Entfernungen, Verkehrsmittel und Schlüsselübergabe.',
    'acces.sommaire': 'Inhalt',
    'acces.adresse.titre': 'Adresse & Karte',
    'acces.adresse.note':
      'Türcode und Standort des Schlüsselkastens erhalten Sie mit den Anreiseinformationen am Tag vor Ihrem Aufenthalt.',
    'acces.voiture.titre': 'Mit dem Auto',
    'acces.sansVoiture.titre': 'Ohne Auto',
    'acces.transports.titre': 'Bahnhöfe und Flughäfen',
    'acces.transports.note':
      'Straßenentfernungen aus OpenStreetMap-Daten (OSRM-Routing), ohne Verkehr. Die Fahrzeiten stammen vom Routendienst, nicht aus einer Zusage.',
    'acces.transports.liaison': 'Verbindung',
    'acces.transports.distance': 'Entfernung',
    'acces.transports.duree': 'Fahrzeit',
    'acces.transports.itineraire': 'Route',
    'acces.parking.titre': 'Parken',
    'acces.parking.texte':
      'Ein Stellplatz ist in der Miete enthalten, innerhalb der Wohnanlage. Die genaue Lage bestätigen wir zusammen mit den Anreiseinformationen.',
    'acces.residence.titre': 'Zugang zur Wohnanlage',
    'acces.horaires.titre': 'Ankunft und Abreise',
    'acces.horaires.arrivee': 'Anreise ab',
    'acces.horaires.depart': 'Abreise vor',
    'acces.horaires.note':
      'Die Uhrzeiten bestätigen wir am Tag vor Ihrer Anreise. Eine spätere Abreise ist möglich, wenn der nächste Aufenthalt es zulässt: fragen Sie einfach.',
    'acces.menage.titre': 'Reinigung',
    'acces.menage.texte':
      'Die Endreinigung steht als Pflichtoption im Angebot; sie wird mit dem Aufenthalt bezahlt. Details stehen auf der Seite Preise.',
    'acces.caution.titre': 'Kaution',
    'acces.caution.texte':
      'Bei der Ankunft wird eine Kaution verlangt. Sie ist nicht Teil des Mietpreises: Sie wird nach der Abnahmeprüfung zurückgegeben, abzüglich etwaiger Schäden.',
    'acces.montant': 'Betrag',
    'acces.distances.titre': 'Strände & echte Entfernungen',
    'acces.distances.lieu': 'Ort',
    'acces.distances.aPied': 'Zu Fuß',
    'acces.distances.velo': 'Mit dem Rad',
    'acces.distances.voiture': 'Mit dem Auto',
    'acces.distances.note':
      'Wege berechnet ab der Wohnanlage Les Régates. Gehzeiten gelten für normales Tempo, ohne Pausen.',
    'acces.pratique.titre': 'Ankunft, Reinigung & Kaution',
    'acces.page.lien': 'Alles zu Anfahrt und Ankunft',
    'acces.guide.lien': 'Das vollständige Gästehandbuch lesen',
    'acces.urgence.lien': 'Gästehandbuch',
  },
};
