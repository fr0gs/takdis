import { companyKey, withoutAccents } from './companies.ts';
import type { Language } from './sources/languages.ts';

interface Topic {
  /** Industries that belong here, but whose name is in the menu of every newspaper. Not searched. */
  broad: string;
  /** Industries that belong here, and that are worth searching for themselves. */
  narrow: string;
  /** What news about such a company says, and other news mostly doesn't. The best ones first. */
  words: Record<Language, readonly string[]>;
}

/** Industries are free text, so these are only the common ones. Without accents, in any language. */
const TOPICS: readonly Topic[] = [
  {
    broad:
      'finance finances financial money bank banks banking payments investing investment investments insurance finanzas banca pagos inversion seguros banque assurance finanzen versicherung finanza finanziario pagamenti financas seguro financien verzekeringen',
    narrow: 'fintech insurtech wealthtech regtech neobank crypto blockchain',
    words: {
      en: ['fintech', 'personal finance', 'investing app', 'neobank', 'digital payments'],
      es: ['fintech', 'finanzas personales', 'neobanco', 'pagos digitales', 'servicios financieros'],
      fr: ['fintech', 'néobanque', 'finances personnelles', 'épargne', 'services financiers'],
      de: ['Fintech', 'Neobank', 'Geldanlage', 'Vermögensverwaltung', 'Finanzdienstleister'],
      it: ['fintech', 'neobanca', 'finanza personale', 'pagamenti digitali', 'risparmio'],
      pt: ['fintech', 'neobanco', 'finanças pessoais', 'pagamentos digitais', 'poupança'],
      nl: ['fintech', 'neobank', 'beleggen', 'spaargeld', 'betaalapp'],
    },
  },
  {
    broad:
      'food foods drink drinks beverage beverages restaurant restaurants alimentacion comida bebida bebidas restauracion alimentation boissons lebensmittel essen getranke cibo alimentare bevande alimentacao voeding eten dranken',
    narrow: 'foodtech agritech agtech vegan coffee beer brewery wine spirits',
    words: {
      en: ['foodtech', 'plant-based', 'food waste', 'supermarkets', 'drinks brand'],
      es: ['foodtech', 'alimentación', 'plant-based', 'supermercados', 'bebidas'],
      fr: ['foodtech', 'agroalimentaire', 'végétal', 'supermarchés', 'boissons'],
      de: ['Foodtech', 'Lebensmittel', 'pflanzlich', 'Supermärkte', 'Getränke'],
      it: ['foodtech', 'alimentare', 'vegetale', 'supermercati', 'bevande'],
      pt: ['foodtech', 'alimentar', 'vegetal', 'supermercados', 'bebidas'],
      nl: ['foodtech', 'voedingsmiddelen', 'plantaardig', 'supermarkten', 'dranken'],
    },
  },
  {
    broad: 'health healthcare medical medicine wellness wellbeing salud sante gesundheit salute saude gezondheid zorg',
    narrow: 'healthtech medtech femtech biotech pharma diagnostics biotecnologia',
    words: {
      en: ['healthtech', 'medtech', 'femtech', 'digital health', 'patients'],
      es: ['healthtech', 'medtech', 'salud digital', 'pacientes', 'biotecnología'],
      fr: ['healthtech', 'medtech', 'e-santé', 'patients', 'biotech'],
      de: ['Healthtech', 'Medizintechnik', 'digitale Gesundheit', 'Patienten', 'Biotech'],
      it: ['healthtech', 'medtech', 'sanità digitale', 'pazienti', 'biotech'],
      pt: ['healthtech', 'medtech', 'saúde digital', 'pacientes', 'biotecnologia'],
      nl: ['healthtech', 'medtech', 'digitale zorg', 'patiënten', 'biotech'],
    },
  },
  {
    broad: 'transport transportation automotive cars vehicles transporte coches verkehr trasporti transportes vervoer',
    narrow: 'mobility micromobility logistics ev movilidad mobilite mobilitat mobilita mobilidade mobiliteit logistica',
    words: {
      en: ['mobility', 'electric vehicles', 'ride-hailing', 'scooters', 'e-bikes'],
      es: ['movilidad', 'vehículos eléctricos', 'VTC', 'patinetes', 'bicicletas'],
      fr: ['mobilité', 'véhicules électriques', 'VTC', 'trottinettes', 'vélos'],
      de: ['Mobilität', 'Elektroautos', 'Fahrdienst', 'E-Scooter', 'Carsharing'],
      it: ['mobilità', 'veicoli elettrici', 'monopattini', 'car sharing', 'e-bike'],
      pt: ['mobilidade', 'veículos elétricos', 'TVDE', 'trotinetes', 'bicicletas'],
      nl: ['mobiliteit', 'elektrische voertuigen', 'deelscooters', 'deelauto', 'e-bikes'],
    },
  },
  {
    broad: 'energy environment environmental climate sustainability green energia energie clima climat klima klimaat sostenibilidad',
    narrow: 'cleantech climatetech solar renewables wind battery batteries recycling reciclaje',
    words: {
      en: ['cleantech', 'renewable energy', 'climate tech', 'solar', 'net zero'],
      es: ['cleantech', 'energías renovables', 'placas solares', 'autoconsumo', 'descarbonización'],
      fr: ['cleantech', 'énergies renouvelables', 'panneaux solaires', 'solaire', 'décarbonation'],
      de: ['Cleantech', 'erneuerbare Energien', 'Photovoltaik', 'Solar', 'Energiewende'],
      it: ['cleantech', 'energie rinnovabili', 'fotovoltaico', 'solare', 'decarbonizzazione'],
      pt: ['cleantech', 'energias renováveis', 'painéis solares', 'solar', 'descarbonização'],
      nl: ['cleantech', 'duurzame energie', 'zonnepanelen', 'zonne-energie', 'energietransitie'],
    },
  },
  {
    broad: 'property housing home homes construction vivienda construccion logement construction bau casa edilizia habitacao construcao wonen bouw',
    narrow: 'proptech inmobiliaria inmobiliario immobilier immobilien immobiliare imobiliario vastgoed coliving',
    words: {
      en: ['proptech', 'real estate', 'mortgages', 'landlords', 'homebuyers'],
      es: ['proptech', 'inmobiliaria', 'hipotecas', 'alquiler', 'vivienda'],
      fr: ['proptech', 'immobilier', 'logement', 'locataires', 'propriétaires'],
      de: ['Proptech', 'Immobilien', 'Vermieter', 'Mieter', 'Wohnungen'],
      it: ['proptech', 'immobiliare', 'affitti', 'mutui', 'abitazioni'],
      pt: ['proptech', 'imobiliário', 'arrendamento', 'habitação', 'inquilinos'],
      nl: ['proptech', 'vastgoed', 'verhuur', 'woningen', 'huurders'],
    },
  },
  {
    broad: 'education learning training schools educacion formacion bildung istruzione formazione educacao formacao onderwijs opleiding',
    narrow: 'edtech elearning',
    words: {
      en: ['edtech', 'online learning', 'e-learning', 'students', 'teachers'],
      es: ['edtech', 'formación online', 'e-learning', 'estudiantes', 'alumnos'],
      fr: ['edtech', 'formation en ligne', 'e-learning', 'étudiants', 'élèves'],
      de: ['Edtech', 'E-Learning', 'Weiterbildung', 'Schüler', 'Studierende'],
      it: ['edtech', 'formazione online', 'e-learning', 'studenti', 'insegnanti'],
      pt: ['edtech', 'formação online', 'e-learning', 'estudantes', 'alunos'],
      nl: ['edtech', 'online leren', 'e-learning', 'studenten', 'leerlingen'],
    },
  },
  {
    broad:
      'consumer consumers retail shopping goods products commerce fashion beauty clothing pets comercio consumo moda belleza mode beaute handel commercio bellezza beleza',
    narrow: 'ecommerce marketplace cosmetics jewellery cosmetica',
    words: {
      en: ['ecommerce', 'e-commerce', 'consumer brand', 'direct-to-consumer', 'retailers'],
      es: ['ecommerce', 'comercio electrónico', 'tienda online', 'marca', 'minoristas'],
      fr: ['e-commerce', 'vente en ligne', 'marque', 'boutiques', 'distributeurs'],
      de: ['E-Commerce', 'Onlinehandel', 'Onlineshop', 'Marke', 'Einzelhandel'],
      it: ['e-commerce', 'vendita online', 'negozi', 'marchio', 'rivenditori'],
      pt: ['e-commerce', 'comércio eletrónico', 'loja online', 'marca', 'retalhistas'],
      nl: ['e-commerce', 'webwinkel', 'webshop', 'merk', 'winkelketens'],
    },
  },
  {
    broad: 'travel leisure sport sports tourism fitness viajes ocio deporte deportes turismo voyage voyages loisirs reisen freizeit viaggi viagens lazer reizen',
    narrow: 'traveltech sportstech hospitality hotels hosteleria',
    words: {
      en: ['travel tech', 'tourism', 'hospitality', 'fitness app', 'sports tech'],
      es: ['turismo', 'viajeros', 'hostelería', 'gimnasios', 'deportistas'],
      fr: ['tourisme', 'voyageurs', 'hôtellerie', 'salles de sport', 'sportifs'],
      de: ['Tourismus', 'Reisende', 'Gastgewerbe', 'Fitnessstudios', 'Sportler'],
      it: ['turismo', 'viaggiatori', 'ospitalità', 'palestre', 'sportivi'],
      pt: ['turismo', 'viajantes', 'hotelaria', 'ginásios', 'desportistas'],
      nl: ['toerisme', 'reizigers', 'horeca', 'sportscholen', 'sporters'],
    },
  },
  {
    broad: 'media entertainment music games creative art film medios entretenimiento musica juegos medien musik spiele giochi jogos',
    narrow: 'gaming esports videogames videojuegos podcasts adtech',
    words: {
      en: ['gaming', 'video games', 'streaming', 'content creators', 'music industry'],
      es: ['videojuegos', 'streaming', 'creadores de contenido', 'plataforma digital', 'industria musical'],
      fr: ['jeux vidéo', 'streaming', 'créateurs de contenu', 'plateforme numérique', 'industrie musicale'],
      de: ['Videospiele', 'Streaming', 'Gaming', 'Kreative', 'Musikindustrie'],
      it: ['videogiochi', 'streaming', 'creatori di contenuti', 'piattaforma digitale', 'industria musicale'],
      pt: ['videojogos', 'streaming', 'criadores de conteúdo', 'plataforma digital', 'indústria musical'],
      nl: ['videogames', 'streaming', 'gaming', 'contentmakers', 'muziekindustrie'],
    },
  },
  {
    broad: 'hardware manufacturing engineering industry industrial industria industrie fabricacion',
    narrow: 'robotics robots drones deeptech semiconductors robotica robotik robotique',
    words: {
      en: ['robotics', 'robots', 'deep tech', 'automation', 'manufacturing'],
      es: ['robótica', 'robots', 'deep tech', 'automatización', 'fabricación'],
      fr: ['robotique', 'robots', 'deep tech', 'automatisation', 'fabrication'],
      de: ['Robotik', 'Roboter', 'Deep Tech', 'Automatisierung', 'Fertigung'],
      it: ['robotica', 'robot', 'deep tech', 'automazione', 'produzione'],
      pt: ['robótica', 'robôs', 'deep tech', 'automação', 'fabrico'],
      nl: ['robotica', 'robots', 'deep tech', 'automatisering', 'productie'],
    },
  },
];

