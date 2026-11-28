# Archive of Duel's Provably Fair Documentation (2026-11-24)

Copy of Duel's pages "Provably Fair" (https://duel.com/provably-fair), "Economics Changelog" (https://duel.com/economics-changelog) and "Zero Edge" (https://duel.com/about/zero-edge), and of the calculation code the verifier (https://duel.com/provably-fair/verify) shows for each of its 13 games, read on 2026-11-24. The text and the code are unchanged.

---

## Provably Fair

Provably Fair
Overview
Verify
What is Provably Fair?

All house games at Duel are Provably Fair. This means users can verify that every bet placed had a truly random and unpredictable outcome.

How it works

Before each round begins, our house games generate a:

Server seed - a random string provided by us
Client seed - a random string provided by you
Nonce - a number that increases with each bet

We then send you the hex-encoded SHA-256 hash of our server seed before you place your bets, to prove we won’t change our minds. Then we combine all of these values to generate a random result for each round:

Fair result = Server seed + Client seed + Nonce

By allowing you to include your own client seed, players can have a direct impact on the outcome of the game.

How can you verify your bets?

After the game, we reveal the unhashed Server Seed.

You can verify that:

The server seed matches the original hash.
The combined seeds generated the exact result you played.
No one — including us — could have interfered.
Verify
View the economics changelog here

## Economics Changelog

Last Updated: 01/11/2026
Economics Changelog

Explore the most recent changes to Duel game economics, such as bet limits and scaling edge adjustments.

Leaderboard Update
01/11/2026
Originals now earn leaderboard points for both dailies and monthlies.


Notes:

Points earned are proportional to the net house edge paid. For example, an external game with a 1.5% net house edge (house edge after rakeback) will earn 10 times as many points as originals with a 0.15% net house edge, for the same wager amount.
Zero edge bets do not earn points, with the exception of blackjack mistakes. Points only start accruing once net house edge is paid.
Blackjack mistakes earn additional points based on the decision EV lost. For example, a zero edge blackjack bet will earn no points if played perfectly, but if a mistake is made on the same hand, points will be accrued.
Video Poker mistakes do not earn additional points. This is because calculating the decision tree for points allocation is more complex, and Video Poker volume is comparatively negligible, so we decided to exclude it for now.
Scaling Edge Update
16/07/2026
Added scaling edge to Blackjack and raised bet limits.


Previous:

Max base bet: $50,000
Edge: 0.10%


New:

Up to $45,748 base bet: 0.10% edge
Up to $64,044 base bet: 0.14% edge
Up to $118,920 base bet: 0.27% edge
Max base bet: $260,608 at 0.57% edge


The current edge is shown on-screen while betting.

Full config with exact edge buckets and limits

## Zero Edge

The Power of Zero Edge
Zero house edge is a powerful force. But because the numbers involved are so small, it's hard for people to intuitively comprehend just how serious the difference is.
Most games you'll play will have a 3% house edge or maybe 2% or 1%. It doesn't sound all that different, and you might think 0% is a step below that. But remember — the house edge is charged on every single bet. It's a cumulative effect that becomes increasingly powerful the more you play, much like investing or compound interest.
In the long run, these small differences in house edge add up significantly. If you're going to be playing at a casino for weeks, months, or even years, the choice you make here is going to result in a delta of hundreds of thousands of dollars even for small players, and tens of millions for whales.
The existence of any sort of house edge creates a tailwind — a drift — a necessary downward pressure. No matter how you play, the game will always 'feel' a little bit rigged, because the odds are mathematically stacked against you. When the house edge is zero, the odds of you winning or the casino winning are exactly even — so the results become pure randomness. Pure variance. There is no long term upwards or downwards pressure in either direction, creating some absolutely crazy long term results.
The Mathematics of Ruin

Starting with $1M bankroll, $10K bets — Probability of losing/winning $500K+

Total Wagered	3% House Edge	1% House Edge	0% House Edge
$5M	
Big Loss
6%
Big Win
<1%
	
Big Loss
2%
Big Win
1%
	
Big Loss
1%
Big Win
1%

$10M	
Big Loss
26%
Big Win
1%
	
Big Loss
10%
Big Win
3%
	
Big Loss
6%
Big Win
6%

$20M	
Big Loss
59%
Big Win
1%
	
Big Loss
25%
Big Win
6%
	
Big Loss
13%
Big Win
13%

$50M	
Big Loss
92%
Big Win
<1%
	
Big Loss
50%
Big Win
8%
	
Big Loss
24%
Big Win
24%

$100M	
Big Loss
99%
Big Win
<1%
	
Big Loss
69%
Big Win
7%
	
Big Loss
31%
Big Win
31%
3% House Edge
At $100M wagered, you have a 99% chance of losing big and virtually no chance of winning big.
1% House Edge
Even with just 1% edge, the house advantage becomes overwhelming at high volumes.
0% House Edge
Perfect symmetry — your chances of big wins and losses remain equal regardless of volume.
The most fun fact is this. A casino with a house edge and correct max limits is expected to make money in the long run. However, a casino with no house edge (regardless of limits) is always expected to go bankrupt in the long run!

---

## Calculation Code of the Verifier

### Dice

