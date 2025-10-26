import type { KVNamespace } from '@cloudflare/workers-types';

export type Bindings = {
  TASTING_TOUR_KV: KVNamespace;
};

export type TourType = 'margarita' | 'salsa' | 'mocktail' | 'brewery';

export interface Player {
  id: string;
  name: string;
}

export interface Location {
  id: string;
  name: string;
}

export interface Question {
  id: string;
  text: string;
}

export interface Answer {
  questionId: string;
  value: string | number;
}

export interface PlayerResponse {
  playerId: string;
  locationId: string;
  answers: Answer[];
}

export interface GameSession {
  gameId: string;
  tourType: TourType;
  status: 'pending' | 'active' | 'finished';
  adminPassword: string;
  players: Player[];
  locations: Location[];
  questions: Question[];
  responses: PlayerResponse[];
  currentLocationIndex: number;
}