/** Only when nothing else fits: "Food tech" is about food, and these words are in a lot of news. */
const TECHNOLOGY: Topic = {
  broad: 'tech technology it internet digital data ai ia ki app apps tecnologia technologie telecoms',
  narrow: 'software saas cybersecurity ciberseguridad',
  words: {
    en: ['software', 'SaaS', 'AI platform', 'artificial intelligence', 'tech company'],
    es: ['software', 'SaaS', 'inteligencia artificial', 'tecnológica', 'ciberseguridad'],
    fr: ['logiciel', 'SaaS', 'intelligence artificielle', 'plateforme', 'cybersécurité'],
    de: ['Software', 'SaaS', 'künstliche Intelligenz', 'Plattform', 'Cybersicherheit'],
    it: ['software', 'SaaS', 'intelligenza artificiale', 'piattaforma', 'cybersicurezza'],
    pt: ['software', 'SaaS', 'inteligência artificial', 'plataforma', 'cibersegurança'],
    nl: ['software', 'SaaS', 'kunstmatige intelligentie', 'platform', 'cyberbeveiliging'],
  },
};

const wordsIn = (text: string) =>
  withoutAccents(text)
    .toLowerCase()
    .split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean);

const BROAD = new Set([...TOPICS, TECHNOLOGY].flatMap(({ broad }) => broad.split(' ')));
const isAbout = ({ broad, narrow }: Topic, words: readonly string[]) =>
  words.some((word) => broad.split(' ').includes(word) || narrow.split(' ').includes(word));