```js
// Code written in javascript

// User input values
const clientSeed = '';
const serverSeed = '';
const nonce = 0;

// Converts a hex string (e.g. "deadbeef") into a Uint8Array of bytes
function hexToBytes(hex) {
  const bytes = new Uint8Array(hex.length / 2);
  for (let i = 0; i < bytes.length; i++) {
    bytes[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  }
  return bytes;
}

// Converts a Uint8Array of bytes back into a hex string (e.g. [222, 173, 190, 239] → "deadbeef")
function bytesToHex(bytes) {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

// Computes a HMAC-SHA256 using the Web Crypto API
// keyHex: hex-encoded key (e.g. server seed)
// message: Uint8Array to be signed
async function generateHMAC_SHA256(keyHex, message) {
  const keyBytes = hexToBytes(keyHex);

  // Import raw key for HMAC use
  const cryptoKey = await crypto.subtle.importKey(
    'raw',
    keyBytes,
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );

  // Generate HMAC signature
  const signature = await crypto.subtle.sign('HMAC', cryptoKey, message);
  return bytesToHex(new Uint8Array(signature)); // Return signature as hex
}

const MAX_UINT32 = 0xffffffff; // 4,294,967,295
const RANGE = 10001; // 0-10000 inclusive

// Calculate the largest multiple of RANGE that fits in uint32
const MAX_FAIR = MAX_UINT32 - (MAX_UINT32 % RANGE);

// The actual fairness verification function
const validateDiceResult = async (serverSeed, clientSeed, nonce) => {
  // Prepare input message for HMAC: public seed + nonce
  const message = new TextEncoder().encode(`${clientSeed}:${nonce}`);

  // Compute HMAC hash
  const hash = await generateHMAC_SHA256(serverSeed, message);

  let offset = 0;

  while (offset + 8 <= hash.length) {
    // Get 4 bytes from the hash
    const value = parseInt(hash.slice(offset, offset + 8), 16);

    // If value is in the fair range, use it
    if (value < MAX_FAIR) {
      return ((value % RANGE) / 100).toString(); // Actual result is 0-10000, but we display in decimal 0-100
    }

    // Otherwise, try the next 4 bytes
    offset += 8;
  }

  // Fallback if we exhaust the hash (extremely rare, 1.24*10^-46 chance)
  throw new Error('Failed to generate unbiased dice value from hash');
}

// Run the validateDiceResult function if input values are provided
if (serverSeed && serverSeed.trim() !== '' && clientSeed && clientSeed.trim() !== '' && nonce >= 0) {
  validateDiceResult(serverSeed, clientSeed, nonce).then(result => {
    console.log("Dice result:", result);
  });
} else {
  console.log("Please provide valid serverSeed, clientSeed, and nonce (>=0) before running.");
}
```

### Blackjack

```js
// Code written in javascript

// User input values
const clientSeed = '';
const serverSeed = '';
const nonce = 0;

// Suits: D -> Diamonds, H -> Hearts, S -> Spades, C -> Clubs

// Index of 0 to 51: 2D to AC
const CARDS = [
  '2D', '2H', '2S', '2C', '3D', '3H', '3S', '3C', '4D', '4H',
  '4S', '4C', '5D', '5H', '5S', '5C', '6D', '6H', '6S', '6C',
  '7D', '7H', '7S', '7C', '8D', '8H', '8S', '8C', '9D', '9H',
  '9S', '9C', '10D', '10H', '10S', '10C', 'JD', 'JH', 'JS',
  'JC', 'QD', 'QH', 'QS', 'QC', 'KD', 'KH', 'KS', 'KC', 'AD',
  'AH', 'AS', 'AC',
];

// Converts a hex string (e.g. "deadbeef") into a Uint8Array of bytes
function hexToBytes(hex) {
  const bytes = new Uint8Array(hex.length / 2);
  for (let i = 0; i < bytes.length; i++) {
    bytes[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  }
  return bytes;
}

// Converts a Uint8Array of bytes back into a hex string (e.g. [222, 173, 190, 239] → "deadbeef")
function bytesToHex(bytes) {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

// Computes a HMAC-SHA256 using the Web Crypto API
// keyHex: hex-encoded key (e.g. server seed)
// message: Uint8Array to be signed
async function generateHMAC_SHA256(keyHex, message) {
  const keyBytes = hexToBytes(keyHex);

  // Import raw key for HMAC use
  const cryptoKey = await crypto.subtle.importKey(
    'raw',
    keyBytes,
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );

  // Generate HMAC signature
  const signature = await crypto.subtle.sign('HMAC', cryptoKey, message);
  return bytesToHex(new Uint8Array(signature)); // Return signature as hex
}

// Generates a single card from a SHA-256 hash (hex string)
// Uses rejection sampling to ensure fair distribution across 52 possible cards
function generateInfiniteDeckCard(hashHex) {
  const hashBytes = hexToBytes(hashHex);

  for (let i = 0; i <= hashBytes.length - 4; i += 4) {
    const view = new DataView(
      hashBytes.buffer,
      hashBytes.byteOffset + i,
      4,
    );
    const value = view.getUint32(0); // Read 4 bytes as big-endian unsigned integer
    const max = 52 * Math.floor(0x100000000 / 52); // Bias-free range
    if (value < max) {
      const index = value % 52; // Fair card index
      return CARDS[index];
    }
  }

  throw new Error('Failed to generate unbiased card value from hash');
}

// Combines all steps to return a Blackjack card result
// Inputs: serverSeed, clientSeed, nonce, cursor
async function getCard(serverSeed, clientSeed, nonce, cursor) {
  // Prepare input message for HMAC: public seed + nonce + cursor
  const message = new TextEncoder().encode(
    `${clientSeed}:${nonce}:${cursor}`
  );

  // Compute HMAC hash
  const hash = await generateHMAC_SHA256(serverSeed, message);

  // Generate and return card using the hash
  const card = generateInfiniteDeckCard(hash);
  return card;
}

async function validateBlackjackResult(serverSeed, clientSeed, nonce) {
  const cards = [];

  for (let cursor = 0; cursor < 50; cursor++) {
    cards.push(await getCard(serverSeed, clientSeed, nonce, cursor));
  }

  return cards;
}

// Run the validateBlackjackResult function if input values are provided
if (serverSeed && serverSeed.trim() !== '' && clientSeed && clientSeed.trim() !== '' && nonce >= 0) {
  validateBlackjackResult(serverSeed, clientSeed, nonce).then(result => {
    console.log("Suits: D -> Diamonds, H -> Hearts, S -> Spades, C -> Clubs");
    console.log("Next 50 cards in the deck:", result);
  });
} else {
  console.log("Please provide valid serverSeed, clientSeed, and nonce (>=0) before running.");
}
```

### Plinko

