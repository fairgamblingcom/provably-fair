# Archive of Shuffle's Provably Fair Documentation (2026-11-22)

Copy of the five articles of Shuffle's help collection "Provably Fair" (https://help.shuffle.com/en/collections/9401315-provably-fair), read on 2026-11-22. The text is unchanged. Pictures are left out and marked with *(image in the original page)*.

---

## Overview

Source: https://help.shuffle.com/en/articles/9286042-provably-fair-overview


### How we ensure trust and fairness in our games

Provably Fair is a concept in online gaming that ensures that the outcome of the game is random, fair, and not manipulated by the casino, operators, or any other parties. This ensures that the odds of winning are the same for every player and the outcome of every bet is completely random and unpredictable.

 

Unlike traditional RNG systems that rely on independent testing, provably fair allows players to verify individual game results. Learn more about provably fair vs. traditional RNG.

 

Provably fair verifies the integrity of game results, rather than how much a game pays back over time. Read about provably fair vs. RTP to understand the difference.

 

### How is provably fair achieved

Provably Fair is achieved through the use of a commitment scheme along with cryptographic hashing (SHA-256 algorithm).

 

The commitment scheme ensures that the outcome of a game is random but verifiable when the game concludes, while the SHA-256 algorithm is used to securely hash the data involved in the commitments to prevent manipulation.

This combination allows for transparency and verifiability in online systems, ensuring that the results are fair and cannot be tampered with.

 

Learn more about the cryptography behind provably fair games.

 

### Simplified representation

```
Fair result (is a combination of) User input x Server Seed (hashed) x Nonce
```

 

For further details, visit Shuffle's Provably Fair overview on the mainsite.
Related Articles

- Provably Fair - How to verify bets

- Provably Fair - Commitment Schemes

- Provably Fair - Implementation

- Provably Fair SHFL Lotto

- Baccarat (Shuffle Original) Game Information

---

## Implementation

Source: https://help.shuffle.com/en/articles/9286058-provably-fair-implementation


### How is Provably Fair Implemented in code?

Assuming that the game is finished and we have the un-hashed server seed, client seed, and nonce, here is how it works.

Three main steps will be required to generate game results.

- byteGenerator (Random Bytes Generation)
- generateFloats (Converting Bytes to Float (digits))
- Float to game events (Converting floats to actual events in original games)

### ByteGenerator Function as a Random Bytes Generator

The byteGenerator function serves as a random byte generator.

It takes unique values of clientSeed, serverSeed, nonce, and cursor to generate a random and unique SHA-256 hashed value using the cryptographic HMAC_SHA256 function.

 

The SHA-256 value generated is 32 bytes in size. To ensure a balance between a sufficiently random game outcome and computational intensity, the 32 bytes is split into 8 sections of 4 bytes* each to generate every game result.

 

In certain games where more than 8 game result is required, we will utilize the cursor. The cursor initially starts at 0, and increases to 1,2,3,4 to satisfy the result requirement,

 

For games where we do not require more than 8 random outcomes, the cursor does not increment in value.

 

*4 bytes of data will give us 2^32 (4,294,967,296) possible outcomes which is a sufficiently large pool for randomness.

 

```
function* byteGenerator({ serverSeed, clientSeed, nonce, cursor }: ByteGeneratorInterface) {

 // Setup cursor variables let currentRound = Math.floor(cursor / 32); 
 let currentRoundCursor = cursor; 
 currentRoundCursor -= currentRound * 32; 

// Generate outputs until cursor requirement fullfilled 
   while (true) {
     // HMAC function used to output provided inputs into bytes 
        const hmac = crypto.createHmac('sha256', serverSeed);      
        hmac.update(`${clientSeed}:${nonce}:${currentRound}`); 
        const buffer = hmac.digest(); 

// Update curser for next iteration of loop 
   while (currentRoundCursor < 32) { 
    yield Number(buffer[currentRoundCursor]); 
    currentRoundCursor += 1; 
    } 
    currentRoundCursor = 0; 
    currentRound += 1; 
  } 
}
```

### GenerateFloats Function To Convert Bytes to Floats

This function converts the SHA-256 hexadecimal value from bytes into floats for use in further calculations for Game Events.

 

Below illustrates how a SHA-256 hexadecimal value is converted from byte to float. The final output, numArr contains all the possible outcomes required by the game. If only 1 outcome is required, the list will contain only one value.

 

It returns an array of numbers between 0-1. if the count represents the number of elements in the returned array.

 

Code:

```
// Convert the hash output from the rng byteGenerator to floats 
export function generateFloats({ 
    serverSeed, 
    clientSeed, 
    nonce, 
    cursor, 
    count, 
}: GenerateFloatsInterface) {
   // Random number generator function
const rng = byteGenerator({ serverSeed, clientSeed, nonce, cursor }); 
// Declare bytes as empty array 
const bytes = []; 

// Populate bytes array with sets of 4 from RNG output 
while (bytes.length < count * 4) {
   bytes.push(rng.next().value!); 
}

// Return bytes as floats using lodash reduce function 
 const numArr = chunk(bytes, 4).map(bytesChunk =>
    bytesChunk.reduce((result, value, i) => { 
       const divider = 256 ** (i + 1); 
       const partialResult = value / divider; 
       return result + partialResult; 
    }, 0), 
); 
    return numArr; 
} 
```

All our original games utilize both ByteGenerator and GenerateFloats functions to generate random floats between 0 to 1. However, it is from here onwards that each game takes a unique procedure to determine the game event from the float generated.

 

