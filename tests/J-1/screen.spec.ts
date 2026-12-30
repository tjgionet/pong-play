import { expect, test, type Page } from "@playwright/test";
type Win = { pong: () => { t: number; player: number; balls: { y: number }[]; over: string } };
const look = (page: Page) => page.evaluate(() => { const g = (window as unknown as Win).pong(); return { t: g.t, player: g.player, over: g.over, y: g.balls[0]?.y }; });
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
  const see = (hidden: boolean) => page.evaluate((h) => { Object.defineProperty(document, "hidden", { value: h, configurable: true }); document.dispatchEvent(new Event("visibilitychange")); }, hidden);
  await see(true);
  const before = await look(page);
  await page.waitForTimeout(700);
  expect(await look(page)).toEqual(before);
  await see(false);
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
  const picture = () => page.evaluate(() => (document.getElementById("court") as HTMLCanvasElement).toDataURL());
  const one = await picture();
  await page.waitForTimeout(200);
  expect(await picture()).not.toBe(one);
  expect(errors).toEqual([]);
});