```js
// Code written in javascript

// User input values
const clientSeed = '';
const serverSeed = '';
const nonce = 0;
const rows = 8;

// Converts a hex string (e.g. "deadbeef") into a Uint8Array of bytes
function hexToBytes(hex) {
  const bytes = new Uint8Array(hex.length / 2);
  for (let i = 0; i < bytes.length; i++) {
    bytes[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  }
  return bytes;
}

// Converts a Uint8Array of bytes back into a hex string (e.g. [222, 173, 190, 239] → "deadbeef")
function bytesToHex(bytes) {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

// Computes a HMAC-SHA256 using the Web Crypto API
// keyHex: hex-encoded key (e.g. server seed)
// message: Uint8Array to be signed
async function generateHMAC_SHA256(keyHex, message) {
  const keyBytes = hexToBytes(keyHex);

  // Import raw key for HMAC use
  const cryptoKey = await crypto.subtle.importKey(
    'raw',
    keyBytes,
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );

  // Generate HMAC signature
  const signature = await crypto.subtle.sign('HMAC', cryptoKey, message);
  return bytesToHex(new Uint8Array(signature)); // Return signature as hex
}

// The actual fairness verification function
const validatePlinkoResult = async (serverSeed, clientSeed, nonce, rows) => {
  // Simulate each bounce by generating a new hash for each row with incrementing cursor
  let position = 0;

  for (let cursor = 0; cursor < rows; cursor++) {
    // Generate a new hash for this bounce using cursor
    const message = new TextEncoder().encode(`${clientSeed}:${nonce}:${cursor}`);
    const bounceHash = await generateHMAC_SHA256(serverSeed, message);

    // Extract first 4 bytes for the bounce decision
    const value = parseInt(bounceHash.slice(0, 8), 16);

    // Add 1 for right movement, 0 for left.
    // No modulo bias here since 2^32 is evenly divisible by 2.
    position += (value % 2);
  }

  return position;
}

// Execute the verification
if (serverSeed && serverSeed.trim() !== '' && clientSeed && clientSeed.trim() !== '' && nonce >= 0 && rows >= 8 && rows <= 16) {
  validatePlinkoResult(serverSeed, clientSeed, nonce, rows).then(result => {
    console.log('Plinko bucket (final slot):', result);
    console.log('Ball landed in bucket', result, 'out of', rows + 1, 'total buckets (0 to ' + rows + ')');
  });
} else {
  console.log("Please provide valid serverSeed, clientSeed, nonce (>=0), and rows (8-16 inclusive) before running.");
}
```

### Crash

```js
// Code written in JavaScript

// User input values
const drandSeed = '';
const serverSeed = '';

// Converts a hex string (e.g. "deadbeef") into a Uint8Array of bytes
function hexToBytes(hex) {
  const bytes = new Uint8Array(hex.length / 2);
  for (let i = 0; i < bytes.length; i++) {
    bytes[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  }
  return bytes;
}

// Converts a Uint8Array of bytes back into a hex string (e.g. [222, 173, 190, 239] → "deadbeef")
function bytesToHex(bytes) {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

// Computes a HMAC-SHA256 using the Web Crypto API
// keyHex: hex-encoded key (e.g. server seed)
// message: Uint8Array to be signed
async function generateHMAC_SHA256(keyHex, message) {
  const keyBytes = hexToBytes(keyHex);

  // Import raw key for HMAC use
  const cryptoKey = await crypto.subtle.importKey(
    'raw',
    keyBytes,
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );

  // Generate HMAC signature
  const signature = await crypto.subtle.sign('HMAC', cryptoKey, message);
  return bytesToHex(new Uint8Array(signature)); // Return signature as hex
}

// Converts a hex-encoded public seed into a UTF-8 string
function hexToUtf8String(publicSeed) {
  const bytes = hexToBytes(publicSeed);
  return new TextDecoder('utf-8').decode(bytes);
}

// The actual fairness verification function
const validateCrashResult = async (serverSeed, drandSeed) => {
// Prepare input message for HMAC: public seed + nonce
  const NONCE = 0;
  const randomness = hexToUtf8String(drandSeed);
  const message = new TextEncoder().encode(`${randomness}:${NONCE}`);

  // Compute HMAC hash
  const hash = await generateHMAC_SHA256(serverSeed, message);

  // Use first 4 bytes of hash for entropy
  const value = parseInt(hash.slice(0, 8), 16);

  const MAX = 2 ** 32;
  const houseEdge = 0.001;
  const result = (MAX / (value + 1)) * (1 - houseEdge);

  return Math.max(1.0, result);
};

// Run the validateCrashResult function if input values are provided
if (serverSeed && serverSeed.trim() !== '' && drandSeed && drandSeed.trim() !== '') {
  validateCrashResult(serverSeed, drandSeed).then(result => {
    console.log("Crash result:", result);
  });
} else {
  console.log("Please fill in the drandSeed and serverSeed values.");
}
```

### Mines

```js
// Code written in javascript

// User input values
const clientSeed = '';
const serverSeed = '';
const nonce = 0;
const minesCount = 3;
const gridSize = 25;

// Converts a hex string (e.g. "deadbeef") into a Uint8Array of bytes
function hexToBytes(hex) {
  const bytes = new Uint8Array(hex.length / 2);
  for (let i = 0; i < bytes.length; i++) {
    bytes[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  }
  return bytes;
}

// Converts a Uint8Array of bytes back into a hex string (e.g. [222, 173, 190, 239] → "deadbeef")
function bytesToHex(bytes) {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

// Computes a HMAC-SHA256 using the Web Crypto API
// keyHex: hex-encoded key (e.g. server seed)
// message: Uint8Array to be signed
async function generateHMAC_SHA256(keyHex, message) {
  const keyBytes = hexToBytes(keyHex);

  // Import raw key for HMAC use
  const cryptoKey = await crypto.subtle.importKey(
    'raw',
    keyBytes,
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );

  // Generate HMAC signature
  const signature = await crypto.subtle.sign('HMAC', cryptoKey, message);
  return bytesToHex(new Uint8Array(signature)); // Return signature as hex
}

async function generateMinesPositions(serverSeedHex, clientSeed, nonce, gridSize, minesCount) {
  if (minesCount >= gridSize) throw new Error("mines_count must be less than grid_size");

  const MAX_UINT32 = 0xFFFFFFFF; // 4,294,967,295
  const positions = Array.from({ length: gridSize }, (_, i) => i);

  // Fisher-Yates shuffle (backward)
  for (let i = gridSize - 1; i > 0; i--) {
    const range = i + 1;
    const maxFair = MAX_UINT32 - (MAX_UINT32 % range);
    let cursor = gridSize - 1 - i;

    // Keep generating until we find a fair value
    while (true) {
      const hash = await generateHMAC_SHA256(
        serverSeedHex,
        new TextEncoder().encode(`${clientSeed}:${nonce}:${cursor}`)
      );

      let found = false;
      for (let off = 0; off + 8 <= hash.length; off += 8) {
        const value = parseInt(hash.slice(off, off + 8), 16);
        if (value < maxFair) {
          const j = value % range;
          [positions[i], positions[j]] = [positions[j], positions[i]];
          found = true;
          break;
        }
      }

      if (found) break; // go to next i
      cursor++; // otherwise try a new cursor
    }
  }

  // Take first N positions as mines and sort
  return positions.slice(0, minesCount).sort((a, b) => a - b);
}

// === Run PF verification ===
if (serverSeed && serverSeed.trim() !== '' && clientSeed && clientSeed.trim() !== '' && nonce >= 0 && gridSize > 1 && minesCount > 0 && minesCount < gridSize) {
  generateMinesPositions(serverSeed, clientSeed, nonce, gridSize, minesCount)
    .then(result => console.log("Mine positions:", result))
    .catch(err => console.error("Error:", err));
} else {
  console.log("Please provide valid serverSeed, clientSeed, nonce (>=0), gridSize (>1), and minesCount (>0 and < gridSize).");
}
```

