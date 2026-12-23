import { chromium } from "playwright";

const url = process.env.GAME_URL || "https://crushyasol.github.io/night-shift/";
const browser = await chromium.launch({ headless: true, args: ["--use-gl=angle", "--use-angle=swiftshader"] });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
const failures = [];
page.on("pageerror", error => failures.push("pageerror: " + error.message));
page.on("console", message => {
  if (message.type() === "error") failures.push("console: " + message.text());
});

try {
  await page.addInitScript(() => { Math.random = () => 0.5; });
  const response = await page.goto(url, { waitUntil: "domcontentloaded", timeout: 60000 });
  if (!response?.ok()) throw new Error(`Game returned HTTP ${response?.status()}`);
  await page.waitForSelector("#clockIn", { state: "visible", timeout: 30000 });
  await page.waitForFunction(() => window.AFRAME && document.querySelector("#world")?.hasLoaded, null, { timeout: 30000 });

  // Tutorial must be completable using its own controls.
  await page.locator("#practice").click();
  await page.waitForSelector("#tutorialCard:not([hidden])", { timeout: 15000 });
  for (let step = 0; step < 7; step++) {
    const previous = await page.locator("#tutorialStep").textContent();
    await page.locator("#skipTutorialStep").click({ timeout: 20000 });
    await page.waitForFunction(({ previous }) => {
      const card = document.querySelector("#tutorialCard");
      return card?.hidden || document.querySelector("#tutorialStep")?.textContent !== previous;
    }, { previous }, { timeout: 20000 });
    console.log("tutorial step after skip", step + 1, await page.locator("#tutorialStep").textContent().catch(() => "hidden"), "card hidden:", await page.locator("#tutorialCard").evaluate(el => el.hidden));
  }
  await page.screenshot({ path: "night-shift-tutorial-state.png", timeout: 60000, animations: "disabled" }).catch(error => console.log("tutorial screenshot failed", error.message));
  console.log("tutorial completion state", await page.evaluate(() => ({ tutorial: document.querySelector("#tutorialCard")?.hidden, end: document.querySelector("#endScreen")?.hidden, endTitle: document.querySelector("#endTitle")?.textContent, bodyText: document.body.innerText.slice(-1200) })));
  await page.waitForSelector("#endScreen:not([hidden])", { timeout: 10000 });
  await page.locator("#endContinue").click();
  await page.waitForSelector("#shiftTitleCard", { timeout: 10000 });
  await page.waitForTimeout(2200);
  await page.waitForFunction(() => {
    const el = document.querySelector("#officeUI");
    return el && !el.hidden && document.querySelector("#tutorialCard")?.hidden;
  }, null, { timeout: 10000 });

  // Exercise every core office control and all nine camera channels.
  await page.keyboard.press("a");
  await page.keyboard.press("d");
  await page.keyboard.press("f");
  await page.keyboard.press("f");
  await page.keyboard.press("w");
  await page.waitForSelector("#cameraPanel:not([hidden])", { timeout: 10000 });
  for (let channel = 1; channel <= 9; channel++) {
    await page.keyboard.press(String(channel));
    await page.waitForTimeout(120);
  }
  await page.keyboard.press("w");
  await page.waitForTimeout(800);
  await page.keyboard.down("s");
  await page.waitForTimeout(350);
  await page.keyboard.up("s");
  await page.waitForTimeout(700);

  // Let the first-night AI event window begin; ensure the scene remains responsive.
  await page.waitForTimeout(78000);
  await page.screenshot({ path: "night-shift-browser-test.png", fullPage: true });
  const result = await page.evaluate(() => ({
    title: document.title,
    officeVisible: !document.querySelector("#officeUI").hidden,
    endScreenVisible: !document.querySelector("#endScreen").hidden,
    tutorialVisible: !document.querySelector("#tutorialCard").hidden,
    cameraName: document.querySelector("#cameraName")?.textContent,
    sceneLoaded: !!document.querySelector("#world")?.hasLoaded,
    canvasCount: document.querySelectorAll("canvas").length
  }));
  if (!result.sceneLoaded || !result.canvasCount) throw new Error("3D scene/canvas did not initialize");
  if (result.tutorialVisible) throw new Error("Tutorial remained visible after completing it");
  if (result.endScreenVisible) throw new Error("The first-night play session ended unexpectedly");
  if (failures.length) throw new Error(failures.slice(0, 12).join("\n"));
  console.log(JSON.stringify({ status: "passed", url, result, browserErrors: failures }, null, 2));
} catch (error) {
  await page.screenshot({ path: "night-shift-browser-test-failure.png", timeout: 60000, animations: "disabled" }).catch(error => console.log("failure screenshot failed", error.message));
  console.error("NIGHT SHIFT BROWSER TEST FAILED");
  console.error(error);
  console.error(failures.join("\n"));
  process.exitCode = 1;
} finally {
  await browser.close();
}
