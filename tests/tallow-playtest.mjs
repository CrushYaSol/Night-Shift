import { chromium } from "playwright";

const url = process.env.GAME_URL || "https://crushyasol.github.io/night-shift/";
const browser = await chromium.launch({ headless: true, args: ["--no-sandbox"] });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
const errors = [];
page.on("pageerror", error => errors.push(error.message));

await page.addInitScript(() => {
  localStorage.setItem("nightShift3D_progress_v1", JSON.stringify({
    night:5, completedNights:[1,2,3,4,5], discovered:Array.from({length:16},(_,i)=>i),
    deathLessons:[], rareSightings:3, customNightLevels:{hush:0,eyes:0,sleeper:0,moth:0,tallow:20,wicker:0,usher:0,attendant:0},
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

  await page.keyboard.press("f");
  await page.waitForTimeout(3000);
  await page.keyboard.press("w");
  await page.waitForFunction(() => {const el=document.querySelector("#cameraPanel");return !!el&&!el.hidden;}, null, { timeout: 8000 });
  await page.locator('[data-camera="west"]').click();
  await page.waitForTimeout(150);
  const warning = await page.evaluate(() => ({
    flashlight:document.querySelector("#flashIndicator")?.classList.contains("on"),
    silhouette:document.querySelector("#feedAnimatronic")?.className,
    camera:document.querySelector("#cameraName")?.textContent
  }));
  if (!warning.flashlight || !warning.silhouette.includes("entity-tallow")) throw new Error("Tallow did not reveal itself after sustained flashlight exposure: " + JSON.stringify(warning));
  await page.screenshot({ path: "night-shift-tallow-warning.png", animations: "disabled" });

  await page.keyboard.press("Escape");
  await page.waitForFunction(() => document.querySelector("#cameraPanel")?.hidden === true, null, { timeout: 5000 });
  await page.keyboard.press("f");
  await page.waitForFunction(() => !document.querySelector("#flashIndicator")?.classList.contains("on"), null, { timeout: 3000 });
  await page.waitForTimeout(2300);
  await page.keyboard.press("w");
  await page.waitForFunction(() => {const el=document.querySelector("#cameraPanel");return !!el&&!el.hidden;}, null, { timeout: 5000 });
  await page.locator('[data-camera="west"]').click();
  await page.waitForTimeout(150);
  const recovered = await page.evaluate(() => ({
    flashlight:document.querySelector("#flashIndicator")?.classList.contains("on"),
    silhouette:document.querySelector("#feedAnimatronic")?.className,
    endScreen:!document.querySelector("#endScreen")?.hidden
  }));
  if (recovered.flashlight || recovered.silhouette.includes("entity-tallow") || recovered.endScreen) throw new Error("Tallow did not retreat after the flashlight was switched off: " + JSON.stringify(recovered));
  if (errors.length) throw new Error("Browser errors: " + errors.join(" | "));
  await page.screenshot({ path: "night-shift-tallow-recovered.png", animations: "disabled" });
  console.log("Tallow flashlight exposure and recovery passed", { warning, recovered });
} catch (error) {
  await page.evaluate(({message,errors}) => {
    const panel=document.createElement("pre");
    panel.textContent="TALLOW PLAYTEST FAILURE\n"+message+"\n"+errors.join("\n");
    Object.assign(panel.style,{position:"fixed",zIndex:"999999",left:"12px",right:"12px",bottom:"12px",maxHeight:"35vh",overflow:"auto",padding:"12px",background:"#180d0d",color:"#fff",border:"2px solid #e56b5e",font:"12px monospace",whiteSpace:"pre-wrap"});
    document.body.append(panel);
  }, {message:String(error),errors});
  await page.screenshot({ path: "night-shift-tallow-failure.png", timeout: 5000, animations: "disabled" }).catch(() => {});
  throw error;
} finally {
  await browser.close();
}