### Beef

```js
// Code written in javascript

// User input values
const clientSeed = '';
const serverSeed = '';
const nonce = 0;
const deathPointsCount = 1;
const gridSize = 20;

// Converts a hex string (e.g. "deadbeef") into a Uint8Array of bytes
function hexToBytes(hex) {
  const bytes = new Uint8Array(hex.length / 2);
  for (let i = 0; i < bytes.length; i++) {
    bytes[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  }
  return bytes;
}

// Converts a Uint8Array of bytes back into a hex string (e.g. [222, 173, 190, 239] → "deadbeef")
function bytesToHex(bytes) {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

// Computes a HMAC-SHA256 using the Web Crypto API
// keyHex: hex-encoded key (e.g. server seed)
// message: Uint8Array to be signed
async function generateHMAC_SHA256(keyHex, message) {
  const keyBytes = hexToBytes(keyHex);

  // Import raw key for HMAC use
  const cryptoKey = await crypto.subtle.importKey(
    'raw',
    keyBytes,
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );

  // Generate HMAC signature
  const signature = await crypto.subtle.sign('HMAC', cryptoKey, message);
  return bytesToHex(new Uint8Array(signature)); // Return signature as hex
}

async function generateDeathPoints(serverSeedHex, clientSeed, nonce, gridSize, deathPointsCount) {
  if (deathPointsCount >= gridSize) throw new Error("deathPointsCount must be less than gridSize");

  const MAX_UINT32 = 0xFFFFFFFF; // 4,294,967,295
  const positions = Array.from({ length: gridSize }, (_, i) => i);

  // Fisher-Yates shuffle (backward)
  for (let i = gridSize - 1; i > 0; i--) {
    const range = i + 1;
    const maxFair = MAX_UINT32 - (MAX_UINT32 % range);
    let cursor = gridSize - 1 - i;

    // Keep generating until we find a fair value
    while (true) {
      const hash = await generateHMAC_SHA256(
        serverSeedHex,
        new TextEncoder().encode(`${clientSeed}:${nonce}:${cursor}`)
      );

      let found = false;
      for (let off = 0; off + 8 <= hash.length; off += 8) {
        const value = parseInt(hash.slice(off, off + 8), 16);
        if (value < maxFair) {
          const j = value % range;
          [positions[i], positions[j]] = [positions[j], positions[i]];
          found = true;
          break;
        }
      }

      if (found) break; // go to next i
      cursor++; // otherwise try a new cursor
    }
  }

  // Take first N positions as death points and sort
  return positions.slice(0, deathPointsCount).sort((a, b) => a - b);
}

// === Run PF verification ===
if (serverSeed && serverSeed.trim() !== '' && clientSeed && clientSeed.trim() !== '' && nonce >= 0 && gridSize > 1 && deathPointsCount > 0 && deathPointsCount < gridSize) {
  const maxSteps = gridSize - deathPointsCount;

  generateDeathPoints(serverSeed, clientSeed, nonce, gridSize, deathPointsCount)
    .then(result => {
        const firstDeathPoint = result[0];
        if (firstDeathPoint < maxSteps) {
          console.log("Death Point: " + firstDeathPoint + " (Step " + (firstDeathPoint + 1) + ")");
        } else {
          console.log("Death Point: null");
        }
    })
    .catch(err => console.error("Error:", err));
} else {
  console.log("Please provide valid serverSeed, clientSeed, nonce (>=0), gridSize (>1), and deathPointsCount (>0 and < gridSize).");
}
```

### Keno

```js
// Code written in javascript

// User input values
const clientSeed = '';
const serverSeed = '';
const nonce = 0;

// Keno constants
const drawnCount = 10;
const gridSize = 40;

// Converts a hex string (e.g. "deadbeef") into a Uint8Array of bytes
function hexToBytes(hex) {
  const bytes = new Uint8Array(hex.length / 2);
  for (let i = 0; i < bytes.length; i++) {
    bytes[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  }
  return bytes;
}

// Converts a Uint8Array of bytes back into a hex string (e.g. [222, 173, 190, 239] → "deadbeef")
function bytesToHex(bytes) {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

// Computes a HMAC-SHA256 using the Web Crypto API
// keyHex: hex-encoded key (e.g. server seed)
// message: Uint8Array to be signed
async function generateHMAC_SHA256(keyHex, message) {
  const keyBytes = hexToBytes(keyHex);

  // Import raw key for HMAC use
  const cryptoKey = await crypto.subtle.importKey(
    'raw',
    keyBytes,
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );

  // Generate HMAC signature
  const signature = await crypto.subtle.sign('HMAC', cryptoKey, message);
  return bytesToHex(new Uint8Array(signature)); // Return signature as hex
}

async function generateKenoDrawnNumbers(serverSeedHex, clientSeed, nonce, gridSize, drawnCount) {
  if (drawnCount >= gridSize) throw new Error("drawn_count must be less than grid_size");

  const MAX_UINT32 = 0xFFFFFFFF; // 4,294,967,295
  const positions = Array.from({ length: gridSize }, (_, i) => i);

  // Fisher-Yates shuffle (backward)
  for (let i = gridSize - 1; i > 0; i--) {
    const range = i + 1;
    const maxFair = MAX_UINT32 - (MAX_UINT32 % range);
    let cursor = gridSize - 1 - i;

    // Keep generating until we find a fair value
    while (true) {
      const hash = await generateHMAC_SHA256(
        serverSeedHex,
        new TextEncoder().encode(`${clientSeed}:${nonce}:${cursor}`)
      );

      let found = false;
      for (let off = 0; off + 8 <= hash.length; off += 8) {
        const value = parseInt(hash.slice(off, off + 8), 16);
        if (value < maxFair) {
          const j = value % range;
          [positions[i], positions[j]] = [positions[j], positions[i]];
          found = true;
          break;
        }
      }

      if (found) break; // go to next i
      cursor++; // otherwise try a new cursor
    }
  }

  // Take first N positions as drawn numbers, add 1 to convert from 0-indexed to 1-indexed
  // Keep in shuffled order (not sorted)
  return positions.slice(0, drawnCount).map(pos => pos + 1);
}

// === Run PF verification ===
if (serverSeed && serverSeed.trim() !== '' && clientSeed && clientSeed.trim() !== '' && nonce >= 0 && gridSize > 1 && drawnCount > 0 && drawnCount < gridSize) {
  generateKenoDrawnNumbers(serverSeed, clientSeed, nonce, gridSize, drawnCount)
    .then(result => console.log("Keno drawn numbers:", result))
    .catch(err => console.error("Error:", err));
} else {
  console.log("Please provide valid serverSeed, clientSeed, nonce (>=0), gridSize (>1), and drawnCount (>0 and < gridSize).");
}
```

