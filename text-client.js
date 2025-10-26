const readline = require('readline');

const API_BASE_URL = 'http://localhost:8787/api';

const rl = readline.createInterface({
  input: process.stdin,
  output: process.stdout
});

function askQuestion(query) {
  return new Promise(resolve => rl.question(query, resolve));
}

// --- NON-INTERACTIVE (Argument-based) --- 

async function handleArgs(args) {
  const [role, command, ...params] = args;

  if (role === 'admin') {
    if (command === 'login') {
      const [password] = params;
      if (!password) {
        console.error('Usage: node text-client.js admin login <password>');
        rl.close();
        return;
      }
      await adminLogin(password);
    } else if (command === 'create') {
      const [tourType, playerNamesStr, locationNamesStr] = params;
      if (!tourType || !playerNamesStr || !locationNamesStr) {
        console.error('Usage: node text-client.js admin create <tourType> "<player,names>" "<location,names>"');
        rl.close();
        return;
      }
      await adminCreateGame(tourType, playerNamesStr, locationNamesStr);
    } else if (command === 'start') {
      const [gameId] = params;
      if (!gameId) {
        console.error('Usage: node text-client.js admin start <gameId>');
        rl.close();
        return;
      }
      await adminStartGame(gameId);
    } else if (command === 'next') {
      const [gameId] = params;
      if (!gameId) {
        console.error('Usage: node text-client.js admin next <gameId>');
        rl.close();
        return;
      }
      await adminNextLocation(gameId);
    } else if (command === 'finish') {
      const [gameId] = params;
      if (!gameId) {
        console.error('Usage: node text-client.js admin finish <gameId>');
        rl.close();
        return;
      }
      await adminFinishGame(gameId);
    } else if (command === 'results') {
      const [gameId] = params;
      if (!gameId) {
        console.error('Usage: node text-client.js admin results <gameId>');
        rl.close();
        return;
      }
      await adminViewResults(gameId);
    }
     // Other admin commands will go here
  }
  // Player commands will go here

  rl.close();
}


// --- INTERACTIVE (Menu-based) --- 

async function mainMenu() {
  console.log('\n--- Tasting Tour CLI ---');
  console.log('1. Admin');
  console.log('2. Player');
  console.log('3. Exit');

  const choice = await askQuestion('Select a role: ');

  switch (choice.trim()) {
    case '1':
      await interactiveAdminMenu();
      break;
    case '2':
      await playerMenu();
      break;
    case '3':
      console.log('Exiting.');
      rl.close();
      break;
    default:
      console.log('Invalid choice. Please try again.');
      await mainMenu();
      break;
  }
}

async function interactiveAdminMenu() {
  console.log('\n--- Admin Login ---');
  const password = await askQuestion('Enter admin password: ');
  const loginSuccess = await adminLogin(password);

  if (loginSuccess) {
    await adminActionMenu();
  } else {
    await mainMenu();
  }
}

