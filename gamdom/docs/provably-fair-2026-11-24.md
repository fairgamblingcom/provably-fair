# Archive of Gamdom's Provably Fair Documentation (2026-11-24)

Copy of Gamdom's page "Provably Fair" (https://gamdom.com/help/fair, tabs "How it works", "How to verify" and "Fairness") and of the sample code that page links for every game, read on 2026-11-24. The text and the code are unchanged. The sample code lies on CodeSandbox. Of every sandbox the file with the game logic is copied; the other files only render the page.

---

## How it works

We have generated a chain of 10 million SHA256 hashes for each game, starting with a server secret that has been repeatedly fed the output of SHA256 back into itself 10 million times.

The SHA256 of the final hash for Crash starting at game 12,152,253 is:
965d3f983cc3616c6e9504c79214d73a20db88b1d8eb04f8dbd02b3b54e50533

The SHA256 of the final hash for Roulette starting at game 12,332,529 is:
a3259bcf0897dc8f8da61fb34e61256c4d1d3e7aac996e9268c06d78d306fb9a

The SHA256 of the final hash for Hilo starting at game 20,581,677 is:
7d34cf09854222741b517b0c7ded57d45ce807a5b90e36ffb99397461c6c91d7

By publicising it here we are preventing any ability to pick an alternate SHA256 chain. Now the game server is playing through this chain of hashes in reverse order, using these values to calculate the game results provably fair.

## How to verify

Anyone can easily verify integrity of the chain. We're publishing a game's hash immediately after the game ends. By checking that the SHA256 hash of that game's hash is the game's hash of the previous game you can make sure that we were not able to modify the result.

The sample code to generate games hashes and calculate Crash results can be found here.

The sample code to generate games hashes and calculate Roulette results can be found here.

The sample code to generate games hashes and calculate Hilo results can be found here.

The sample code to generate games hashes and calculate Dice results can be found here.

The sample code to generate games hashes and calculate Plinko results can be found here.

The sample code to generate games hashes and calculate Mines results can be found here.

The sample code to generate games hashes and calculate Keno results can be found here.

The sample code to generate games hashes and calculate Pocket Dice results can be found here.

The sample code to generate games hashes and calculate Slide results can be found here.

The sample code to generate games hashes and calculate Blackjack results can be found here.

The sample code to generate games hashes and calculate Twist results can be found here.

## Fairness

Bottom line is that results for all future games are already predefined and normally distributed due to math that backs up the strong cryptographic SHA256 function. We cannot manipulate this chain of results without the public noticing it.

---

## Sample Code

The page links one sandbox per game with the words "The sample code to generate games hashes and calculate <game> results can be found here". Below is the game logic of each, as it stood on 2026-11-24, with the sandbox's title and the time of its last change.

### Crash

Source: https://codesandbox.io/s/96f96l, title "crash-verifier", last changed 2026-11-04T14:22:57, file `math.js`.

```js
import SHA256 from "crypto-js/sha256";
import HmacSHA256 from "crypto-js/hmac-sha256";

function getPreviousHash(gameHash) {
  return SHA256(gameHash).toString();
}

function gameResultToColor(result) {
  if (result < 1.5) {
    return "red";
  } else if (result < 2 && result >= 1.5) {
    return "lightgreen";
  } else if (result >= 1000) {
    return "blue";
  } else {
    return "green";
  }
}

const salt = "00000000000000000000edc5e1ed1ff95db154803c98356e3856e8eb8c74fd2d";
function saltHash(hash) {
  return SHA256(JSON.stringify([hash, salt])).toString();
}

function crashPointFromHash(serverSeed) {
  // see: provably fair seeding event
  var hash = HmacSHA256(salt, serverSeed).toString();

  if (divisible(hash, 100)) return (1.0).toFixed(2);

  // Use the most significant 52-bit from the hash to calculate the crash point
  var h = parseInt(hash.slice(0, 52 / 4), 16);
  var e = Math.pow(2, 52);

  // Fair curve: with the 1-in-100 instant crash it pays 99% at every cash-out target.
  return (Math.floor((e / (e - h)) * 100) / 100).toFixed(2);
}

function getGameInformation(hash) {
  const result = crashPointFromHash(hash);
  return {
    result,
    hash,
    seed: saltHash(hash),
    color: gameResultToColor(result),
  };
}
export function getPreviousResults(gameHash, count) {
  const results = [];
  for (let i = 0; i < count; i++) {
    results.push(getGameInformation(gameHash));
    gameHash = getPreviousHash(gameHash);
  }
  return results;
}

function divisible(hash, mod) {
  // So ABCDEFGHIJ should be chunked like  AB CDEF GHIJ
  var val = 0;

  var o = hash.length % 4;
  for (var i = o > 0 ? o - 4 : 0; i < hash.length; i += 4) {
    val = ((val << 16) + parseInt(hash.substring(i, i + 4), 16)) % mod;
  }

  return val === 0;
}
```

### Roulette

Source: https://codesandbox.io/s/8fpvcl, title "roulette-verifier", last changed 2026-11-04T14:22:37, file `math.js`.

```js
import sha256 from "crypto-js/sha256";
function getPreviousHash(gameHash) {
  return sha256(gameHash).toString();
}

function gameResultToColor(bet) {
  if (bet === 0) return "green";
  if (1 <= bet && bet <= 50) return "red";
  if (51 <= bet && bet <= 100) return "black";
}

const salt = "00000000000000000000edc5e1ed1ff95db154803c98356e3856e8eb8c74fd2d";
function saltHash(hash) {
  return sha256(JSON.stringify([hash, salt])).toString();
}

function gameResultFromSeed(seed) {
  // warning: slightly biased because of modulo!
  const num = parseInt(seed.substr(0, 52 / 4), 16);
  return num % 101;
}

function getGameInformation(hash) {
  const seed = saltHash(hash),
    result = gameResultFromSeed(seed);
  return {
    result,
    hash,
    seed,
    color: gameResultToColor(result),
  };
}
export function getPreviousResults(gameHash, count) {
  const results = [];
  for (let i = 0; i < count; i++) {
    results.push(getGameInformation(gameHash));
    gameHash = getPreviousHash(gameHash);
  }
  return results;
}
```

### Hilo

Source: https://codesandbox.io/s/6zl8vq, title "hilo-verifier", last changed 2026-11-04T14:23:06, file `math.js`.