### Castle Roulette

```js
// Code written in javascript

// User input values
const serverSeed = '';
const drandSeed = '';

// Converts a hex string (e.g. "deadbeef") into a Uint8Array of bytes
function hexToBytes(hex) {
  const bytes = new Uint8Array(hex.length / 2);
  for (let i = 0; i < bytes.length; i++) {
    bytes[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  }
  return bytes;
}

// Converts a Uint8Array of bytes back into a hex string (e.g. [222, 173, 190, 239] → "deadbeef")
function bytesToHex(bytes) {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

// Computes a HMAC-SHA256 using the Web Crypto API
// keyHex: hex-encoded key (e.g. server seed)
// message: Uint8Array to be signed
async function generateHMAC_SHA256(keyHex, message) {
  const keyBytes = hexToBytes(keyHex);

  // Import raw key for HMAC use
  const cryptoKey = await crypto.subtle.importKey(
    'raw',
    keyBytes,
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );

  // Generate HMAC signature
  const signature = await crypto.subtle.sign('HMAC', cryptoKey, message);
  return bytesToHex(new Uint8Array(signature)); // Return signature as hex
}

// Converts a hex-encoded public seed into a UTF-8 string
function hexToUtf8String(publicSeed) {
  const bytes = hexToBytes(publicSeed);
  return new TextDecoder('utf-8').decode(bytes);
}

const RANGE = 48; // 0-47 inclusive

// The actual fairness verification function
const validateRouletteResult = async (drandSeed) => {
    const nonce = 0;
    const randomness = hexToUtf8String(drandSeed);
    // Prepare input message for HMAC: public seed + nonce
    const message = new TextEncoder().encode(`${randomness}:${nonce}`);

    // Compute HMAC hash
    const hash = await generateHMAC_SHA256(serverSeed, message);

    const value = parseInt(hash.slice(0, 8), 16);
    return (value % RANGE).toString();
}

// Run the validateRouletteResult function if input values are provided
if (serverSeed && serverSeed.trim() !== '' && drandSeed && drandSeed.trim() !== '') {
    validateRouletteResult(drandSeed).then(result => {
        console.log("Roll result:", result);
    });
} else {
    console.log("Please provide valid serverSeed, clientSeed, and nonce (>=0) before running.");
}
```

### Video Poker

```js
// Code written in javascript

// User input values
const clientSeed = '';
const serverSeed = '';
const nonce = 0;

// Suits: D -> Diamonds, H -> Hearts, S -> Spades, C -> Clubs

const STANDARD_DECK = [
  '2D', '2H', '2S', '2C', '3D', '3H', '3S', '3C', '4D', '4H',
  '4S', '4C', '5D', '5H', '5S', '5C', '6D', '6H', '6S', '6C',
  '7D', '7H', '7S', '7C', '8D', '8H', '8S', '8C', '9D', '9H',
  '9S', '9C', '10D', '10H', '10S', '10C', 'JD', 'JH', 'JS',
  'JC', 'QD', 'QH', 'QS', 'QC', 'KD', 'KH', 'KS', 'KC', 'AD',
  'AH', 'AS', 'AC',
];

// Converts a hex string (e.g. "deadbeef") into a Uint8Array of bytes
function hexToBytes(hex) {
  const bytes = new Uint8Array(hex.length / 2);
  for (let i = 0; i < bytes.length; i++) {
    bytes[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  }
  return bytes;
}

// Converts a Uint8Array of bytes back into a hex string (e.g. [222, 173, 190, 239] → "deadbeef")
function bytesToHex(bytes) {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

// Computes a HMAC-SHA256 using the Web Crypto API
// keyHex: hex-encoded key (e.g. server seed)
// message: Uint8Array to be signed
async function generateHMAC_SHA256(keyHex, message) {
  const keyBytes = hexToBytes(keyHex);

  // Import raw key for HMAC use
  const cryptoKey = await crypto.subtle.importKey(
    'raw',
    keyBytes,
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );

  // Generate HMAC signature
  const signature = await crypto.subtle.sign('HMAC', cryptoKey, message);
  return bytesToHex(new Uint8Array(signature)); // Return signature as hex
}

// Fisher-Yates shuffle using provably fair random values
async function shuffleDeck(serverSeed, clientSeed, nonce, cards) {
  const MAX_UINT32 = 0xFFFFFFFF;
  const arr = [...cards];

  for (let i = arr.length - 1; i > 0; i--) {
    const range = i + 1;
    const maxFair = MAX_UINT32 - (MAX_UINT32 % range);
    const cursor = arr.length - 1 - i;

    const message = new TextEncoder().encode(`${clientSeed}:${nonce}:${cursor}`);
    const hash = await generateHMAC_SHA256(serverSeed, message);

    let fairValueFound = false;

    for (let off = 0; off + 8 <= hash.length; off += 8) {
      const value = parseInt(hash.slice(off, off + 8), 16);
      if (value < maxFair) {
        const j = value % range;
        [arr[i], arr[j]] = [arr[j], arr[i]];
        fairValueFound = true;
        break;
      }
    }

    if (!fairValueFound) {
      throw new Error(`Failed to find unbiased value for swap at index ${i}`);
    }
  }

  return arr;
}

async function getVideoPokerCards(serverSeed, clientSeed, nonce, offset = 0) {
  const shuffledDeck = await shuffleDeck(serverSeed, clientSeed, nonce, STANDARD_DECK);
  return shuffledDeck.slice(offset, offset + 5);
}

// Run the verification
if (serverSeed && serverSeed.trim() !== '' && clientSeed && clientSeed.trim() !== '' && nonce >= 0) {
  getVideoPokerCards(serverSeed, clientSeed, nonce, 0).then(initialCards => {
    console.log("Initial 5 cards:", initialCards);
    getVideoPokerCards(serverSeed, clientSeed, nonce, 5).then(replacementCards => {
      console.log("Replacement cards (if any cards not held):", replacementCards);
    });
  });
} else {
  console.log("Please provide valid serverSeed, clientSeed, and nonce (>=0) before running.");
}
```

