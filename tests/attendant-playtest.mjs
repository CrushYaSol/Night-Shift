import { chromium } from "playwright";

const url = process.env.GAME_URL || "https://crushyasol.github.io/night-shift/";
const browser = await chromium.launch({ headless: true, args: ["--no-sandbox"] });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
const errors = [];
page.on("pageerror", error => errors.push(error.message));

await page.addInitScript(() => {
  localStorage.setItem("nightShift3D_progress_v1", JSON.stringify({
    night:5, completedNights:[1,2,3,4,5], discovered:Array.from({length:16},(_,i)=>i),
    deathLessons:[], rareSightings:3, customNightLevels:{hush:0,eyes:0,sleeper:0,moth:0,tallow:0,wicker:0,usher:0,attendant:20},
    customNightWins:0, customNightBest:0
  }));
});

try {
  await page.goto(url, { waitUntil: "domcontentloaded", timeout: 60000 });
  await page.waitForFunction(() => window.AFRAME && document.querySelector("#world")?.hasLoaded, null, { timeout: 30000 });
  await page.locator("#customNightCard").click();
  await page.waitForSelector("#customNightPanel:not([hidden])", { timeout: 5000 });
  await page.locator("#startCustomNight").click();

  await page.waitForFunction(() => document.body.dataset.gameState === "playing", null, { timeout: 15000 });
  await page.waitForTimeout(450);
  const initialReserve = await page.locator("#generatorLoadFill").evaluate(el => 100 * parseFloat(getComputedStyle(el).width) / el.parentElement.clientWidth);
  if (initialReserve < 95) throw new Error("Auxiliary reserve should start full: " + initialReserve);
  await page.keyboard.press("w");
  await page.waitForFunction(() => {const el=document.querySelector("#cameraPanel");return !!el&&!el.hidden;}, null, { timeout: 8000 });

  // The Attendant starts in Loading Dock, then advances only after the auxiliary generator runs out.
  const deadline = Date.now() + 105000;
  let channelFound = null;
  const channels = ["loading","backstage","stage","dining","kitchen","arcade","storage","west","east"];
  while (Date.now() < deadline && !channelFound) {
    for (const channel of channels) {
      await page.locator('[data-camera="' + channel + '"]').click();
      await page.waitForTimeout(180);
      if (await page.locator("#feedAnimatronic").evaluate(el => el.classList.contains("entity-attendant"))) {
        channelFound = channel;
        break;
      }
    }
    const offline = (await page.locator("#generatorReadout").textContent()).includes("OFFLINE");
    if (offline && channelFound) break;
  }
  if (!channelFound) throw new Error("The Attendant never appeared on its camera route: generator=" + await page.locator("#generatorReadout").textContent());
  await page.waitForFunction(() => document.querySelector("#generatorReadout")?.textContent.includes("OFFLINE"), null, { timeout: 65000 });
  const depletedReserve = await page.locator("#generatorLoadFill").evaluate(el => 100 * parseFloat(getComputedStyle(el).width) / el.parentElement.clientWidth);
  if (depletedReserve > 5) throw new Error("Auxiliary reserve bar did not empty when the generator went offline: " + depletedReserve);

  // Wait for the Attendant to leave Loading Dock and advance to the next camera room.
  const movementDeadline = Date.now() + 5000;
  let movedTo = null;
  while (Date.now() < movementDeadline && !movedTo) {
    for (const channel of ["backstage","stage","dining","kitchen","arcade","storage","west","east"]) {
      await page.locator('[data-camera="' + channel + '"]').click();
      await page.waitForTimeout(140);
      if (await page.locator("#feedAnimatronic").evaluate(el => el.classList.contains("entity-attendant"))) {
        movedTo = channel;
        break;
      }
    }
  }
  if (!movedTo) throw new Error("The Attendant did not advance after auxiliary power failed");
  await page.screenshot({ path: "night-shift-attendant-advancing.png", animations: "disabled" });

  await page.keyboard.press("Escape");
  await page.waitForFunction(() => document.querySelector("#cameraPanel")?.hidden === true, null, { timeout: 5000 });
  await page.keyboard.down("s");
  await page.waitForTimeout(650);
  await page.locator("#generatorHitbox").dispatchEvent("mousedown", { button: 0, bubbles: true });
  await page.waitForFunction(() => document.querySelector("#generatorCrankStatus")?.textContent.includes("KEEP HOLDING") || document.querySelector("#generatorCrankStatus")?.textContent.includes("KEEP TURNING"), null, { timeout: 3000 });
  await page.waitForTimeout(2800);
  await page.evaluate(() => document.dispatchEvent(new MouseEvent("mouseup", { bubbles: true, button: 0 })));
  await page.keyboard.up("s");
  await page.waitForFunction(() => !document.querySelector("#generatorReadout")?.textContent.includes("OFFLINE"), null, { timeout: 5000 });
  const restoredReserve = await page.locator("#generatorLoadFill").evaluate(el => 100 * parseFloat(getComputedStyle(el).width) / el.parentElement.clientWidth);
  if (restoredReserve < 95) throw new Error("Auxiliary reserve did not refill after generator recovery: " + restoredReserve);
  await page.waitForTimeout(8200);

  await page.keyboard.press("w");
  await page.waitForFunction(() => {const el=document.querySelector("#cameraPanel");return !!el&&!el.hidden;}, null, { timeout: 5000 });
  let stillPresent = false;
  for (const channel of channels) {
    await page.locator('[data-camera="' + channel + '"]').click();
    await page.waitForTimeout(140);
    if (await page.locator("#feedAnimatronic").evaluate(el => el.classList.contains("entity-attendant"))) stillPresent = true;
  }
  if (stillPresent || !await page.locator("#generatorReadout").evaluate(el => el.textContent.includes("AUX RESERVE"))) throw new Error("Restoring the generator did not make the Attendant retreat: " + JSON.stringify({stillPresent,readout:await page.locator("#generatorReadout").textContent()}));
  if (errors.length) throw new Error("Browser errors: " + errors.join(" | "));
  await page.screenshot({ path: "night-shift-attendant-repelled.png", animations: "disabled" });
  console.log("Attendant generator-offline advance and crank recovery passed", { channelFound, movedTo });
} catch (error) {
  await page.evaluate(({message,errors}) => {
    const panel=document.createElement("pre");
    panel.textContent="ATTENDANT PLAYTEST FAILURE\n"+message+"\n"+errors.join("\n");
    Object.assign(panel.style,{position:"fixed",zIndex:"999999",left:"12px",right:"12px",bottom:"12px",maxHeight:"35vh",overflow:"auto",padding:"12px",background:"#180d0d",color:"#fff",border:"2px solid #e56b5e",font:"12px monospace",whiteSpace:"pre-wrap"});
    document.body.append(panel);
  }, {message:String(error),errors});
  await page.screenshot({ path: "night-shift-attendant-failure.png", timeout: 5000, animations: "disabled" }).catch(() => {});
  throw error;
} finally {
  await browser.close();
}
