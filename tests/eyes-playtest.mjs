import { chromium } from "playwright";

const url = process.env.GAME_URL || "https://crushyasol.github.io/night-shift/";
const browser = await chromium.launch({ headless: true, args: ["--no-sandbox"] });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
const errors = [];
page.on("pageerror", error => errors.push(error.message));

await page.addInitScript(() => {
  window.__nightShiftAudioAudit = [];
  window.__nightShiftAudioStops = [];
  for (const proto of [window.AudioBufferSourceNode?.prototype, window.OscillatorNode?.prototype]) {
    if (!proto?.start || proto.__nightShiftAuditPatched) continue;
    const originalStart = proto.start;
    Object.defineProperty(proto, "__nightShiftAuditPatched", { value: true });
    proto.start = function (...args) {
      window.__nightShiftAudioAudit.push({ type:this.constructor.name, loop:this.loop===true, at:performance.now() });
      return originalStart.apply(this, args);
    };
    if (proto.stop && !proto.__nightShiftStopAuditPatched) {
      const originalStop = proto.stop;
      Object.defineProperty(proto, "__nightShiftStopAuditPatched", { value:true });
      proto.stop = function (...args) {
        window.__nightShiftAudioStops.push({ type:this.constructor.name, at:performance.now() });
        return originalStop.apply(this, args);
      };
    }
  }
});

try {
  await page.goto(url, { waitUntil: "domcontentloaded", timeout: 60000 });
  await page.waitForFunction(() => window.AFRAME && document.querySelector("#world")?.hasLoaded, null, { timeout: 30000 });
  await page.locator("#clockIn").click();
  await page.waitForSelector("#officeUI:not([hidden])", { timeout: 15000 });
  await page.waitForFunction(() => document.body.dataset.gameState === "playing", null, { timeout: 15000 });
  await page.waitForTimeout(450);

  // The Eyes must still begin and scan while the CCTV monitor remains raised.
  await page.keyboard.press("w");
  await page.waitForSelector("#cameraPanel:not([hidden])", { timeout: 8000 });
  const loopsBefore = await page.evaluate(() => window.__nightShiftAudioAudit.filter(source => source.loop).length);
  await page.waitForFunction(() => document.querySelector("#eyesOverlay")?.classList.contains("warning"), null, { timeout: 32000 });
  const warningStartedAt = Date.now();
  await page.waitForFunction(() => document.querySelector("#eyesOverlay")?.classList.contains("open"), null, { timeout: 3000 });
  const warningDuration = Date.now() - warningStartedAt;
  if (warningDuration < 1750 || warningDuration > 2350) throw new Error("First-night Eyes warning should last about two seconds: " + warningDuration + "ms");
  const openState = await page.evaluate(() => ({
    monitorOpen: !document.querySelector("#cameraPanel").hidden,
    eyesOpenClass: document.querySelector("#eyesOverlay").classList.contains("open"),
    feedEyesOpenClass: document.querySelector("#feedEyes").classList.contains("open"),
    eyesWarningClass: document.querySelector("#feedEyes").classList.contains("warning"),
    overlayHidden: getComputedStyle(document.querySelector("#eyesOverlay")).display === "none",
    loops: window.__nightShiftAudioAudit.filter(source => source.loop).length,
    recentSources: window.__nightShiftAudioAudit.slice(-12)
  }));
  if (!openState.monitorOpen || !openState.eyesOpenClass || !openState.overlayHidden) throw new Error("The Eyes did not enter their CCTV-open state correctly: " + JSON.stringify(openState));
  if (openState.loops <= loopsBefore) throw new Error("The continuous Eyes scanning loop did not start while CCTV was open: " + JSON.stringify(openState));
  const stopsBeforeClose = await page.evaluate(() => window.__nightShiftAudioStops.length);
  await page.screenshot({ path: "night-shift-eyes-open-on-cctv.png", animations: "disabled" });

  // Let the first open window close naturally and verify that its continuous scan sound stops.
  await page.waitForFunction(() => !document.querySelector("#eyesOverlay")?.classList.contains("open"), null, { timeout: 2500 });
  const stopsAfterClose = await page.evaluate(() => window.__nightShiftAudioStops.length);
  if (stopsAfterClose <= stopsBeforeClose) throw new Error("Eyes scanning audio did not stop when the open-eye window closed: " + JSON.stringify({stopsBeforeClose,stopsAfterClose}));
  if (await page.locator("#cameraPanel").evaluate(el => el.hidden)) throw new Error("CCTV unexpectedly closed when the Eyes window ended naturally");

  // The next warning cycle tests the lethal action rule while the monitor is still raised.
  const loopsBeforeSecondOpen = await page.evaluate(() => window.__nightShiftAudioAudit.filter(source => source.loop).length);
  await page.waitForFunction(() => document.querySelector("#eyesOverlay")?.classList.contains("warning"), null, { timeout: 40000 });
  const secondWarningStartedAt = Date.now();
  await page.waitForFunction(() => document.querySelector("#eyesOverlay")?.classList.contains("open"), null, { timeout: 3000 });
  const secondWarningDuration = Date.now() - secondWarningStartedAt;
  if (secondWarningDuration < 1750 || secondWarningDuration > 2350) throw new Error("Second first-night Eyes warning did not last about two seconds: " + secondWarningDuration + "ms");
  const secondOpenLoops = await page.evaluate(() => window.__nightShiftAudioAudit.filter(source => source.loop).length);
  if (secondOpenLoops <= loopsBeforeSecondOpen) throw new Error("Eyes scanning audio did not restart on the next open cycle");
  await page.screenshot({ path: "night-shift-eyes-second-open-on-cctv.png", animations: "disabled" });

  // Closing the monitor is a deliberate action during the open-eye window and should be lethal.
  await page.keyboard.press("Escape");
  await page.waitForSelector("#endScreen:not([hidden])", { timeout: 7000 });
  const death = await page.evaluate(() => ({
    endTitle: document.querySelector("#endTitle")?.textContent,
    endText: document.querySelector("#endText")?.textContent,
    monitorClosed: document.querySelector("#cameraPanel").hidden,
    progress: JSON.parse(localStorage.getItem("nightShift3D_progress_v1") || "{}")
  }));
  if (!death.endText || !death.monitorClosed) throw new Error("The Eyes did not punish closing CCTV during the open window: " + JSON.stringify(death));
  if (errors.length) throw new Error("Browser errors: " + errors.join(" | "));
  await page.screenshot({ path: "night-shift-eyes-death-audit.png", animations: "disabled" });
  console.log("Eyes CCTV-open scan, natural audio stop, and action-punishment passed", { loopsBefore, warningDuration, openState, stopsBeforeClose, stopsAfterClose, secondWarningDuration, death });
} catch (error) {
  await page.evaluate(({message,errors}) => {
    const panel=document.createElement("pre");
    panel.textContent="EYES PLAYTEST FAILURE\n"+message+"\n"+errors.join("\n");
    Object.assign(panel.style,{position:"fixed",zIndex:"999999",left:"12px",right:"12px",bottom:"12px",maxHeight:"35vh",overflow:"auto",padding:"12px",background:"#180d0d",color:"#fff",border:"2px solid #e56b5e",font:"12px monospace",whiteSpace:"pre-wrap"});
    document.body.append(panel);
  }, {message:String(error),errors});
  await page.screenshot({ path: "night-shift-eyes-failure.png", timeout: 5000, animations: "disabled" }).catch(() => {});
  throw error;
} finally {
  await browser.close();
}
