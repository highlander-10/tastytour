import { Hono } from 'hono';
import { cors } from 'hono/cors';
import { tourQuestions } from './store';
import { Bindings, GameSession, Player, Location } from './types';

const app = new Hono<{ Bindings: Bindings }>();

// Add CORS middleware
app.use('/api/*', cors({
  origin: 'http://localhost:5173',
  allowHeaders: ['Content-Type', 'Authorization'],
  allowMethods: ['POST', 'GET', 'OPTIONS'],
  credentials: true,
}));

// --- API ROUTES ---
const api = new Hono<{ Bindings: Bindings }>();

// Admin Login
api.post('/admin/login', async (c) => {
  try {
    const { password } = await c.req.json();
    if (password === '23902390') {
      return c.json({ success: true, message: 'Admin login successful.', token: 'dummy-admin-token' });
    } else {
      return c.json({ success: false, message: 'Invalid password.' }, 401);
    }
  } catch (error) {
    return c.json({ success: false, message: 'Invalid request body.' }, 400);
  }
});

// Create a new game
api.post('/admin/create-game', async (c) => {
  try {
    const { tourType, playerNames, locationNames } = await c.req.json();

    if (!tourType || !playerNames || !locationNames || !Array.isArray(playerNames) || !Array.isArray(locationNames)) {
      return c.json({ success: false, message: 'Invalid request body. Requires tourType, playerNames[], and locationNames[].' }, 400);
    }
    if (!tourQuestions[tourType]) {
      return c.json({ success: false, message: `Invalid tourType. Valid types are: ${Object.keys(tourQuestions).join(', ')}` }, 400);
    }

    const gameId = crypto.randomUUID().slice(0, 6);
    const players: Player[] = playerNames.map((name: string) => ({ id: crypto.randomUUID().slice(0, 6), name }));
    const locations: Location[] = locationNames.map((name: string) => ({ id: crypto.randomUUID().slice(0, 6), name }));

    const newGame: GameSession = {
      gameId,
      tourType,
      status: 'pending',
      adminPassword: '23902390',
      players,
      locations,
      questions: tourQuestions[tourType],
      responses: [],
      currentLocationIndex: 0,
    };

    await c.env.TASTING_TOUR_KV.put(gameId, JSON.stringify(newGame));

    const joinUrls = players.map(p => `http://localhost:8787/join?gameId=${gameId}&playerId=${p.id}`);

    return c.json({ 
      success: true, 
      message: `Game created with ID: ${gameId}`,
      gameId,
      joinUrls
    }, 201);

  } catch (error) {
    console.error(error);
    return c.json({ success: false, message: 'An unexpected error occurred.' }, 500);
  }
});

// --- DEBUG ENDPOINT ---
api.get('/debug/store', async (c) => {
  const list = await c.env.TASTING_TOUR_KV.list();
  const allGames = {};
  for (const key of list.keys) {
    const gameData = await c.env.TASTING_TOUR_KV.get(key.name);
    if (gameData) {
      allGames[key.name] = JSON.parse(gameData);
    }
  }
  return c.json(allGames);
});

// Admin: Start a game
api.post('/admin/start-game/:gameId', async (c) => {
  const { gameId } = c.req.param();
  const gameData = await c.env.TASTING_TOUR_KV.get(gameId);

  if (!gameData) {
    return c.json({ success: false, message: 'Game not found.' }, 404);
  }

  const game: GameSession = JSON.parse(gameData);

  if (game.status !== 'pending') {
    return c.json({ success: false, message: `Game is already ${game.status}.` }, 400);
  }

  game.status = 'active';

  await c.env.TASTING_TOUR_KV.put(gameId, JSON.stringify(game));

  return c.json({ success: true, message: `Game ${gameId} is now active.` });
});

// Admin: Advance to the next location
api.post('/admin/next-location/:gameId', async (c) => {
  const { gameId } = c.req.param();
  const gameData = await c.env.TASTING_TOUR_KV.get(gameId);

  if (!gameData) {
    return c.json({ success: false, message: 'Game not found.' }, 404);
  }

  const game: GameSession = JSON.parse(gameData);

  if (game.status !== 'active') {
    return c.json({ success: false, message: `Game is not active. Current status: ${game.status}` }, 400);
  }

  if (game.currentLocationIndex >= game.locations.length - 1) {
    return c.json({ success: false, message: 'Already at the last location. Use the /finish-game endpoint to end the tour.' }, 400);
  }

  game.currentLocationIndex++;

  await c.env.TASTING_TOUR_KV.put(gameId, JSON.stringify(game));

  const newLocation = game.locations[game.currentLocationIndex];
  return c.json({ success: true, message: `Game advanced to next location: ${newLocation.name}` });
});

// Admin: Finish a game
api.post('/admin/finish-game/:gameId', async (c) => {
  const { gameId } = c.req.param();
  const gameData = await c.env.TASTING_TOUR_KV.get(gameId);

  if (!gameData) {
    return c.json({ success: false, message: 'Game not found.' }, 404);
  }

  const game: GameSession = JSON.parse(gameData);

  if (game.status === 'finished') {
    return c.json({ success: false, message: 'Game is already finished.' }, 400);
  }

  game.status = 'finished';

  await c.env.TASTING_TOUR_KV.put(gameId, JSON.stringify(game));

  return c.json({ success: true, message: `Game ${gameId} is now finished. View results at /api/admin/results/${gameId}` });
});

