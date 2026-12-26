import { chromium } from "playwright";

const url = process.env.GAME_URL || "https://crushyasol.github.io/night-shift/";
const browser = await chromium.launch({ headless: true, args: ["--no-sandbox"] });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
const errors = [];
page.on("pageerror", error => errors.push(error.message));

await page.addInitScript(() => {
  localStorage.setItem("nightShift3D_progress_v1", JSON.stringify({
    night: 5,
    discovered: Array.from({ length: 16 }, (_, i) => i),
    deathLessons: [],
    completedNights: [1, 2, 3, 4, 5],
    rareSightings: 3,
    armedEgg: false,
    fanClicks: 0,
    clockClicks: 0,
    phoneAnswered: false,
    intercomClicks: 0,
    radioClicks: 0,
    deskRepels: 0,
    customNightLevels: { hush: 0, eyes: 0, sleeper: 20, moth: 0, tallow: 0, wicker: 0, usher: 0, attendant: 0 },
    customNightWins: 0,
    customNightBest: 0
  }));
  localStorage.setItem("nightShift3D_settings_v1", JSON.stringify({
    language: "en", clock: "digital", performanceMode: "performance",
    sensitivity: 55, volume: 0, ambient: 0, environment: 0,
    hints: false, reduceMotion: true, accessibility: false
  }));
});

try {
  await page.goto(url, { waitUntil: "domcontentloaded", timeout: 60000 });
  await page.waitForFunction(() => window.AFRAME && document.querySelector("#world")?.hasLoaded, null, { timeout: 30000 });
  await page.waitForSelector("#customNightCard:visible", { timeout: 10000 });
  await page.locator("#customNightCard").click();
  await page.waitForSelector("#customNightPanel:not([hidden])", { timeout: 5000 });

  const levels = await page.locator("#customNightRoster [data-custom-level]").evaluateAll(nodes => Object.fromEntries(nodes.map(node => [node.dataset.customLevel, Number(node.value)])));
  if (levels.sleeper !== 20 || levels.eyes !== 0 || levels.hush !== 0) throw new Error("Cupcake-only custom roster was not loaded: " + JSON.stringify(levels));
  if (await page.locator("#customNightRoster [data-custom-level]").count() !== 8) throw new Error("Custom Night roster should contain all eight catalogued animatronics");

  await page.screenshot({ path: "night-shift-custom-night-roster.png", animations: "disabled" });
  await page.locator("#startCustomNight").click();

  await page.waitForFunction(() => document.body.dataset.gameState === "playing", null, { timeout: 15000 });
  await page.waitForTimeout(450);

  // With only the cupcake enabled, sustained CCTV use advances its three-stage wake sequence.
  await page.keyboard.press("w");
  await page.waitForFunction(() => {const el=document.querySelector("#cameraPanel");return !!el&&!el.hidden;}, null, { timeout: 8000 });
  await page.waitForTimeout(10700);
  await page.keyboard.press("Escape");
  await page.waitForFunction(() => document.querySelector("#cameraPanel")?.hidden === true, null, { timeout: 5000 });
  await page.mouse.move(720, 820);
  await page.waitForFunction(() => {
    const root=document.querySelector("#underDeskCupcake"),camera=document.querySelector("#playerCamera");
    return root?.object3D?.visible===true && camera?.object3D?.rotation?.x < -0.07;
  }, null, {timeout:5000});

  const cupcakeState = await page.evaluate(() => {
    const root = document.querySelector("#underDeskCupcake");
    const hit = document.querySelector("#cupcakeInspectHit");
    let jaw = null;
    root?.object3D?.traverse(node => { if (node.name === "cupcake-lower-jaw") jaw = node.rotation.x; });
    return {
      visible: root?.object3D?.visible,
      hitVisible: hit?.object3D?.visible,
      jaw,
      pitch:document.querySelector("#playerCamera")?.object3D?.rotation?.x,
      hitAction:hit?.dataset?.action,
      hint: document.querySelector("#keyHint")?.textContent,
      view: document.querySelector("#viewName")?.textContent
    };
  });
  if (!cupcakeState.visible || !cupcakeState.hitVisible || Math.abs(cupcakeState.jaw || 0) < .2 || !cupcakeState.hint.includes("CHICA")) {
    throw new Error("Cupcake did not visibly reach its staged wake state: " + JSON.stringify(cupcakeState));
  }
  await page.screenshot({ path: "night-shift-cupcake-awake.png", animations: "disabled" });

  const jawBefore = Math.abs(cupcakeState.jaw);
  await page.locator("#cupcakeInspectHit").dispatchEvent("click", { bubbles: true });
  await page.waitForTimeout(140);
  const jawAfterOne = await page.locator("#underDeskCupcake").evaluate(el => { let value=0;el.object3D.traverse(node=>{if(node.name==="cupcake-lower-jaw")value=node.rotation.x;});return Math.abs(value); });
  if (!(jawAfterOne < jawBefore)) throw new Error("First cupcake press did not close the jaw by one stage: " + JSON.stringify({jawBefore,jawAfterOne}));

  await page.locator("#cupcakeInspectHit").dispatchEvent("click", { bubbles: true });
  await page.waitForTimeout(140);
  const jawAfterTwo = await page.locator("#underDeskCupcake").evaluate(el => { let value=0;el.object3D.traverse(node=>{if(node.name==="cupcake-lower-jaw")value=node.rotation.x;});return Math.abs(value); });
  if (!(jawAfterTwo < jawAfterOne)) throw new Error("Second cupcake press did not reverse the next stage: " + JSON.stringify({jawAfterOne,jawAfterTwo}));

  await page.locator("#cupcakeInspectHit").dispatchEvent("click", { bubbles: true });
  await page.waitForTimeout(180);
  const cupcakeClosed = await page.evaluate(() => ({
    visible: document.querySelector("#underDeskCupcake")?.object3D?.visible,
    hint: document.querySelector("#keyHint")?.textContent,
    end: !document.querySelector("#endScreen")?.hidden
  }));
  if (cupcakeClosed.visible || cupcakeClosed.hint.includes("CHICA") || cupcakeClosed.end) throw new Error("Cupcake did not fully close safely: " + JSON.stringify(cupcakeClosed));
  if (errors.length) throw new Error("Browser errors: " + errors.join(" | "));
  await page.screenshot({ path: "night-shift-cupcake-closed.png", animations: "disabled" });
  console.log("Cupcake staged wake/closure passed", { levels, cupcakeState, jawAfterOne, jawAfterTwo, cupcakeClosed });
} catch (error) {
  await page.evaluate(({message,errors}) => {
    const panel=document.createElement("pre");
    panel.textContent="ANIMATRONIC PLAYTEST FAILURE\n"+message+"\n"+errors.join("\n");
    Object.assign(panel.style,{position:"fixed",zIndex:"999999",left:"12px",right:"12px",bottom:"12px",maxHeight:"35vh",overflow:"auto",padding:"12px",background:"#180d0d",color:"#fff",border:"2px solid #e56b5e",font:"12px monospace",whiteSpace:"pre-wrap"});
    document.body.append(panel);
  }, {message:String(error),errors});
  await page.screenshot({ path: "night-shift-cupcake-failure.png", timeout: 5000, animations: "disabled" }).catch(() => {});
  throw error;
} finally {
  await browser.close();
}