async function adminLogin(password) {
  try {
    const response = await fetch(`${API_BASE_URL}/admin/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ password })
    });
    const data = await response.json();
    if (!response.ok || !data.success) {
      console.error(`Login failed: ${data.message}`);
      return false;
    }
    console.log('Login successful!');
    return true;
  } catch (error) {
    console.error('An error occurred during login:', error);
    return false;
  }
}

async function adminCreateGame(tourType, playerNamesStr, locationNamesStr) {
  const playerNames = playerNamesStr.split(',').map(s => s.trim());
  const locationNames = locationNamesStr.split(',').map(s => s.trim());

  try {
    const response = await fetch(`${API_BASE_URL}/admin/create-game`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ tourType, playerNames, locationNames })
    });

    const data = await response.json();

    if (!response.ok || !data.success) {
      console.error(`Failed to create game: ${data.message}`);
      return;
    }

    console.log('\n--- Game Created! ---');
    console.log(`Game ID: ${data.gameId}`);
    console.log('Player Join URLs:');
    data.joinUrls.forEach(url => console.log(url));
    console.log('---------------------');

  } catch (error) {
    console.error('An error occurred while creating the game:', error);
  }
}

async function adminStartGame(gameId) {
  try {
    const response = await fetch(`${API_BASE_URL}/admin/start-game/${gameId}`, {
      method: 'POST'
    });
    const data = await response.json();

    if (!response.ok || !data.success) {
      console.error(`Failed to start game: ${data.message}`);
      return;
    }

    console.log(data.message);
  } catch (error) {
    console.error('An error occurred while starting the game:', error);
  }
}

async function adminNextLocation(gameId) {
  try {
    const response = await fetch(`${API_BASE_URL}/admin/next-location/${gameId}`, {
      method: 'POST'
    });
    const data = await response.json();

    if (!response.ok || !data.success) {
      console.error(`Failed to advance game: ${data.message}`);
      return;
    }

    console.log(data.message);
  } catch (error) {
    console.error('An error occurred while advancing the game:', error);
  }
}

async function adminFinishGame(gameId) {
  try {
    const response = await fetch(`${API_BASE_URL}/admin/finish-game/${gameId}`, {
      method: 'POST'
    });
    const data = await response.json();

    if (!response.ok || !data.success) {
      console.error(`Failed to finish game: ${data.message}`);
      return;
    }

    console.log(data.message);
  } catch (error) {
    console.error('An error occurred while finishing the game:', error);
  }
}

async function adminViewResults(gameId) {
  try {
    const response = await fetch(`${API_BASE_URL}/admin/results/${gameId}`);
    const data = await response.json();

    if (!response.ok || !data.success) {
      console.error(`Failed to get results: ${data.message}`);
      return;
    }

    // Pretty print the results
    const { results } = data;
    console.log(`\n--- Results for Game: ${results.gameId} (${results.tourType}) ---`);
    console.log(`Status: ${results.status}\n`);

    results.resultsByLocation.forEach(locResult => {
      console.log(`  Location: ${locResult.locationName}`);
      if (locResult.responses.length === 0) {
        console.log('    - No responses submitted.');
      } else {
        locResult.responses.forEach(playerResponse => {
          console.log(`    - Player: ${playerResponse.playerName}`);
          playerResponse.answers.forEach(answer => {
            console.log(`      - ${answer.questionId}: ${answer.value}`);
          });
        });
      }
      console.log(''); // Spacer
    });

  } catch (error) {
    console.error('An error occurred while viewing results:', error);
  }
}

async function adminActionMenu() {
  console.log('\n--- Admin Actions ---');
  console.log('1. Create New Game');
  console.log('2. Start Game');
  console.log('3. Advance to Next Location');
  console.log('4. Finish Game');
  console.log('5. View Game Results');
  console.log('6. Back to Main Menu');

  const choice = await askQuestion('Select an action: ');

  switch (choice.trim()) {
    case '1':
      const tourType = await askQuestion('Enter tour type (margarita, salsa, etc.): ');
      const playerNamesStr = await askQuestion('Enter player names (comma-separated): ');
      const locationNamesStr = await askQuestion('Enter location names (comma-separated): ');
      await adminCreateGame(tourType, playerNamesStr, locationNamesStr);
      await adminActionMenu();
      break;
    case '2':
      const gameIdToStart = await askQuestion('Enter the Game ID to start: ');
      await adminStartGame(gameIdToStart);
      await adminActionMenu();
      break;
    case '3':
      const gameIdToAdvance = await askQuestion('Enter the Game ID to advance: ');
      await adminNextLocation(gameIdToAdvance);
      await adminActionMenu();
      break;
    case '4':
      const gameIdToFinish = await askQuestion('Enter the Game ID to finish: ');
      await adminFinishGame(gameIdToFinish);
      await adminActionMenu();
      break;
    case '5':
      const gameIdToView = await askQuestion('Enter the Game ID to view results: ');
      await adminViewResults(gameIdToView);
      await adminActionMenu();
      break;
    case '6':
      await mainMenu();
      break;
    default:
      console.log('Invalid choice.');
      await adminActionMenu();
      break;
  }
}

async function playerMenu() {
  console.log('\n--- Player Menu ---');
  const gameId = await askQuestion('Enter your Game ID: ');
  const playerId = await askQuestion('Enter your Player ID: ');

  if (!gameId || !playerId) {
    console.error('Game ID and Player ID are required.');
    await mainMenu();
    return;
  }

  console.log(`\nWelcome, player ${playerId}! Joining game ${gameId}...`);
  await playerGameloop(gameId, playerId);
}

async function playerGameloop(gameId, playerId) {
  try {
    const response = await fetch(`${API_BASE_URL}/game/${gameId}/player/${playerId}`);
    const data = await response.json();

    if (!response.ok || !data.success) {
      console.error(`\nError: ${data.message}`);
      await mainMenu();
      return;
    }

    if (data.questions) {
      // Game is active and it's time to answer questions
      console.log(`\nLocation: ${data.location}`);
      console.log('Please provide your ratings:\n');

      const answers = [];
      for (const q of data.questions) {
        const answer = await askQuestion(`- ${q.text}: `);
        answers.push({ questionId: q.id, value: answer });
      }

      await playerSubmitAnswers(gameId, playerId, answers);
      // After submitting, go back to polling
      console.log('\nAnswers submitted. Waiting for admin to advance the game...');
      setTimeout(() => playerGameloop(gameId, playerId), 5000); // Poll every 5 seconds

    } else {
      // Game is pending, finished, or player is waiting for next location
      console.log(`\nStatus: ${data.message}`);
      if (data.message.includes('finished')) {
        await mainMenu(); // Game is over, return to main menu
        return;
      }
      // Poll again after a delay
      setTimeout(() => playerGameloop(gameId, playerId), 5000); // Poll every 5 seconds
    }

  } catch (error) {
    console.error('\nAn error occurred:', error);
    await mainMenu();
  }
}

async function playerSubmitAnswers(gameId, playerId, answers) {
  try {
    const response = await fetch(`${API_BASE_URL}/game/${gameId}/player/${playerId}/submit`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ answers })
    });
    const data = await response.json();

    if (!response.ok || !data.success) {
      console.error(`\nFailed to submit answers: ${data.message}`);
    }
    // Message is logged from the game loop after this returns
  } catch (error) {
    console.error('\nAn error occurred during submission:', error);
  }
}

// --- Main Execution --- 

const args = process.argv.slice(2);
if (args.length > 0) {
  handleArgs(args);
} else {
  mainMenu();
}