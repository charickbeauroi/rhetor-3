/** Formule, citation, ou technique de prise de parole (capsule mémo). */
export type CardKind = 'formule' | 'citation' | 'technique';
/** Ton de la phrase. */
export type Level = 'courant' | 'soutenu' | 'solennel' | 'litteraire';
/** À quoi sert la phrase dans un discours. */
export type SpeechFunction =
  | 'ouvrir'
  | 'enchainer'
  | 'illustrer'
  | 'renforcer'
  | 'nuancer'
  | 'contredire'
  | 'presenter'
  | 'emouvoir'
  | 'conclure';
export type CardSource = 'ia-aleatoire' | 'manuel' | 'manuel-ia';

export interface SrsState {
  ease: number;
  interval: number;
  repetitions: number;
  dueAt: number;
  lastReviewedAt?: number;
}

export interface Card {
  id: string;
  kind: CardKind;
  term: string;
  pos?: string;
  level: Level;
  /** Le sens : ce que la phrase veut dire. */
  definition: string;
  /** Exemples d'emploi dans un discours. */
  examples: string[];
  /** Quand et dans quel type de discours l'utiliser. */
  context?: string;
  /** Technique : le réflexe en un mot (ex. « Structurer »). Le terme est la situation, le sens est la clé. */
  reflex?: string;
  /** Citations : auteur (« Auteur inédit » si l'attribution est incertaine). */
  author?: string;
  /** Citations : œuvre, discours ou source, seulement si elle est sûre. */
  work?: string;
  /** Anecdote célèbre : comment la phrase a été employée et pourquoi elle a marqué. */
  anecdote?: string;
  /** Moments du discours où la phrase sert. */
  functions?: SpeechFunction[];
  /** Variantes ou formules proches. */
  synonyms?: string[];
  /** Obsolète (v1.3) : n'est plus affiché ni généré ; conservé pour les anciennes données. */
  origin?: string;
  /** Obsolète (v1.3) : n'est plus affiché ni généré. */
  register?: string;
  /** Kit d'exercices : 3 fausses définitions plausibles. */
  distractors: string[];
  /** Termes voisins plausibles pour le mode « Définition → terme ». */
  termDistractors?: string[];
  /** Parties jouées depuis le dernier kit d'exercices (renouvellement des pièges). */
  kitPlays?: number;
  /** Dossier de la collection (un seul) ; absent = « Non rangées ». */
  folderId?: string;
  /** Import Excel d'où vient la carte (en plus de son dossier). */
  importId?: string;
  /** Carte tirée d'une vidéo YouTube : lien, moment (s), titre et phrase entendue. */
  videoRef?: { url: string; t: number; title?: string; quote?: string };
  tags: string[];
  /** Carte Rhetor par défaut : ni modifiable, ni supprimable. */
  builtin?: boolean;
  favorite: boolean;
  source: CardSource;
  pendingCompletion?: boolean;
  note?: string;
  createdAt: number;
  updatedAt: number;
  srs: SrsState;
  stats: { seen: number; correct: number; wrong: number };
}

// Ouvert : tout fichier de src/ai/providers/ ajoute un type.
export type ProviderType = 'openai-compatible' | 'gemini' | 'anthropic' | (string & {});

export interface Provider {
  id: string;
  label: string;
  type: ProviderType;
  /** IA du catalogue (src/ai/catalog.ts) ; absent pour « Autre » et les anciennes clés. */
  catalogId?: string;
  baseUrl?: string;
  model: string;
  /** Clé en clair, ou chiffrée (préfixe « enc: ») si le chiffrement est activé. */
  apiKey: string;
  priority: number;
  enabled: boolean;
  pausedUntil?: number;
  invalid?: boolean;
  lastError?: string;
  lastUsedAt?: number;
  /** Appels du jour (propre à l'appareil). */
  usage?: { date: string; calls: number };
}

export interface Folder {
  id: string;
  name: string;
  /** Teinte pastel (#rrggbb). */
  color: string;
  order: number;
  createdAt: number;
  updatedAt: number;
}

/** Un import de fichier Excel/CSV (« Import 1 », renommable). */
export interface ImportBatch {
  id: string;
  name: string;
  /** Numéro d'ordre (Import 1, 2, 3…). */
  number: number;
  fileName?: string;
  createdAt: number;
  updatedAt: number;
}

export interface Profile {
  nickname: string;
  /** Photo compressée (data URL) ou URL de l'avatar Google. */
  photo?: string;
}

export type ThemeMode = 'clair' | 'sombre' | 'auto';
export type GameContent = 'formule' | 'citation' | 'technique' | 'melange';
export type GameMode = 'def-terme' | 'terme-def' | 'trou';
/** Mode de l'examen du jour : un des trois modes, ou un mélange question par question. */
export type ExamMode = GameMode | 'melange';
export type BadgeId = 'b1' | 'b2' | 'b3' | 'b4' | 'b5' | 'b6' | 'b7' | 'b8' | 'b9';
/** Historique d'un badge : première obtention, et s'il est actuellement perdu. */
export interface BadgeRecord {
  firstAt: number;
  /** Date de la dernière obtention (ou reconquête). */
  lastAt: number;
  /** Date de la perte, si le badge est actuellement perdu. */
  lostAt?: number;
}

/** Règles de longueur (en caractères, ou en nombre d'éléments). */
export interface Limits {
  term: number;
  definition: number;
  example: number;
  examplesCount: number;
  synonymsCount: number;
}