```js
import sha256 from "crypto-js/sha256";

function getPreviousHash(gameHash) {
  return sha256(gameHash).toString();
}
const numberValues = [2, 3, 4, 5, 6, 7, 8, 9, "J", "Q", "K", "A"];

const joker = { color: "joker", number: "Joker" };

function formDeck() {
  const iterations = 33;

  const allResults = [];

  for (let i = 0; i < iterations; i++) {
    for (const number of numberValues) {
      for (const color of ["red", "black"]) {
        allResults.push({ color, number });
      }
    }
  }

  for (let i = 0; i < 8; i++) {
    allResults.push({ ...joker });
  }

  return allResults;
}

const allResults = formDeck();

function getResult(secretHash) {
  const inx = gameResultFromSeed(saltHash(secretHash, salt));
  return allResults[inx];
}

const salt = "00000000000000000000edc5e1ed1ff95db154803c98356e3856e8eb8c74fd2d";
function saltHash(hash) {
  return sha256(JSON.stringify([hash, salt])).toString();
}

function gameResultFromSeed(seed) {
  const num = parseInt(seed.substr(0, 52 / 4), 16);
  return num % allResults.length;
}

function getGameInformation(hash) {
  return {
    result: getResult(hash),
    hash,
  };
}
export function getPreviousResults(gameHash, count) {
  const results = [];
  for (let i = 0; i < count; i++) {
    results.push(getGameInformation(gameHash));
    gameHash = getPreviousHash(gameHash);
  }
  return results;
}
```

### Dice

Source: https://codesandbox.io/s/gamdom-dice-hash-checker-forked-4nvt7l, title "Gamdom Dice Hash Checker", last changed 2023-12-12T16:51:04, file `verifyDiceRoll.js`.

```js
import CryptoJS from "crypto-js";

/**
 * Calculate a lucky number based on server seed, client seed, and nonce.
 * The lucky number is derived using an HMAC-SHA512 hash.
 *
 * @param {string} serverSeed - The server seed used as the HMAC key.
 * @param {string} clientSeed - The client seed combined with nonce for the HMAC message.
 * @param {number} nonce - The nonce value combined with clientSeed for the HMAC message.
 * @return {number} The lucky number calculated from the HMAC hash.
 */
export default function verifyDiceRoll(serverSeed, clientSeed, nonce) {
  const maxValidRoll = 1e9;
  const max = 1000e9;
  const stepSize = 10;
  let rollResult = null;
  let index = 0;
  // Combine client seed and nonce to create the HMAC message
  const combined = `${clientSeed}-${nonce}`;

  // Generate an HMAC-SHA512 hash using server seed as key and combined client seed and nonce as message
  const hmac = CryptoJS.HmacSHA512(combined, serverSeed);
  const hash = hmac.toString(CryptoJS.enc.Hex);

  do {
    // Returns a deterministic random value between 0 and 16**stepSize (0 and 1099.5 billion)
    rollResult = parseInt(
      hash.slice(index * stepSize, index * stepSize + stepSize),
      16
    );
    index++;
    if (index * stepSize + stepSize > hash.length) {
      console.error("should be pretty impossible: end of hash reached");
      return maxValidRoll - 1;
    }
    // continue until we get a result that's within our decimal boundaries (0 to 1000 billion)
  } while (rollResult > max);
  // return value between 0 and 1 billion, ignoring the first four decimal digits
  const result = rollResult % maxValidRoll;

  // Normalize the result number to a range between 0 and 100 (inclusive) with two decimal places
  return result / (maxValidRoll / 100);
}
```

### Plinko

Source: https://codesandbox.io/s/k53ng3, title "plinko-verifier", last changed 2025-12-27T20:56:40, file `math.js`.

