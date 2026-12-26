import { chromium } from "playwright";

const url = process.env.GAME_URL || "https://crushyasol.github.io/night-shift/";
const browser = await chromium.launch({headless:true,args:["--use-gl=angle","--use-angle=swiftshader"]});
let mobilePage = null;
let phase = "mobile setup";
try {
phase = "mobile portrait and touch controls";
mobilePage = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
const mobileErrors = [];
mobilePage.on("pageerror", error => mobileErrors.push(error.message));
mobilePage.on("console", message => { if (message.type() === "error") mobileErrors.push(message.text()); });
await mobilePage.addInitScript(() => localStorage.setItem("nightShift3D_progress_v1", JSON.stringify({
  night:5,completedNights:[1,2,3,4,5],discovered:Array.from({length:16},(_,i)=>i),
  deathLessons:[],customNightLevels:{hush:1,eyes:0,sleeper:0,moth:0,tallow:0,wicker:0,usher:0,attendant:0},
  customNightWins:0,customNightBest:0
})));
await mobilePage.goto(url, { waitUntil: "domcontentloaded", timeout: 60000 });
await mobilePage.waitForFunction(() => window.AFRAME && document.querySelector("#world")?.hasLoaded, null, { timeout: 30000 });
await mobilePage.waitForSelector("#clockIn:visible", { timeout: 10000 });
await mobilePage.screenshot({ path: "night-shift-mobile-menu-audit.png", animations: "disabled" });
const mobileMenu = await mobilePage.evaluate(() => ({ viewport:[innerWidth,innerHeight], document:[document.documentElement.scrollWidth,document.documentElement.scrollHeight], content:document.querySelector(".main-menu-content")?.getBoundingClientRect().toJSON(), viewportMeta:document.querySelector('meta[name="viewport"]')?.content, orientation:screen.orientation?.type }));
if (!mobileMenu.viewportMeta?.includes("viewport-fit=cover") || /user-scalable=no|maximum-scale=1/i.test(mobileMenu.viewportMeta)) throw new Error("Mobile viewport settings disable normal zoom or safe-area handling: " + JSON.stringify(mobileMenu));
if (mobileMenu.document[0] > mobileMenu.viewport[0] + 2) throw new Error("Portrait menu creates horizontal overflow: " + JSON.stringify(mobileMenu));
await mobilePage.locator("#openSettingsMenu").click();
await mobilePage.waitForSelector("#settingsModal:not([hidden])", { timeout: 5000 });
const mobileSettings = await mobilePage.locator("#settingsModal .modal-card").evaluate(el => {const r=el.getBoundingClientRect();return {x:r.x,y:r.y,width:r.width,height:r.height,viewport:[innerWidth,innerHeight],scroll:el.scrollHeight>el.clientHeight};});
if (mobileSettings.width > mobileSettings.viewport[0] || mobileSettings.height > mobileSettings.viewport[1]) throw new Error("Mobile settings modal exceeds the portrait viewport: " + JSON.stringify(mobileSettings));
await mobilePage.screenshot({ path: "night-shift-mobile-settings-audit.png", animations: "disabled" });
await mobilePage.locator("#settingsModal .modal-done").click();
await mobilePage.waitForFunction(() => document.querySelector("#settingsModal")?.hidden === true, null, { timeout: 8000 });
await mobilePage.locator("#openArchive").click();
await mobilePage.waitForSelector("#modelGalleryPanel:not([hidden])", { timeout: 10000 });
const mobileGallery = await mobilePage.locator("#modelGalleryPanel").evaluate(el => {const r=el.getBoundingClientRect();return {width:r.width,height:r.height,viewport:[innerWidth,innerHeight]};});
if (mobileGallery.width < mobileGallery.viewport[0]*.95 || mobileGallery.height < mobileGallery.viewport[1]*.40 || mobileGallery.height > mobileGallery.viewport[1]*.55) throw new Error("Mobile entity gallery bottom sheet is incorrectly sized: " + JSON.stringify(mobileGallery));
const galleryScroll=await mobilePage.locator("#modelGalleryPanel").evaluate(el=>({overflow:getComputedStyle(el).overflowY,scroll:el.scrollHeight>el.clientHeight,bottom:el.getBoundingClientRect().bottom,viewport:innerHeight}));
if(galleryScroll.overflow!=="auto"&&galleryScroll.overflow!=="scroll")throw new Error("Mobile gallery panel cannot scroll its records: "+JSON.stringify(galleryScroll));
if(galleryScroll.bottom<galleryScroll.viewport*.97)throw new Error("Mobile gallery bottom sheet is floating above the safe area: "+JSON.stringify(galleryScroll));
await mobilePage.screenshot({ path: "night-shift-mobile-gallery-audit.png", animations: "disabled" });
await mobilePage.locator("#closeModelGallery").click();
await mobilePage.waitForSelector("#menu:not([hidden])", { timeout: 5000 });
await mobilePage.setViewportSize({width:844,height:390});
await mobilePage.waitForTimeout(250);
const mobileLandscape = await mobilePage.evaluate(() => ({viewport:[innerWidth,innerHeight],document:[document.documentElement.scrollWidth,document.documentElement.scrollHeight],menu:document.querySelector(".main-menu-content")?.getBoundingClientRect().toJSON()}));
if(mobileLandscape.document[0]>mobileLandscape.viewport[0]+2||mobileLandscape.document[1]>mobileLandscape.viewport[1]+2)throw new Error("Landscape menu overflows the mobile viewport: "+JSON.stringify(mobileLandscape));
await mobilePage.screenshot({path:"night-shift-mobile-landscape-menu-audit.png",animations:"disabled"});
if (await mobilePage.locator("#shiftTitleCard").count()) throw new Error("Mobile entity gallery unexpectedly started a night");
await mobilePage.setViewportSize({width:390,height:844});
await mobilePage.locator("#customNightCard").click();
await mobilePage.waitForSelector("#customNightPanel:not([hidden])", {timeout:8000});
await mobilePage.locator("#startCustomNight").click();
await mobilePage.waitForFunction(() => document.body.dataset.gameState === "playing", null, { timeout: 15000 });
await mobilePage.waitForTimeout(450);
await mobilePage.waitForFunction(() => document.querySelector("#touchControls") && getComputedStyle(document.querySelector("#touchControls")).display !== "none", null, { timeout: 8000 });
const mobileControls = await mobilePage.evaluate(() => ({visible:getComputedStyle(document.querySelector("#touchControls")).display!=="none",buttons:[...document.querySelectorAll("[data-touch-action]")].map(x=>x.dataset.touchAction),viewport:[innerWidth,innerHeight],canvas:!!document.querySelector("#world canvas")}));
if (!mobileControls.visible || mobileControls.buttons.length < 6 || !mobileControls.canvas) throw new Error("Portrait touch controls or scene canvas are missing: " + JSON.stringify(mobileControls));
await mobilePage.screenshot({ path: "night-shift-mobile-office-audit.png", animations: "disabled" });
const tapTouchAction=async action=>{
  const target=mobilePage.locator('[data-touch-action="'+action+'"]');
  const rect=await target.boundingBox();
  const metrics=await target.evaluate(el=>({display:getComputedStyle(el).display,visibility:getComputedStyle(el).visibility,opacity:getComputedStyle(el).opacity,parentDisplay:getComputedStyle(el.parentElement).display,rect:el.getBoundingClientRect().toJSON()}));
  if(!rect)throw new Error("Touch control has no visible hit area: "+action+" "+JSON.stringify(metrics));
  await mobilePage.touchscreen.tap(rect.x+rect.width/2,rect.y+rect.height/2);
};
const touchBounds=await mobilePage.locator("#world canvas").boundingBox();
if(!touchBounds)throw new Error("Mobile scene canvas has no touchable bounds.");
const touchStart={x:touchBounds.x+touchBounds.width*.45,y:touchBounds.y+touchBounds.height*.42};
const touchEnd={x:Math.min(touchBounds.x+touchBounds.width-8,touchStart.x+120),y:touchStart.y};
const touchSession=await mobilePage.context().newCDPSession(mobilePage);
await touchSession.send("Input.dispatchTouchEvent",{type:"touchStart",touchPoints:[{id:71,x:touchStart.x,y:touchStart.y,radiusX:2,radiusY:2,force:1}]});
await touchSession.send("Input.dispatchTouchEvent",{type:"touchMove",touchPoints:[{id:71,x:touchEnd.x,y:touchEnd.y,radiusX:2,radiusY:2,force:1}]});
await touchSession.send("Input.dispatchTouchEvent",{type:"touchEnd",touchPoints:[]});
await touchSession.detach();
await mobilePage.waitForTimeout(500);
const dragYaw = await mobilePage.locator("#playerCamera").evaluate(el => el.object3D.rotation.y * 180 / Math.PI);
if (Math.abs(dragYaw) < 2) throw new Error("Touch drag did not turn the office camera: " + dragYaw);
const postDragControls=await mobilePage.evaluate(()=>{const el=document.querySelector('[data-touch-action="left"]');return {state:document.body.dataset.gameState,body:[...document.body.classList],control:el?.getBoundingClientRect().toJSON(),group:el?.parentElement?.getBoundingClientRect().toJSON(),nav:document.querySelector("#touchControls")?.getBoundingClientRect().toJSON(),styles:el?{display:getComputedStyle(el).display,visibility:getComputedStyle(el).visibility,parentDisplay:getComputedStyle(el.parentElement).display,navDisplay:getComputedStyle(document.querySelector("#touchControls")).display}:null};});
console.log("touch controls after camera drag",postDragControls);
await mobilePage.screenshot({path:"night-shift-mobile-after-drag.png",timeout:15000,animations:"disabled"});
await tapTouchAction("left");
await tapTouchAction("monitor");
await mobilePage.waitForFunction(() => {const el=document.querySelector("#cameraPanel");return !!el&&!el.hidden;}, null, { timeout: 8000 });
await mobilePage.waitForTimeout(450);
const mobileMonitorSnap = await mobilePage.locator("#cameraRig").evaluate(el => el.object3D.position.z);
if (mobileMonitorSnap > -.5) throw new Error("Touch CAM did not move the player toward the monitor: " + mobileMonitorSnap);
const mobileCamera = await mobilePage.locator("#cameraPanel").evaluate(el => { const r=el.getBoundingClientRect(); return {width:r.width,height:r.height,viewport:[innerWidth,innerHeight],display:getComputedStyle(el).display}; });
const mobileMonitorChrome=await mobilePage.locator("#cameraPanel").evaluate(el=>({header:!!el.querySelector(".monitor-header")&&getComputedStyle(el.querySelector(".monitor-header")).display!=="none",map:!!el.querySelector(".camera-map")&&getComputedStyle(el.querySelector(".camera-map")).display!=="none",feed:!!el.querySelector("#cameraFeed")&&getComputedStyle(el.querySelector("#cameraFeed")).display!=="none"}));
if (mobileCamera.width < mobileCamera.viewport[0]*.90 || mobileCamera.height < mobileCamera.viewport[1]*.90 || !mobileMonitorChrome.header || !mobileMonitorChrome.map || !mobileMonitorChrome.feed) throw new Error("Portrait CCTV fullscreen or its surrounding UI is missing: " + JSON.stringify({mobileCamera,mobileMonitorChrome}));
await mobilePage.screenshot({ path: "night-shift-mobile-cctv-audit.png", animations: "disabled" });
await tapTouchAction("flashlight");
await mobilePage.locator('[data-touch-action="monitor"]').click();
await mobilePage.waitForFunction(() => document.querySelector("#cameraPanel")?.hidden === true, null, { timeout: 8000 });
await mobilePage.locator('[data-touch-action="flashlight"]').click();
await mobilePage.waitForFunction(() => document.querySelector("#flashIndicator")?.classList.contains("on"), null, { timeout: 3000 });
await mobilePage.locator('[data-touch-action="flashlight"]').click();
await tapTouchAction("generator");
await mobilePage.waitForTimeout(750);
const mobileGeneratorYaw = await mobilePage.locator("#playerCamera").evaluate(el => el.object3D.rotation.y * 180 / Math.PI);
if (Math.abs(mobileGeneratorYaw) < 145) throw new Error("Portrait BACK control did not turn toward the generator: " + mobileGeneratorYaw);
await mobilePage.locator('[data-touch-action="generator"]').click();
await mobilePage.waitForTimeout(800);
const mobileReturnYaw = await mobilePage.locator("#playerCamera").evaluate(el => el.object3D.rotation.y * 180 / Math.PI);
if (Math.abs(mobileReturnYaw) > 18) throw new Error("Portrait BACK control did not return to the desk: " + mobileReturnYaw);
if (mobileErrors.length) throw new Error("Mobile browser errors: " + mobileErrors.slice(0,8).join(" | "));
console.log("mobile interaction audit", {mobileMenu,mobileControls,dragYaw,mobileCamera,mobileGeneratorYaw,mobileReturnYaw});
await mobilePage.close();

  console.log("Standalone mobile portrait/landscape and touch-drag audit passed.");
} catch (error) {
  console.error("MOBILE PLAYTEST FAILED · "+phase,error);
  if(mobilePage)await mobilePage.screenshot({path:"night-shift-mobile-failure.png",timeout:15000,animations:"disabled"}).catch(()=>{});
  process.exitCode=1;
} finally {
  await browser.close();
}