The unique procedure will be explained in detail in Game Events.

 

### Illustrated Example

Here we will illustrate how inputs are used to generate a dice game event

 

```
Input Values: Given some random input values 
serverSeed, clientSeed, nonce, cursor 

Step 1: byteGenerator creates a SHA-256 byte
"a3f4e0ac7c7e8e9b5f16106c6b1d14e87c2c5a8d59b1d1c6a0b5f3e5a7d4c9a8” 

Step 2: 256 bytes is split into 8 equal set of 32 bytes
"a3f4e0ac”, “7c7e8e9b”, “5f16106c”, “6b1d14e8”, 
“7c2c5a8d”, “59b1d1c6”, “a0b5f3e5”, “a7d4c9a8” 

Step 3: Each set is broken down into 2 bytes each 
(only first 2 sets is shown) 
set 1: a3-f4-e0-ac 
set 2: 7c-7e-8e-9b 
...... 

Step 4: Each of the 2 bytes represent a number from 0 to 255 
set 1: [163, 244, 224, 172] 
set 2: [124, 126, 142, 155] 
...... 

Step 5: Using the formula in the code to generate numArr 
Float 1 = (163 / (256^1)) + (244 / (256^2)) + (224 / (256^3)) 
        + (172 / (256^4)) = 0.64045528601 
Float 2 = (124 / (256^1)) + (126 / (256^2)) + (142 / (256^3)) 
        + (155 / (256^4)) = 0.48630610737 Float 3 ...... 

Step 6: Output the floats in a list 
numArr = [0.64045528601, 0.48630610737, ...... ] 

*** Game Event Generation *** 
Step 7: The numArr output will be used to generate game events, 
depending on the game requirement 

Example 7: Using dice as an example. 
The game event is generated using the first numArr value. 
const resultValue = floats.map(val => Math.floor(floats * 10001) / 100);

   resultValue = Math.floor(0.64045528601 * 10001) / 100 
               = 64.05
```

 

Note: In reality when a game is active, the server seed is hashed, hence the player and operator will not be able to view the individual output of this process during the game.

 

Since the same algorithm and functions are used during gameplay and after gameplay, the users is always prove the outcome given the same input
Related Articles

- Provably Fair - How to verify bets

- Provably Fair - Overview

- Provably Fair - Commitment Schemes

- Provably Fair - Game Events

- Baccarat (Shuffle Original) Game Information

---

## Commitment Schemes

Source: https://help.shuffle.com/en/articles/9286047-provably-fair-commitment-schemes


### What is a commitment scheme:

A commitment scheme is a function that allows a player and the platform to securely commit to a chosen secret value while keeping it hidden from others.

These values can be revealed afterward so third parties can check that the commitment agrees with the value revealed. A commitment scheme ensures that the casino is verifiable.

A commitment scheme has two phases, a Commit and Reveal phase.

 

### Commit Phase:

The goal of the commit phase is to commit/lock up certain values created by the player and operator to generate game outcomes.

In a simplified explanation, 3 values are committed and used to generate the output of a game. Once values are committed, they cannot be changed until the reveal phase. During commitment, hashing is carried out to prevent tempering.

- Active Client Seed
- Active Server Seed (Unhashed)
- Nonce

```
Output = Commit(Active_Client_Seed, Active_Server_Seed, Nonce)
```

 

Active Client Seed: is unhashed, and it is a value determined by the player.

 

Active Server Seed (unhashed): is kept secret, and created by the server. This secret value is hashed. Only the hashed value is shown to the operator and player.

 

Nonce is originally set to 0 because no game is played. It will increase with every gameplay.

A combination of these 3 variables ensures that the output of the commit is always different

 
*(image in the original page)*

 

### Reveal Phase:

In the reveal phase, the goal is to reveal the un-hashed server seed. With the un-hashed seeds and nonce known, the user can then verify his or her result.

If a player would like to verify his or her results, the player will first need to rotate his server and client seed pair.

When this is done, the platform will un-hash and display the previously active server seed. Now, the players and operator and any third party will know all of the 3 information, client seed, server seed, and nonce.

By inputting the known Client seed, Server Seed, and the Nonce of the round, we will always be able to prove the results/outcome of the particular game and round.

 

 
*(image in the original page)*

 

### Server Seed

The server seed is generated by your system as a random 64-character hex string. This seed undergoes SHA-256 hashing processes. The hashed value is displayed. Hashing serves two purposes:

- Preventing cheating: It is computationally impossible for a user to find the original unhashed server seed from the hash (first pre-image resistance), preventing players from cheating.
- Preventing manipulation: It is computationally impossible to find two same unhashed input that give the same hashed output given the collision resistance property of SHA-256, preventing the operator from cheating the player.

Only when the game is complete and the user rotates the client seeds, the casino will then unhash the server seed for verification.

 

### Client Seed

The client seed belongs to you, the player to ensure that you influence the randomness of the outcome of every game.

Initially, the client seed is randomly generated for you by your browser, however, you are encouraged to edit the client seed to a value of your preference. This ensures that you as a player will have a say in the outcome of the game result.

 

### Nonce

In cryptography, the Nonce refers to “number once”. It is a number that increases in value every time a new bet is placed with the same set of Server and Client seeds.

This ensures that the combination of server seed, client seed, and nonce is different in every game, and the output of the commitment scheme is different.

 

Read more about how these values are implemented in code.
Related Articles

- Provably Fair - How to verify bets