```js
import hmacSha512 from "crypto-js/hmac-sha512";
import Hex from "crypto-js/enc-hex";

const probabilities = {
  8: [3906, 35156, 144531, 363281, 636719, 855469, 964844, 996094, 1000000],
  9: [
    1953, 19531, 89844, 253906, 500000, 746094, 910156, 980469, 998047, 1000000,
  ],
  10: [
    977, 10743, 54688, 171875, 376953, 623047, 828125, 945312, 989257, 999023,
    1000000,
  ],
  11: [
    488, 5859, 32714, 113281, 274414, 500000, 725586, 886719, 967286, 994141,
    999512, 1000000,
  ],
  12: [
    244, 3174, 19287, 72998, 193848, 387207, 612793, 806152, 927002, 980713,
    996826, 999756, 1000000,
  ],
  13: [
    122, 1709, 11230, 46143, 133423, 290527, 500000, 709473, 866577, 953857,
    988770, 998291, 999878, 1000000,
  ],
  14: [
    61, 915, 6469, 28686, 89782, 211974, 395263, 604737, 788026, 910218, 971314,
    993531, 999085, 999939, 1000000,
  ],
  15: [
    31, 489, 3693, 17579, 59235, 150879, 303619, 500000, 696381, 849121, 940765,
    982421, 996307, 999511, 999969, 1000000,
  ],
  16: [
    15, 259, 2090, 10635, 38406, 105056, 227248, 401809, 598191, 772752, 894944,
    961594, 989365, 997910, 999741, 999985, 1000000,
  ],
};

// prettier-ignore
const high = {
    '8': [29, 4, 1.5, 0.3, 0.2, 0.3, 1.5, 4, 29],
    '9': [43, 7, 2, 0.6, 0.2, 0.2, 0.6, 2, 7, 43],
    '10': [76, 10, 3, 0.9, 0.3, 0.2, 0.3, 0.9, 3, 10, 76],
    '11': [120, 14, 5.2, 1.4, 0.4, 0.2, 0.2, 0.4, 1.4, 5.2, 14, 120],
    '12': [170, 24, 8.1, 2, 0.7, 0.2, 0.2, 0.2, 0.7, 2, 8.1, 24, 170],
    '13': [260, 37, 11, 4, 1, 0.2, 0.2, 0.2, 0.2, 1, 4, 11, 37, 260],
    '14': [420, 56, 18, 5, 1.9, 0.3, 0.2, 0.2, 0.2, 0.3, 1.9, 5, 18, 56, 420],
    '15': [620, 83, 27, 8, 3, 0.5, 0.2, 0.2, 0.2, 0.2, 0.5, 3, 8, 27, 83, 620],
    '16': [1000, 130, 26, 9, 4, 2, 0.2, 0.2, 0.2, 0.2, 0.2, 2, 4, 9, 26, 130, 1000],
};

// prettier-ignore
const medium = {
    '8': [13, 3, 1.3, 0.7, 0.4, 0.7, 1.3, 3, 13],
    '9': [18, 4, 1.7, 0.9, 0.5, 0.5, 0.9, 1.7, 4, 18],
    '10': [22, 5, 2, 1.4, 0.6, 0.4, 0.6, 1.4, 2, 5, 22],
    '11': [24, 6, 3, 1.8, 0.7, 0.5, 0.5, 0.7, 1.8, 3, 6, 24],
    '12': [33, 11, 4, 2, 1.1, 0.6, 0.3, 0.6, 1.1, 2, 4, 11, 33],
    '13': [43, 13, 6, 3, 1.3, 0.7, 0.4, 0.4, 0.7, 1.3, 3, 6, 13, 43],
    '14': [58, 15, 7, 4, 1.9, 1, 0.5, 0.2, 0.5, 1, 1.9, 4, 7, 15, 58],
    '15': [88, 18, 11, 5, 3, 1.3, 0.5, 0.3, 0.3, 0.5, 1.3, 3, 5, 11, 18, 88],
    '16': [110, 41, 10, 5, 3, 1.5, 1, 0.5, 0.3, 0.5, 1, 1.5, 3, 5, 10, 41, 110],
};

// prettier-ignore
const low = {
    '8': [5.6, 2.1, 1.1, 1, 0.5, 1, 1.1, 2.1, 5.6],
    '9': [5.6, 2, 1.6, 1, 0.7, 0.7, 1, 1.6, 2, 5.6],
    '10': [8.9, 3, 1.4, 1.1, 1, 0.5, 1, 1.1, 1.4, 3, 8.9],
    '11': [8.4, 3, 1.9, 1.3, 1, 0.7, 0.7, 1, 1.3, 1.9, 3, 8.4],
    '12': [10, 3, 1.6, 1.4, 1.1, 1, 0.5, 1, 1.1, 1.4, 1.6, 3, 10],
    '13': [8.1, 4, 3, 1.9, 1.2, 0.9, 0.7, 0.7, 0.9, 1.2, 1.9, 3, 4, 8.1],
    '14': [7.1, 4, 1.9, 1.4, 1.3, 1.1, 1, 0.5, 1, 1.1, 1.3, 1.4, 1.9, 4, 7.1],
    '15': [15, 8, 3, 2, 1.5, 1.1, 1, 0.7, 0.7, 1, 1.1, 1.5, 2, 3, 8, 15],
    '16': [16, 9, 2, 1.4, 1.4, 1.2, 1.1, 1, 0.5, 1, 1.1, 1.2, 1.4, 1.4, 2, 9, 16],
};

export const factorsByRisks = {
  high,
  medium,
  low,
};

export function chunkify(string, chunkSize) {
  const chunks = [];

  for (let i = 0; i < string.length; i += chunkSize) {
    chunks.push(string.slice(i, i + chunkSize));
  }

  return chunks;
}

function buckNumber(rows, number) {
  const row = probabilities[rows];

  if (!row) {
    throw new Error(`Invalid rows count: ${rows}`);
  }

  let current = 0;

  while (number > row[current]) {
    current++;
  }

  return current;
}

export function calculate(risk, rows, serverSeed, clientSeed, nonce) {
  const number = generateUniformNumber({ serverSeed, clientSeed, nonce });

  const bucket = buckNumber(rows, number);

  const factor = factorsByRisks[risk][rows][bucket];

  return {
    bucket,
    factor,
  };
}

export function generateUniformNumber(params) {
  console.log(params);
  const max = 1000e9;
  const stepSize = 10;

  const hmac = hmacSha512(
    params.clientSeed + "-" + params.nonce.toString(),
    params.serverSeed
  );

  const hex = hmac.toString(Hex);

  console.log(hex);

  let rollResult = null;
  let index = 0;
  do {
    rollResult = parseInt(
      hex.slice(index * stepSize, index * stepSize + stepSize),
      16
    );
    index++;
    if (index * stepSize + stepSize > hex.length) {
      console.error("should be pretty impossible: end of hash reached");
      return constraints.max - 1;
    }
  } while (rollResult > max);
  return rollResult % 1_000_000;
}
```

### Mines

Source: https://codesandbox.io/s/r95h7k, title "mines-verifier", last changed 2025-12-27T21:46:58, file `math.js`.

```js
import hmacSha512 from "crypto-js/hmac-sha512";
import Hex from "crypto-js/enc-hex";

const FIELD_SIZE = 25;
const HOUSE_EDGE = 0.01;

export function splitToChunks(string, chunkSize, limit) {
  const chunks = [];

  for (
    let i = 0;
    i < string.length || (limit && chunks.length < limit);
    i += chunkSize
  ) {
    chunks.push(string.slice(i, i + chunkSize));
  }

  return chunks;
}

export function mapToNumbers(chunks) {
  return chunks.map((chunk) => parseInt(chunk, 16));
}

export function calculateMultiplier(args) {
  const { stepNumber, mines } = args;

  const gems = FIELD_SIZE - mines;

  if (stepNumber > gems || stepNumber < 1) {
    throw new Error("Invalid step number");
  }

  let multiplier = 1;

  // Calculate the multiplier
  for (let i = 0; i < stepNumber; i++) {
    // The probability of hitting a gem on each click is:
    // (remaining gems) / (remaining fields)
    // So the multiplier for each successful click is:
    // (total remaining fields) / (remaining gems)
    multiplier *= (FIELD_SIZE - i) / (gems - i);
  }

  // Reduce the multiplier by the house edge percentage
  multiplier *= 1 - HOUSE_EDGE;

  return Number(multiplier.toFixed(4));
}

export function createMines(args) {
  const { minesCount, serverSeed, clientSeed, nonce } = args;
  const nonceClientSeed = `${clientSeed}-${nonce}`;

  const hmac = hmacSha512(nonceClientSeed, serverSeed);
  const hash = hmac.toString(Hex);

  const positions = Array.from({ length: FIELD_SIZE }, (_, i) => i);

  const floats = Array.from(
    { length: Math.min(FIELD_SIZE - 1, minesCount) },
    (_, i) => {
      const substr = hash.slice(4 * i, 4 * (i + 1));

      return parseInt(substr, 16) / 16 ** 4;
    }
  );

  const mines = [];

  for (let i = 0; i < minesCount; i++) {
    const remainingSlots = FIELD_SIZE - i;

    const selectedIndex = Math.floor(floats[i] * remainingSlots);

    const selectedPosition = positions[selectedIndex];
    positions[selectedIndex] = positions[remainingSlots - 1];
    positions[remainingSlots - 1] = selectedPosition;

    mines.push(selectedPosition);
  }

  return mines;
}
```

