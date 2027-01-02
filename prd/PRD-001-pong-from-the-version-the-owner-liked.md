# PRD-001: Pong, from the version the owner liked

Outcome: outcomes/pong-play.md in tjgionet/minimum-viable-factory.
Personas: child aged 5 and up

What the owner wants: a Pong that a child of 5 enjoys on a phone or a computer. These are the promises it keeps. Everything else, such as colours, sizes, the first ball's speed and where obstacles stand, may change whenever it plays better.

## Done when
- You have to play: a game nobody plays is lost
- Lasting 2 minutes wins, and the score is the whole seconds you lasted
- A ball takes the same time from top to bottom at every angle
- The game gets harder in even steps, and stops at twice the speed it started with
- No ball ever goes wider than 45° from straight up or down, and the computer's returns vary across that range
- You have 3 lives, and each ball you miss costs one
- An obstacle comes at 30, 60 and 90 seconds; from 90 a ball may split, and there are never more than 2 balls
- The whole court shows on every screen, and turning the phone does not disturb the game
- A finger moves the bumper as far as the finger moves, and a held key moves it at one steady speed on every computer
- While the game is out of sight it stands still, and it goes on from there
- Winning shows fireworks

## Jobs

### J-1 The version the owner liked
Requires: nothing. Anchors: `src/`.

- You have to play: a game nobody plays is lost [subject: a game nobody plays is lost; serves 1]
- Lasting 2 minutes wins, and the score is the whole seconds you lasted [subject: winning and the score; serves 2]
- A ball takes the same time from top to bottom at every angle [subject: time from top to bottom; serves 3]
- The game gets harder in even steps, and stops at twice the speed it started with [subject: getting harder; serves 4]
- No ball ever goes wider than 45° from straight up or down, and the computer's returns vary across that range [subject: widest angle and returns; serves 5]
- You have 3 lives, and each ball you miss costs one [subject: lives; serves 6]
- An obstacle comes at 30, 60 and 90 seconds; from 90 a ball may split, and there are never more than 2 balls [subject: obstacles and splits; serves 7]
- The whole court shows on every screen, and turning the phone does not disturb the game [subject: court fits the screen; serves 8]
- A finger moves the bumper as far as the finger moves, and a held key moves it at one steady speed on every computer [subject: moving the bumper; serves 9]
- While the game is out of sight it stands still, and it goes on from there [subject: out of sight; serves 10]
- Winning shows fireworks [subject: fireworks; serves 11]

## Locked tests that change

- Owner: change locked test tests/J-1/promises.test.ts, which also checks a slanted ball's time in play and each of two missed balls. Accepted by the owner when they merge it.
- Owner: change locked test tests/J-1/screen.spec.ts, which also checks a real finger, the obstacles, the hearts, the seconds on the end card, and that losing shows no fireworks. Accepted by the owner when they merge it.