- Provably Fair - Overview

- Provably Fair - Implementation

- Provably Fair - Game Events

- Provably Fair SHFL Lotto

---

## Game Events

Source: https://help.shuffle.com/en/articles/9286069-provably-fair-game-events


### What are game events

Previously, we have generated random floats between 0 to 1 using the generateFloats and byteGenerator functions. Game events translate these floats generated into actual game outcomes. This happens in different ways for different games. In Plinko, floats help to determine the direction of the ball drop. In Dice, floats help to determine the outcome of the dice roll.

 

Below is a detailed explanation of how we translate floats into fair events or outcome for every original game we have on our platform.

### Tower

In Tower, the objective of the game is to reach the top of the tower and save the princess by finding the keys and avoiding the poison apples. Each row of the tower contains a predefined number of safe tiles (keys) and poison apples, depending on the selected difficulty.

The game event in Tower is to determine the position of the safe tiles (or keys) in each row.

There are a total of 9 rows in the tower. The number of columns and distribution of keys and poison apples vary according to the chosen difficulty:

- Easy: 4 columns - 3 keys and 1 poison apple per row
- Medium: 3 columns - 2 keys and 1 poison apple per row
- Hard: 2 columns - 1 key and 1 poison apple per row
- Expert: 3 columns: - 1 key and 2 poison apples per row
- Master: 4 columns - 1 key and 3 poison apples per row

The outcome for each row is determined by generating random positions of the keys (safe tiles) within the available columns based on the difficulty configuration.
​

```
const TOWER_DIFFICULTY_TO_CONFIG: Record<TowerDifficulty, DifficultyConfig> = {
  [TowerDifficulty.EASY]: {
    count: 3,
    columns: 4,
  },
  [TowerDifficulty.MEDIUM]: {
    count: 2,
    columns: 3,
  },
  [TowerDifficulty.HARD]: {
    count: 1,
    columns: 2,
  },
  [TowerDifficulty.EXPERT]: {
    count: 1,
    columns: 3,
  },
  [TowerDifficulty.MASTER]: {
    count: 1,
    columns: 4,
  },
};

// Generate floats to determine the positions of safe tiles (keys) for each row
const floats = generateFloats({
  serverSeed,
  clientSeed,
  nonce,
  cursor,
  count,
});

// Get the tower configuration based on the selected difficulty
const towerConfig = TOWER_DIFFICULTY_TO_CONFIG[difficulty];
const results: number[][] = [];
const resultPerRow = towerConfig.count;

// Iterate through each row to determine the positions of safe tiles for that row
for (let i = 0; i < TOWER_TOTAL_ROWS.toNumber(); i++) {
  const result: number[] = [];
  const values = Array.from(Array(towerConfig.columns).keys());

  // Get positions for safe tiles in the current row
  for (let j = 0; j < resultPerRow; j++) {
    const float = floats[i * resultPerRow + j];
    if (float === undefined) {
      break;
    }

    const position = Math.floor(float * (towerConfig.columns - j));
    result.push(values.splice(position, 1)[0] ?? 0);
  }

  results.push(result);
}

return results;

// Example: when clientSeed='abc', serverSeed='def', nonce=1, difficulty='easy'
// results: [
// [0, 1, 2], 
// [0, 2, 3], 
// [0, 2, 3], 
// [0, 1, 2], 
// [0, 1, 3], 
// [0, 1, 2], 
// [1, 2, 3], 
// [0, 1, 3], 
// [0, 1, 3]
// ]
// Each sub-array represents the column indexes of safe tiles for that row
// (e.g., for the first row, safe tiles are in columns 0, 1, and 2)
```

 

### Chicken

In Chicken, the objective is to move the chicken across as many lanes as possible without landing on the danger lane.

Each successful step forward increases the payout multiplier. The player may cash out at any time before the chicken jumps onto the danger lane. If the chicken reaches the danger zone before the player cashes out, the bet is lost.

The core game event in Chicken is the determination of the danger lane - the specific lane at which the chicken will lose.

There are 4 difficulties in Chicken. The number of lanes the chicken can cross varies depending on the selected difficulty:

- Easy: 19 Lanes
- Medium: 17 Lanes
- Hard: 15 Lanes
- Expert: 10 Lanes

```
const TOTAL_LANES = 20

// Number of lanes that the chicken can cross for each difficulty
const DIFFICULTY_TO_VALID_LANE_COUNT: Record<ChickenDifficulty, number> = {
    [ChickenDifficulty.EASY]: 19,
    [ChickenDifficulty.MEDIUM]: 17,
    [ChickenDifficulty.HARD]: 15,
    [ChickenDifficulty.EXPERT]: 10,
  };
  
// Number of gameResults generated depends on the difficulty
// Example with Hard difficulty, we generate 20 - 15 = 5 numbers 
// and the smallest number in the array is the danger lane
const gameResults = generateFloats({
  serverSeed,
  clientSeed,
  nonce,
  cursor: 0,
  count: TOTAL_LANES - DIFFICULTY_TO_VALID_LANE_COUNT[difficulty] // difficulty selected for the game
}).map((val, index) => Math.floor(val * (TOTAL_LANES - index)));

// Danger lane is determined by the smallest number in the game results array
const dangerLane = Math.min(...gameResults)

// Example: Hard difficulty - gameResults = [10, 4, 6, 15, 8] 
// Danger lane will be on 4 (this is zero based index)
// Lane 0 - 3 are safe and lane 4 will be the danger lane
// The chicken will lose upon reaching lane 4 if not cashed out earlier
```

 

 