### Keno

Source: https://codesandbox.io/s/wjcpc6, title "keno-verifier", last changed 2025-12-27T22:18:17, file `math.js`.

```js
import hmacSha512 from "crypto-js/hmac-sha512";
import Hex from "crypto-js/enc-hex";

export const FIELD_SIZE = 40;
export const RANDOM_CHOICE_SIZE = 10;

const GROUP_SIZE = 4;
const NUMBER_BASE = 16;

const MAX_VALUE = NUMBER_BASE ** GROUP_SIZE;

export function takeRandomElements(from, count, hash) {
  const fromCopy = [...from];

  const initialLength = fromCopy.length;

  if (count > initialLength) {
    throw new Error("Can't select more elements than exists.");
  }

  if (count * GROUP_SIZE > hash.length) {
    throw new Error("Can't get this count of elements.");
  }

  const selection = [];

  const floats = Array.from({ length: count }, (_, i) => {
    const substr = hash.slice(GROUP_SIZE * i, GROUP_SIZE * (i + 1));

    return parseInt(substr, NUMBER_BASE) / MAX_VALUE;
  });

  for (let i = 0; i < count; i++) {
    const remainingSlots = initialLength - i;

    const selectedIndex = Math.floor(floats[i] * remainingSlots);

    const selectedPosition = fromCopy[selectedIndex];
    fromCopy[selectedIndex] = fromCopy[remainingSlots - 1];
    fromCopy[remainingSlots - 1] = selectedPosition;

    selection.push(selectedPosition);
  }

  return selection;
}

const classic = {
  1: [0, 3.96],
  2: [0, 1.9, 4.5],
  3: [0, 1, 3.1, 10.4],
  4: [0, 0.8, 1.8, 5, 22.5],
  5: [0, 0.25, 1.4, 4.1, 16.5, 36],
  6: [0, 0, 1, 3.68, 7, 16.5, 40],
  7: [0, 0, 0.47, 3, 4.5, 14, 31, 60],
  8: [0, 0, 0, 2.2, 4, 13, 22, 55, 70],
  9: [0, 0, 0, 1.55, 3, 8, 15, 44, 60, 85],
  10: [0, 0, 0, 1.4, 2.25, 4.5, 8, 17, 50, 80, 100],
};

const low = {
  1: [0.7, 1.85],
  2: [0, 2, 3.8],
  3: [0, 1.1, 1.38, 26],
  4: [0, 0, 2.2, 7.9, 90],
  5: [0, 0, 1.5, 4.2, 13, 300],
  6: [0, 0, 1.1, 2, 6.2, 100, 700],
  7: [0, 0, 1.1, 1.6, 3.5, 15, 225, 700],
  8: [0, 0, 1.1, 1.5, 2, 5.5, 39, 100, 800],
  9: [0, 0, 1.1, 1.3, 1.7, 2.5, 7.5, 50, 250, 1000],
  10: [0, 0, 1.1, 1.2, 1.3, 1.8, 3.5, 13, 50, 250, 1000],
};

const medium = {
  1: [0.4, 2.75],
  2: [0, 1.8, 5.1],
  3: [0, 0, 2.8, 50],
  4: [0, 0, 1.7, 10, 100],
  5: [0, 0, 1.4, 4, 14, 390],
  6: [0, 0, 0, 3, 9, 180, 710],
  7: [0, 0, 0, 2, 7, 30, 400, 800],
  8: [0, 0, 0, 2, 4, 11, 67, 400, 900],
  9: [0, 0, 0, 2, 2.5, 5, 15, 100, 500, 1000],
  10: [0, 0, 0, 1.6, 2, 4, 7, 26, 100, 500, 1000],
};

const high = {
  1: [0, 3.96],
  2: [0, 0, 17.1],
  3: [0, 0, 0, 81.5],
  4: [0, 0, 0, 10, 259],
  5: [0, 0, 0, 4.5, 48, 450],
  6: [0, 0, 0, 0, 11, 350, 710],
  7: [0, 0, 0, 0, 7, 90, 400, 800],
  8: [0, 0, 0, 0, 5, 20, 270, 600, 900],
  9: [0, 0, 0, 0, 4, 11, 56, 500, 800, 1000],
  10: [0, 0, 0, 0, 3.5, 8, 13, 63, 500, 800, 1000],
};

export const factorsByRisks = {
  high,
  medium,
  low,
  classic,
};

export function splitToChunks(string, chunkSize, limit) {
  const chunks = [];

  for (
    let i = 0;
    i < string.length || (limit && chunks.length < limit);
    i += chunkSize
  ) {
    chunks.push(string.slice(i, i + chunkSize));
  }

  return chunks;
}

export function mapToNumbers(chunks) {
  return chunks.map((chunk) => parseInt(chunk, 16));
}

export function createKeno(args) {
  const { serverSeed, clientSeed, nonce } = args;
  const nonceClientSeed = `${clientSeed}-${nonce}`;

  const hmac = hmacSha512(nonceClientSeed, serverSeed);
  const hash = hmac.toString(Hex);

  const positions = Array.from({ length: FIELD_SIZE }, (_, i) => i + 1);

  const numbers = takeRandomElements(positions, RANDOM_CHOICE_SIZE, hash);

  return {
    numbers,
  };
}
```

### Pocket Dice

Source: https://codesandbox.io/s/kzgkrs, title "gamdom-pocket-dice-verifier", last changed 2025-07-21T09:19:33, file `math.js`.

