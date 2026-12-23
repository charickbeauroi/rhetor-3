import type { CardKind, Level } from '@/db/types';

import type { SpeechFunction } from '@/db/types';

export const KIND_LABEL: Record<CardKind, string> = {
  citation: 'Citation',
  formule: 'Formule',
  technique: 'Technique',
};
/** Ton de la phrase. */
export const LEVEL_LABEL: Record<Level, string> = {
  courant: 'Courant',
  soutenu: 'Soutenu',
  solennel: 'Solennel',
  litteraire: 'Littéraire',
};
export const LEVELS: Level[] = ['courant', 'soutenu', 'solennel', 'litteraire'];
export const KINDS: CardKind[] = ['citation', 'formule', 'technique'];
/** Libellés des choix de type (avec « Les deux »). */
export const KIND_CHOICE_LABEL = {
  melange: 'Tout',
  citation: 'Citations',
  formule: 'Formules',
  technique: 'Techniques',
} as const;

/** Moments du discours, dans l'ordre d'un discours. */
export const FUNCTIONS: SpeechFunction[] = [
  'ouvrir',
  'presenter',
  'enchainer',
  'illustrer',
  'renforcer',
  'nuancer',
  'contredire',
  'emouvoir',
  'conclure',
];
export const FUNCTION_LABEL: Record<SpeechFunction, string> = {
  ouvrir: 'Ouvrir',
  presenter: 'Parler de quelqu’un',
  enchainer: 'Enchaîner',
  illustrer: 'Illustrer',
  renforcer: 'Renforcer',
  nuancer: 'Nuancer',
  contredire: 'Contredire',
  emouvoir: 'Émouvoir',
  conclure: 'Conclure',
};
/** Libellé pour l'IA et le guide : ce que recouvre chaque moment. */
export const FUNCTION_DESC: Record<SpeechFunction, string> = {
  ouvrir: 'ouvrir un discours, capter l’attention, poser le sujet',
  presenter: 'présenter quelqu’un, lui rendre hommage, faire son portrait',
  enchainer: 'enchaîner deux idées, faire une transition',
  illustrer: 'illustrer une idée par une image ou un exemple',
  renforcer: 'aller dans le même sens, appuyer un argument',
  nuancer: 'nuancer, concéder, apporter une réserve',
  contredire: 'contredire, objecter, réfuter avec tact',
  emouvoir: 'émouvoir, toucher, inspirer',
  conclure: 'conclure, résumer, laisser une phrase qui marque',
};

/** Valeur affichée quand l'auteur d'une citation est incertain ou disputé. */
export const UNKNOWN_AUTHOR = 'Auteur inédit';

export function plural(n: number, one: string, many = one + 's') {
  return `${n} ${n > 1 ? many : one}`;
}