### Plinko

In Plinko the Players can choose between a pyramid of height 8 to 16. As the ball is released from the top, it will either fall left of right 8 to 16 times every time it hits a pin on the Plinko board. The game event in Plinko is to determine if the ball falls left or right at every level, represented by 0 and 1.

 

```
// Create multiple floats between 0 and 1 
// Example: floats = [0.8320531346835196, 0.8531235849950463, 0.18227359023876488, 0.774284637067467, 0.18627392360940576, 0.6012540922965854, 0.608081541955471, 0.46018488449044526] when clientSeed='abc', serverSeed='def', nonce=1, count=8 
// count refers to the number of plinko rows 
const floats = generateFloats({ serverSeed, clientSeed, nonce, cursor, count }); 

// Example: [1, 1, 0, 1, 0, 1, 1, 0] Each 1 represents a drop to the right whereas 0 represents a drop to the left 
const dropDirections = floats.map(val => Math.floor(val * 2)); 

// This sums up all the values in the array to get the final position of the ball from the left. 

// Example: finalPositionFromLeft = 5 (the ball will land on the 6th slot from the left) 
const finalPositionFromLeft = dropDirections.reduce((cur, acc) => cur + acc, 0)
```

 

### Dice

In dice, a roll of the dice can be between the values of 0.00 to 100.00. The game event in Dice is to determine this value. We do this by using the (floats * 10,001) / 100). As we include values up to 2 decimal places, and the number 0, there are a total of 10,000 + 1 = 10,001 possible outcomes (including decimal places).

```
// Creates an array of random numbers 
// Example: With clientSeed = 'abc', serverSeed = 'def', nonce = 1, floats = [0.43053962965495884] 
const floats = generateFloats({ serverSeed, clientSeed, nonce, cursor: 0, count: 1 }); 

// Converts the value in the array to a number between 0.00 to 100.00 and return the value 

// Example: resultValue = [43.05] 
const resultValue = floats.map(val => Math.floor(floats * 10001) / 100); 
return resultValue[0]; 
// Example: 43.05 is returned as the result of the game
```

 

### Limbo

In limbo, the goal of the game is to guess a multiplier >1. If the game result is greater than the multiplier, the user wins the game. The game event is to generate a float value that is above 1 and follows a hyperbolic curve distribution.

```
// Generate float between 0 and 1 
// Example: floats = [0.43053962965495884], float = 0.43053962965495884, 
// when clientSeed='abc', serverSeed='def', nonce=1 
const floats = generateFloats({ serverSeed, clientSeed, nonce, cursor: 0, count: 1 }); 
const float = floats[0] 
// generate limbo game event results with house edge (1%) 
// using a hyperbolic 1/x curve 
// multiplying by this and dividing by (MAX_VALUE + 1) prevents division by 0 error 

const MAX_VALUE = 2 ** 24; 
const rtp = 0.99; 

// Example: rawValue = 2.298905 
const rawValue = (rtp * MAX_VALUE) / (MAX_VALUE * float + 1) 

// resultValue = 2.29 
const resultValue = (0.99 * MAX_VALUE / (MAX_VALUE * float +1)).toFixed(2,ROUND_DOWN); 
return resultValue;
```

 

### Keno

In Keno, the game event requires the identification of 10 unique gem placements on the keno board. To achieve this, we generate 10 different floats between 1 to 40., representing each location on the keno board. Then a is used to handle duplicated floats and return the final 10 gem locations

```
// Generate 10 different floats as there are 10 positions that are selected when the game is played 
// Example: floats = [18, 26, 7, 22, 31, 10, 23, 8, 24, 13] when clientSeed='abc', serverSeed='def', nonce=1 

const floats = generateFloats({ serverSeed, clientSeed, nonce, cursor: 0, count: 10 }) .map((val, index) => Math.ceil(val * (40 - index))) 

// array used to store the position of the gems const gemLocations: number[] = []; 

// this loop helps to prevent duplicate gem positions by skipping positions that already contain a gem 
for (const val of floats) { let currentGem = val; 
let i = 0; 
while (i <= currentGem) { 
 if (gemLocations.includes(i)) { 
 currentGem++; 
} 
 i++; 
 }

gemLocations.push(currentGem); 
} 

// returns the location of the gem on the board 
// Example: [18, 27, 7, 24, 35, 11, 28, 9, 31, 16] return gemLocations;
```

 

### Mines

In Mines, the game event requires the identification of mines placement on the 25 tiled mines board. Based on the user selection of a number of mines, we generate a list of integers from 0 to 24 to represent the 25 spaces on the board.

```
// Generate 10 different floats 
// Example: [20, 20, 4] when clientSeed='abc', serverSeed='def', nonce=1, numberOfBombs=3 
const floats = generateFloats({ serverSeed, clientSeed, nonce, cursor: 0, count: numberOfBombs }) 
        .map((val, index) => Math.floor(val * (25 - index))); 

// array used to store the position of the bombs
 const mineLocations: number[] = []; 

// this loop helps to prevent duplicate bomb positions by skipping positions that already contain a mine
  for (const val of floats) { 
  let currentMine = val; 
  let i = 0; 

  while (i <= currentMine) { 
   if (mineLocations.includes(i)) {
      currentMine++;
 } i++; } mineLocations.push(currentMine); } 

// returns the location of the bombs on the board 
// Example: [20, 21, 4] 
 return mineLocations;
```

 

### Roulette