```js
import hmacSha512 from "crypto-js/hmac-sha512";
import Hex from "crypto-js/enc-hex";

const SYMBOLS_PER_ROLL = 4;
const INITIAL_ROLL_COUNT = 2;

export const MIN_DICE_VALUE = 1;
export const MAX_DICE_VALUE = 6;

export function createPocketDice(args) {
  const { serverSeed, clientSeed, nonce } = args;
  const nonceClientSeed = `${clientSeed}-${nonce}`;

  const hmac = hmacSha512(nonceClientSeed, serverSeed);
  const hash = hmac.toString(Hex);

  const [firstDice, secondDice] = Array.from(
    { length: INITIAL_ROLL_COUNT },
    (_, i) => {
      const substr = hash.slice(
        SYMBOLS_PER_ROLL * i,
        SYMBOLS_PER_ROLL * (i + 1)
      );

      return generateDiceRoll(substr);
    }
  );

  return {
    result: [firstDice, secondDice],
    hash,
    usedHashSymbols: SYMBOLS_PER_ROLL * INITIAL_ROLL_COUNT,
  };
}

export function generateRiskRoll(bet) {
  if (bet.usedHashSymbols + SYMBOLS_PER_ROLL > bet.hash.length) {
    throw new Error("Not enough hash symbols");
  }

  const symbols = bet.hash.slice(
    bet.usedHashSymbols,
    bet.usedHashSymbols + SYMBOLS_PER_ROLL
  );

  return {
    roll: generateDiceRoll(symbols),
    usedHashSymbols: bet.usedHashSymbols + SYMBOLS_PER_ROLL,
  };
}

function generateDiceRoll(symbols) {
  const float = parseInt(symbols, 16) / 16 ** SYMBOLS_PER_ROLL;

  const diceValue =
    Math.floor(float * (MAX_DICE_VALUE - MIN_DICE_VALUE + 1)) + MIN_DICE_VALUE;

  return diceValue;
}
```

### Slide

Source: https://codesandbox.io/s/tk7zct, title "limbo-verifier", last changed 2026-11-02T04:42:26, file `math.js`.

```js
import hmacSha512 from "crypto-js/hmac-sha512";
import Hex from "crypto-js/enc-hex";

export const MAX_RAW_MULTIPLIER = 2 ** 32;

const computeLimboMultipier = (args) =>
  (MAX_RAW_MULTIPLIER / (args.num + 1)) * (1 - 0.01);

export function createLimbo(args) {
  const num = generateUniformNumber({
    params: args,
    constraints: { max: MAX_RAW_MULTIPLIER - 1 },
  });

  const result = Number(
    computeLimboMultipier({
      num,
    }).toFixed(4)
  );

  return {
    result,
  };
}

export function generateUniformNumber(args) {
  const { params, constraints } = args;

  const max = 1000e9;
  const stepSize = 10;

  const hmac = hmacSha512(
    params.clientSeed + "-" + params.nonce.toString(),
    params.serverSeed
  );

  const hex = hmac.toString(Hex);

  let rollResult = null;
  let index = 0;
  do {
    rollResult = parseInt(
      hex.slice(index * stepSize, index * stepSize + stepSize),
      16
    );
    index++;
    if (index * stepSize + stepSize > hex.length) {
      console.error("should be pretty impossible: end of hash reached");
      return constraints.max - 1;
    }
  } while (rollResult > max);

  return rollResult % constraints.max;
}
```

### Blackjack

Source: https://codesandbox.io/s/p2c9v3, title "blackjack-verifier-99", last changed 2026-04-30T12:48:03, file `math.js`.

```js
import hmacSha512 from "crypto-js/hmac-sha512";
import Hex from "crypto-js/enc-hex";

const CARDS_PER_SUIT = 13;
const CARDS_PER_SINGLE_DECK = CARDS_PER_SUIT * 4;
const MAX_CARDS_PER_ROUND = 32;

const GROUP_SIZE = 4;
const NUMBER_BASE = 16;

const MAX_VALUE = NUMBER_BASE ** GROUP_SIZE;

const MIN_CARD_VALUE = 2;

export const suits = {
  hearts: "hearts",
  diamonds: "diamonds",
  clubs: "clubs",
  spades: "spades",
};

const suitsList = Object.values(suits);

export const shorts = [
  "----",
  "----",
  "2",
  "3",
  "4",
  "5",
  "6",
  "7",
  "8",
  "9",
  "10",
  "J",
  "Q",
  "K",
  "A",
];

export const suitSymbols = {
  hearts: "♥",
  diamonds: "♦",
  clubs: "♣",
  spades: "♠",
};

function mapCardRankToValue(rank) {
  if (rank === 14) {
    return 11;
  }

  if (rank >= 10) {
    return 10;
  }

  return rank;
}

export function toCard(card) {
  const rank = (card % CARDS_PER_SUIT) + MIN_CARD_VALUE;
  return {
    suit: suitsList[Math.floor(card / CARDS_PER_SUIT)],
    value: mapCardRankToValue(rank),
    short: shorts[rank],
  };
}

export function createBlackjack(args) {
  const { serverSeed, clientSeed, nonce } = args;

  const seed = `${clientSeed}-${nonce}`;

  const hmac = hmacSha512(seed, serverSeed);
  const hash = hmac.toString(Hex);

  const cards = Array.from({ length: MAX_CARDS_PER_ROUND }, (_, i) => {
    const hex = hash.slice(GROUP_SIZE * i, GROUP_SIZE * (i + 1));
    const cardIndex = Math.floor(
      (parseInt(hex, NUMBER_BASE) / MAX_VALUE) * CARDS_PER_SINGLE_DECK
    );
    return toCard(cardIndex);
  });

  return { cards };
}
```

### Twist

Source: https://codesandbox.io/s/4xcgx2, title "twist-verifier-99", last changed 2026-05-08T07:56:20, file `math.js`.

