// The screen, the finger and the keys. The game itself is in engine.ts.
import { BALL, BUMPER, COMPUTER_Y, COURT, inCourt, newGame, OBSTACLE, obstaclesAt, play, PLAYER_Y, score, type Ball, type Game } from "./engine.ts";

const get = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const canvas = get<HTMLCanvasElement>("court"), pen = canvas.getContext("2d")!, card = get("card"), said = get("said"), go = get<HTMLButtonElement>("go");
const KEY_SPEED = (COURT.w - BUMPER.w) / 0.6; // a held key crosses the court in 0.6 seconds
const calm = matchMedia("(prefers-reduced-motion: reduce)");
let game: Game = newGame(), playing = false, last = 0, ended = 0;

function start(): void {
  game = newGame();
  playing = true;
  card.hidden = true;
  canvas.focus({ preventScroll: true });
}
go.onclick = start;

function end(): void {
  playing = false;
  ended = performance.now();
  get("title").textContent = game.over === "won" ? "You win!" : "Good try!";
  said.textContent = `${score(game)} seconds`;
  go.textContent = "Play again";
  card.hidden = false;
  go.focus({ preventScroll: true });
}

// The bumper goes as far across the screen as the finger does, wherever the finger is.
let finger: { id: number; x: number } | undefined;
addEventListener("pointerdown", (e) => { finger = { id: e.pointerId, x: e.clientX }; });
addEventListener("pointermove", (e) => {
  if (finger?.id !== e.pointerId) return;
  if (playing) game.player = inCourt(game.player + ((e.clientX - finger.x) * COURT.w) / canvas.clientWidth);
  finger.x = e.clientX;
});
for (const up of ["pointerup", "pointercancel"] as const) addEventListener(up, (e) => { if (finger?.id === e.pointerId) finger = undefined; });

// A tap shorter than a frame still counts for one.
const sides: Record<string, 1 | -1> = { ArrowLeft: -1, KeyA: -1, ArrowRight: 1, KeyD: 1 };
const held = new Set<string>(), tapped = new Set<string>();
addEventListener("keydown", (e) => { if (sides[e.code] !== undefined) { e.preventDefault(); if (!e.repeat) { held.add(e.code); tapped.add(e.code); } } });
addEventListener("keyup", (e) => { held.delete(e.code); });
addEventListener("blur", () => { held.clear(); finger = undefined; });
function keys(dt: number): void {
  const on = new Set([...held, ...tapped].map((k) => sides[k]!));
  tapped.clear();
  if (on.size === 1) game.player = inCourt(game.player + [...on][0]! * KEY_SPEED * dt);
}

const bar = (x: number, y: number, w: number, h: number, colour: string) => { pen.fillStyle = colour; pen.beginPath(); pen.roundRect(x, y, w, h, 6); pen.fill(); };
const dot = (x: number, y: number, r: number, colour: string) => { pen.fillStyle = colour; pen.beginPath(); pen.arc(x, y, r, 0, 7); pen.fill(); };
function face(b: Ball): void {
  dot(b.x, b.y, BALL + 1, "#ffd23f");
  for (const side of [-3, 3]) dot(b.x + side, b.y - 2, 1.3, "#1d1147");
  pen.strokeStyle = "#1d1147"; pen.lineWidth = 1.3; pen.beginPath(); pen.arc(b.x, b.y + 0.5, 3.6, 0.3, 2.84); pen.stroke();
}
const COLOURS = ["#ffd23f", "#ff5a66", "#8ee3ff", "#ff8a3d", "#ffffff"];
function fireworks(seconds: number): void {
  for (let n = 0; n < 7; n++) {
    const age = calm.matches ? 0.55 : (seconds * 0.7 + n * 0.31) % 1.4, x = 50 + ((n * 137) % 300), y = 60 + ((n * 211) % 460);
    if (age > 1) continue;
    pen.globalAlpha = 1 - age ** 3;
    for (let k = 0; k < 48; k++) { const a = (k * Math.PI) / 8 + (k >> 4) * 0.2, r = (1 + (k >> 4)) * 38 * Math.sqrt(age); dot(x + Math.cos(a) * r, y + Math.sin(a) * r + 30 * age ** 2, 4 - 2 * age, COLOURS[(n + (k % 2)) % 5]!); }
    pen.globalAlpha = 1;
  }
}
function heart(x: number, y: number, full: boolean): void {
  pen.fillStyle = full ? "#ff5a66" : "#4a35ab"; pen.beginPath(); pen.moveTo(x, y + 9);
  pen.bezierCurveTo(x - 17, y - 3, x - 8, y - 14, x, y - 5); pen.bezierCurveTo(x + 8, y - 14, x + 17, y - 3, x, y + 9); pen.fill();
}

function draw(now: number): void {
  const wide = Math.round(canvas.clientWidth * Math.min(3, devicePixelRatio || 1));
  if (wide > 0 && canvas.width !== wide) { canvas.width = wide; canvas.height = wide * 1.5; }
  pen.setTransform(canvas.width / COURT.w, 0, 0, canvas.width / COURT.w, 0, 0);
  bar(-9, -9, COURT.w + 18, COURT.h + 18, "#2b1a78");
  pen.fillStyle = "#37238f"; for (let y = 0; y < COURT.h; y += 120) pen.fillRect(0, y, COURT.w, 60);
  if (playing) { pen.fillStyle = "#6a55cf"; pen.textAlign = "center"; pen.font = "700 84px ui-rounded, 'Trebuchet MS', sans-serif"; pen.fillText(String(score(game)), COURT.w / 2, 320); }
  if (playing) for (const n of [0, 1, 2]) heart(COURT.w / 2 + (n - 1) * 32, 352, n < game.lives);
  for (const [x, y] of obstaclesAt(game.t)) bar(x, y, OBSTACLE.w, OBSTACLE.h, "#ff8a3d");
  bar(game.computer - BUMPER.w / 2, COMPUTER_Y, BUMPER.w, BUMPER.h, "#8ee3ff");
  bar(game.player - BUMPER.w / 2, PLAYER_Y, BUMPER.w, BUMPER.h, "#ff5a66");
  for (const b of game.balls) face(b);
  if (game.over === "won") fireworks((now - ended) / 1000);
}

function frame(now: number): void {
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  // Out of sight, everything stands still.
  if (playing && !document.hidden) { keys(dt); play(game, dt); if (game.over !== "") end(); }
  draw(now);
  requestAnimationFrame(frame);
}
requestAnimationFrame((now) => { last = now; frame(now); });
// For the browser tests: the game being played.
Object.assign(window, { pong: () => game });