Our Roulette is based on the European style single ‘0’ wheel where there are 37 different pockets ranging from 0 to 36. The game event in roulette is to calculate the pockets from the 37 pockets in which the ball will land.

```
// Generate a float between 0 and 1 
// Example: floats = [0.43053962965495884] 
const floats = generateFloats({serverSeed, clientSeed, nonce, cursor: 0, count: 1 }); 

// generate an integer from 0 to 37 to represent the pocket to land on 
// Example: resultValue = 15 
 const resultValue = floats.map(val => Math.floor(val * 37))[0]; 
 return resultValue
```

 

### Wheel

In Wheel, a user will select the number of segments the wheel has. Depending on which segment the pointer stops, the user will win the multiplier at the segment. The game event is to determine the segment.

```
// Generate a float between 0 and 1 
// Example: floats = [0.43053962965495884] 
const floats = generateFloats({serverSeed, clientSeed, nonce, cursor,                                                                      count:1 }); 

// Get an integer representing the number of segments set in the game 
// Example: resultSegment = 8 
const resultSegment = floats.map(val => Math.floor(val * numberOfSegments))[0]; 

return resultSegment
```

 

### Blackjack

In blackjack, the game is played with an unlimited card deck. Hence each turn will always have the same probability. The game event in Blackjack is to determine the card being drawn if the player or the banker draws a card from the deck.

```
// Generate a float between 0 and 1 
// Example: floats = [0.43053962965495884, 0.6645898742135614, 0.17454026662744582, 0.5729992990382016, 0.850033157505095] (52 elements are generated but only 5 are shown here for brevity) 
const floats = generateFloats({serverSeed, clientSeed, nonce, cursor, count:52 }); 

const CARDS = [ ♦2, ♥2, ♠2, ♣2, ♦3, ♥3, ♠3, ♣3, ♦4, ♥4, ♠4, ♣4, ♦5, ♥5, ♠5, ♣5, ♦6, ♥6, ♠6, ♣6, ♦7, ♥7, ♠7, ♣7, ♦8, ♥8, ♠8, ♣8, ♦9, ♥9, ♠9, ♣9, ♦10, ♥10, ♠10, ♣10, ♦J, ♥J, ♠J, ♣J, ♦Q, ♥Q, ♠Q, ♣Q, ♦K, ♥K, ♠K, ♣K, ♦A, ♥A, ♠A, ♣A 
]; 

// Get an integer 0 to 51, representing the index of the cards 
// Example: cardFloats = [22, 34, 9, 29, 44] 
const cardFloats = floats.map(val => Math.floor(val * 52)); 

// Example: cards = [♠7, ♠10, ♥4, ♥9, ♦K] 
const cards = cardFloats.map(val => CARDS[val]) 
return cards;
```

 

### Hilo

In Hilo, the game is played with an unlimited card deck Hence each turn will always have the same probability. The objective of the game is to guess if the next card is of higher or lower value than the existing card. The game event in Hilo is to determine which card a user draws next (if drawn).

```
// Generate a float between 0 and 1 
// Example: floats = [0.43053962965495884, 0.6645898742135614, 0.17454026662744582, 0.5729992990382016, 0.850033157505095] (an unlimited number of cards can be drawn but only 5 are shown here for brevity) 
const floats = generateFloats({serverSeed, clientSeed, nonce, cursor, count:52 }); 

const CARDS = [ 
♦2, ♥2, ♠2, ♣2, ♦3, ♥3, ♠3, ♣3, ♦4, ♥4, ♠4, ♣4, ♦5, ♥5, ♠5, ♣5, ♦6, ♥6, ♠6, ♣6, ♦7, ♥7, ♠7, ♣7, ♦8, ♥8, ♠8, ♣8, ♦9, ♥9, ♠9, ♣9, ♦10, ♥10, ♠10, ♣10, ♦J, ♥J, ♠J, ♣J, ♦Q, ♥Q, ♠Q, ♣Q, ♦K, ♥K, ♠K, ♣K, ♦A, ♥A, ♠A, ♣A 
]; 

// Get an integer 0 to 51, representing the index of the cards 
// Example: cardFloats = [22, 34, 9, 29, 44] 
const cardFloats = floats.map(val => Math.floor(val * 52)); 

// Example: cards = [♠7, ♠10, ♥4, ♥9, ♦K] 
const cards = cardFloats.map(val => CARDS[val]) 
return cards;
```

 

### Crash

There are 2 parts to the calculation of the result of a crash game

- Bitcoin block hash
- Seed

 

### Bitcoin Hash

Details are in this tweet:

https://twitter.com/shufflecom/status/1632716347435286528

 
*(image in the original page)*

 