/** Each text once, however it is written. */
export function unique(terms: readonly string[]): string[] {
  const known = new Map<string, string>();
  for (const term of terms) if (!known.has(companyKey(term))) known.set(companyKey(term), term);
  return [...known.values()];
}

/**
 * What to search for besides the name, best first. `Fintech` gives `Fintech`, `personal finance`,
 * `neobank`…, in the language of the search. `Food & drink` gives words for food, but not `Food`
 * itself. An industry that isn't known here is searched as it was typed.
 */
export function industryTerms(
  industry: string,
  language: Language,
): { typed: string[]; related: string[] } {
  const parts = industry
    .split(/\s*[&,/;]\s*|\s+(?:and|y|et|und)\s+/i)
    .map((part) => part.replace(/["()]/g, '').trim())
    .filter((part) => wordsIn(part).length > 0);
  const words = wordsIn(industry);
  const topics = TOPICS.filter((topic) => isAbout(topic, words));
  if (topics.length === 0 && isAbout(TECHNOLOGY, words)) topics.push(TECHNOLOGY);
  // One of each topic at a time, so that a query with little room has something of all of them.
  const related = [0, 1, 2, 3, 4].flatMap((index) =>
    topics.flatMap((topic) => topic.words[language][index] ?? []),
  );
  return { typed: parts.filter((part) => !wordsIn(part).every((word) => BROAD.has(word))), related };
}
