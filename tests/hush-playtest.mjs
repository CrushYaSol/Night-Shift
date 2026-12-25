import { chromium } from "playwright";

const url = process.env.GAME_URL || "https://crushyasol.github.io/night-shift/";
const browser = await chromium.launch({ headless: true, args: ["--no-sandbox"] });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
const errors = [];
page.on("pageerror", error => errors.push(error.message));

await page.addInitScript(() => {
  localStorage.setItem("nightShift3D_progress_v1", JSON.stringify({
    night:5, completedNights:[1,2,3,4,5], discovered:Array.from({length:16},(_,i)=>i),
    deathLessons:[], rareSightings:3, customNightLevels:{hush:20,eyes:0,sleeper:0,moth:0,tallow:0,wicker:0,usher:0,attendant:0},
    customNightWins:0, customNightBest:0
  }));
});

try {
  await page.goto(url, { waitUntil: "domcontentloaded", timeout: 60000 });
  await page.waitForFunction(() => window.AFRAME && document.querySelector("#world")?.hasLoaded, null, { timeout: 30000 });
  await page.locator("#customNightCard").click();
  await page.waitForSelector("#customNightPanel:not([hidden])", { timeout: 5000 });
  await page.locator("#startCustomNight").click();
  await page.waitForSelector("#officeUI:not([hidden])", { timeout: 15000 });
  await page.waitForFunction(() => document.body.dataset.gameState === "playing", null, { timeout: 15000 });
  await page.waitForTimeout(450);

  // Seal both entrances before the animatronic starts its walk down a hall.
  await page.locator('[data-action="door-left"]').dispatchEvent("click", { bubbles: true });
  await page.locator('[data-action="door-right"]').dispatchEvent("click", { bubbles: true });
  await page.waitForTimeout(300);
  await page.keyboard.press("w");
  await page.waitForSelector("#cameraPanel:not([hidden])", { timeout: 8000 });

  let found = null;
  const deadline = Date.now() + 42000;
  while (Date.now() < deadline && !found) {
    await page.locator('[data-camera="west"]').click();
    await page.waitForTimeout(180);
    if (await page.locator("#feedAnimatronic").evaluate(el => el.classList.contains("entity-hush"))) { found = "west"; break; }
    await page.locator('[data-camera="east"]').click();
    await page.waitForTimeout(180);
    if (await page.locator("#feedAnimatronic").evaluate(el => el.classList.contains("entity-hush"))) { found = "east"; break; }
  }
  if (!found) throw new Error("Hush never appeared in either hall camera within its scheduled arrival window");
  const arrival = await page.evaluate(() => ({
    camera: document.querySelector("#cameraName")?.textContent,
    silhouette: document.querySelector("#feedAnimatronic")?.className,
    leftClosed: document.querySelector("#westShutterAssembly")?.object3D.position.y < .08,
    rightClosed: document.querySelector("#eastShutterAssembly")?.object3D.position.y < .08
  }));
  if (!arrival.leftClosed || !arrival.rightClosed) throw new Error("The test did not keep both shutters sealed while Hush approached: " + JSON.stringify(arrival));
  await page.screenshot({ path: "night-shift-hush-hall-approach.png", animations: "disabled" });

  await page.waitForFunction(() => !document.querySelector("#feedAnimatronic")?.classList.contains("entity-hush"), null, { timeout: 6500 });
  const retreat = await page.evaluate(() => ({
    hushCleared: !document.querySelector("#feedAnimatronic")?.classList.contains("entity-hush"),
    endScreen: !document.querySelector("#endScreen")?.hidden,
    leftY: document.querySelector("#westShutterAssembly")?.object3D.position.y,
    rightY: document.querySelector("#eastShutterAssembly")?.object3D.position.y
  }));
  if (!retreat.hushCleared || retreat.endScreen) throw new Error("Hush did not retreat safely from the sealed entrance: " + JSON.stringify(retreat));
  if (errors.length) throw new Error("Browser errors: " + errors.join(" | "));
  await page.screenshot({ path: "night-shift-hush-repelled.png", animations: "disabled" });
  console.log("Hush hall approach and shutter defense passed", { found, arrival, retreat });
} catch (error) {
  await page.evaluate(({message,errors}) => {
    const panel=document.createElement("pre");
    panel.textContent="HUSH PLAYTEST FAILURE\n"+message+"\n"+errors.join("\n");
    Object.assign(panel.style,{position:"fixed",zIndex:"999999",left:"12px",right:"12px",bottom:"12px",maxHeight:"35vh",overflow:"auto",padding:"12px",background:"#180d0d",color:"#fff",border:"2px solid #e56b5e",font:"12px monospace",whiteSpace:"pre-wrap"});
    document.body.append(panel);
  }, {message:String(error),errors});
  await page.screenshot({ path: "night-shift-hush-failure.png", timeout: 5000, animations: "disabled" }).catch(() => {});
  throw error;
} finally {
  await browser.close();
}
