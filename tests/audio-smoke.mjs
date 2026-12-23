import { chromium } from "playwright";

const url = process.env.GAME_URL || "https://crushyasol.github.io/night-shift/";
const browser = await chromium.launch({ headless: true, args: ["--use-gl=angle", "--use-angle=swiftshader", "--autoplay-policy=no-user-gesture-required"] });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
const errors = [];
page.on("pageerror", error => errors.push(error.message));
page.on("console", message => { if (message.type() === "error") errors.push(message.text()); });
page.on("requestfailed", request => errors.push("request failed: " + request.url() + " " + request.failure()?.errorText));

try {
  await page.addInitScript(() => {
    const Native = window.AudioContext || window.webkitAudioContext;
    window.__nightShiftAudioStats = { contexts: 0, oscillators: 0, gains: 0, buffers: 0 };
    if (!Native) return;
    window.AudioContext = class extends Native {
      constructor(...args) {
        super(...args);
        window.__nightShiftAudioStats.contexts++;
        window.__nightShiftAudioContext = this;
        const oscillator = this.createOscillator.bind(this);
        const gain = this.createGain.bind(this);
        const buffer = this.createBufferSource.bind(this);
        this.createOscillator = (...args) => { window.__nightShiftAudioStats.oscillators++; return oscillator(...args); };
        this.createGain = (...args) => { window.__nightShiftAudioStats.gains++; return gain(...args); };
        this.createBufferSource = (...args) => { window.__nightShiftAudioStats.buffers++; return buffer(...args); };
      }
    };
  });

  const response = await page.goto(url, { waitUntil: "domcontentloaded", timeout: 60000 });
  if (!response?.ok()) throw new Error("Published game returned HTTP " + response?.status());
  await page.waitForSelector("#clockIn", { state: "visible", timeout: 30000 });

  // Verify the three independent mix controls and exercise their live handlers.
  for (const [id, value] of [["volumeSetting", "52"], ["ambientSetting", "31"], ["environmentSetting", "44"]]) {
    const control = page.locator("#" + id);
    if (!(await control.count())) throw new Error("Missing audio control: " + id);
    await control.evaluate((el, next) => { el.value = next; el.dispatchEvent(new Event("input", { bubbles: true })); }, value);
  }
  await page.locator("#openSettingsMenu").click();
  await page.waitForSelector("#settingsModal:not([hidden])", { timeout: 5000 });
  await page.locator('#settingsModal button[data-close="settingsModal"]').last().click();

  // A real click starts the shift and unlocks Web Audio under browser autoplay rules.
  await page.locator("#clockIn").click();
  await page.waitForTimeout(11500);
  const state = await page.evaluate(() => ({
    audioContexts: window.__nightShiftAudioStats.contexts,
    oscillators: window.__nightShiftAudioStats.oscillators,
    gainNodes: window.__nightShiftAudioStats.gains,
    bufferSources: window.__nightShiftAudioStats.buffers,
    audioState: window.__nightShiftAudioContext?.state || "unavailable",
    settings: {
      effects: document.querySelector("#volumeSetting")?.value,
      music: document.querySelector("#ambientSetting")?.value,
      ambience: document.querySelector("#environmentSetting")?.value
    },
    shiftTitle: document.querySelector("#shiftTitleCard")?.textContent || "intro dismissed",
    officeVisible: !document.querySelector("#officeUI")?.hidden
  }));
  if (state.audioContexts !== 1) throw new Error("Expected one Web Audio context: " + JSON.stringify(state));
  if (state.audioState !== "running") throw new Error("Web Audio did not resume after the player's click: " + JSON.stringify(state));
  if (state.oscillators < 4) throw new Error("Adaptive music did not create its original synthesized notes: " + JSON.stringify(state));
  if (state.gainNodes < 4) throw new Error("Audio mix graph was not initialized: " + JSON.stringify(state));
  if (state.settings.effects !== "52" || state.settings.music !== "31" || state.settings.ambience !== "44") throw new Error("Independent volume settings did not retain their values: " + JSON.stringify(state));
  if (!state.officeVisible) throw new Error("The office did not appear after starting the shift");
  if (errors.length) throw new Error(errors.slice(0, 15).join("\n"));
  console.log(JSON.stringify({ status: "passed", url, state, browserErrors: errors }, null, 2));
} catch (error) {
  await page.screenshot({ path: "night-shift-audio-test-failure.png", fullPage: true, timeout: 60000 }).catch(() => {});
  console.error("NIGHT SHIFT AUDIO TEST FAILED");
  console.error(error);
  console.error(errors.join("\n"));
  process.exitCode = 1;
} finally {
  await browser.close();
}
