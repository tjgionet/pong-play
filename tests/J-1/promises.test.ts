import assert from "node:assert/strict";
import { test } from "node:test";
import { COMPUTER_Y, BUMPER, newGame, obstaclesAt, play, score, speed, type Game } from "../../src/engine.ts";

/** The same "random" numbers every time, from a seed. */
function seeded(n: number): () => number {
  return () => { n = (n + 0x6d2b79f5) | 0; let t = Math.imul(n ^ (n >>> 15), 1 | n); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32; };
}
const FRAME = 1 / 60;
/** Plays to the end. `player` moves the bumper before each frame; `watch` sees the game after it. */
function whole(seed: number, player: (g: Game) => void, watch: (g: Game) => void = () => {}): Game {
  const g = newGame(seeded(seed));
  for (let i = 0; g.over === "" && i < 200 * 60; i++) { player(g); play(g, FRAME); watch(g); }
  return g;
}
const nobody = () => {};
/** Follows the lowest ball coming down, without missing or tiring. */
const keen = (g: Game) => { const down = g.balls.filter((b) => b.way > 0).sort((a, b) => b.y - a.y)[0]; if (down) g.player = Math.max(40, Math.min(360, down.x)); };
const SEEDS = Array.from({ length: 100 }, (_, i) => i + 1);

test("[J-1#1] You have to play: a game nobody plays is lost", () => {
  for (const s of SEEDS) assert.equal(whole(s, nobody).over, "lost", `seed ${s}`);
});

test("[J-1#2] Lasting 2 minutes wins, and the score is the seconds you lasted", () => {
  const games = SEEDS.map((s) => whole(s, keen)), won = games.filter((g) => g.over === "won");
  assert.ok(won.length >= 20, `a player who keeps up won only ${won.length} of 100`);
  for (const g of won) assert.equal(score(g), 120);
  const lost = whole(1, nobody);
  assert.equal(score(lost), Math.floor(lost.t));
  assert.ok(lost.t < 120);
});

test("[J-1#3] A ball takes the same time from top to bottom at every angle", () => {
  for (const t of [0, 45, 119]) for (const angle of [-45, -20, 10, 45]) {
    assert.equal(speed({ x: 200, y: 300, angle, way: 1 }, t).y, speed({ x: 200, y: 300, angle: 0, way: 1 }, t).y, `${angle} degrees at ${t} s`);
  }
  // And so in play, walls included.
  const frames = (angle: number) => { const g = newGame(seeded(1)); g.balls = [{ x: 200, y: 50, angle, way: 1 }]; let n = 0; while (g.balls[0]!.y < 550 && n < 1000) { play(g, FRAME); n++; } return n; };
  const straight = frames(0);
  assert.ok(straight > 10 && straight < 1000);
  for (const angle of [-45, -20, 10, 45]) assert.ok(Math.abs(frames(angle) - straight) <= 1, `${angle} degrees took ${frames(angle)} frames, and straight down ${straight}`);
});

test("[J-1#4] It gets harder in even steps, and stops at twice the speed", () => {
  const at = (t: number) => speed({ x: 200, y: 300, angle: 0, way: 1 }, t).y / speed({ x: 200, y: 300, angle: 0, way: 1 }, 0).y;
  const steps = [0, 19.9, 20, 40, 60, 80, 100, 119].map((t) => Number(at(t).toFixed(3)));
  assert.deepEqual(steps, [1, 1, 1.2, 1.4, 1.6, 1.8, 2, 2]);
});

test("[J-1#5] No ball ever goes wider than 45 degrees, and the computer's returns vary", () => {
  const returns = new Set<number>();
  for (const s of SEEDS.slice(0, 30)) {
    const was = new Map<object, number>();
    whole(s, keen, (g) => {
      for (const b of g.balls) {
        assert.ok(Math.abs(b.angle) <= 45, `${b.angle} degrees`);
        if (was.get(b) === -1 && b.way === 1 && b.y < COMPUTER_Y + BUMPER.h + 20) returns.add(Math.round(b.angle));
        was.set(b, b.way);
      }
    });
  }
  assert.ok(returns.size > 40, `only ${returns.size} different returns`);
  assert.ok(Math.min(...returns) < -35 && Math.max(...returns) > 35, "returns go to both sides");
});

test("[J-1#6] You have 3 lives, and each ball you miss costs one", () => {
  const lives: number[] = [];
  const g = whole(3, nobody, (now) => { if (lives.at(-1) !== now.lives) lives.push(now.lives); });
  assert.deepEqual(lives, [3, 2, 1, 0]);
  assert.equal(g.over, "lost");
  // Also each of two balls in play.
  const two = newGame(seeded(1));
  two.player = 40;
  two.balls = [{ x: 300, y: 540, angle: 0, way: 1 }, { x: 340, y: 500, angle: 0, way: 1 }];
  const left = [two.lives];
  for (let i = 0; i < 300 && left.at(-1) !== 1; i++) { play(two, FRAME); if (left.at(-1) !== two.lives) left.push(two.lives); if (two.balls.length === 0) break; }
  assert.deepEqual(left, [3, 2, 1]);
});

test("[J-1#7] An obstacle comes at 30, 60 and 90 seconds; from 90 a ball may split, and there are never more than 2", () => {
  assert.deepEqual([29.9, 30, 60, 90, 119].map((t) => obstaclesAt(t).length), [0, 1, 2, 3, 3]);
  let first = Infinity, turned = 0;
  for (const s of SEEDS) {
    let was = 1;
    whole(s, keen, (g) => {
      assert.ok(g.balls.length <= 2, `${g.balls.length} balls`);
      if (g.balls.length === 2) first = Math.min(first, g.t);
      const b = g.balls[0];
      if (b && b.way !== was) { if (b.y > 100 && b.y < 500) turned++; was = b.way; }
    });
  }
  assert.ok(first >= 90 && first < 120, `the first split came at ${first} s`);
  assert.ok(turned > 100, `obstacles turned a ball only ${turned} times`);
});