### Groomer's Van

```js
// Provably Fair Slots Verification (PCG32 PRNG)
// This code verifies a slot spin result using outcome index + PCG32

// User input values
const clientSeed = '';
const serverSeed = '';
const nonce = 0;
const roundIndex = 0;
const tumbleIndex = 0;

const reels = 6;
const rows = 5;
const slotId = 3;
const symbolWeights = null;
const reelConfigs = [];
const multiplierSymbolIndex = null;
const multiplierValues = null;
const calculatedMultiplier = null;

const MAX_UINT32 = 0xFFFFFFFF;

// PCG32 PRNG implementation
class Pcg32 {
    constructor(seed32) {
        this.increment = 0x5851f42d4c957f2dn;
        let seed64 = BigInt(seed32 >>> 0);

        // Mix seed into 64-bit state
        seed64 = (seed64 + 0x9e3779b97f4a7c15n) & 0xFFFFFFFFFFFFFFFFn;
        seed64 = ((seed64 ^ (seed64 >> 30n)) * 0xbf58476d1ce4e5b9n) & 0xFFFFFFFFFFFFFFFFn;
        seed64 = ((seed64 ^ (seed64 >> 27n)) * 0x94d049bb133111ebn) & 0xFFFFFFFFFFFFFFFFn;
        seed64 ^= (seed64 >> 31n);

        this.state = seed64;
    }

    nextUint32() {
        const oldState = this.state;
        this.state = (oldState * 6364136223846793005n + this.increment) & 0xFFFFFFFFFFFFFFFFn;

        const xorShifted = Number(((oldState >> 18n) ^ oldState) >> 27n) >>> 0;
        const rot = Number(oldState >> 59n) & 31;

        return ((xorShifted >>> rot) | (xorShifted << ((32 - rot) & 31))) >>> 0;
    }
}

// Step 1: Generate outcome index from seeds
async function generateOutcomeIndex(serverSeed, clientSeed, nonce) {
    const encoder = new TextEncoder();
    const serverSeedBuffer = hexToBytes(serverSeed);
    const clientSeedHex = bytesToHex(encoder.encode(clientSeed));
    const message = clientSeedHex + ':' + nonce;

    const key = await crypto.subtle.importKey(
        'raw',
        serverSeedBuffer,
        { name: 'HMAC', hash: 'SHA-256' },
        false,
        ['sign']
    );

    const signature = await crypto.subtle.sign('HMAC', key, encoder.encode(message));
    const hash = new Uint8Array(signature);

    // Extract first 4 bytes as big-endian uint32
    const view = new DataView(hash.buffer, hash.byteOffset, 4);
    return view.getUint32(0, false);
}

// Step 2: Derive tumble seed from outcome index, round index, and tumble index
// For normal spins: roundIndex = 0, tumbleIndex varies per cascade
// For bonus: roundIndex = 0,1,2... per free spin, tumbleIndex varies per cascade
function deriveTumbleSeed(outcomeIndex, roundIndex, tumbleIndex) {
    let x = outcomeIndex >>> 0;

    // Mix round index (free spin index within bonus)
    x ^= Math.imul(roundIndex + 1, 0x9e3779b9) >>> 0;

    // Mix tumble/cascade index within the round
    x ^= Math.imul(tumbleIndex + 1, 0x85ebca6b) >>> 0;

    x ^= x >>> 16;
    x = Math.imul(x, 0xc2b2ae35) >>> 0;
    x ^= x >>> 16;

    return x >>> 0;
}

// Step 3: Generate grid from PCG32 PRNG with rejection sampling for unbiased selection
function generateGridFromPrng(prng, reels, rows, settings) {
    const grid = [];

    for (let col = 0; col < reels; col++) {
        const reel = [];

        // Get weights for this reel
        let weights;
        if (settings.reelConfigs) {
            const reelConfig = settings.reelConfigs.find(rc => rc.reelIndex === col);
            if (!reelConfig) throw new Error(`No config for reel ${col}`);
            weights = reelConfig.symbolWeights;
        } else if (settings.symbolWeights) {
            weights = settings.symbolWeights;
        } else {
            throw new Error('No weights provided');
        }

        const totalWeight = weights.reduce((sum, w) => sum + w, 0);
        const maxFair = MAX_UINT32 - (MAX_UINT32 % totalWeight);

        for (let row = 0; row < rows; row++) {
            // Rejection sampling to avoid modulo bias
            let rnd;
            do {
                rnd = prng.nextUint32();
            } while (rnd >= maxFair);

            const pick = rnd % totalWeight;

            let cumulativeWeight = 0;
            let symbolIndex = 0;

            for (let i = 0; i < weights.length; i++) {
                cumulativeWeight += weights[i];
                if (pick < cumulativeWeight) {
                    symbolIndex = i;
                    break;
                }
            }

            reel.push(symbolIndex);
        }

        grid.push(reel);
    }

    return grid;
}

// Step 4: Generate multipliers for multiplier symbols
function generateMultipliersForGrid(grid, reels, rows, prng, settings) {
    const { multiplierSymbolIndex, multiplierValues } = settings;

    if (multiplierSymbolIndex === undefined || multiplierSymbolIndex === null || !multiplierValues || !multiplierValues.length) {
        return [];
    }

    const out = [];
    const range = multiplierValues.length;
    const maxFair = MAX_UINT32 - (MAX_UINT32 % range);

    for (let c = 0; c < reels; c++) {
        for (let r = 0; r < rows; r++) {
            if (grid[c][r] === multiplierSymbolIndex) {
                let rnd;
                do {
                    rnd = prng.nextUint32();
                } while (rnd >= maxFair);

                const idx = rnd % range;
                out.push({
                    position: c * rows + r,
                    value: multiplierValues[idx],
                });
            }
        }
    }

    return out;
}

// Helper functions
function hexToBytes(hex) {
    const bytes = new Uint8Array(hex.length / 2);
    for (let i = 0; i < hex.length; i += 2) {
        bytes[i / 2] = parseInt(hex.substr(i, 2), 16);
    }
    return bytes;
}

function bytesToHex(bytes) {
    return Array.from(bytes)
        .map(b => b.toString(16).padStart(2, '0'))
        .join('');
}

// Main verification function
async function verifySlotsResult() {
    console.log('=== Slots Verification (PCG32) ===');
    console.log('Server Seed:', serverSeed);
    console.log('Client Seed:', clientSeed);
    console.log('Nonce:', nonce);
    console.log('Round Index:', roundIndex);
    console.log('Tumble Index:', tumbleIndex);
    console.log('');

    // Step 1: Generate outcome index
    const outcomeIndex = await generateOutcomeIndex(serverSeed, clientSeed, nonce);
    const outcomeIndexHex = outcomeIndex.toString(16).padStart(8, '0');
    console.log('Step 1: Outcome Index:', outcomeIndex, '(0x' + outcomeIndexHex + ')');

    // Step 2: Derive tumble seed
    const tumbleSeed = deriveTumbleSeed(outcomeIndex, roundIndex, tumbleIndex);
    const tumbleSeedHex = tumbleSeed.toString(16).padStart(8, '0');
    console.log('Step 2: Tumble Seed:', tumbleSeed, '(0x' + tumbleSeedHex + ')');

    // Step 3: Initialize PCG32 and generate grid
    const prng = new Pcg32(tumbleSeed);
    const settings = {
        reels,
        rows,
        symbolWeights,
        reelConfigs,
        multiplierSymbolIndex,
        multiplierValues
    };

    const columnMajorGrid = generateGridFromPrng(prng, reels, rows, settings);

    // Step 4: Generate multipliers
    const multipliers = generateMultipliersForGrid(columnMajorGrid, reels, rows, prng, settings);

    // Transpose to row-major format (matches screen display)
    const grid = [];
    for (let row = 0; row < rows; row++) {
        const rowSymbols = [];
        for (let col = 0; col < reels; col++) {
            rowSymbols.push(columnMajorGrid[col][row]);
        }
        grid.push(rowSymbols);
    }

    // Build a lookup: column-major position -> multiplier value
    const multiplierMap = {};
    multipliers.forEach(m => { multiplierMap[m.position] = m.value; });

    console.log('\nStep 3: Generated Grid' + (multipliers.length ? ' (symbol index, xMultiplier for multiplier symbols)' : '') + ':');
    for (let row = 0; row < rows; row++) {
        const cells = [];
        for (let col = 0; col < reels; col++) {
            const pos = col * rows + row;
            const sym = grid[row][col];
            const mult = multiplierMap[pos];
            cells.push(mult !== undefined ? sym + '(x' + mult + ')' : String(sym));
        }
        console.log('Row', row, ':', cells.join(', '));
    }

    if (multipliers.length > 0) {
        console.log('\nStep 4: Multipliers:');
        multipliers.forEach(m => {
            const col = Math.floor(m.position / rows);
            const row = m.position % rows;
            console.log('  Col ' + col + ' Row ' + row + ' (position ' + m.position + ') -> x' + m.value);
        });
    }

    return {
        outcomeIndex,
        outcomeIndexHex,
        tumbleSeed,
        tumbleSeedHex,
        roundIndex,
        tumbleIndex,
        grid,
        multipliers: multipliers.length ? multipliers : undefined
    };
}

// Run verification
if (serverSeed && serverSeed.trim() !== '' && clientSeed && clientSeed.trim() !== '' && nonce >= 0) {
    verifySlotsResult().then(result => {
        console.log('\n=== Verification Complete ===');
        console.log('Result:', result);
        if (calculatedMultiplier !== null) {
            console.log('Calculated Multiplier: x' + calculatedMultiplier);
        }
    }).catch(err => {
        console.error('Verification failed:', err);
    });
} else {
    console.log('Please provide valid serverSeed, clientSeed, and nonce (>=0) before running.');
}
```