// Admin: Get game results
api.get('/admin/results/:gameId', async (c) => {
  const { gameId } = c.req.param();
  const gameData = await c.env.TASTING_TOUR_KV.get(gameId);

  if (!gameData) {
    return c.json({ success: false, message: 'Game not found.' }, 404);
  }

  const game: GameSession = JSON.parse(gameData);

  const resultsByLocation = game.locations.map(location => {
    const locationResponses = game.responses.filter(r => r.locationId === location.id);
    const playerResponses = locationResponses.map(response => {
      const player = game.players.find(p => p.id === response.playerId);
      return {
        playerName: player ? player.name : 'Unknown Player',
        answers: response.answers,
      };
    });
    return {
      locationName: location.name,
      responses: playerResponses,
    };
  });

  const results = {
    gameId: game.gameId,
    tourType: game.tourType,
    status: game.status,
    resultsByLocation,
  };

  return c.json({ success: true, results });
});

// Get public game state
api.get('/game/:gameId', async (c) => {
  const { gameId } = c.req.param();
  const gameData = await c.env.TASTING_TOUR_KV.get(gameId);

  if (!gameData) {
    return c.json({ success: false, message: 'Game not found.' }, 404);
  }

  const game: GameSession = JSON.parse(gameData);

  // Return a sanitized version of the game state
  const publicGameState = {
    gameId: game.gameId,
    tourType: game.tourType,
    status: game.status,
    players: game.players.map(p => ({ id: p.id, name: p.name })),
    locations: game.locations.map(l => ({ id: l.id, name: l.name })),
    currentLocation: game.locations[game.currentLocationIndex]?.name || 'N/A',
  };

  return c.json({ success: true, game: publicGameState });
});

// Get player-specific view (questions for current location)
api.get('/game/:gameId/player/:playerId', async (c) => {
  const { gameId, playerId } = c.req.param();
  const gameData = await c.env.TASTING_TOUR_KV.get(gameId);

  if (!gameData) {
    return c.json({ success: false, message: 'Game not found.' }, 404);
  }

  const game: GameSession = JSON.parse(gameData);
  const player = game.players.find(p => p.id === playerId);

  if (!player) {
    return c.json({ success: false, message: 'Player not found in this game.' }, 403);
  }

  if (game.status === 'pending') {
    return c.json({ success: true, message: 'The game has not started yet. Please wait for the admin.' });
  }

  if (game.status === 'finished') {
    return c.json({ success: true, message: 'The game is finished. Thank you for playing!' });
  }

  // Game is active
  const currentLocation = game.locations[game.currentLocationIndex];
  return c.json({
    success: true,
    message: `Welcome, ${player.name}! It\'s time to taste at ${currentLocation.name}.`,
    location: currentLocation.name,
    questions: game.questions,
  });
});

// Player submits answers for the current location
api.post('/game/:gameId/player/:playerId/submit', async (c) => {
  const { gameId, playerId } = c.req.param();
  const gameData = await c.env.TASTING_TOUR_KV.get(gameId);

  if (!gameData) {
    return c.json({ success: false, message: 'Game not found.' }, 404);
  }

  const game: GameSession = JSON.parse(gameData);
  const player = game.players.find(p => p.id === playerId);

  if (!player) {
    return c.json({ success: false, message: 'Player not found in this game.' }, 403);
  }

  if (game.status !== 'active') {
    return c.json({ success: false, message: `Game is not active. Current status: ${game.status}` }, 400);
  }

  const currentLocation = game.locations[game.currentLocationIndex];

  // Check for duplicate submissions
  const hasAlreadySubmitted = game.responses.some(r => r.playerId === playerId && r.locationId === currentLocation.id);
  if (hasAlreadySubmitted) {
    return c.json({ success: false, message: `You have already submitted your answers for ${currentLocation.name}.` }, 409);
  }

  try {
    const { answers } = await c.req.json();
    if (!answers || !Array.isArray(answers)) {
      return c.json({ success: false, message: 'Invalid request body. Requires \'answers\' array.' }, 400);
    }

    const newResponse: PlayerResponse = {
      playerId,
      locationId: currentLocation.id,
      answers,
    };

    game.responses.push(newResponse);
    await c.env.TASTING_TOUR_KV.put(gameId, JSON.stringify(game));

    return c.json({ success: true, message: `Your answers for ${currentLocation.name} have been submitted.` });

  } catch (error) {
    return c.json({ success: false, message: 'Invalid request body.' }, 400);
  }
});

// Mount the API router under /api
app.route('/api', api);

// --- ROOT ENDPOINT for discovery ---
app.get('/', (c) => {
  return c.json({
    message: 'Welcome to the Tasting Tour API!',
    api_routes: {
      admin_login: 'POST /api/admin/login',
      create_game: 'POST /api/admin/create-game',
    }
  });
});

export default app;