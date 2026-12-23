import Dexie, { type Table } from 'dexie';
import type {
  Card,
  DailySet,
  DailyStat,
  Folder,
  ImportBatch,
  GameSession,
  Provider,
  Recording,
  Settings,
  SyncEntry,
} from './types';

export const SCHEMA_VERSION = 7;

export class RhetorDB extends Dexie {
  cards!: Table<Card, string>;
  providers!: Table<Provider, string>;
  settings!: Table<Settings, string>;
  gameSessions!: Table<GameSession, string>;
  dailyStats!: Table<DailyStat, string>;
  daily!: Table<DailySet, string>;
  folders!: Table<Folder, string>;
  imports!: Table<ImportBatch, string>;
  syncState!: Table<SyncEntry, string>;
  recordings!: Table<Recording, string>;

  constructor() {
    super('rhetor3');
    // Migrations : ajouter de nouvelles versions ici (this.version(2).stores(...).upgrade(...)).
    this.version(1).stores({
      cards: 'id, kind, level, favorite, createdAt, srs.dueAt, *tags, pendingCompletion',
      providers: 'id, priority',
      settings: 'id',
      gameSessions: 'id, date',
      dailyStats: 'date',
    });
    // v2 : cartes du jour
    this.version(2).stores({ daily: 'date' });
    // v3 : dossiers, état de synchronisation ; registre/origine retirés des cartes
    this.version(3)
      .stores({
        cards:
          'id, kind, level, favorite, createdAt, srs.dueAt, *tags, pendingCompletion, folderId',
        folders: 'id, order',
        syncState: 'key',
      })
      .upgrade((tx) =>
        tx
          .table('cards')
          .toCollection()
          .modify((c: Card) => {
            delete c.origin;
            delete c.register;
          }),
      );
    // v4 : « groupe de mots » disparaît, ce sont des expressions.
    this.version(4).upgrade(async (tx) => {
      await tx
        .table('cards')
        .toCollection()
        .modify((c: { kind: string; updatedAt: number }) => {
          if (c.kind === 'groupe') {
            c.kind = 'citation';
            c.updatedAt = Date.now();
          }
        });
      await tx
        .table('settings')
        .toCollection()
        .modify((st: { genDefaults?: { kind?: string } }) => {
          if (st.genDefaults?.kind === 'groupe') st.genDefaults.kind = 'citation';
        });
    });
    // v6 : imports Excel (catégorie à part des dossiers).
    this.version(6).stores({
      cards:
        'id, kind, level, favorite, createdAt, srs.dueAt, *tags, pendingCompletion, folderId, importId',
      imports: 'id, number',
    });
    // v5 : nouvelle échelle de points (÷ 10) pour les examens, niveaux et badges.
    this.version(5).upgrade(async (tx) => {
      await tx
        .table('dailyStats')
        .toCollection()
        .modify((d: { points: number }) => {
          d.points = Math.round((d.points ?? 0) / 10);
        });
      await tx
        .table('gameSessions')
        .toCollection()
        .modify((g: { score: number; kind?: string }) => {
          g.score = Math.round((g.score ?? 0) / 10);
          g.kind = g.kind ?? 'entrainement';
        });
    });
    // v7 : « gemini-3.5-flash » est retiré par Google (redirigé vers un modèle plus lent,
    // qui dépassait le délai) : les clés passent sur Flash-Lite, rapide et conseillé.
    this.version(7).upgrade((tx) =>
      tx
        .table('providers')
        .toCollection()
        .modify((p: { type: string; model: string; pausedUntil?: number; lastError?: string }) => {
          if (p.type === 'gemini' && p.model === 'gemini-3.5-flash') {
            p.model = 'gemini-3.5-flash-lite';
            delete p.pausedUntil;
            delete p.lastError;
          }
        }),
    );
    // v8 : exercices oraux (enregistrements gardés sur l'appareil, jamais synchronisés).
    this.version(8).stores({ recordings: 'id, createdAt, status' });
  }
}

export const db = new RhetorDB();