### Rock Paper Scissors

```js
// Code written in javascript

// User input values
const creatorClientKey = '';
const creatorCommitHash = '';
const challengerClientKey = '';
const challengerCommitHash = '';

// Possible choices
const CHOICES = ['rock', 'paper', 'scissors'];

// Generate SHA256 hash: SHA256(choice|clientKey)
async function generateCommitHash(choice, clientKey) {
  const encoder = new TextEncoder();
  const message = `${choice}|${clientKey}`;
  const messageData = encoder.encode(message);

  const hashBuffer = await crypto.subtle.digest('SHA-256', messageData);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
}

// Find which choice matches a commit hash
async function findChoiceForHash(clientKey, commitHash) {
  for (const choice of CHOICES) {
    const hash = await generateCommitHash(choice, clientKey);
    if (hash === commitHash) {
      return choice;
    }
  }
  return null;
}

// Verify both players' commits
async function verifyRockPaperScissorsRound() {
  console.log('Verifying Rock Paper Scissors round...');
  console.log('');

  const creatorChoice = await findChoiceForHash(creatorClientKey, creatorCommitHash);
  const challengerChoice = await findChoiceForHash(challengerClientKey, challengerCommitHash);

  console.log('Creator:');
  console.log('  Client Key:', creatorClientKey);
  console.log('  Commit Hash:', creatorCommitHash);
  console.log('  Revealed Choice:', creatorChoice || 'NO MATCH - INVALID!');
  console.log('');

  console.log('Challenger:');
  console.log('  Client Key:', challengerClientKey);
  console.log('  Commit Hash:', challengerCommitHash);
  console.log('  Revealed Choice:', challengerChoice || 'NO MATCH - INVALID!');
  console.log('');

  if (creatorChoice && challengerChoice) {
    console.log('✓ Both commit hashes verified successfully!');

    // Determine winner
    const winsAgainst = { rock: 'scissors', paper: 'rock', scissors: 'paper' };
    if (creatorChoice === challengerChoice) {
      console.log('Result: TIE');
    } else if (winsAgainst[creatorChoice] === challengerChoice) {
      console.log('Result: CREATOR WINS');
    } else {
      console.log('Result: CHALLENGER WINS');
    }
  } else {
    console.log('✗ Verification failed - one or more commit hashes do not match!');
  }
}

// Run verification
verifyRockPaperScissorsRound();
```

