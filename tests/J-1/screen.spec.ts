import { expect, test, type Page } from "@playwright/test";
import { COURT, OBSTACLE, obstaclesAt } from "../../src/engine.ts";
type Win = { pong: () => { t: number; player: number; lives: number; balls: { y: number }[]; over: string } };
const look = (page: Page) => page.evaluate(() => { const g = (window as unknown as Win).pong(); return { t: g.t, player: g.player, over: g.over, y: g.balls[0]?.y }; });
const see = (page: Page, hidden: boolean) => page.evaluate((h) => { Object.defineProperty(document, "hidden", { value: h, configurable: true }); document.dispatchEvent(new Event("visibilitychange")); }, hidden);
const picture = (page: Page) => page.evaluate(() => (document.getElementById("court") as HTMLCanvasElement).toDataURL());
/** Sets the game as given and waits until it is drawn. */
const put = (page: Page, now: { t?: number; lives?: number; balls?: [] }) => page.evaluate(async (v) => { Object.assign((window as unknown as Win).pong(), v); for (const _ of [1, 2]) await new Promise(requestAnimationFrame); }, now);
const begin = async (page: Page) => { await page.goto("/"); await page.getByRole("button", { name: "Play" }).click(); await expect.poll(async () => (await look(page)).t).toBeGreaterThan(0.05); };

test("[J-1#8] The whole court shows on every screen, and turning the phone does not disturb the game", async ({ page }) => {
  await begin(page);
  for (const [width, height] of [[320, 568], [360, 800], [800, 360], [1440, 900]] as const) {
    const before = await look(page);
    await page.setViewportSize({ width, height });
    const box = (await page.locator("#court").boundingBox())!;
    expect(box.x).toBeGreaterThanOrEqual(-0.5);
    expect(box.y).toBeGreaterThanOrEqual(-0.5);
    expect(box.x + box.width).toBeLessThanOrEqual(width + 0.5);
    expect(box.y + box.height).toBeLessThanOrEqual(height + 0.5);
    expect(box.height / box.width).toBeCloseTo(1.5, 1);
    expect(Math.max(box.width / width, box.height / height)).toBeGreaterThan(0.98);
    const after = await look(page);
    expect(after.player).toBe(before.player);
    expect(after.t).toBeGreaterThanOrEqual(before.t);
  }
  // What is in the court shows: each obstacle, and each life lost. The game stands still, with no ball in the way.
  await see(page, true);
  const places = obstaclesAt(95).map(([x, y]) => [(x + OBSTACLE.w / 2) / COURT.w, (y + OBSTACLE.h / 2) / COURT.h] as const);
  const colours = () => page.evaluate((at) => { const c = document.getElementById("court") as HTMLCanvasElement; return at.map(([x, y]) => [...c.getContext("2d")!.getImageData(Math.round(x * c.width), Math.round(y * c.height), 1, 1).data].join()); }, places);
  await put(page, { t: 5, balls: [] });
  const bare = await colours();
  await put(page, { t: 95 });
  const full = await colours();
  expect(places).toHaveLength(3);
  for (const i of places.keys()) expect(full[i], `obstacle ${i + 1} shows`).not.toBe(bare[i]);
  const hearts = new Set<string>();
  for (const lives of [3, 2, 1]) { await put(page, { lives }); hearts.add(await picture(page)); }
  expect(hearts.size, "each life lost shows").toBe(3);
});

test("[J-1#9] A finger moves the bumper as far as it moves, and a held key moves it at one steady speed", async ({ page }) => {
  await begin(page);
  const wide = (await page.locator("#court").boundingBox())!.width, from = (await look(page)).player;
  const view = page.viewportSize()!;
  await page.mouse.move(view.width / 2, view.height / 2);
  await page.mouse.down();
  await page.mouse.move(view.width / 2 + wide / 5, view.height / 2, { steps: 4 });
  await page.mouse.up();
  expect((await look(page)).player - from).toBeCloseTo(80, 0);
  // A real finger too: the page must not take its movement for scrolling.
  const touch = await page.context().newCDPSession(page), start = (await look(page)).player, x = view.width / 2, y = view.height / 2;
  const finger = (type: "touchStart" | "touchMove" | "touchEnd", at?: number) => touch.send("Input.dispatchTouchEvent", { type, touchPoints: at === undefined ? [] : [{ x: at, y }] });
  await finger("touchStart", x);
  for (let i = 1; i <= 10; i++) await finger("touchMove", x - (wide / 5) * (i / 10));
  await finger("touchEnd");
  expect((await look(page)).player - start).toBeCloseTo(-80, 0);
  // Measured by the game's own clock, so a slow computer does not matter. The key repeats of a real keyboard change nothing.
  const pace = (repeats: boolean) => page.evaluate(async (again) => {
    const game = (window as unknown as Win).pong(), key = (type: string, code: string, repeat = false) => dispatchEvent(new KeyboardEvent(type, { code, repeat, cancelable: true }));
    const until = async (done: () => boolean) => { while (!done()) await new Promise(requestAnimationFrame); };
    key("keydown", "ArrowLeft"); await until(() => game.player <= 40); key("keyup", "ArrowLeft");
    key("keydown", "ArrowRight"); await until(() => game.player > 60);
    const t = game.t, x = game.player;
    await until(() => { if (again) key("keydown", "ArrowRight", true); return game.player > 250; });
    key("keyup", "ArrowRight");
    const speed = (game.player - x) / (game.t - t), stop = game.player;
    await until(() => game.t > t + 0.6);
    return { speed, drift: game.player - stop };
  }, repeats);
  for (const repeats of [false, true]) {
    const { speed, drift } = await pace(repeats);
    expect(speed).toBeGreaterThan(500);
    expect(speed).toBeLessThan(570);
    expect(drift).toBe(0);
  }
});

test("[J-1#10] Out of sight the game stands still, and it goes on from there", async ({ page }) => {
  await begin(page);
  await see(page, true);
  const before = await look(page);
  await page.waitForTimeout(700);
  expect(await look(page)).toEqual(before);
  await see(page, false);
  await expect.poll(async () => (await look(page)).t).toBeGreaterThan(before.t);
  expect((await look(page)).t).toBeLessThan(before.t + 0.6);
});

test("[J-1#11] Winning shows fireworks", async ({ page }, info) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await begin(page);
  await page.evaluate(() => { (window as unknown as Win).pong().t = 95; });
  await page.waitForTimeout(300);
  await page.screenshot({ path: info.outputPath("play.png") });
  await page.evaluate(() => { (window as unknown as Win).pong().t = 119.95; });
  await expect(page.getByRole("heading", { name: "You win!" })).toBeVisible();
  await page.waitForTimeout(500);
  await page.screenshot({ path: info.outputPath("win.png") });
  // The game is over, so only fireworks can still change the court.
  const one = await picture(page);
  await page.waitForTimeout(200);
  expect(await picture(page)).not.toBe(one);
  await expect(page.getByRole("status")).toContainText("120");
  // Losing shows none, and the seconds that game lasted.
  await page.getByRole("status").getByRole("button").click();
  await expect.poll(async () => (await look(page)).over).toBe("");
  await put(page, { t: 42.5, lives: 0 });
  await expect.poll(async () => (await look(page)).over).toBe("lost");
  await expect(page.getByRole("status")).toContainText("42");
  await page.waitForTimeout(500);
  const lost = await picture(page);
  await page.waitForTimeout(200);
  expect(await picture(page)).toBe(lost);
  expect(errors).toEqual([]);
});