```js
import hmacSha512 from "crypto-js/hmac-sha512";
import Hex from "crypto-js/enc-hex";

// --- Constants (ported from game-twist/shared/) ---

const SYMBOL_WEIGHTS_TOTAL = 1_000_000;

const BONUS_MULTIPLIERS = [100, 200, 300, 400, 500];
const BONUS_PENALTY_MULTIPLIER = 205;

const PLANET_MULTIPLIERS = [1.6, 5.0, 10.5, 7.5];
const MOON_MULTIPLIERS = [2.5, 8.0, 16.5, 28.5, 45.0, 21.0];
const SUN_MULTIPLIERS = [4.0, 13.0, 28.5, 53.0, 88.0, 137.5, 205.0];

const CIRCLE_MAX_SEGMENTS = { planet: 4, moon: 6, sun: 8 };

const PROBABILITY_TABLE_SYMBOL_ORDER = [
  "planet",
  "sun",
  "moon",
  "skull", // col 3 — BC docs label this column "Star"; actual production = skull (~14.5%)
  "star", // col 4 — BC docs label this column "Skull"; actual production = star (~43.4%)
];

/**
 * State-dependent probability table for Twist symbol selection.
 *
 * 192 states = 4 (planet: 0-3) × 8 (sun: 0-7) × 6 (moon: 0-5).
 * Key encoding: `"${planet}${sun}${moon}"`.
 *
 * Each row contains 5 weights in PPM (parts per million) summing to 1,000,000.
 * Numeric values are byte-identical to BC.GAME's public verifier table.
 *
 * IMPORTANT — column ordering for skull/star intentionally diverges from BC's
 * published docs. BC.GAME's actual production engine maps the last two columns
 * inversely from the labels in their public verifier. Empirically verified
 * May 2026 (300-spin disciplined cash-out-latest study; chi-square against
 * BC's published interpretation = 268, mathematically conclusive). See
 * ENG-23089 in the gamdom-game-integration repo for full investigation.
 *
 * This verifier matches the production Twist engine's behavior post-swap.
 */
const PROBABILITY_TABLE = {
  // planet=0, sun=0, moon=0..5
  "000": [206250, 82500, 132000, 144812, 434438],
  "001": [275747, 110298, 80217, 133434, 400304],
  "002": [338640, 135456, 63744, 115539, 346621],
  "003": [386556, 154622, 51540, 101820, 305462],
  "004": [429452, 171780, 41643, 89280, 267845],
  "005": [469728, 187891, 35788, 76647, 229946],
  // planet=0, sun=1, moon=0..5
  "010": [300720, 53461, 192460, 113339, 340020],
  "011": [363871, 64688, 105853, 116396, 349192],
  "012": [418309, 74366, 78740, 107145, 321440],
  "013": [462504, 82223, 61667, 98401, 295205],
  "014": [504093, 89616, 48881, 89352, 268058],
  "015": [544689, 96833, 41500, 79244, 237734],
  // planet=0, sun=2, moon=0..5
  "020": [371474, 38345, 237743, 88108, 264330],
  "021": [438799, 45295, 127650, 97063, 291193],
  "022": [486736, 50243, 91620, 92849, 278552],
  "023": [525469, 54242, 70062, 87556, 262671],
  "024": [562111, 58024, 54507, 81339, 244019],
  "025": [597869, 61715, 45551, 73715, 221150],
  // planet=0, sun=3, moon=0..5
  "030": [426461, 27850, 272935, 68188, 204566],
  "031": [503533, 32883, 146482, 79274, 237828],
  "032": [548279, 35805, 103205, 78177, 234534],
  "033": [582897, 38066, 77719, 75329, 225989],
  "034": [614903, 40156, 59627, 71328, 213986],
  "035": [645279, 42140, 49164, 65853, 197564],
  // planet=0, sun=4, moon=0..5
  "040": [470419, 21504, 301068, 51751, 155258],
  "041": [559974, 25598, 162901, 62881, 188646],
  "042": [604071, 27614, 113707, 63651, 190957],
  "043": [636051, 29076, 84806, 62516, 187551],
  "044": [664282, 30367, 64415, 60233, 180703],
  "045": [689591, 31524, 52540, 56586, 169759],
  // planet=0, sun=5, moon=0..5
  "050": [501214, 16200, 320777, 40451, 121358],
  "051": [602434, 19472, 175253, 50709, 152132],
  "052": [647798, 20938, 121938, 52330, 156996],
  "053": [678913, 21944, 90521, 52155, 156467],
  "054": [705068, 22790, 68370, 50942, 152830],
  "055": [726979, 23498, 55388, 48533, 145602],
  // planet=0, sun=6, moon=0..5
  "060": [526423, 12478, 336910, 31047, 93142],
  "061": [639109, 15149, 185922, 39954, 119866],
  "062": [686726, 16277, 129266, 41932, 125799],
  "063": [717894, 17016, 95719, 42342, 127029],
  "064": [742841, 17608, 72033, 41879, 125639],
  "065": [762151, 18065, 58068, 40428, 121288],
  // planet=0, sun=7, moon=0..5
  "070": [545343, 9184, 349019, 24112, 72342],
  "071": [667857, 11248, 194285, 31652, 94958],
  "072": [718107, 12094, 135173, 33656, 100970],
  "073": [750000, 12631, 100000, 34342, 103027],
  "074": [774586, 13045, 75111, 34314, 102944],
  "075": [792327, 13344, 60367, 33490, 100472],
  // planet=1, sun=0, moon=0..5
  100: [121046, 102889, 164623, 152860, 458582],
  101: [158289, 134545, 97851, 152328, 456987],
  102: [194804, 165583, 77921, 140422, 421270],
  103: [225513, 191686, 63895, 129726, 389180],
  104: [255372, 217066, 52622, 118734, 356206],
  105: [285694, 242840, 46255, 106302, 318909],
  // planet=1, sun=1, moon=0..5
  110: [170321, 64343, 231636, 133424, 400276],
  111: [211700, 79975, 130869, 144363, 433093],
  112: [248788, 93986, 99515, 139427, 418284],
  113: [281213, 106236, 79677, 133218, 399656],
  114: [313940, 118599, 64690, 125692, 377079],
  115: [348270, 131568, 56386, 115943, 347833],
  // planet=1, sun=2, moon=0..5
  120: [213679, 46871, 290604, 112210, 336636],
  121: [262980, 57686, 162569, 129190, 387575],
  122: [299977, 65801, 119991, 128557, 385674],
  123: [331792, 72780, 94007, 125354, 376067],
  124: [363764, 79793, 74957, 120371, 361115],
  125: [397023, 87089, 64280, 112901, 338707],
  // planet=1, sun=3, moon=0..5
  130: [252132, 34989, 342900, 92494, 277485],
  131: [313146, 43457, 193581, 112453, 337363],
  132: [351433, 48770, 140573, 114805, 344419],
  133: [382872, 53133, 108480, 113878, 341637],
  134: [413587, 57395, 85224, 110947, 332847],
  135: [444482, 61683, 71963, 105467, 316405],
  // planet=1, sun=4, moon=0..5
  140: [286476, 27829, 389607, 74021, 222067],
  141: [362352, 35199, 223999, 94612, 283838],
  142: [403588, 39205, 161435, 98942, 296830],
  143: [435389, 42294, 123360, 99738, 299219],
  144: [464997, 45171, 95817, 98503, 295512],
  145: [493036, 47894, 79824, 94810, 284436],
  // planet=1, sun=5, moon=0..5
  150: [312746, 21481, 425334, 60109, 180330],
  151: [403350, 27704, 249344, 79900, 239702],
  152: [448789, 30825, 179515, 85217, 255654],
  153: [482038, 33109, 136577, 87068, 261208],
  154: [511520, 35134, 105404, 86985, 260957],
  155: [537569, 36923, 87035, 84617, 253856],
  // planet=1, sun=6, moon=0..5
  160: [335793, 16914, 456679, 47653, 142961],
  161: [441974, 22262, 273220, 65635, 196909],
  162: [492795, 24822, 197118, 71316, 213949],
  163: [528396, 26615, 149712, 73819, 221458],
  164: [558458, 28129, 115076, 74583, 223754],
  165: [582976, 29364, 94386, 73318, 219956],
  // planet=1, sun=7, moon=0..5
  170: [354060, 12671, 481522, 37936, 113811],
  171: [474553, 16984, 293360, 53775, 161328],
  172: [531135, 19009, 212454, 59350, 178052],
  173: [569696, 20389, 161414, 62125, 186376],
  174: [601071, 21512, 123857, 63389, 190171],
  175: [624884, 22364, 101171, 62894, 188687],
  // planet=2, sun=0, moon=0..5
  200: [90250, 124094, 198551, 146775, 440330],
  201: [114767, 157805, 114767, 153164, 459497],
  202: [138433, 190346, 89574, 145411, 436236],
  203: [159050, 218694, 72898, 137339, 412019],
  204: [179744, 247149, 59914, 128297, 384896],
  205: [201393, 276916, 52746, 117235, 351710],
  // planet=2, sun=1, moon=0..5
  210: [120595, 73697, 265310, 135098, 405300],
  211: [150898, 92215, 150898, 151496, 454493],
  212: [177230, 108307, 114678, 149945, 449840],
  213: [200800, 122711, 92033, 146113, 438343],
  214: [225217, 137632, 75072, 140519, 421560],
  215: [251523, 153708, 65875, 132223, 396671],
  // planet=2, sun=2, moon=0..5
  220: [148622, 52737, 326970, 117917, 353754],
  221: [186571, 66202, 186571, 140163, 420493],
  222: [214663, 76170, 138899, 142566, 427702],
  223: [239279, 84905, 109669, 141536, 424611],
  224: [264573, 93880, 88191, 138338, 415018],
  225: [291509, 103438, 76347, 132176, 396530],
  // planet=2, sun=3, moon=0..5
  230: [174876, 39258, 384728, 100284, 300854],
  231: [223231, 50113, 223231, 125855, 377570],
  232: [253972, 57014, 164335, 131169, 393510],
  233: [279727, 62795, 128208, 132317, 396953],
  234: [305423, 68564, 101807, 131051, 393155],
  235: [331820, 74490, 86905, 126695, 380090],
  // planet=2, sun=4, moon=0..5
  240: [199546, 31357, 439001, 82523, 247573],
  241: [261142, 41036, 261142, 109169, 327511],
  242: [295896, 46498, 191462, 116535, 349609],
  243: [323389, 50818, 148220, 119393, 358180],
  244: [349566, 54931, 116522, 119745, 359236],
  245: [374867, 58907, 98179, 117011, 351036],
  // planet=2, sun=5, moon=0..5
  250: [219315, 24368, 482493, 68455, 205369],
  251: [294466, 32718, 294466, 94587, 283763],
  252: [334256, 37139, 216283, 103080, 309242],
  253: [364309, 40478, 166975, 107059, 321179],
  254: [391642, 43515, 130547, 108573, 325723],
  255: [416329, 46258, 109038, 107093, 321282],
  // planet=2, sun=6, moon=0..5
  260: [237322, 19337, 522108, 55308, 165925],
  261: [327389, 26676, 327389, 79636, 238910],
  262: [373532, 30435, 241697, 88583, 265753],
  263: [407114, 33172, 186594, 93279, 279841],
  264: [436316, 35551, 145438, 95673, 287022],
  265: [460715, 37539, 120663, 95270, 285813],
  // planet=2, sun=7, moon=0..5
  270: [252066, 14593, 554547, 44698, 134096],
  271: [356417, 20634, 356417, 66632, 199900],
  272: [409460, 23705, 264944, 75472, 226419],
  273: [447238, 25892, 204984, 80471, 241415],
  274: [479008, 27732, 159669, 83397, 250194],
  275: [503777, 29166, 131941, 83778, 251338],
  // planet=3, sun=0, moon=0..5
  300: [77346, 145024, 232038, 136397, 409195],
  301: [96522, 180979, 131621, 147719, 443159],
  302: [113910, 213582, 100509, 142999, 429000],
  303: [129208, 242266, 80755, 136942, 410829],
  304: [144738, 271385, 65790, 129521, 388566],
  305: [161135, 302128, 57548, 119797, 359392],
  // planet=3, sun=1, moon=0..5
  310: [99034, 82528, 297102, 130333, 391003],
  311: [124334, 103611, 169546, 150626, 451883],
  312: [145025, 120854, 127964, 151538, 454619],
  313: [163575, 136312, 102234, 149469, 448410],
  314: [182916, 152430, 83143, 145377, 436134],
  315: [203875, 169896, 72812, 138353, 415064],
  // planet=3, sun=2, moon=0..5
  320: [119086, 57622, 357260, 116507, 349525],
  321: [151436, 73275, 206504, 142195, 426590],
  322: [174477, 84424, 153950, 146786, 440363],
  323: [194651, 94186, 121657, 147376, 442130],
  324: [215466, 104257, 97939, 145584, 436754],
  325: [237707, 115019, 84895, 140594, 421785],
  // planet=3, sun=3, moon=0..5
  330: [138339, 42348, 415018, 101073, 303222],
  331: [179783, 55035, 245159, 130005, 390018],
  332: [205818, 63005, 181604, 137392, 412181],
  333: [227668, 69694, 142292, 140086, 420260],
  334: [249557, 76395, 113435, 140152, 420461],
  335: [272096, 83294, 97177, 136857, 410576],
  // planet=3, sun=4, moon=0..5
  340: [156912, 33624, 470737, 84681, 254046],
  341: [209804, 44958, 286097, 114784, 344357],
  342: [239979, 51424, 211746, 124212, 372639],
  343: [264034, 56578, 165021, 128591, 385776],
  344: [287087, 61518, 130494, 130225, 390676],
  345: [309435, 66307, 110512, 128436, 385310],
  // planet=3, sun=5, moon=0..5
  350: [172234, 26096, 516703, 71241, 213726],
  351: [236992, 35907, 323171, 100982, 302948],
  352: [272175, 41238, 240155, 111607, 334825],
  353: [299126, 45322, 186953, 117149, 351450],
  354: [323890, 49074, 147222, 119953, 359861],
  355: [346376, 52481, 123705, 119359, 358079],
  // planet=3, sun=6, moon=0..5
  360: [186516, 20724, 559550, 58302, 174908],
  361: [264575, 29397, 360784, 86310, 258934],
  362: [306071, 34007, 270062, 97464, 292396],
  363: [336891, 37432, 210556, 103779, 311342],
  364: [364086, 40454, 165493, 107491, 322476],
  365: [387013, 43001, 138219, 107941, 323826],
  // planet=3, sun=7, moon=0..5
  370: [198471, 15668, 595415, 47611, 142835],
  371: [289562, 22860, 394858, 73179, 219541],
  372: [338003, 26684, 298238, 84268, 252807],
  373: [373397, 29478, 233373, 90937, 272815],
  374: [403727, 31873, 183512, 95221, 285667],
  375: [427676, 33763, 152741, 96454, 289366],
};

// --- Game state logic (ported from game-twist/server/twist-logic/game-state.ts) ---

/**
 * Apply a symbol to the circle state and compute the outcome.
 * Returns { newState, bounce, bonusTriggered }.
 */
function applySymbol(symbol, circleState) {
  const newState = { ...circleState };
  let bounce = null;
  let bonusTriggered = false;

  if (symbol === "planet") {
    newState.planet += 1;
    if (newState.planet >= CIRCLE_MAX_SEGMENTS.planet) {
      bounce = {
        circle: "planet",
        multiplier: PLANET_MULTIPLIERS[CIRCLE_MAX_SEGMENTS.planet - 1],
      };
      newState.planet = CIRCLE_MAX_SEGMENTS.planet - 1;
    }
  } else if (symbol === "moon") {
    newState.moon += 1;
    if (newState.moon >= CIRCLE_MAX_SEGMENTS.moon) {
      bounce = {
        circle: "moon",
        multiplier: MOON_MULTIPLIERS[CIRCLE_MAX_SEGMENTS.moon - 1],
      };
      newState.moon = CIRCLE_MAX_SEGMENTS.moon - 1;
    }
  } else if (symbol === "sun") {
    newState.sun += 1;
    if (newState.sun >= CIRCLE_MAX_SEGMENTS.sun) {
      bonusTriggered = true;
      newState.sun = 0;
    }
  } else if (symbol === "skull") {
    newState.planet = Math.max(0, newState.planet - 1);
    newState.moon = Math.max(0, newState.moon - 1);
    newState.sun = Math.max(0, newState.sun - 1);
  }
  // star: no state change

  return { newState, bounce, bonusTriggered };
}

/**
 * Calculate the potential multiplier for a circle state.
 * Only the current active segment for each circle counts.
 */
function calculatePotentialMultiplier(state) {
  let multiplier = 0;
  if (state.planet > 0) multiplier += PLANET_MULTIPLIERS[state.planet - 1];
  if (state.moon > 0) multiplier += MOON_MULTIPLIERS[state.moon - 1];
  if (state.sun > 0) multiplier += SUN_MULTIPLIERS[state.sun - 1];
  return Math.round(multiplier * 10) / 10;
}

// --- RNG Functions (ported from game-twist/server/twist-logic/rng.ts) ---

function getSymbolWeights(circleState) {
  const key = `${circleState.planet}${circleState.sun}${circleState.moon}`;
  const weights = PROBABILITY_TABLE[key];
  if (!weights) {
    throw new Error(
      `No probability table entry for state: planet=${circleState.planet}, sun=${circleState.sun}, moon=${circleState.moon} (key="${key}")`
    );
  }
  return weights;
}

function determineSymbol(hash, circleState) {
  const value = parseInt(hash.slice(0, 8), 16) % SYMBOL_WEIGHTS_TOTAL;
  const weights = getSymbolWeights(circleState);

  let cumulative = 0;
  for (let i = 0; i < weights.length; i++) {
    cumulative += weights[i];
    if (value < cumulative) {
      return PROBABILITY_TABLE_SYMBOL_ORDER[i];
    }
  }

  return PROBABILITY_TABLE_SYMBOL_ORDER[
    PROBABILITY_TABLE_SYMBOL_ORDER.length - 1
  ];
}

function determineBonusMultiplier(hash) {
  const value = parseInt(hash.slice(8, 16), 16) % BONUS_MULTIPLIERS.length;
  return BONUS_MULTIPLIERS[value];
}

// --- Main export ---

/**
 * Verify a Twist spin result from provably fair seeds.
 * Returns the complete spin outcome including state transitions.
 */
export function verifyTwistSpin(args) {
  const { serverSeed, clientSeed, nonce, circleState } = args;

  const seed = `${clientSeed}-${nonce}`;
  const hash = hmacSha512(seed, serverSeed).toString(Hex);

  const symbol = determineSymbol(hash, circleState);
  const weights = getSymbolWeights(circleState);

  const { newState, bounce, bonusTriggered } = applySymbol(symbol, circleState);

  // Compute spin multiplier (delta)
  const prevMultiplier = calculatePotentialMultiplier(circleState);
  const newMultiplier = calculatePotentialMultiplier(newState);
  const spinMultiplier = bounce
    ? bounce.multiplier
    : Math.round((newMultiplier - prevMultiplier) * 10) / 10;

  // Bonus details (only when triggered)
  let bonus = null;
  if (bonusTriggered) {
    const bonusMultiplier = determineBonusMultiplier(hash);
    bonus = {
      multiplier: bonusMultiplier,
      penalty: BONUS_PENALTY_MULTIPLIER,
      net: bonusMultiplier - BONUS_PENALTY_MULTIPLIER,
    };
  }

  return {
    hash,
    symbol,
    spinMultiplier,
    circleStateBefore: circleState,
    circleStateAfter: newState,
    bounce,
    bonus,
    weights,
  };
}
```
