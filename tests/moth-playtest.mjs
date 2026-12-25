import { chromium } from "playwright";

const url = process.env.GAME_URL || "https://crushyasol.github.io/night-shift/";
const browser = await chromium.launch({ headless: true, args: ["--no-sandbox"] });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
const errors = [];
page.on("pageerror", error => errors.push(error.message));

await page.addInitScript(() => {
  localStorage.setItem("nightShift3D_progress_v1", JSON.stringify({
    night:5, completedNights:[1,2,3,4,5], discovered:Array.from({length:16},(_,i)=>i),
    deathLessons:[], rareSightings:3, customNightLevels:{hush:0,eyes:0,sleeper:0,moth:20,tallow:0,wicker:0,usher:0,attendant:0},
    customNightWins:0, customNightBest:0
  }));
});

try {
  await page.goto(url, { waitUntil: "domcontentloaded", timeout: 60000 });
  await page.waitForFunction(() => window.AFRAME && document.querySelector("#world")?.hasLoaded, null, { timeout: 30000 });
  await page.locator("#customNightCard").click();
  await page.waitForSelector("#customNightPanel:not([hidden])", { timeout: 5000 });
  const level = await page.locator('[data-custom-level="moth"]').inputValue();
  if (level !== "20") throw new Error("Moth difficulty was not loaded at 20: " + level);
  await page.locator("#startCustomNight").click();
  await page.waitForSelector("#officeUI:not([hidden])", { timeout: 15000 });
  await page.waitForFunction(() => document.body.dataset.gameState === "playing", null, { timeout: 15000 });
  await page.waitForTimeout(450);

  // Hold the player on the ceiling vent with the flashlight ready before the Moth arrives.
  await page.mouse.move(720, 100);
  await page.keyboard.press("f");
  await page.waitForFunction(() => document.querySelector("#viewName")?.textContent.trim() === "CEILING VENT", null, { timeout: 5000 });
  const openVentCue=await page.locator("#ventSealIndicator").evaluate(el=>({visible:el.object3D.visible,state:el.dataset.state,light:document.querySelector("#ventEmergency")?.components?.light?.light?.intensity}));
  if(!openVentCue.visible||openVentCue.state!=="open"||!(openVentCue.light>0))throw new Error("Open vent is missing its amber indicator: "+JSON.stringify(openVentCue));
  const ventTapTarget=await page.locator("#ventInteractionHitbox").evaluate(el=>({visible:el.object3D.visible,action:el.dataset.action}));
  if(!ventTapTarget.visible||ventTapTarget.action!=="vent")throw new Error("Open vent is missing its click/tap target: "+JSON.stringify(ventTapTarget));
  await page.waitForFunction(() => document.querySelector("#mothModel")?.object3D?.visible === true, null, { timeout: 40000 });
  const mothVisible = await page.evaluate(() => ({
    modelVisible: document.querySelector("#mothModel")?.object3D?.visible,
    view: document.querySelector("#viewName")?.textContent,
    flashlight: document.querySelector("#flashIndicator")?.classList.contains("on"),
    battery: document.querySelector("#flashBatteryValue")?.textContent
  }));
  if (!mothVisible.modelVisible || !mothVisible.flashlight || !mothVisible.view.includes("VENT")) throw new Error("Moth did not appear in the illuminated ceiling vent: " + JSON.stringify(mothVisible));
  await page.screenshot({ path: "night-shift-moth-in-vent.png", animations: "disabled" });

  // The seal is a physical aiming interaction; the flashlight is not a prerequisite.
  await page.keyboard.press("f");
  if (await page.locator("#flashIndicator").evaluate(el => el.classList.contains("on"))) throw new Error("Flashlight did not switch off before testing a no-torch vent seal");
  await page.locator("#ventInteractionHitbox").dispatchEvent("click", { bubbles: true });
  await page.waitForFunction(() => document.querySelector("#ventSealIndicator")?.dataset.state === "sealed", null, { timeout: 2500 });
  const sealed = await page.evaluate(() => ({
    mothHidden: document.querySelector("#mothModel")?.object3D?.visible === false,
    latchVisible: document.querySelector("#ventSealIndicator")?.object3D?.visible,
    coverVisible: document.querySelector("#ventCover")?.object3D?.visible,
    endScreen: !document.querySelector("#endScreen")?.hidden
  }));
  if (!sealed.mothHidden || !sealed.latchVisible || !sealed.coverVisible || sealed.endScreen) throw new Error("Vent seal did not visibly repel the Moth: " + JSON.stringify(sealed));
  await page.waitForTimeout(650);
  const fullySealed=await page.locator("#ventCover").evaluate(el=>({visible:el.object3D.visible,y:el.object3D.position.y,rotation:el.object3D.rotation.x}));
  const sealedCue=await page.locator("#ventSealIndicator").evaluate(el=>({state:el.dataset.state,light:document.querySelector("#ventEmergency")?.components?.light?.light?.intensity}));
  if(!fullySealed.visible||fullySealed.y<3.9||fullySealed.rotation>-.25||sealedCue.state!=="sealed"||!(sealedCue.light>.5))throw new Error("Vent failed to complete its close animation or show the green sealed state: "+JSON.stringify({fullySealed,sealedCue}));
  await page.waitForTimeout(5200);
  const reopened=await page.locator("#ventCover").evaluate(el=>({visible:el.object3D.visible,y:el.object3D.position.y,rotation:el.object3D.rotation.x}));
  const reopenedCue=await page.locator("#ventSealIndicator").evaluate(el=>({visible:el.object3D.visible,state:el.dataset.state,light:document.querySelector("#ventEmergency")?.components?.light?.light?.intensity}));
  if(reopened.visible||reopenedCue.state!=="open"||!(reopenedCue.light>0))throw new Error("Vent failed to animate open again or restore the amber cue: "+JSON.stringify({reopened,reopenedCue}));
  if (errors.length) throw new Error("Browser errors: " + errors.join(" | "));
  await page.screenshot({ path: "night-shift-moth-sealed.png", animations: "disabled" });
  console.log("Moth vent appearance and seal response passed", { mothVisible, sealed });
} catch (error) {
  await page.evaluate(({message,errors}) => {
    const panel=document.createElement("pre");
    panel.textContent="MOTH PLAYTEST FAILURE\n"+message+"\n"+errors.join("\n");
    Object.assign(panel.style,{position:"fixed",zIndex:"999999",left:"12px",right:"12px",bottom:"12px",maxHeight:"35vh",overflow:"auto",padding:"12px",background:"#180d0d",color:"#fff",border:"2px solid #e56b5e",font:"12px monospace",whiteSpace:"pre-wrap"});
    document.body.append(panel);
  }, {message:String(error),errors});
  await page.screenshot({ path: "night-shift-moth-failure.png", timeout: 5000, animations: "disabled" }).catch(() => {});
  throw error;
} finally {
  await browser.close();
}