The hash of block 779588 can be found on the BTC block explorer (https://btcscan.org/block/000000000000000000033ab71b5fa7edcafe388e5f49719f1de8e1f8d0670460), and matches the hash that is shown in the tweet.

 

### Seed

The process for generating seeds for 10 million crash games is designed to ensure fairness and transparency, preventing any possibility of manipulation by Shuffle. Here’s how seeds are generated and verified:

- Initial Seed Generation: The seed for the 10 millionth game is randomly chosen by Shuffle.
- Sequential Hashing for Seed Generation: To generate the seeds for all other games, we use a backward hashing method:

- The seed for each game is the result of hashing the seed of the subsequent game. Specifically, the hash for the 9,999,999th game is the SHA256 hash of the 10 millionth game’s hash.
- This chaining continues such that each game’s seed is derived from hashing the next game’s hash, culminating in the first game's seed being derived from the second game’s hash.
- Verification of Seed Integrity:

- By publishing the hashed value of the hash used in the first game, players can independently verify the integrity of the hash for all games up to the 10 millionth game.
- Using this method, if you know the hash for any specific game, you can verify the seeds for all previous games. For example, if you know the seed of game 1323185, you can hash this seed to verify that it matches the seed of game 1323184, and so on, back to the first game.

- For example, in game 1323185 (https://shuffle.com/games/originals/crash?md-id=1323185&modal=crashGame), the hash is 2f824ebb9548a4d24d042ecab390acd1dc931048f696dc03c738937852825ac0
- In game 1323184 (https://shuffle.com/games/originals/crash?md-id=1323184&modal=crashGame), the hash is 20f42ccc46fed8e005767f85eb4bd5d42d3bd2a72b01ae77dcc7071bec280265
- The hash of game 1323184 is the SHA256 hash of the hash of 1323185. You can use an online SHA256 calculator like https://xorbin.com/tools/sha256-hash-calculator to verify this
- Transparency and Security:

- By using a future BTC block hash which is out of the control of Shuffle and publishing the hashed version of the seed of first game, users are can prove that crash game results are fair and were untampered.

 

### Slide

Slide uses the same provably fair and seeding process as Crash. The seeding was done publicly on x.com, and the post can be found here.

 
*(image in the original page)*

 

The hash of block 952294 can be found on the BTC block explorer (https://btcscan.org/block/00000000000000000000a382760ff19cdb7f9f22147b9123f3e471fb3c6d129a) and matches the hash shown in the tweet.

 

### Baccarat

In Baccarat, the game is played with an unlimited card deck. Hence each turn will always have the same probability. The game event in Baccarat is to determine the cards being dealt to both Player and Banker hands across the initial deal and any additional draws following standard Baccarat drawing rules.

The cards are dealt in the following order from the generated float sequence:

- Player’s first card - float index 0
- Banker’s first card - float index 1
- Player’s second card - float index 2
- Banker’s second card - float index 3
- Player’s third card (if drawn) - float index 4
- Banker’s third card (if drawn)

- float index 4 - if player did not draw the third card
- float index 5 - if player draws the third card

```
// Generate a float between 0 and 1
// Example: floats = [0.40353962965495884, 0.6645898742135614, 0.17454026662744582, 0.5729992990382016, 0.850033157505095] (an unlimited number of cards can be drawn but only 5 are shown here for brevity)
const floats = generateFloats({serverSeed, clientSeed, nonce, cursor, count:52 });

const CARDS = [
♠2, ♥2, ♦2, ♣2, ♠3, ♥3, ♦3, ♣3, ♠4, ♥4,
♦4, ♣4, ♠5, ♥5, ♦5, ♣5, ♠6, ♥6, ♦6, ♣6,
♠7, ♥7, ♦7, ♣7, ♠8, ♥8, ♦8, ♣8, ♠9, ♥9,
♦9, ♣9, ♠10, ♥10, ♦10, ♣10, ♠J, ♥J, ♦J,
♣J, ♠Q, ♥Q, ♦Q, ♣Q, ♠K, ♥K, ♦K, ♣K, ♠A,
♥A, ♦A, ♣A
];

// Get an integer 0 to 51, representing the index of the cards
// Example: cardFloats = [22, 34, 9, 29, 44]
const cardFloats = floats.map(val => Math.floor(val * 52));

// Example: cards = [♠7, ♠10, ♥4, ♠9, ♦K]
const cards = cardFloats.map(val => CARDS[val])
return cards;
```

 

### Blitz

In Blitz, the game is played with an unlimited card deck. Hence, each turn will always have the same probability. The game event in Blitz is to determine the cards being dealt to the player across their chosen draw count, and to evaluate whether all drawn cards are unique.

 

```
// Generate a float between 0 and 1
// Example: floats = [0.43053962965495884, 0.6645898742135614, 0.17454026662744582, 0.5729992990382016, 0.850033157505095] (an unlimited number of cards can be drawn but only 5 are shown here for brevity)
const floats = generateFloats({serverSeed, clientSeed, nonce, cursor, count:52 });

const CARDS = [
♠2, ♥2, ♣2, ♦2, ♠3, ♥3, ♣3, ♦3, ♠4, ♥4,
♣4, ♦4, ♠5, ♥5, ♣5, ♦5, ♠6, ♥6, ♣6, ♦6,
♠7, ♥7, ♣7, ♦7, ♠8, ♥8, ♣8, ♦8, ♠9, ♥9,
♣9, ♦9, ♠10, ♥10, ♣10, ♦10, ♠J, ♥J, ♣J, ♦J,
♠Q, ♥Q, ♣Q, ♦Q, ♠K, ♥K, ♣K, ♦K, ♠A,
♥A, ♣A, ♦A
];

// Get an integer 0 to 51, representing the index of the cards
// Example: cardFloats = [22, 34, 9, 29, 44]
const cardFloats = floats.map(val => Math.floor(val * 52));

// Example: cards = [♠7, ♠10, ♥4, ♠9, ♦K]
const cards = cardFloats.map(val => CARDS[val])
return cards;
```

 

### Coinflip

In Coinflip, the objective is to correctly call the side a flipped coin lands on. The game event in Coinflip is to determine the outcome (HEADS or TAILS) of each coin flip. Coinflip has three modes — Classic (a single flip), Classic Progressive (flip repeatedly and cash out at any point), and Target (choose a number of flips and the minimum number of correct calls needed to win) — but all three derive flip outcomes the same way.

 

Each flip is determined by generating a float and mapping it to 0 or 1, exactly as Plinko maps its floats to left/right drops:

 

```
// Generate floats to determine each flip outcome
// Example: floats = [0.43053962965495884, 0.6645898742135614, ...] when clientSeed='abc', serverSeed='def', nonce=1
const floats = generateFloats({ serverSeed, clientSeed, nonce, cursor, count });

// Each float maps to 0 or 1, which maps to HEADS or TAILS
// Example: [0, 1, 0, 1, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 0, 1, 0, 0, 0, 1]
const flipValues = floats.map(val => Math.floor(val * 2));
const flipResults = flipValues.map(val => (val === 0 ? 'HEADS' : 'TAILS'));

// Example: [HEADS, TAILS, HEADS, TAILS, TAILS, HEADS, TAILS, HEADS, TAILS, HEADS,
//           TAILS, HEADS, TAILS, HEADS, HEADS, TAILS, HEADS, HEADS, HEADS, TAILS]
return flipResults;
```

Classic — one flip is generated (count = 1). The player wins if their selected side matches the flip.

 

Classic Progressive — flips are generated one at a time as the player continues, but each flip's outcome is fixed from the start of the round: the Nth flip is always derived by generating flips 1 through N and taking the last one, so revealing flips one-by-one as the player climbs doesn't change what any given flip would have been. The player can cash out after any successful flip; the round ends on the first miss.

 

Target — the player chooses a total number of flips (up to 20) and a minimum number of correct calls needed to win. All flips are generated as a single batch (count = totalFlips), and the round is won if the number of flips matching the player's call is at least the chosen minimum.

 

 

### Floor is Lava

Objective: Cross a 7×7 grid (49 tiles) across three consecutive levels without stepping on a tile that turns to lava. 

 

Each level plays out in fixed-size "rounds" — a batch of tiles drops into lava together each round — and you can cash out after surviving any round. 

 

#### Board generation 

Before the round starts, the tile layout for all three levels is drawn in a single provably-fair shuffle: a random permutation of the integers 0..146 (49 tiles × 3 levels) is drawn without replacement from the seeded generator, then split by level: 

 

```
// Draw a random permutation of 0..146 without replacement 
// Example: raw = [103, 12, 140, 76, 3, ...] 
const boards = [[], [], []]; 
for (const value of raw) {
  boards[Math.floor(value / 49)].push(value % 49); // bucket = level, residue = tile index } 
// boards[0], boards[1], boards[2] are each a uniformly random ordering of tiles 0..48 
```

 

Drawing one 147-value permutation instead of three separate 49-value shuffles is just an efficiency trick — because exactly 49 of the 147 values fall in each level's band, each level still ends up with an independent, uniformly random ordering of its own 49 tiles. 

 

#### Rounds: how lava drops 

Each level's 49-tile ordering is sliced into consecutive, non-overlapping chunks: a fixed number of tiles per round (dropsPerRound), for a fixed number of rounds (roundsPerLevel), with whatever's left over at the tail being the tiles that survive the whole level: 

 

```
tilesDroppedInRound(level, dropsPerRound, roundIndex) = levelBoard.slice(roundIndex * dropsPerRound, (roundIndex + 1) * dropsPerRound) 

tilesThatSurviveLevel(level, survivingCount) = levelBoard.slice(-survivingCount) 
```

 

Because the shuffle already fixed the tile order up front, the round's lava set is not chosen in reaction to your pick — it's whichever slice of the pre-shuffled list is "due" this round. 

 

On each pick, you nominate one tile (selectedTile). That tile must not already belong to a lava batch from an earlier round in this level. The round then resolves by comparing your single tile against the round's entire lava batch (selectedTile): 

 

```
isLoss = droppedTiles.includes(selectedTile) 
```

 

If your tile is one of this round's dropped tiles, the run ends. Otherwise you've survived the round — regardless of how many other tiles dropped alongside it. 

 

#### Difficulty configuration 

Four difficulties trade off round size against round count. Each still adds up to the full 49-tile board (dropsPerRound × roundsPerLevel + survivingTiles = 49): 

 

| Difficulty | Drops per round | Rounds per level | Surviving tiles |
|---|---|---|---|
| Easy | 7 | 6 | 7 |
| Medium | 11 | 4 | 5 |
| Hard | 23 | 2 | 3 |
| Toxic | 48 | 1 | 1 |

#### Level and game progression 

A game has 3 levels, each with its own independently-shuffled 49-tile board. Surviving all rounds in a level clears it and moves you to the next level's board at round one; clearing the third level completes the game. 

 

#### Cashout 

You can cash out after surviving any round — your very first successful pick already unlocks it. 

 

#### Multiplier 

```
multiplier = edgeMultiplier * 49^(levelsCleared+1) / (tilesRemainingInLevel * survivingTiles^levelsCleared) 
```

 

levelsCleared is the number of fully-completed levels so far, tilesRemainingInLevel shrinks by the round's drop count each time you survive a round within the current level, and survivingTiles is the difficulty's per-level survivor count from the table above. 

 

This is a fair-odds price: the inverse of the cumulative probability of having reached that exact point (levels cleared × rounds survived) under uniform random tile placement, scaled by the house edge.

 

### Stonks

In Stonks, players trade on a live price chart that updates every 250ms. Each update is called a tick, and each round lasts 24 hours (345,600 ticks). Every round starts at a price of 1000. Players bet on whether the price will go up or down, with leverage, and can cash out at any time before their position is liquidated.

 

```
import { createHmac } from 'crypto';
import BigNumber from 'bignumber.js';
import quantile from '@stdlib/stats-base-dists-normal-quantile';

const BITCOIN_BLOCK_HASH = '<BITCOIN BLOCK HASH>';
const ROUND_TICK_COUNT = 345_600; // 24 hours of 250ms ticks, numbered 0 to 345,599
const START_PRICE = BigNumber(1000);
const VOLATILITY = 0.001; // standard deviation of each tick's price move (0.1%)
const PRICE_DECIMAL_PLACES = 10;
const UINT32_RANGE = 2 ** 32;

// Each tick gets its own HMAC: key = round seed, message = "<BITCOIN_BLOCK_HASH>:<tick>"
// The first 4 bytes of the digest, read as a little-endian unsigned integer, give a number from 0 to 2^32 - 1
const getRandomNumber = (seed, tick) =>
  createHmac('sha256', seed).update(`${BITCOIN_BLOCK_HASH}:${tick}`).digest().readUInt32LE(0);

const getPrices = seed => {
  const prices = [START_PRICE];

  for (let tick = 0; tick < ROUND_TICK_COUNT - 1; tick++) {
    // Map the integer to the midpoint of its slot in (0, 1), so the value is never exactly 0 or 1
    const float = (getRandomNumber(seed, tick) + 0.5) / UINT32_RANGE;

    // Use the normal distribution's inverse CDF (mean 0, sd 0.1%) to turn the float into this tick's return
    const tickReturn = quantile(float, 0, VOLATILITY);

    // The next price is the current price moved by that return, rounded to 10 decimal places
    prices.push(prices[tick].multipliedBy(BigNumber(1).plus(tickReturn)).decimalPlaces(PRICE_DECIMAL_PLACES));
  }

  return prices;
};

// Example: with BITCOIN_BLOCK_HASH = '90d543f6352a959285472a3b5a259513c38bb0baa5af3a28e59a759983da1cb2'
// getPrices('5d24abb38b513ffe8ff815e6d37b68f5e165b8dbb965f066ea92e246e2de5681').slice(0, 5) =>
// [1000, 999.3144334543, 999.015912885, 998.2242237689, 999.1794383592]
// Tick 0 is always 1000. Tick 0's random number moves the price to tick 1, and so on.
```

 

### Bust price

Every bet has a bust price. If the price reaches it, the bet closes automatically and the bet amount is lost.

 

Without any adjustment, a bet with leverage L would bust after a price move of exactly 1/L against it (1% at 100×). Stonks bust a little earlier than that, by a small buffer measured in units of the game's volatility (σ = 0.1% per tick).

 

We chose the buffer with a computer model so that even a player using the best possible strategy only breaks even before fees. Stonks then takes a 2% fee from every payout, so the house edge is 2%. Players who don't play the best possible strategy can expect to do slightly worse than that.

 

The function below gives the price move, as a percentage of the entry price, that liquidates a bet at a given leverage:

 

```
const STONKS_VOLATILITY = 0.001;

function liquidationPercentageChange(leverage: number): number {
  const leverageTimesSigma = leverage * STONKS_VOLATILITY;
  const bufferSigmas = leverageTimesSigma < 0.175 ? 0.64 : 0.5906 + 0.442 * (leverageTimesSigma - 0.463) ** 2;
  return (1 / leverage - bufferSigmas * STONKS_VOLATILITY) * 100;
} 
```

Related Articles

- Provably Fair - How to verify bets

- Provably Fair - Overview

- Provably Fair - Commitment Schemes

- Provably Fair - Implementation

- Baccarat (Shuffle Original) Game Information

---

## How to Verify Bets

Source: https://help.shuffle.com/en/articles/9182950-provably-fair-how-to-verify-bets


### Commitment Scheme in provably fair

- Initial Commitment: When a bet is initiated, both the player and the operator generate a commitment. The commitment is hashed and is kept a secret to prevent tempering.
- Betting: The game or bet proceeds as planned, with both parties aware of each other's commitments but not the secrets they conceal.
- Reveal and Verify: After the game has ended, reveal any hashed values to obtain the original secret values so that you can verify the results.

Read more about how the commitment scheme works here

 

 

### How do we reveal and verify the bets?

The goal here is to reveal the secrets of the bets and verify them.

Step 1: Open the bet modal and click on rotate pair

 
*(image in the original page)*

 

Step 2: Input your desired next client seed and click change. This will commit the new client seed and new server seed for the next bet.

Remember to complete any existing games before changing.

 
*(image in the original page)*

 

Step 3: Close the provably fair modal and return to the bet model. For that particular bet you made you would notice that the server seed has been unhashed and revealed to you. The Client Seed and Nonce for the bet does not change.

 
*(image in the original page)*

 

Step 4: Verify your bet. You could click Verify

 
*(image in the original page)*

 

Step 5: As you notice, by inputting the Client Seed, Server Seed, and Nonce of the bet made, you get the same output as the original bet result shown in your bet slip

 
*(image in the original page)*

 

 

Ready to check a result? Open Shuffle’s provably fair verification tab to enter your bet details and verify the outcome onsite.
Related Articles

- Provably Fair - Overview

- Provably Fair - Commitment Schemes

- Provably Fair - Implementation

- Provably Fair - Game Events

- Provably Fair SHFL Lotto
