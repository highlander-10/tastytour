import { GameSession, Question, TourType } from './types';

// In-memory store for game sessions, mapping gameId to session data.
export const gameSessions: Record<string, GameSession> = {};

// Pre-defined questions for each type of tasting tour.
export const tourQuestions: Record<TourType, Question[]> = {
  margarita: [
    { id: 'presentation', text: 'Rate the presentation (1-5)' },
    { id: 'aroma', text: 'Rate the aroma (1-5)' },
    { id: 'flavor', text: 'Rate the flavor balance (1-5)' },
    { id: 'finish', text: 'Rate the finish (1-5)' },
    { id: 'notes', text: 'What are the primary tasting notes?' },
  ],
  salsa: [
    { id: 'appearance', text: 'Rate the appearance (1-5)' },
    { id: 'texture', text: 'Rate the texture/consistency (1-5)' },
    { id: 'heat', text: 'Rate the heat level (1-5)' },
    { id: 'flavor', text: 'Rate the overall flavor (1-5)' },
    { id: 'notes', text: 'What ingredients stand out?' },
  ],
  mocktail: [
    { id: 'garnish', text: 'Rate the garnish and appearance (1-5)' },
    { id: 'aroma', text: 'Rate the aroma (1-5)' },
    { id: 'complexity', text: 'Rate the flavor complexity (1-5)' },
    { id: 'mouthfeel', text: 'Rate the mouthfeel (1-5)' },
    { id: 'notes', text: 'What are the primary flavors?' },
  ],
  brewery: [
    { id: 'appearance', text: 'Rate the color and clarity (1-5)' },
    { id: 'aroma', text: 'Rate the aroma (hops, malt, yeast) (1-5)' },
    { id: 'mouthfeel', text: 'Rate the body and carbonation (1-5)' },
    { id: 'flavor', text: 'Rate the flavor balance (1-5)' },
    { id: 'notes', text: 'Any off-flavors or standout characteristics?' },
  ],
};
