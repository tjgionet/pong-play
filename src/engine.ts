// The whole game, without a screen: what moves, what it hits, and when it ends. Positions are in a court 400 wide and 600 high.
export const COURT = { w: 400, h: 600 }, BALL = 8, BUMPER = { w: 80, h: 12 }, PLAYER_Y = 568, COMPUTER_Y = 20;
export const OBSTACLE = { w: 50, h: 15 }, OBSTACLES = [[50, 150], [280, 280], [140, 420]] as const;
/** The numbers to play with. Changing one is a matter of taste, as long as the promises in tests/ hold. */
export const FEEL = { widest: 45, crossing: 3, stepEvery: 20, steps: 5, faster: 0.2, obstacleEvery: 30, splitFrom: 90, splitChance: 0.5, newBallAfter: 1, winAt: 120, lives: 3 };

export interface Ball { x: number; y: number; /** Degrees from straight up or down; below 0 is to the left. */ angle: number; /** 1 is down, -1 is up. */ way: 1 | -1 }
export interface Game { t: number; lives: number; balls: Ball[]; player: number; computer: number; returned: number; over: "" | "won" | "lost"; wait: number; random: () => number }

const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
export const inCourt = (x: number) => clamp(x, BUMPER.w / 2, COURT.w - BUMPER.w / 2);
export const pace = (t: number) => 1 + FEEL.faster * Math.min(FEEL.steps, Math.floor(t / FEEL.stepEvery));
export const obstaclesAt = (t: number) => OBSTACLES.slice(0, Math.min(OBSTACLES.length, Math.floor(t / FEEL.obstacleEvery)));
export const score = (g: Game) => Math.floor(g.t);

/** Every ball takes the same time from top to bottom, whatever its angle. */
export function speed(b: Ball, t: number): { x: number; y: number } {
  const down = (COURT.h / FEEL.crossing) * pace(t);
  return { x: down * Math.tan((b.angle * Math.PI) / 180), y: down * b.way };
}

const anyAngle = (g: Game) => (g.random() * 2 - 1) * FEEL.widest;
const newBall = (g: Game) => { g.balls.push({ x: COURT.w / 2, y: COMPUTER_Y + BUMPER.h + BALL, angle: anyAngle(g), way: 1 }); };

export function newGame(random: () => number = Math.random): Game {
  const g: Game = { t: 0, lives: FEEL.lives, balls: [], player: COURT.w / 2, computer: COURT.w / 2, returned: 0, over: "", wait: 0, random };
  newBall(g);
  return g;
}

/** Moves the game on by `seconds`, in steps small enough that no ball jumps over anything. */
export function play(g: Game, seconds: number): void {
  const n = Math.max(1, Math.ceil(seconds * 240));
  for (let i = 0; i < n && g.over === ""; i++) step(g, seconds / n);
}

function step(g: Game, dt: number): void {
  g.t += dt;
  if (g.balls.length === 0 && (g.wait -= dt) <= 0) newBall(g);
  const top = g.balls.reduce<Ball | undefined>((a, b) => (a === undefined || b.y < a.y ? b : a), undefined);
  if (top !== undefined) g.computer = inCourt(top.x);
  for (const b of [...g.balls]) move(g, b, dt);
  if (g.lives <= 0) { g.lives = 0; g.balls = []; g.over = "lost"; }
  else if (g.t >= FEEL.winAt) { g.t = FEEL.winAt; g.over = "won"; }
}

function move(g: Game, b: Ball, dt: number): void {
  const v = speed(b, g.t);
  b.x += v.x * dt;
  b.y += v.y * dt;
  if (b.x < BALL) { b.x = BALL; b.angle = Math.abs(b.angle); }
  if (b.x > COURT.w - BALL) { b.x = COURT.w - BALL; b.angle = -Math.abs(b.angle); }
  if (b.way < 0 && b.y - BALL < COMPUTER_Y + BUMPER.h) { b.y = COMPUTER_Y + BUMPER.h + BALL; b.way = 1; b.angle = anyAngle(g); }
  if (b.way > 0 && b.y + BALL > PLAYER_Y && b.y - BALL < PLAYER_Y + BUMPER.h && Math.abs(b.x - g.player) < BUMPER.w / 2 + BALL) {
    b.y = PLAYER_Y - BALL; b.way = -1; g.returned++;
    b.angle = clamp((b.x - g.player) / (BUMPER.w / 2), -1, 1) * FEEL.widest;
  }
  for (const [x, y] of obstaclesAt(g.t)) {
    if ((b.x - clamp(b.x, x, x + OBSTACLE.w)) ** 2 + (b.y - clamp(b.y, y, y + OBSTACLE.h)) ** 2 > BALL ** 2) continue;
    b.way = b.y < y + OBSTACLE.h / 2 ? -1 : 1;
    b.y = b.way < 0 ? y - BALL - 1 : y + OBSTACLE.h + BALL + 1;
    b.angle = anyAngle(g);
    if (g.t >= FEEL.splitFrom && g.balls.length < 2 && g.random() < FEEL.splitChance) {
      g.balls.push({ x: b.x, y: b.way < 0 ? y + OBSTACLE.h + BALL + 1 : y - BALL - 1, angle: anyAngle(g), way: b.way < 0 ? 1 : -1 });
    }
  }
  if (b.y - BALL > COURT.h) { g.balls.splice(g.balls.indexOf(b), 1); g.lives--; g.wait = FEEL.newBallAfter; }
}
export const broken: number = "not a number";
