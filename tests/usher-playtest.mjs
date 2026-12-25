import { chromium } from "playwright";

const url = process.env.GAME_URL || "https://crushyasol.github.io/night-shift/";
const browser = await chromium.launch({ headless: true, args: ["--no-sandbox"] });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
const errors = [];
page.on("pageerror", error => errors.push(error.message));

await page.addInitScript(() => {
  localStorage.setItem("nightShift3D_progress_v1", JSON.stringify({
    night:5, completedNights:[1,2,3,4,5], discovered:Array.from({length:16},(_,i)=>i),
    deathLessons:[], rareSightings:3, customNightLevels:{hush:0,eyes:0,sleeper:0,moth:0,tallow:0,wicker:0,usher:20,attendant:0},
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
  await page.keyboard.press("w");
  await page.waitForSelector("#cameraPanel:not([hidden])", { timeout: 8000 });

  const channels = ["stage","dining","west","east","storage","kitchen","arcade","backstage","loading"];
  let found = null;
  const deadline = Date.now() + 62000;
  while (Date.now() < deadline && !found) {
    for (const channel of channels) {
      await page.locator('[data-camera="' + channel + '"]').click();
      await page.waitForTimeout(120);
      if (await page.locator("#feedAnimatronic").evaluate(el => el.classList.contains("entity-usher"))) {
        found = channel;
        break;
      }
    }
  }
  if (!found) throw new Error("The Usher did not appear on a CCTV channel within its scheduled arrival window");
  const arrival = await page.evaluate(() => ({
    camera:document.querySelector("#cameraName")?.textContent,
    silhouette:document.querySelector("#feedAnimatronic")?.className
  }));
  if (!arrival.silhouette.includes("entity-usher")) throw new Error("The Usher was not visibly identified on the selected camera: " + JSON.stringify(arrival));
  await page.screenshot({ path: "night-shift-usher-found.png", animations: "disabled" });

  await page.waitForTimeout(2200);
  await page.locator('[data-camera="' + found + '"]').click();
  await page.waitForFunction(() => !document.querySelector("#feedAnimatronic")?.classList.contains("entity-usher"), null, { timeout: 2500 });
  const tracked = await page.evaluate(() => ({
    cleared:!document.querySelector("#feedAnimatronic")?.classList.contains("entity-usher"),
    endScreen:!document.querySelector("#endScreen")?.hidden
  }));
  if (!tracked.cleared || tracked.endScreen) throw new Error("Holding the correct camera did not make the Usher retreat: " + JSON.stringify(tracked));
  if (errors.length) throw new Error("Browser errors: " + errors.join(" | "));
  await page.screenshot({ path: "night-shift-usher-tracked.png", animations: "disabled" });
  console.log("Usher camera identification and tracking passed", { found, arrival, tracked });
} catch (error) {
  await page.evaluate(({message,errors}) => {
    const panel=document.createElement("pre");
    panel.textContent="USHER PLAYTEST FAILURE\n"+message+"\n"+errors.join("\n");
    Object.assign(panel.style,{position:"fixed",zIndex:"999999",left:"12px",right:"12px",bottom:"12px",maxHeight:"35vh",overflow:"auto",padding:"12px",background:"#180d0d",color:"#fff",border:"2px solid #e56b5e",font:"12px monospace",whiteSpace:"pre-wrap"});
    document.body.append(panel);
  }, {message:String(error),errors});
  await page.screenshot({ path: "night-shift-usher-failure.png", timeout: 5000, animations: "disabled" }).catch(() => {});
  throw error;
} finally {
  await browser.close();
}