/** Rôles de couleur du texte des cartes. */
export type ColorRole = 'term' | 'definition' | 'example' | 'highlight' | 'meta';
/** Surcharges de couleur (#rrggbb), par mode ; absent = couleur de la palette. */
export type ColorOverrides = Partial<Record<ColorRole, string>>;

export type FoldSection = 'context' | 'examples' | 'anecdote' | 'synonyms';

export interface Settings {
  id: 'main';
  themeMode: ThemeMode;
  palette: string;
  reduceMotion: boolean;
  haptics: boolean;
  /** Rappels de pratique quotidienne (fenêtre de temps en temps). Activés par défaut. */
  practiceNudges?: boolean;
  sounds: boolean;
  dailyGoal: number;
  gameLength: number;
  /** Temps par carte dans le jeu, en secondes. */
  gameTimer: number;
  quotaPauseHours: number;
  genDefaults: { kind: CardKind | 'melange'; levels: Level[]; count: number };
  /** 5 dernières demandes libres (Générer). */
  recentRequests?: string[];
  limits: Limits;
  /** Sections du verso dépliées par défaut. */
  openSections: Record<FoldSection, boolean>;
  colors: { light: ColorOverrides; dark: ColorOverrides };
  encryption?: { salt: string; check: string };
  lastExportAt?: number;
  /** Mode de l'examen du jour. */
  examMode?: ExamMode;
  /** Jour (AAAA-MM-JJ) où l'examen du jour a été commencé : il ne se refait pas avant minuit. */
  examDay?: string;
  /** Badges déjà obtenus au moins une fois. */
  badges?: Partial<Record<BadgeId, BadgeRecord>>;
  /** Dernier niveau atteint (index), pour fêter les passages. */
  levelSeen?: number;
  /** Pertes de badge déjà signalées sur l'accueil (« id:lostAt »). */
  lostSeen?: string[];
  /** Rangement de la collection (Dossiers, Mots, Expressions, Récents). */
  collectionView?: 'dossiers' | 'mots' | 'expressions' | 'recents';
  /** Groupes repliés dans la collection (« vue:clé »). */
  collapsed?: string[];
  /** Visite guidée de démarrage déjà vue. */
  /** Dernière version de la visite guidée vue (voir TOUR_VERSION). */
  tourVersion?: number;
  /** Rappel quotidien : heure locale « HH:MM », ou absent si désactivé. */
  reminder?: { time: string; tz: string };
  profile?: Profile;
  onboardingDone?: boolean;
  updatedAt?: number;
  schemaVersion: number;
}

/** Exercices oraux : un mot dans 5 phrases, ou plusieurs mots dans un même discours. */
export type OralMode = 'oral-phrases' | 'oral-discours';

export interface GameSession {
  id: string;
  date: number;
  mode: GameMode | OralMode;
  content: GameContent;
  score: number;
  correct: number;
  total: number;
  bestStreak: number;
  /** Examen du jour (compte pour les points et les badges) ou entraînement libre. */
  kind?: 'examen' | 'entrainement' | 'oral';
}

/** Note d'un critère d'exercice oral (0–100), avec un commentaire court. */
export interface OralCriterion {
  key: string;
  label: string;
  score: number;
  comment: string;
}

export interface OralResult {
  /** Note finale sur 100 (moyenne pondérée des critères). */
  score: number;
  criteria: OralCriterion[];
  words: { word: string; used: boolean; count: number; correct: boolean }[];
  /** Nombre de phrases différentes et correctes (exercice « un mot, 5 phrases »). */
  sentences: number;
  /** Tics de langage entendus (« euh », « du coup »…). */
  fillers: number;
  transcript: string;
  feedback: string;
  better: string;
  points: number;
}

/** Enregistrement d'un exercice oral : gardé sur l'appareil seulement (jamais synchronisé). */
export interface Recording {
  id: string;
  createdAt: number;
  mode: OralMode;
  words: string[];
  /** Durée réelle en secondes (120 au plus). */
  seconds: number;
  audio: Blob;
  status: 'pending' | 'done' | 'error';
  error?: string;
  result?: OralResult;
}

/** Une carte du jour : nouvelle (IA) ou tirée de la collection. */
export interface DailyItem {
  key: string;
  card: Pick<Card, 'term' | 'kind' | 'level' | 'definition' | 'examples' | 'distractors'> &
    Partial<Pick<Card, 'pos' | 'synonyms' | 'termDistractors' | 'reflex'>>;
  /** Carte de la collection (mode hors ligne). */
  collectionId?: string;
  /** Carte créée dans la collection en cochant ✓ (retirable dans la journée). */
  savedId?: string;
}

export interface DailySet {
  date: string; // AAAA-MM-JJ
  source: 'ia' | 'collection';
  items: DailyItem[];
  /** Ordre actuel de la pile (clés). */
  order: string[];
  aiTriedAt?: number;
  /** Nouvelles piles demandées dans la journée (bouton « Nouvelles cartes », limité). */
  extraPiles?: number;
  updatedAt?: number;
}

export interface SyncEntry {
  /** « table:id » */
  key: string;
  hash: string;
  /** Horodatage (client_updated_at) de la version échangée. */
  ts?: number;
}

export interface DailyStat {
  date: string; // AAAA-MM-JJ
  reviewed: number;
  added: number;
  points: number;
  /** Bonus d'objectif (+50) déjà accordé ce jour. */
  goalBonus?: boolean;
  /** Bonus de série accordé ce jour (+10 par jour de série, plafonné à +100). */
  streakBonus?: number;
}