### Limbo

```js
// Code written in javascript

// User input values
const clientSeed = '';
const serverSeed = '';
const nonce = 0;
const houseEdge = 0; // 0% applied to this bet

// Converts a hex string (e.g. "deadbeef") into a Uint8Array of bytes
function hexToBytes(hex) {
  const bytes = new Uint8Array(hex.length / 2);
  for (let i = 0; i < bytes.length; i++) {
    bytes[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  }
  return bytes;
}

// Converts a Uint8Array of bytes back into a hex string (e.g. [222, 173, 190, 239] → "deadbeef")
function bytesToHex(bytes) {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

// Computes a HMAC-SHA256 using the Web Crypto API
// keyHex: hex-encoded key (e.g. server seed)
// message: Uint8Array to be signed
async function generateHMAC_SHA256(keyHex, message) {
  const keyBytes = hexToBytes(keyHex);

  // Import raw key for HMAC use
  const cryptoKey = await crypto.subtle.importKey(
    'raw',
    keyBytes,
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );

  // Generate HMAC signature
  const signature = await crypto.subtle.sign('HMAC', cryptoKey, message);
  return bytesToHex(new Uint8Array(signature)); // Return signature as hex
}

// The actual fairness verification function
const validateLimboResult = async (serverSeed, clientSeed, nonce) => {
  // Prepare input message for HMAC: public seed + nonce
  const message = new TextEncoder().encode(`${clientSeed}:${nonce}`);

  // Compute HMAC hash
  const hash = await generateHMAC_SHA256(serverSeed, message);

  const MAX = 2 ** 32;
  const value = parseInt(hash.slice(0, 8), 16);

  // The provably fair roll, with no house edge in it
  const roll = Math.max(1.0, Math.floor((MAX / (value + 1)) * 1000000) / 1000000);

  // The multiplier the bet is scored on: the roll with this bet's house edge taken out of it,
  // never below the 1x floor of the game. You win when it reaches the target you picked.
  const afterEdge = Math.max(1, Math.floor(roll * (1 - houseEdge) * 1000000) / 1000000);

  return { roll: roll.toFixed(6), afterEdge: afterEdge.toFixed(6) };
}

// Run the validateLimboResult function if input values are provided
if (serverSeed && serverSeed.trim() !== '' && clientSeed && clientSeed.trim() !== '' && nonce >= 0) {
  validateLimboResult(serverSeed, clientSeed, nonce).then(({ roll, afterEdge }) => {
    console.log("Game result:", afterEdge + "x");
    if (houseEdge > 0) {
      console.log("PF roll before edge:", roll + "x");
    } else {
      console.log("Note: the real round multiplier changes with the size of the bet and the scaling edge applied");
    }
  });
} else {
  console.log("Please provide valid serverSeed, clientSeed, and nonce (>=0) before running.");
}
```

### Hilo

```js
// Code written in javascript

// User input values
const clientSeed = '';
const serverSeed = '';
const nonce = 0;

// Suits: D -> Diamonds, H -> Hearts, S -> Spades, C -> Clubs

// Index of 0 to 51: 2D to AC
const CARDS = [
  '2D', '2H', '2S', '2C', '3D', '3H', '3S', '3C', '4D', '4H',
  '4S', '4C', '5D', '5H', '5S', '5C', '6D', '6H', '6S', '6C',
  '7D', '7H', '7S', '7C', '8D', '8H', '8S', '8C', '9D', '9H',
  '9S', '9C', '10D', '10H', '10S', '10C', 'JD', 'JH', 'JS',
  'JC', 'QD', 'QH', 'QS', 'QC', 'KD', 'KH', 'KS', 'KC', 'AD',
  'AH', 'AS', 'AC',
];

// Converts a hex string (e.g. "deadbeef") into a Uint8Array of bytes
function hexToBytes(hex) {
  const bytes = new Uint8Array(hex.length / 2);
  for (let i = 0; i < bytes.length; i++) {
    bytes[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  }
  return bytes;
}

// Converts a Uint8Array of bytes back into a hex string (e.g. [222, 173, 190, 239] → "deadbeef")
function bytesToHex(bytes) {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

// Computes a HMAC-SHA256 using the Web Crypto API
// keyHex: hex-encoded key (e.g. server seed)
// message: Uint8Array to be signed
async function generateHMAC_SHA256(keyHex, message) {
  const keyBytes = hexToBytes(keyHex);

  // Import raw key for HMAC use
  const cryptoKey = await crypto.subtle.importKey(
    'raw',
    keyBytes,
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );

  // Generate HMAC signature
  const signature = await crypto.subtle.sign('HMAC', cryptoKey, message);
  return bytesToHex(new Uint8Array(signature)); // Return signature as hex
}

// Generates a single card from a SHA-256 hash (hex string)
// Uses rejection sampling to ensure fair distribution across 52 possible cards
function generateInfiniteDeckCard(hashHex) {
  const hashBytes = hexToBytes(hashHex);

  for (let i = 0; i <= hashBytes.length - 4; i += 4) {
    const view = new DataView(
      hashBytes.buffer,
      hashBytes.byteOffset + i,
      4,
    );
    const value = view.getUint32(0); // Read 4 bytes as big-endian unsigned integer
    const max = 52 * Math.floor(0x100000000 / 52); // Bias-free range
    if (value < max) {
      const index = value % 52; // Fair card index
      return CARDS[index];
    }
  }

  throw new Error('Failed to generate unbiased card value from hash');
}

// Every card is an independent draw from the full deck (infinite deck), keyed by
// clientSeed:nonce:cursor. The start card is chosen by the player and not drawn.
async function drawCard(serverSeed, clientSeed, nonce, cursor) {
  const message = new TextEncoder().encode(`${clientSeed}:${nonce}:${cursor}`);
  const hash = await generateHMAC_SHA256(serverSeed, message);
  return generateInfiniteDeckCard(hash);
}

async function verifyHiloResult() {
  const cards = [];
  for (let cursor = 0; cursor < 50; cursor++) {
    cards.push(await drawCard(serverSeed, clientSeed, nonce, cursor));
  }
  console.log('Next 50 cards for this nonce:', cards.join(', '));
}

verifyHiloResult();
```

