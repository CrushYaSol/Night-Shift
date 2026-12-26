import { chromium } from "playwright";

const url = process.env.GAME_URL || "https://crushyasol.github.io/night-shift/";
const browser = await chromium.launch({ headless: true, args: ["--use-gl=angle", "--use-angle=swiftshader"] });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
const failures = [];
let phase = "boot";
page.on("requestfailed", request => failures.push("requestfailed: " + request.url() + " · " + request.failure()?.errorText));
page.on("pageerror", error => failures.push("pageerror: " + error.message));
await page.addInitScript(() => {
  localStorage.setItem("nightShift3D_progress_v1", JSON.stringify({
    night:5, completedNights:[1,2,3,4,5], discovered:Array.from({length:16},(_,i)=>i),
    deathLessons:[], rareSightings:3, armedEgg:false, fanClicks:0, clockClicks:0,
    phoneAnswered:false, intercomClicks:0, radioClicks:0, deskRepels:0,
    customNightLevels:{hush:1,eyes:0,sleeper:0,moth:0,tallow:0,wicker:0,usher:0,attendant:0},
    customNightWins:0, customNightBest:0
  }));
});
page.on("console", message => {
  if (message.type() === "error") failures.push("console: " + message.text());
});

try {
  phase = "loading screen";
  const loadingPage=await browser.newPage({viewport:{width:1280,height:800},deviceScaleFactor:1});
  await loadingPage.route("**/coding.js**",async route=>{await new Promise(resolve=>setTimeout(resolve,3200));await route.continue();});
  const loadingNavigation=loadingPage.goto(url,{waitUntil:"commit",timeout:60000});
  await loadingPage.waitForSelector("#loadingScreen:not([hidden])",{timeout:15000});
  const loadingInitial=await loadingPage.locator("#loadingScreen").evaluate(el=>({visible:!el.hidden&&getComputedStyle(el).display!=="none",status:document.querySelector("#loadingStatus")?.textContent}));
  if(!loadingInitial.visible)throw new Error("The loading screen is not visible before the game script starts: "+JSON.stringify(loadingInitial));
  await loadingPage.screenshot({path:"night-shift-loading-audit.png",timeout:15000,animations:"disabled"});
  await loadingPage.waitForTimeout(1700);
  const loadingHeld=await loadingPage.locator("#loadingScreen").evaluate(el=>!el.hidden&&getComputedStyle(el).display!=="none");
  if(!loadingHeld)throw new Error("The loading screen disappeared while the game script was still delayed");
  await loadingNavigation;
  await loadingPage.waitForFunction(()=>document.querySelector("#loadingScreen")?.hidden===true,{},{timeout:30000});
  await loadingPage.close();

  phase = "boot";
  const response = await page.goto(url, { waitUntil: "domcontentloaded", timeout: 60000 });
  if (!response?.ok()) throw new Error(`Game returned HTTP ${response?.status()}`);
  await page.waitForSelector("#clockIn", { state: "visible", timeout: 30000 });
  await page.waitForFunction(() => window.AFRAME && document.querySelector("#world")?.hasLoaded, null, { timeout: 30000 });
  await page.waitForFunction(() => document.querySelector("#loadingScreen")?.hidden === true, null, { timeout: 5000 });
  const cacheAudit = await page.evaluate(() => ({css:new URL(document.querySelector('link[rel="stylesheet"]').href).searchParams.get("v"),js:new URL([...document.scripts].find(s=>s.src.includes("coding.js")).src).searchParams.get("v"),menuArt:getComputedStyle(document.querySelector("#menu")).getPropertyValue("--menu-art")}));
  if(cacheAudit.css!==cacheAudit.js||!cacheAudit.menuArt.includes(cacheAudit.css))throw new Error("Styles, script, and menu artwork cache versions do not match: "+JSON.stringify(cacheAudit));
  const bootLoading = await page.locator("#loadingScreen").evaluate(el => ({ hidden: el.hidden, display: getComputedStyle(el).display }));
  if (!bootLoading.hidden || bootLoading.display !== "none") throw new Error("Loading overlay obscured the main menu at boot: " + JSON.stringify(bootLoading));
  await page.waitForFunction(async () => { const value=getComputedStyle(document.querySelector("#menu"))?.getPropertyValue("--menu-art")||""; const match=value.match(/url\(["\']?(.+?)["\']?\)/); if(!match)return false; const image=new Image(); image.src=new URL(match[1],location.href).href; try{await image.decode();return image.naturalWidth>=600&&image.naturalHeight>=330;}catch(_){return false;} }, null, { timeout: 12000 });

  phase = "main menu";
  await page.screenshot({ path: "night-shift-menu-audit.png", animations: "disabled" });
  const menuLayout = await page.evaluate(async () => {
    const menu=document.querySelector("#menu"),c=document.querySelector(".main-menu-content"),a=document.querySelector(".main-menu-artwork"),r=c.getBoundingClientRect(),link=document.querySelector('link[rel="stylesheet"]');
    let fetchAudit=null;try{const response=await fetch(link.href,{cache:"no-store"}),body=await response.text();fetchAudit={status:response.status,type:response.headers.get("content-type"),bytes:body.length,containsMenuRule:body.includes(".main-menu-screen")};}catch(error){fetchAudit={error:String(error)};}
    let rules=null,ruleError=null;try{rules=link.sheet?.cssRules?.length??null;}catch(error){ruleError=String(error);}
    const contentStyle=getComputedStyle(c),shiftStyle=getComputedStyle(document.querySelector("#clockIn"));
     return {page:location.href,link:link.href,sheet:!!link.sheet,rules,ruleError,fetchAudit,menuDisplay:getComputedStyle(menu).display,contentStyle:{display:contentStyle.display,width:contentStyle.width,position:contentStyle.position,background:contentStyle.backgroundColor,borderTop:contentStyle.borderTopWidth,borderLeft:contentStyle.borderLeftWidth,shadow:contentStyle.boxShadow,backdrop:contentStyle.backdropFilter},shiftStyle:{borderTop:shiftStyle.borderTopWidth,borderLeft:shiftStyle.borderLeftWidth},viewport:[innerWidth,innerHeight],content:[Math.round(r.x),Math.round(r.y),Math.round(r.width),Math.round(r.height)],scroll:c.scrollHeight>c.clientHeight,art:getComputedStyle(a).backgroundImage};
  });
  console.log("menu visual audit", menuLayout);
  if (menuLayout.menuDisplay !== "grid" || menuLayout.contentStyle.width === "1440px" || !menuLayout.art.includes("menu_background.webp") || menuLayout.contentStyle.borderTop!=="0px" || menuLayout.contentStyle.borderLeft!=="0px" || menuLayout.contentStyle.shadow!=="none" || menuLayout.contentStyle.backdrop!=="none" || menuLayout.shiftStyle.borderLeft!=="2px") throw new Error("The cinematic main-menu layout or dining-room artwork is not applied: " + JSON.stringify(menuLayout));
  if (!await page.locator("#clockIn").isVisible() || !await page.locator("#practice").isVisible() || !await page.locator("#openArchive").isVisible()) throw new Error("A primary menu action is missing or hidden");

  phase = "settings";
  await page.locator("#openSettingsMenu").click();
  await page.waitForSelector("#settingsModal:not([hidden])", { timeout: 5000 });
  if (await page.locator("#performanceSetting option").count() !== 3) throw new Error("Performance presets are missing");
  await page.locator("#performanceSetting").selectOption("performance");
  await page.waitForFunction(() => document.body.dataset.performance === "performance");
  const performancePixelRatio=await page.locator("#world").evaluate(el=>el.renderer.getPixelRatio());
  if(performancePixelRatio>.75)throw new Error("Performance mode did not reduce the 3D render pixel ratio: "+performancePixelRatio);
  await page.locator("#performanceSetting").selectOption("balanced");
  await page.waitForFunction(() => document.body.dataset.performance === "balanced");
  const balancedPixelRatio=await page.locator("#world").evaluate(el=>el.renderer.getPixelRatio());
  if(balancedPixelRatio<=performancePixelRatio)throw new Error("Balanced mode did not restore higher 3D render quality: "+JSON.stringify({performancePixelRatio,balancedPixelRatio}));
  await page.locator("#languageSetting").selectOption("es");
  if ((await page.locator("#clockInLabel").textContent()).trim() !== "REGISTRAR ENTRADA") throw new Error("Spanish menu labels did not update");
  await page.locator("#languageSetting").selectOption("en");
  await page.locator("#sensitivitySetting").evaluate(el => {el.value="73";el.dispatchEvent(new Event("input",{bubbles:true}));});
  await page.locator("#volumeSetting").evaluate(el => {el.value="51";el.dispatchEvent(new Event("input",{bubbles:true}));});
  await page.locator("#ambientSetting").evaluate(el => {el.value="32";el.dispatchEvent(new Event("input",{bubbles:true}));});
  await page.locator("#environmentSetting").evaluate(el => {el.value="44";el.dispatchEvent(new Event("input",{bubbles:true}));});
  for (const [id,value] of [["sensitivityOutput","73%"],["volumeOutput","51%"],["ambientOutput","32%"],["environmentOutput","44%"]]) {
    if ((await page.locator("#"+id).textContent()).trim() !== value) throw new Error("Settings slider output did not update: "+id);
  }
  await page.locator("#hintSetting").check();
  await page.locator("#motionSetting").uncheck();
  if (await page.evaluate(() => document.body.classList.contains("reduce-motion"))) throw new Error("Reduce-motion setting did not disable reduced motion");
  await page.locator("#motionSetting").check();
  if (!await page.evaluate(() => document.body.classList.contains("reduce-motion"))) throw new Error("Reduce-motion setting did not restore reduced motion");
  await page.locator("#accessibilitySetting").check();
  if (!await page.evaluate(() => document.body.classList.contains("accessibility-on"))) throw new Error("Accessibility setting did not apply");
  await page.locator("#accessibilitySetting").uncheck();
  await page.locator("#hintSetting").uncheck();
  await page.locator("#sensitivitySetting").evaluate(el => {el.value="55";el.dispatchEvent(new Event("input",{bubbles:true}));});
  await page.locator("#volumeSetting").evaluate(el => {el.value="65";el.dispatchEvent(new Event("input",{bubbles:true}));});
  await page.locator("#ambientSetting").evaluate(el => {el.value="24";el.dispatchEvent(new Event("input",{bubbles:true}));});
  await page.locator("#environmentSetting").evaluate(el => {el.value="38";el.dispatchEvent(new Event("input",{bubbles:true}));});

  await page.screenshot({ path: "night-shift-settings-audit.png", animations: "disabled" });
  await page.locator('#settingsModal .modal-done').click();
  await page.waitForFunction(() => document.querySelector("#settingsModal")?.hidden === true, null, { timeout: 8000 });

  phase = "field manual";
  await page.locator("#openManual").click();
  await page.waitForSelector("#manualModal:not([hidden])", { timeout: 5000 });
  const manualCopy = await page.locator("#manualModal").innerText();
  if (/SPACE\s+VENT/i.test(manualCopy)) throw new Error("Field manual contains the misleading SPACE VENT instruction");
  await page.screenshot({ path: "night-shift-manual-audit.png", animations: "disabled" });
  await page.locator('#manualModal .modal-done').click();
  await page.waitForFunction(() => document.querySelector("#manualModal")?.hidden === true, null, { timeout: 8000 });

  // Opening the entity gallery must not clock the player into a night.
  phase = "entity gallery";
  await page.locator("#openArchive").click();
  await page.waitForSelector("#modelGalleryPanel:not([hidden])", { timeout: 15000 });
  await page.waitForTimeout(1400);
  await page.waitForFunction(() => {const root=document.querySelector("#world")?.object3D?.getObjectByName("night-shift-entity-archive-gallery");const names=["gallery-hush","gallery-moth","gallery-usher","gallery-tallow","gallery-wicker","gallery-chicas-cupcake","gallery-eyes"];return !!root&&names.every(name=>root.children.some(node=>node.name===name&&node.visible));}, null, { timeout: 25000 });
  const galleryLayout = await page.locator("#modelGalleryPanel").evaluate(el => { const r=el.getBoundingClientRect(); return {x:r.x,y:r.y,width:r.width,height:r.height,viewport:[innerWidth,innerHeight],pointerEvents:getComputedStyle(el).pointerEvents,close:getComputedStyle(document.querySelector("#closeModelGallery")).display,tabs:[...el.querySelectorAll("[data-gallery-tab]")].every(x=>x.getBoundingClientRect().width>0)}; });
  if (galleryLayout.width < galleryLayout.viewport[0]*.32 || galleryLayout.height < galleryLayout.viewport[1]*.55 || galleryLayout.x < 0 || galleryLayout.y < 0 || galleryLayout.x+galleryLayout.width > galleryLayout.viewport[0]+2 || galleryLayout.y+galleryLayout.height > galleryLayout.viewport[1]+2 || galleryLayout.close === "none" || galleryLayout.pointerEvents !== "auto" || !galleryLayout.tabs) throw new Error("Entity gallery UI is clipped or missing controls: " + JSON.stringify(galleryLayout));
  const galleryState = await page.evaluate(() => ({ officeUiHidden:document.querySelector("#officeUI").hidden, hudVisible:[...document.querySelectorAll("#officeUI .hud")].some(el=>getComputedStyle(el).display!=="none" && !el.hidden), titleCard:!!document.querySelector("#shiftTitleCard"), panelPointer:getComputedStyle(document.querySelector("#modelGalleryPanel")).pointerEvents, canvas:!!document.querySelector("#world canvas"), scenePlaying:document.querySelector("#world").isPlaying }));
  if (galleryState.officeUiHidden || galleryState.hudVisible || galleryState.titleCard || galleryState.panelPointer!=="auto" || !galleryState.canvas || !galleryState.scenePlaying) throw new Error("Entity gallery is not an isolated, interactive screen: " + JSON.stringify(galleryState));
  await page.keyboard.down("f"); await page.waitForTimeout(800); await page.keyboard.down("f"); await page.keyboard.up("f");
  await page.waitForFunction(() => document.fullscreenElement === document.querySelector("#game"), null, { timeout: 5000 });
  const galleryFullscreen = await page.locator("#modelGalleryPanel").evaluate(el => { const r=el.getBoundingClientRect(); return {visible:!el.hidden && getComputedStyle(el).display!=="none",close:getComputedStyle(document.querySelector("#closeModelGallery")).display,tabCount:[...el.querySelectorAll("[data-gallery-tab]")].filter(x=>x.getBoundingClientRect().width>0).length,rect:{x:r.x,y:r.y,width:r.width,height:r.height},viewport:[innerWidth,innerHeight]}; });
  if (!galleryFullscreen.visible || galleryFullscreen.close === "none" || galleryFullscreen.tabCount < 2 || galleryFullscreen.rect.x < 0 || galleryFullscreen.rect.y < 0 || galleryFullscreen.rect.x+galleryFullscreen.rect.width > galleryFullscreen.viewport[0]+2 || galleryFullscreen.rect.y+galleryFullscreen.rect.height > galleryFullscreen.viewport[1]+2) throw new Error("Entity archive UI disappeared or clipped in fullscreen: " + JSON.stringify(galleryFullscreen));
  const galleryModelBounds = await page.locator("#world").evaluate(el => {const THREE=AFRAME.THREE;const root=el.object3D.getObjectByName("night-shift-entity-archive-gallery");const names=["hush","moth","usher","tallow","wicker","sleeper","eyes"];const prefixes={hush:"gallery-hush",moth:"gallery-moth",usher:"gallery-usher",tallow:"gallery-tallow",wicker:"gallery-wicker",sleeper:"gallery-chicas-cupcake",eyes:"gallery-eyes"};return names.map(name=>{const model=root?.children.find(node=>node.name===prefixes[name]||node.name.startsWith(prefixes[name]+"-"));if(!model||!model.visible)return {name,visible:false};model.updateMatrixWorld(true);const b=new THREE.Box3().setFromObject(model),s=b.getSize(new THREE.Vector3());return {name,visible:true,height:+s.y.toFixed(2),width:+s.x.toFixed(2),minY:+b.min.y.toFixed(2)};});});
  if(galleryModelBounds.some(x=>!x.visible||x.height>2.35||x.width>2.05||x.minY<.2||x.minY>.7))throw new Error("Entity gallery models are not framed on their display stands: "+JSON.stringify(galleryModelBounds));
  const galleryCameraPitch=await page.locator("#playerCamera").evaluate(el=>el.object3D.rotation.x*180/Math.PI);
  if(galleryCameraPitch>=0)throw new Error("Gallery camera is aimed upward instead of down at the display floor: "+galleryCameraPitch);
  const desktopSpecimenProjection=await page.locator("#world").evaluate(el=>{
    const THREE=AFRAME.THREE,root=el.object3D.getObjectByName("night-shift-entity-archive-gallery"),camera=document.querySelector("#playerCamera").components.camera.camera;
    root.updateMatrixWorld(true);camera.updateMatrixWorld(true);
    return root.children.filter(node=>node.visible&&node.name.startsWith("gallery-")).map(node=>{
      const bounds=new THREE.Box3().setFromObject(node),center=bounds.getCenter(new THREE.Vector3()).project(camera);
      return {name:node.name,x:(center.x+1)/2,y:(1-center.y)/2};
    });
  });
  if(desktopSpecimenProjection.length<7||desktopSpecimenProjection.some(p=>p.x<.42||p.x>.98||p.y<.04||p.y>.96))throw new Error("Desktop gallery specimens are hidden behind the catalog or outside the camera frame: "+JSON.stringify(desktopSpecimenProjection));
  const galleryPanelRect=await page.locator("#modelGalleryPanel").evaluate(el=>{const r=el.getBoundingClientRect();return{x:r.x,y:r.y,width:r.width,height:r.height,viewport:[innerWidth,innerHeight]};});
  if(galleryPanelRect.x>galleryPanelRect.viewport[0]*.08||galleryPanelRect.width>galleryPanelRect.viewport[0]*.48||galleryPanelRect.height<galleryPanelRect.viewport[1]*.85)throw new Error("Gallery catalog is covering the 3D specimen stage instead of occupying its side rail: "+JSON.stringify(galleryPanelRect));
  await page.screenshot({ path: "night-shift-gallery-fullscreen-audit.png", animations: "disabled", timeout: 15000 });
  await page.keyboard.down("f"); await page.waitForTimeout(800); await page.keyboard.down("f"); await page.keyboard.up("f");
  await page.waitForFunction(() => !document.fullscreenElement, null, { timeout: 5000 });
  await page.waitForFunction(() => {
    const panel=document.querySelector("#modelGalleryPanel"),scene=document.querySelector("#world");
    return panel&&!panel.hidden&&getComputedStyle(panel).display!=="none"&&scene?.isPlaying&&!!scene.canvas;
  }, null, {timeout:8000});
  const postFullscreenGallery=await page.evaluate(()=>{
    const button=document.querySelector('[data-gallery-model="sleeper"]'),r=button.getBoundingClientRect(),hit=document.elementFromPoint(r.left+r.width/2,r.top+r.height/2);
    return {state:document.body.dataset.gameState,panelHidden:document.querySelector("#modelGalleryPanel").hidden,scenePlaying:document.querySelector("#world").isPlaying,buttonHit:hit===button||button.contains(hit),hitTag:hit?.tagName,hitId:hit?.id,buttonRect:r.toJSON()};
  });
  if(postFullscreenGallery.state!=="gallery"||postFullscreenGallery.panelHidden||!postFullscreenGallery.scenePlaying||!postFullscreenGallery.buttonHit)throw new Error("Gallery did not survive fullscreen exit or its controls are covered: "+JSON.stringify(postFullscreenGallery));
  await page.screenshot({ path: "night-shift-gallery-audit.png", animations: "disabled", timeout:15000 });
  if (await page.locator("[data-gallery-model]").count() < 8) throw new Error("Entity gallery is missing a roster entry");
  await page.locator('[data-gallery-model="sleeper"]').click({timeout:8000});
  if ((await page.locator("#galleryModelName").textContent()).trim() !== "CHICA’S CUPCAKE") throw new Error("Cupcake gallery heading is not using its actual character name");
  const galleryCupcake = await page.locator("#world").evaluate(el => { let found=false,meshes=0; el.object3D.traverse(node=>{if(node.name==="gallery-chicas-cupcake"){found=true;node.traverse(child=>{if(child.isMesh)meshes++;});}}); return {found,meshes}; });
  if (!galleryCupcake.found || galleryCupcake.meshes < 10) throw new Error("The cupcake gallery entry has no visible procedural 3D model: " + JSON.stringify(galleryCupcake));
  const cupcakeProjection=await page.locator("#world").evaluate(el=>{const THREE=AFRAME.THREE,model=el.object3D.getObjectByName("gallery-chicas-cupcake");const camera=document.querySelector("#playerCamera").components.camera.camera;model.updateMatrixWorld(true);camera.updateMatrixWorld(true);const box=new THREE.Box3().setFromObject(model),corners=[];for(const x of [box.min.x,box.max.x])for(const y of [box.min.y,box.max.y])for(const z of [box.min.z,box.max.z])corners.push(new THREE.Vector3(x,y,z).project(camera));return {minX:Math.min(...corners.map(v=>(v.x+1)/2)),maxX:Math.max(...corners.map(v=>(v.x+1)/2)),minY:Math.min(...corners.map(v=>(1-v.y)/2)),maxY:Math.max(...corners.map(v=>(1-v.y)/2))};});
  if(cupcakeProjection.minX<.40||cupcakeProjection.maxX>1.02||cupcakeProjection.minY<-.02||cupcakeProjection.maxY>1.02)throw new Error("Selected cupcake is clipped or hidden behind the archive rail: "+JSON.stringify(cupcakeProjection));
  await page.screenshot({ path: "night-shift-cupcake-gallery-audit.png", animations: "disabled", timeout: 15000 });
  await page.locator("#galleryAnimationButton").click();
  if ((await page.locator("#galleryVideoLockTitle").textContent()).trim() !== "die to this entity first!") throw new Error("Locked scare reel does not show the exact unlock instruction");
  await page.locator('[data-gallery-tab="records"]').click();
  await page.waitForFunction(() => !document.querySelector("#galleryRecordsPanel").hidden && document.querySelector("#galleryModelsPanel").hidden);
  await page.screenshot({ path: "night-shift-records-audit.png", animations: "disabled" });
  await page.locator('[data-gallery-tab="models"]').click();
  await page.waitForFunction(() => !document.querySelector("#galleryModelsPanel").hidden && document.querySelector("#galleryRecordsPanel").hidden);
  await page.locator('[data-gallery-model="all"]').click();
  if (await page.locator("#shiftTitleCard").count()) throw new Error("Opening the entity gallery unexpectedly started a shift");
  await page.locator("#closeModelGallery").click();
  await page.waitForSelector("#menu:not([hidden])", { timeout: 10000 });

  // Probe the tutorial skip control, then enter a real shift directly so camera testing
  // is not blocked by an unrelated tutorial-step regression.
  phase = "tutorial";
  await page.locator("#practice").click();
  await page.waitForFunction(() => {const el=document.querySelector("#loadingScreen");return !!el&&(el.hidden||getComputedStyle(el).display==="none");}, null, { timeout: 30000 });
  await page.waitForFunction(() => document.body.dataset.gameState === "playing", null, { timeout: 15000 });
  await page.waitForSelector("#tutorialCard:not([hidden])", { timeout: 10000 });
  await page.waitForFunction(() => document.querySelector("#officeUI") && !document.querySelector("#officeUI").hidden, null, { timeout: 5000 });
  await page.screenshot({ path: "night-shift-tutorial-audit.png", animations: "disabled" });
  const tutorialBefore = await page.locator("#tutorialStep").textContent();
  await page.locator("#skipTutorialStep").click({ timeout: 20000 });
  await page.waitForTimeout(350);
  let tutorialAfter = await page.locator("#tutorialStep").textContent();
  if (tutorialAfter === tutorialBefore) {
    await page.locator("#skipTutorialStep").evaluate(el => el.click());
    await page.waitForTimeout(250);
    tutorialAfter = await page.locator("#tutorialStep").textContent();
  }
  const tutorialSkipWorks = tutorialAfter !== tutorialBefore || await page.locator("#tutorialCard").evaluate(el => el.hidden);
  console.log("tutorial skip probe", { tutorialBefore, tutorialAfter, tutorialSkipWorks, toast: await page.locator("#toast").textContent() });
  if (!tutorialSkipWorks) console.warn("Tutorial skip did not advance; continuing with direct night-start test.");
  for (let step = 0; step < 4; step++) await page.locator("#skipTutorialStep").click();
  await page.waitForFunction(() => document.querySelector("#tutorialStep")?.textContent.trim() === "6 / 7", null, { timeout: 5000 });
  const lookCanvas = page.locator("#world canvas");
  const lookBounds = await lookCanvas.boundingBox();
  if (!lookBounds || lookBounds.width < 300 || lookBounds.height < 200) throw new Error("Gameplay canvas is not receiving pointer input: " + JSON.stringify(lookBounds));
  await page.mouse.move(lookBounds.x + lookBounds.width / 2, lookBounds.y + 2);
  await page.waitForTimeout(2600);
  let ventViewLabel = await page.locator("#viewName").textContent();
  let ventPitch = await page.locator("#playerCamera").evaluate(el => el.object3D.rotation.x * 180 / Math.PI);
  if (ventPitch < 36) {
    await page.mouse.move(lookBounds.x + lookBounds.width / 2, lookBounds.y + 1);
    await page.waitForTimeout(1800);
    ventViewLabel = await page.locator("#viewName").textContent();
    ventPitch = await page.locator("#playerCamera").evaluate(el => el.object3D.rotation.x * 180 / Math.PI);
  }
  console.log("ceiling vent aim probe", {lookBounds,ventViewLabel,ventPitch});
  if (ventViewLabel.trim() !== "CEILING VENT") throw new Error("Tutorial could not aim at the ceiling vent: " + JSON.stringify({ventViewLabel,ventPitch}));
  const ventClickTarget=await page.locator("#ventInteractionHitbox").evaluate(el=>({visible:el.object3D.visible,action:el.dataset.action}));
  if(!ventClickTarget.visible||ventClickTarget.action!=="vent")throw new Error("Open vent has no reachable click/tap interaction target: "+JSON.stringify(ventClickTarget));
  const ventOpenCue = await page.locator("#ventSealIndicator").evaluate(el => ({visible:el.object3D.visible,state:el.dataset.state,light:document.querySelector("#ventEmergency")?.components?.light?.light?.intensity}));
  if (!ventOpenCue.visible || ventOpenCue.state!=="open" || !(ventOpenCue.light>0)) throw new Error("Unsealed vent is missing its always-visible amber status cue: "+JSON.stringify(ventOpenCue));
  await page.keyboard.press("Space");
  await page.waitForFunction(() => document.querySelector("#tutorialStep")?.textContent.trim() === "7 / 7", null, { timeout: 5000 });
  const ventClosingMotion=await page.locator("#ventCover").evaluate(el=>({visible:el.object3D.visible,y:el.object3D.position.y,rotation:el.object3D.rotation.x,state:document.querySelector("#ventSealIndicator")?.dataset.state}));
  if(!ventClosingMotion.visible||ventClosingMotion.state!=="sealed")throw new Error("Vent cover did not begin its visible closing animation: "+JSON.stringify(ventClosingMotion));
  await page.waitForTimeout(650);
  const ventClosedCue=await page.locator("#ventSealIndicator").evaluate(el=>({visible:el.object3D.visible,state:el.dataset.state,light:document.querySelector("#ventEmergency")?.components?.light?.light?.intensity}));
  const ventClosedMotion=await page.locator("#ventCover").evaluate(el=>({visible:el.object3D.visible,y:el.object3D.position.y,rotation:el.object3D.rotation.x}));
  if(!ventClosedCue.visible||ventClosedCue.state!=="sealed"||!(ventClosedCue.light>.5)||!ventClosedMotion.visible||ventClosedMotion.y<3.9||ventClosedMotion.rotation>-.25)throw new Error("Closed vent is missing its green cue or completed cover animation: "+JSON.stringify({ventClosedCue,ventClosedMotion}));
  await page.locator("#skipTutorialStep").click();
  await page.waitForSelector("#endScreen:not([hidden])", { timeout: 5000 });
  if (await page.locator("#tutorialCard").isVisible()) throw new Error("Tutorial card remained visible after training completed");


  await page.reload({ waitUntil: "domcontentloaded", timeout: 60000 });
  await page.waitForSelector("#clockIn", { state: "visible", timeout: 30000 });
  await page.waitForFunction(() => window.AFRAME && document.querySelector("#world")?.hasLoaded, null, { timeout: 30000 });
  phase = "Custom Night setup and shift initialization";
  await page.locator("#customNightCard").click();
  await page.waitForSelector("#customNightPanel:not([hidden])", { timeout: 5000 });
  const safeRoster = await page.locator("#customNightRoster [data-custom-level]").evaluateAll(nodes => Object.fromEntries(nodes.map(node => [node.dataset.customLevel,Number(node.value)])));
  if (safeRoster.hush !== 1 || safeRoster.eyes !== 0 || safeRoster.sleeper !== 0 || safeRoster.moth !== 0 || safeRoster.tallow !== 0 || safeRoster.wicker !== 0 || safeRoster.usher !== 0 || safeRoster.attendant !== 0) throw new Error("Safe Custom Night test roster is incorrect: " + JSON.stringify(safeRoster));
  await page.locator("#startCustomNight").click();
  await page.waitForSelector("#loadingScreen:not([hidden])", { timeout: 5000 });
  await page.waitForTimeout(150);
  const loadingState = await page.evaluate(() => ({status:document.querySelector("#loadingStatus")?.textContent,percent:document.querySelector("#loadingPercent")?.textContent,track:document.querySelector(".loading-track i")?.getBoundingClientRect().width}));
  if (!loadingState.status || !loadingState.percent?.includes("%") || loadingState.track <= 0) throw new Error("Loading screen is missing its status/progress display: " + JSON.stringify(loadingState));
  await page.screenshot({ path: "night-shift-loading-audit.png", animations: "disabled" });
  await page.waitForFunction(() => document.body.dataset.gameState === "playing", null, { timeout: 15000 });
  await page.waitForTimeout(450);
  if (!(await page.locator("#loadingScreen").evaluate(el => el.hidden))) throw new Error("Loading overlay did not clear after shift initialization");
  await page.waitForFunction(() => {
    const el = document.querySelector("#officeUI");
    return el && !el.hidden && document.body.dataset.gameState === "playing";
  }, null, { timeout: 10000 });
  const resetMechanisms=await page.evaluate(()=>({
    ventState:document.querySelector("#ventSealIndicator")?.dataset.state,
    ventCue:document.querySelector("#ventSealIndicator")?.object3D.visible,
    ventCover:document.querySelector("#ventCover")?.object3D.visible,
    westY:document.querySelector("#westShutterAssembly")?.object3D.position.y,
    eastY:document.querySelector("#eastShutterAssembly")?.object3D.position.y
  }));
  if(resetMechanisms.ventState!=="open"||!resetMechanisms.ventCue||resetMechanisms.ventCover||Math.abs(resetMechanisms.westY-3.12)>.08||Math.abs(resetMechanisms.eastY-3.12)>.08)throw new Error("Night initialization did not restore open vent and raised shutters: "+JSON.stringify(resetMechanisms));
  phase = "office fullscreen HUD";
  await page.keyboard.down("f");await page.waitForTimeout(800);await page.keyboard.down("f");await page.keyboard.up("f");
  await page.waitForFunction(()=>document.fullscreenElement===document.querySelector("#game"),null,{timeout:6000});
  const fullscreenOffice=await page.evaluate(()=>{
    const visible=el=>!!el&&!el.hidden&&getComputedStyle(el).display!=="none"&&el.getBoundingClientRect().width>0&&el.getBoundingClientRect().height>0;
    const game=document.querySelector("#game").getBoundingClientRect();
    return {viewport:[innerWidth,innerHeight],game:{width:game.width,height:game.height},hud:visible(document.querySelector("#officeUI .hud")),left:visible(document.querySelector("#officeUI .hud-left")),center:visible(document.querySelector("#officeUI .hud-center")),right:visible(document.querySelector("#officeUI .hud-right")),hint:visible(document.querySelector("#officeUI .bottom-hint")),settings:visible(document.querySelector("#settingsButton")),manual:visible(document.querySelector("#manualButton")),cameraHidden:document.querySelector("#cameraPanel").hidden};
  });
  if(!fullscreenOffice.hud||!fullscreenOffice.left||!fullscreenOffice.center||!fullscreenOffice.right||!fullscreenOffice.hint||!fullscreenOffice.settings||!fullscreenOffice.manual||!fullscreenOffice.cameraHidden||fullscreenOffice.game.width<fullscreenOffice.viewport[0]-2||fullscreenOffice.game.height<fullscreenOffice.viewport[1]-2)throw new Error("Office HUD or controls disappeared in fullscreen: "+JSON.stringify(fullscreenOffice));
  await page.screenshot({path:"night-shift-office-fullscreen-audit.png",timeout:15000,animations:"disabled"});
  await page.keyboard.down("f");await page.waitForTimeout(800);await page.keyboard.down("f");await page.keyboard.up("f");
  await page.waitForFunction(()=>!document.fullscreenElement,null,{timeout:6000});

  phase = "office object interactions";
  const reserveBar = await page.locator("#generatorLoadFill").evaluate(el => ({fill:el.getBoundingClientRect().width,track:el.parentElement.getBoundingClientRect().width,title:el.parentElement.title,readout:document.querySelector("#generatorReadout").textContent}));
  if (reserveBar.fill < reserveBar.track*.94 || !/reserve drains while the generator runs/i.test(reserveBar.title) || !/AUX RESERVE/.test(reserveBar.readout)) throw new Error("Auxiliary reserve should start full and the text should describe remaining reserve: " + JSON.stringify(reserveBar));
  const clickAction = async action => {
    const target = page.locator('[data-action="' + action + '"]').first();
    if (await target.count() !== 1) throw new Error("Missing clickable office interaction: " + action);
    await target.dispatchEvent("click", { bubbles: true });
  };
  await clickAction("door-left");
  await page.waitForTimeout(280);
  const leftClosingMidpoint = await page.locator("#westShutterAssembly").evaluate(el => el.object3D.position.y);
  if(leftClosingMidpoint<=0||leftClosingMidpoint>=3.12)throw new Error("West shutter did not visibly animate through an intermediate position: "+leftClosingMidpoint);
  await page.waitForTimeout(480);
  const leftClosed = await page.locator("#westShutterAssembly").evaluate(el => el.object3D.position.y);
  if (Math.abs(leftClosed) > .08) throw new Error("West shutter did not close to the floor: " + leftClosed);
  await clickAction("door-left");
  await page.waitForTimeout(280);
  const leftOpeningMidpoint = await page.locator("#westShutterAssembly").evaluate(el => el.object3D.position.y);
  if(leftOpeningMidpoint<=0||leftOpeningMidpoint>=3.12)throw new Error("West shutter did not visibly animate while retracting: "+leftOpeningMidpoint);
  await page.waitForTimeout(480);
  const leftOpen = await page.locator("#westShutterAssembly").evaluate(el => el.object3D.position.y);
  if (leftOpen < 3.0) throw new Error("West shutter did not retract fully: " + leftOpen);
  await clickAction("door-right");
  await page.waitForTimeout(280);
  await page.waitForTimeout(480);
  const rightClosed = await page.locator("#eastShutterAssembly").evaluate(el => el.object3D.position.y);
  if (Math.abs(rightClosed) > .08) throw new Error("East shutter did not close to the floor: " + rightClosed);
  await clickAction("door-right");
  await clickAction("storage-door");
  if (await page.locator("#storageDoorAssembly").getAttribute("data-open") !== "true") throw new Error("Storage room door did not open");
  await clickAction("storage-door");
  await clickAction("dining-door");
  if (await page.locator("#diningDoorAssembly").getAttribute("data-open") !== "true") throw new Error("Dining room door did not open");
  await clickAction("dining-door");
  await clickAction("desk-lamp");
  const lampOn = await page.locator("#deskTaskLight").evaluate(el => el.getObject3D("light")?.intensity || 0);
  if (lampOn < .5) throw new Error("Desk task lamp did not illuminate when switched on: " + lampOn);
  await clickAction("desk-lamp");
  await clickAction("drawer");
  const drawerOpen = await page.locator("#cabinetDrawer2").evaluate(el => el.object3D.position.z > .3);
  if (!drawerOpen) throw new Error("Maintenance drawer did not open");
  await clickAction("drawer-note");
  await clickAction("drawer");
  await clickAction("intercom"); await clickAction("intercom"); await clickAction("intercom");
  await clickAction("fan");
  const fanAngleStart=await page.locator("#fanRotor").evaluate(el=>el.object3D.rotation.z);
  await page.waitForTimeout(180);
  const fanAngleEnd=await page.locator("#fanRotor").evaluate(el=>el.object3D.rotation.z);
  const fanAngularTravel=Math.abs(fanAngleEnd-fanAngleStart);
  if(fanAngularTravel<1.8)throw new Error("Desk fan rotor is spinning too slowly: "+fanAngularTravel+" radians in 180ms");
  await clickAction("fan");
  for (let i=0;i<4;i++) await clickAction("fan");
  for (let i=0;i<3;i++) await clickAction("clock");
  await clickAction("clipboard");
  const recoveredInteractables = await page.evaluate(() => {
    const data=JSON.parse(localStorage.getItem("nightShift3D_progress_v1")||"{}");
    return data.discovered||[];
  });
  for (const record of [6,7,12,13,14]) if (!recoveredInteractables.includes(record)) throw new Error("Office interaction did not unlock its expected record "+record+": "+JSON.stringify(recoveredInteractables));
  console.log("office interaction audit", {leftClosed,leftOpen,rightClosed,recoveredInteractables});

  phase = "office rendering and mouse look";
  const doorwayGeometry = await page.evaluate(() => ({
    westRails:[...document.querySelectorAll('[id^="westShutterRail"]')].map(el=>el.object3D.position.x),
    eastRails:[...document.querySelectorAll('[id^="eastShutterRail"]')].map(el=>el.object3D.position.x),
    floorBars:[...document.querySelectorAll('[id^="officeFloorAccessBar"]')].map(el=>{let color=0xffffff;el.object3D.traverse(n=>{if(n.isMesh&&n.material?.color)color=n.material.color.getHex();});return color;})
  }));
  if (doorwayGeometry.westRails.length !== 2 || doorwayGeometry.eastRails.length !== 2 || doorwayGeometry.westRails.some(x=>x>=0) || doorwayGeometry.eastRails.some(x=>x<=0)) throw new Error("Shutter guide rails still project toward the doorway: " + JSON.stringify(doorwayGeometry));
  if (doorwayGeometry.floorBars.length !== 7 || doorwayGeometry.floorBars.some(color=>color>0x444444)) throw new Error("The right-side floor grate still looks like a row of bright lights: " + JSON.stringify(doorwayGeometry));
  console.log("doorway/floor geometry audit", doorwayGeometry);
  const generatorBayAudit=await page.evaluate(()=>{
    const nodes=[...document.querySelectorAll("#world [id^='generatorBay']")];
    const ids=nodes.map(el=>el.id);
    const duplicates=ids.filter((id,index)=>ids.indexOf(id)!==index);
    const generator=document.querySelector("#rearGenerator");
    return {duplicates:[...new Set(duplicates)],generatorZ:generator?.object3D.position.z,backWall:!!document.querySelector("#generatorBayBackWall"),leftWall:!!document.querySelector("#generatorBayLeftWall"),rightWall:!!document.querySelector("#generatorBayRightWall"),ceiling:!!document.querySelector("#generatorBayCeiling"),workLight:!!document.querySelector("#generatorBayLight")};
  });
  if(generatorBayAudit.duplicates.length||generatorBayAudit.generatorZ>3.8||!generatorBayAudit.backWall||!generatorBayAudit.leftWall||!generatorBayAudit.rightWall||!generatorBayAudit.ceiling||!generatorBayAudit.workLight)throw new Error("Rear generator bay has duplicate/incorrect geometry or lacks its own lighting: "+JSON.stringify(generatorBayAudit));
  console.log("generator bay geometry audit",generatorBayAudit);
  const lightingAudit=await page.evaluate(()=>{
    const light=id=>document.querySelector("#"+id)?.components?.light?.data;
    const pos=id=>document.querySelector("#"+id)?.object3D?.position?.toArray();
    const dims=id=>document.querySelector("#"+id)?.components?.geometry?.data;
    return {centralSpot:light("ceilingLamp"),centralPosition:pos("ceilingLamp"),ambient:light("officeAmbientLight")?.intensity,fill:light("officeFillLight")?.intensity,generator:light("generatorBayLight")?.intensity,pendantHousing:dims("pendantHousing"),pendantDiffuser:dims("pendantDiffuser"),legacyHangingObjects:["officeHangingCable","officeCableTrayDrop","pendantBall"].filter(id=>document.querySelector("#"+id))};
  });
  if(!lightingAudit.centralSpot||Math.abs(lightingAudit.centralPosition[0])>.05||lightingAudit.centralSpot.distance>5.2||lightingAudit.centralSpot.intensity<.7||lightingAudit.ambient>.04||lightingAudit.fill>.02||lightingAudit.generator<1||lightingAudit.legacyHangingObjects.length)throw new Error("Office practical lighting is not centered/short-falloff or the generator bay lacks its own light: "+JSON.stringify(lightingAudit));
  console.log("office and generator lighting audit",lightingAudit);
  const renderAudit = await page.evaluate(() => ({canvas:!!document.querySelector("#world canvas"),canvasSize:[document.querySelector("#world canvas")?.width,document.querySelector("#world canvas")?.height],sceneObjects:document.querySelector("#worldRoot")?.object3D?.children?.length,rootVisible:document.querySelector("#worldRoot")?.object3D?.visible,sceneError:document.querySelector("#bootError")?.textContent}));
  if(!renderAudit.canvas||renderAudit.canvasSize[0]<800||renderAudit.canvasSize[1]<600||renderAudit.sceneObjects<40||!renderAudit.rootVisible||renderAudit.sceneError)throw new Error("The office 3D environment did not fully initialize: "+JSON.stringify(renderAudit));
  const interactionRegistry=await page.evaluate(()=>{
    const actions=["door-left","door-right","monitor","vent","fan","generator","clock","mascot","sleeper-inspect","desk-lamp","phone","drawer","drawer-note","intercom","radio","storage-door","dining-door","clipboard"];
    return actions.map(action=>{const elements=[...document.querySelectorAll('[data-action="'+action+'"]')];return {action,count:elements.length,bound:elements.some(el=>el.classList.contains("clickable")||el.classList.contains("secret-target")),hasObject:elements.some(el=>!!el.object3D),hasMesh:elements.some(el=>{let found=false;el.object3D?.traverse(node=>{if(node.isMesh)found=true;});return found;})};});
  });
  if(interactionRegistry.some(item=>!item.count||!item.bound||!item.hasObject||!item.hasMesh))throw new Error("One or more world interactions are missing their 3D hit target: "+JSON.stringify(interactionRegistry));
  console.log("world interaction registry",interactionRegistry);
  const monitorGeometryAudit=await page.evaluate(()=>{
    const cabinet=document.querySelector("#deskMonitorCabinet"),stand=document.querySelector("#deskMonitorStand"),foot=document.querySelector("#deskMonitorFoot"),desk=document.querySelector("#deskTop"),screen=document.querySelector("#monitorClickable"),map=document.querySelector("#physical-monitor-camera-map");
    const dims=el=>el?.components?.geometry?.data;
    return {cabinet:cabinet?.object3D.position.toArray(),cabinetSize:dims(cabinet),stand:stand?.object3D.position.toArray(),foot:foot?.object3D.position.toArray(),desk:desk?.object3D.position.toArray(),deskSize:dims(desk),screen:screen?.object3D.position.toArray(),map:map?.position.toArray(),legacyDuplicates:["monitorBody","monitorFoot","monitorBase"].filter(id=>document.querySelector("#"+id)),generatedSceneryIds:["deskLampBulb","officeSecurityPlaqueFrame","ventCeilingRecess","doorIndicator-1","doorIndicator1"].map(id=>({id,exists:!!document.querySelector("#"+CSS.escape(id))}))};
  });
  if(!monitorGeometryAudit.cabinet||Math.abs(monitorGeometryAudit.cabinet[0]+.045)>.02||monitorGeometryAudit.cabinetSize?.width<1.7||!monitorGeometryAudit.stand||!monitorGeometryAudit.foot||Math.abs(monitorGeometryAudit.foot[0]-monitorGeometryAudit.cabinet[0])>.02||!monitorGeometryAudit.desk||monitorGeometryAudit.legacyDuplicates.length||Math.abs(monitorGeometryAudit.screen[0]-monitorGeometryAudit.cabinet[0])>.02||monitorGeometryAudit.generatedSceneryIds.some(item=>!item.exists))throw new Error("Desk CRT is duplicated, off-center, or not sitting on its desk: "+JSON.stringify(monitorGeometryAudit));
  console.log("physical CRT geometry audit",monitorGeometryAudit);
  console.log("office render audit", renderAudit);
  await page.screenshot({ path: "night-shift-office-playtest.png", timeout: 5000, animations: "disabled" }).catch(error => console.log("office screenshot failed", error.message));
  const reserveStart = await page.locator("#generatorLoadFill").evaluate(el => el.getBoundingClientRect().width);
  if (reserveStart < 65) throw new Error("Auxiliary reserve should start full, got " + reserveStart);
  await page.waitForTimeout(1800);
  const reserveAfter = await page.locator("#generatorLoadFill").evaluate(el => el.getBoundingClientRect().width);
  if (!(reserveAfter < reserveStart)) throw new Error("Auxiliary reserve bar should drain toward zero: " + JSON.stringify({reserveStart,reserveAfter}));
  console.log("auxiliary reserve direction", {reserveStart,reserveAfter});


  // Verify the default sensitivity can actually reach the full side-hall view range.
  const clearLookPoints = [[1080,180],[1080,720],[360,180],[360,720],[720,180],[720,720],[300,250],[1140,250]];
  let lookPoint = null;
  for (const point of clearLookPoints) {
    await page.mouse.move(point[0], point[1]);
    await page.waitForTimeout(180);
    const hits = await page.locator("#mouseCursor").evaluate(el => (el.components?.raycaster?.intersectedEls || []).map(hit => hit.id));
    if (!hits.length) { lookPoint = point; break; }
  }
  if (!lookPoint) throw new Error("Could not find a clear mouse-look area in the office");
  await page.waitForTimeout(1100);
  const yawDegrees = await page.locator("#playerCamera").evaluate(el => el.object3D.rotation.y * 180 / Math.PI);
  console.log("mouse-look yaw before reaching the screen edge", { yawDegrees, lookPoint });
  if (Math.abs(yawDegrees) < 65) throw new Error("Mouse look did not reach the side-hall view range: " + yawDegrees);
  await page.mouse.move(720, 450);
  await page.waitForTimeout(650);

  const mutedBefore = await page.evaluate(() => document.body.classList.contains("muted"));
  await page.keyboard.press("m");
  if (await page.evaluate(() => document.body.classList.contains("muted")) === mutedBefore) throw new Error("M did not toggle sound");
  await page.keyboard.press("m");
  if (await page.evaluate(() => document.body.classList.contains("muted")) !== mutedBefore) throw new Error("M did not restore the previous sound state");
  const helpText = await page.locator("#keyHint").textContent();
  if (!helpText.includes("SPACE SEAL VENT") || !helpText.includes("HOLD F FULLSCREEN")) throw new Error("Gameplay keybind help is missing the corrected vent/fullscreen instructions: " + helpText);

  // Exercise every core office control and all nine camera channels.
  phase = "office controls and CCTV";
  await page.keyboard.press("a");
  await page.keyboard.press("d");
  await page.keyboard.press("f");
  if (!await page.locator("#flashIndicator").evaluate(el => el.classList.contains("on"))) throw new Error("Tap F did not turn on the flashlight");
  const torchStart = Number((await page.locator("#flashBatteryValue").textContent()).replace("%",""));
  const mainPowerBeforeTorch = Number((await page.locator("#powerValue").textContent()).replace("%",""));
  await page.waitForTimeout(2600);
  const torchAfter = Number((await page.locator("#flashBatteryValue").textContent()).replace("%",""));
  if (torchAfter > torchStart - 1) throw new Error("Flashlight battery is not draining at a meaningful rate: " + JSON.stringify({torchStart,torchAfter}));
  const mainPowerAfterTorch = Number((await page.locator("#powerValue").textContent()).replace("%",""));
  if (mainPowerBeforeTorch-mainPowerAfterTorch > 1) throw new Error("Flashlight is incorrectly draining the main night power: " + JSON.stringify({mainPowerBeforeTorch,mainPowerAfterTorch}));
  await page.keyboard.press("f");
  if (await page.locator("#flashIndicator").evaluate(el => el.classList.contains("on"))) throw new Error("Tap F did not turn off the flashlight");
  const batteryBeforeRecharge=Number((await page.locator("#flashBatteryValue").textContent()).replace("%",""));
  await page.waitForTimeout(2200);
  const batteryAfterRecharge=Number((await page.locator("#flashBatteryValue").textContent()).replace("%",""));
  if(batteryAfterRecharge<=batteryBeforeRecharge)throw new Error("Torch battery did not recharge while switched off: "+JSON.stringify({batteryBeforeRecharge,batteryAfterRecharge}));
  if (await page.evaluate(() => document.fullscreenEnabled)) {
    await page.keyboard.down("f"); await page.waitForTimeout(800); await page.keyboard.down("f"); await page.keyboard.up("f"); await page.waitForTimeout(250);
    const heldFEnteredFullscreen = await page.evaluate(() => !!document.fullscreenElement);
    console.log("hold F fullscreen", heldFEnteredFullscreen);
    if (!heldFEnteredFullscreen) throw new Error("Holding F did not enter fullscreen");
    const fullscreenUi = await page.evaluate(() => ({office:!document.querySelector("#officeUI").hidden,hint:!!document.querySelector("#keyHint")?.textContent,viewport:[innerWidth,innerHeight],game:document.querySelector("#game").getBoundingClientRect().toJSON()}));
    if (!fullscreenUi.office || !fullscreenUi.hint || fullscreenUi.game.width < fullscreenUi.viewport[0]*.95 || fullscreenUi.game.height < fullscreenUi.viewport[1]*.95) throw new Error("HUD or game UI disappeared in fullscreen: " + JSON.stringify(fullscreenUi));
    await page.evaluate(() => document.exitFullscreen?.());
    await page.waitForTimeout(250);
  }
  await page.keyboard.press("w");
  await page.waitForSelector("#cameraPanel:not([hidden])", { timeout: 10000 });
  await page.waitForTimeout(450);
  const monitorSnap = await page.locator("#cameraRig").evaluate(el => el.object3D.position.z);
  if (monitorSnap > -.5) throw new Error("Opening CCTV did not smoothly move the player toward the desk monitor: " + monitorSnap);
  const cameraPanelLayout = await page.locator("#cameraPanel").evaluate(el => { const r=el.getBoundingClientRect(); return {width:r.width,height:r.height,viewportWidth:innerWidth,viewportHeight:innerHeight,visible:getComputedStyle(el).display!=="none"}; });
  if (!cameraPanelLayout.visible || cameraPanelLayout.width < cameraPanelLayout.viewportWidth*.9 || cameraPanelLayout.height < cameraPanelLayout.viewportHeight*.9) throw new Error("CCTV monitor is not presented as a fullscreen window: "+JSON.stringify(cameraPanelLayout));
  if (await page.locator("#cameraPanel [data-camera]").count() !== 9) throw new Error("CCTV map controls are missing");
  const cameraPowerBefore = Number((await page.locator("#powerValue").textContent()).replace("%",""));
  await page.locator("#cameraFlash").click();
  const cameraPowerAfter = Number((await page.locator("#powerValue").textContent()).replace("%",""));
  if (cameraPowerBefore-cameraPowerAfter !== 1) throw new Error("Camera flash should cost exactly 1% main power: " + JSON.stringify({cameraPowerBefore,cameraPowerAfter}));
  const liveFeedChrome = await page.locator("#cameraFeed").evaluate(el => ({canvas:getComputedStyle(el.querySelector(".camera-fallback-canvas")).display,walls:[...el.querySelectorAll(".feed-wall,.feed-floor,.feed-ceiling,.feed-prop")].map(x=>getComputedStyle(x).display)}));
  if (liveFeedChrome.walls.some(x=>x!=="none")) throw new Error("CSS room scenery is still covering the live 3D camera render: " + JSON.stringify(liveFeedChrome));
  const mapLayout = await page.locator(".camera-map").evaluate(el => ({display:getComputedStyle(el).display,buttons:[...el.querySelectorAll(".map-node")].map(node=>{const r=node.getBoundingClientRect();return [Math.round(r.x),Math.round(r.y)]})}));
  if (mapLayout.display === "grid" || new Set(mapLayout.buttons.map(p=>p.join(","))).size < 8) throw new Error("CCTV map is still a generic grid: "+JSON.stringify(mapLayout));
  const cameraResults = [];
  for (let channel = 1; channel <= 9; channel++) {
    await page.keyboard.press(String(channel));
    await page.waitForTimeout(420);
    const cameraResult=await page.evaluate(() => ({
      name: document.querySelector("#cameraName")?.textContent,
      live3d: document.querySelector("#cameraFallbackCanvas")?.dataset.live3d === "true",
      canvasWidth: document.querySelector("#cameraFallbackCanvas")?.width,
      canvasHeight: document.querySelector("#cameraFallbackCanvas")?.height,
      pixelAudit:(()=>{const canvas=document.querySelector("#cameraFallbackCanvas"),ctx=canvas?.getContext("2d");if(!ctx)return null;const data=ctx.getImageData(0,0,canvas.width,canvas.height).data;let count=0,sum=0,sumSq=0,max=0,lit=0;for(let i=0;i<data.length;i+=64){const value=(data[i]+data[i+1]+data[i+2])/3;count++;sum+=value;sumSq+=value*value;max=Math.max(max,value);if(value>14)lit++;}const mean=sum/count;return {variance:sumSq/count-mean*mean,max,litRatio:lit/count};})()
    }));
    cameraResults.push(cameraResult);
    await page.screenshot({path:"night-shift-camera-"+String(channel).padStart(2,"0")+".png",timeout:15000,animations:"disabled"}).catch(error=>console.log("camera screenshot failed",channel,error.message));
    if(!cameraResult.live3d||cameraResult.canvasWidth<320||cameraResult.canvasHeight<180||!cameraResult.pixelAudit||cameraResult.pixelAudit.variance<1.2||cameraResult.pixelAudit.max<18||cameraResult.pixelAudit.litRatio<.002)throw new Error("CCTV channel "+channel+" produced a blank or incorrectly sized live render: "+JSON.stringify(cameraResult));
  }
  await page.screenshot({ path: "night-shift-cctv-map.png", timeout: 5000, animations: "disabled" }).catch(error => console.log("CCTV screenshot failed", error.message));
  phase = "CCTV close and generator return";
  await page.keyboard.press("Escape");
  await page.waitForFunction(() => document.querySelector("#cameraPanel")?.hidden === true, null, { timeout: 5000 });
  await page.waitForFunction(() => Math.abs(document.querySelector("#cameraRig").object3D.position.z) < .08, null, { timeout: 5000 });
  const yawAfterMonitorClose=await page.locator("#playerCamera").evaluate(el=>el.object3D.rotation.y*180/Math.PI);
  await page.mouse.move(lookPoint[0],lookPoint[1]);
  await page.waitForTimeout(650);
  const yawAfterMonitorLook=await page.locator("#playerCamera").evaluate(el=>el.object3D.rotation.y*180/Math.PI);
  if(Math.abs(yawAfterMonitorLook-yawAfterMonitorClose)<4)throw new Error("Mouse look remained locked after closing CCTV: "+JSON.stringify({yawAfterMonitorClose,yawAfterMonitorLook,lookPoint}));
  await page.mouse.move(720,450);
  await page.waitForTimeout(350);
  await page.keyboard.down("s");
  await page.waitForTimeout(180);
  const generatorIntermediateYaw = await page.locator("#playerCamera").evaluate(el => el.object3D.rotation.y * 180 / Math.PI);
  if (Math.abs(generatorIntermediateYaw) < 5 || Math.abs(generatorIntermediateYaw) > 179) throw new Error("Generator turn did not animate smoothly: " + generatorIntermediateYaw);
  await page.waitForTimeout(470);
  const generatorYaw = await page.locator("#playerCamera").evaluate(el => el.object3D.rotation.y * 180 / Math.PI);
  if (Math.abs(generatorYaw) < 145) throw new Error("S did not reach the generator bay: " + generatorYaw);
  await page.locator("#generatorHitbox").dispatchEvent("mousedown", { button: 0, bubbles: true });
  await page.waitForFunction(() => document.querySelector("#generatorCrankStatus")?.textContent.includes("KEEP HOLDING") || document.querySelector("#generatorCrankStatus")?.textContent.includes("KEEP TURNING"), null, { timeout: 3000 });
  await page.waitForTimeout(2800);
  await page.evaluate(() => document.dispatchEvent(new MouseEvent("mouseup", { bubbles: true, button: 0 })));
  await page.keyboard.up("s");
  await page.waitForTimeout(800);
  const returnedYaw = await page.locator("#playerCamera").evaluate(el => el.object3D.rotation.y * 180 / Math.PI);
  const restoredReserve = await page.locator("#generatorLoadFill").evaluate(el => el.getBoundingClientRect().width);
  if (restoredReserve < 65) throw new Error("Holding the generator crank did not restore auxiliary reserve: " + restoredReserve);
  await page.waitForTimeout(2600);
  const reserveWhileRunning=await page.locator("#generatorLoadFill").evaluate(el=>el.getBoundingClientRect().width);
  if(reserveWhileRunning>=restoredReserve-1)throw new Error("Auxiliary reserve did not drain while the generator was running: "+JSON.stringify({restoredReserve,reserveWhileRunning}));
  console.log("S key turn, crank recovery, and reserve drain", {generatorYaw,returnedYaw,restoredReserve,reserveWhileRunning});
  if (Math.abs(generatorYaw) < 145 || Math.abs(returnedYaw) > 12) throw new Error("S did not smoothly snap the view back: "+JSON.stringify({generatorYaw,returnedYaw}));
  const yawBeforePostGeneratorLook=await page.locator("#playerCamera").evaluate(el=>el.object3D.rotation.y*180/Math.PI);
  await page.mouse.move(lookPoint[0],lookPoint[1]);
  await page.waitForTimeout(650);
  const yawAfterPostGeneratorLook=await page.locator("#playerCamera").evaluate(el=>el.object3D.rotation.y*180/Math.PI);
  if(Math.abs(yawAfterPostGeneratorLook-yawBeforePostGeneratorLook)<4)throw new Error("Mouse look remained locked after returning from the generator: "+JSON.stringify({yawBeforePostGeneratorLook,yawAfterPostGeneratorLook,lookPoint}));
  await page.mouse.move(720,450);
  await page.waitForTimeout(350);
  if (cameraResults.length !== 9 || cameraResults.some(result => !result.live3d)) {
    throw new Error("One or more CCTV channels did not produce a live 3D render: " + JSON.stringify(cameraResults));
  }
  await page.screenshot({ path: "night-shift-browser-test.png", timeout: 5000, animations: "disabled" }).catch(error => console.log("final screenshot failed", error.message));
  const result = await page.evaluate((cameraResults) => ({
    title: document.title,
    officeVisible: !document.querySelector("#officeUI").hidden,
    endScreenVisible: !document.querySelector("#endScreen").hidden,
    tutorialVisible: !document.querySelector("#tutorialCard").hidden,
    cameraName: document.querySelector("#cameraName")?.textContent,
    cameraResults,
    sceneLoaded: !!document.querySelector("#world")?.hasLoaded,
    canvasCount: document.querySelectorAll("canvas").length
  }), cameraResults);
  if (!result.sceneLoaded || !result.canvasCount) throw new Error("3D scene/canvas did not initialize");
  if (result.tutorialVisible) throw new Error("Tutorial remained visible after completing it");
  if (result.endScreenVisible) throw new Error("The first-night play session ended unexpectedly");

  phase = "mobile portrait and touch controls";
  const mobilePage = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  const mobileErrors = [];
  mobilePage.on("pageerror", error => mobileErrors.push(error.message));
  mobilePage.on("console", message => { if (message.type() === "error") mobileErrors.push(message.text()); });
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
  await mobilePage.waitForFunction(() => {
    const root=document.querySelector("#world")?.object3D?.getObjectByName("night-shift-entity-archive-gallery");
    return !!root&&["hush","moth","usher","tallow","wicker","sleeper","eyes"].every(key=>root.children.some(node=>node.name.startsWith("gallery-"+(key==="sleeper"?"chicas-cupcake":key))&&node.visible));
  }, null, {timeout:25000});
  const mobileGallery = await mobilePage.locator("#modelGalleryPanel").evaluate(el => {const r=el.getBoundingClientRect();return {width:r.width,height:r.height,viewport:[innerWidth,innerHeight]};});
  if (mobileGallery.width < mobileGallery.viewport[0]*.95 || mobileGallery.height < mobileGallery.viewport[1]*.40 || mobileGallery.height > mobileGallery.viewport[1]*.55) throw new Error("Mobile entity gallery bottom sheet is incorrectly sized: " + JSON.stringify(mobileGallery));
  const mobileSpecimenProjection=await mobilePage.locator("#world").evaluate(el=>{
    const THREE=AFRAME.THREE,root=el.object3D.getObjectByName("night-shift-entity-archive-gallery"),camera=document.querySelector("#playerCamera").components.camera.camera;
    root.updateMatrixWorld(true);camera.updateMatrixWorld(true);
    return root.children.filter(node=>node.visible&&node.name.startsWith("gallery-")).map(node=>{
      const bounds=new THREE.Box3().setFromObject(node),center=bounds.getCenter(new THREE.Vector3()).project(camera);
      return {name:node.name,x:(center.x+1)/2,y:(1-center.y)/2};
    });
  });
  if(mobileSpecimenProjection.length<7||mobileSpecimenProjection.some(p=>p.x<.04||p.x>.96||p.y<.02||p.y>.51))throw new Error("Portrait gallery specimens are clipped or hidden behind the bottom sheet: "+JSON.stringify(mobileSpecimenProjection));
  await mobilePage.screenshot({ path: "night-shift-mobile-gallery-audit.png", animations: "disabled" });
  await mobilePage.locator("#closeModelGallery").click();
  await mobilePage.waitForSelector("#menu:not([hidden])", { timeout: 5000 });
  await mobilePage.setViewportSize({width:844,height:390});
  await mobilePage.waitForTimeout(250);
  const mobileLandscape = await mobilePage.evaluate(() => {const menu=document.querySelector("#menu");return {viewport:[innerWidth,innerHeight],document:[document.documentElement.scrollWidth,document.documentElement.scrollHeight],menuClient:menu.clientHeight,menuScroll:menu.scrollHeight,overflow:getComputedStyle(menu).overflowY,content:document.querySelector(".main-menu-content")?.getBoundingClientRect().toJSON()};});
  if(mobileLandscape.document[0]>mobileLandscape.viewport[0]+2)throw new Error("Landscape menu creates horizontal overflow: "+JSON.stringify(mobileLandscape));
  if(mobileLandscape.menuScroll>mobileLandscape.menuClient+2&&!["auto","scroll"].includes(mobileLandscape.overflow))throw new Error("Short landscape menu clips content instead of allowing vertical scrolling: "+JSON.stringify(mobileLandscape));
  await mobilePage.screenshot({path:"night-shift-mobile-landscape-menu-audit.png",animations:"disabled"});
  await mobilePage.locator(".main-menu-foot").scrollIntoViewIfNeeded();
  const landscapeFooter=await mobilePage.locator(".main-menu-foot").evaluate(el=>{const r=el.getBoundingClientRect();return {top:r.top,bottom:r.bottom,viewport:innerHeight,visible:getComputedStyle(el).visibility!=="hidden"};});
  if(!landscapeFooter.visible||landscapeFooter.top<0||landscapeFooter.bottom>landscapeFooter.viewport+2)throw new Error("Landscape menu footer cannot be reached by scrolling: "+JSON.stringify({mobileLandscape,landscapeFooter}));
  await mobilePage.screenshot({path:"night-shift-mobile-landscape-menu-bottom-audit.png",animations:"disabled"});
  if (await mobilePage.locator("#shiftTitleCard").count()) throw new Error("Mobile entity gallery unexpectedly started a night");
  await mobilePage.setViewportSize({width:390,height:844});
  await mobilePage.locator("#clockIn").click();
  await mobilePage.waitForSelector("#officeUI:not([hidden])", { timeout: 15000 });
  await mobilePage.waitForFunction(() => document.body.dataset.gameState === "playing", null, { timeout: 15000 });
  await mobilePage.waitForTimeout(450);
  await mobilePage.waitForFunction(() => document.querySelector("#touchControls") && getComputedStyle(document.querySelector("#touchControls")).display !== "none", null, { timeout: 8000 });
  const mobileControls = await mobilePage.evaluate(() => ({visible:getComputedStyle(document.querySelector("#touchControls")).display!=="none",buttons:[...document.querySelectorAll("[data-touch-action]")].map(x=>x.dataset.touchAction),viewport:[innerWidth,innerHeight],canvas:!!document.querySelector("#world canvas")}));
  if (!mobileControls.visible || mobileControls.buttons.length < 6 || !mobileControls.canvas) throw new Error("Portrait touch controls or scene canvas are missing: " + JSON.stringify(mobileControls));
  if(!((await mobilePage.locator("#keyHint").textContent()).includes("DRAG TO LOOK")))throw new Error("Touch devices are still being shown desktop keyboard-look instructions");
  await mobilePage.screenshot({ path: "night-shift-mobile-office-audit.png", animations: "disabled" });
  await mobilePage.locator("#world canvas").evaluate(el => {
    const make=(type,x)=>new PointerEvent(type,{bubbles:true,pointerId:71,pointerType:"touch",clientX:x,clientY:420});
    el.dispatchEvent(make("pointerdown",145));
    window.dispatchEvent(make("pointermove",270));
    el.dispatchEvent(make("pointerup",270));
  });
  await mobilePage.waitForTimeout(500);
  const dragYaw = await mobilePage.locator("#playerCamera").evaluate(el => el.object3D.rotation.y * 180 / Math.PI);
  if (Math.abs(dragYaw) < 4) throw new Error("Touch drag did not turn the office camera: " + dragYaw);
  await mobilePage.locator('[data-touch-action="left"]').click();
  await mobilePage.locator('[data-touch-action="monitor"]').click();
  await mobilePage.waitForSelector("#cameraPanel:not([hidden])", { timeout: 8000 });
  await mobilePage.waitForTimeout(450);
  const mobileMonitorSnap = await mobilePage.locator("#cameraRig").evaluate(el => el.object3D.position.z);
  if (mobileMonitorSnap > -.5) throw new Error("Touch CAM did not move the player toward the monitor: " + mobileMonitorSnap);
  const mobileCamera = await mobilePage.locator("#cameraPanel").evaluate(el => { const r=el.getBoundingClientRect(); return {width:r.width,height:r.height,viewport:[innerWidth,innerHeight],display:getComputedStyle(el).display}; });
  if (mobileCamera.width < mobileCamera.viewport[0]*.95 || mobileCamera.height < mobileCamera.viewport[1]*.9) throw new Error("Portrait CCTV does not fit the viewport: " + JSON.stringify(mobileCamera));
  await mobilePage.screenshot({ path: "night-shift-mobile-cctv-audit.png", animations: "disabled" });
  await mobilePage.locator('[data-touch-action="flashlight"]').click();
  await mobilePage.locator('[data-touch-action="monitor"]').click();
  await mobilePage.waitForFunction(() => document.querySelector("#cameraPanel")?.hidden === true, null, { timeout: 8000 });
  await mobilePage.locator('[data-touch-action="flashlight"]').click();
  await mobilePage.waitForFunction(() => document.querySelector("#flashIndicator")?.classList.contains("on"), null, { timeout: 3000 });
  await mobilePage.locator('[data-touch-action="flashlight"]').click();
  await mobilePage.locator('[data-touch-action="generator"]').click();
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

  if (failures.length) throw new Error(failures.slice(0, 12).join("\n"));
  console.log(JSON.stringify({ status: "passed", url, result, browserErrors: failures }, null, 2));
} catch (error) {
  await page.evaluate(({phase,message,failures}) => { const panel=document.createElement("pre");panel.id="playtest-failure-overlay";panel.textContent="PLAYTEST FAILURE · "+phase+"\n"+message+"\n"+failures.slice(-8).join("\n");Object.assign(panel.style,{position:"fixed",zIndex:"999999",left:"12px",right:"12px",bottom:"12px",maxHeight:"34vh",overflow:"auto",padding:"12px",background:"#180d0d",color:"#fff",border:"2px solid #e56b5e",font:"12px monospace",whiteSpace:"pre-wrap"});document.body.append(panel);}, {phase,message:String(error),failures});
  await page.screenshot({ path: "night-shift-browser-test-failure.png", timeout: 15000, animations: "disabled" }).catch(error => console.log("failure screenshot failed", error.message));
  console.error("NIGHT SHIFT BROWSER TEST FAILED");
  console.error(error);
  console.error(failures.join("\n"));
  process.exitCode = 1;
} finally {
  await browser.close();
}
