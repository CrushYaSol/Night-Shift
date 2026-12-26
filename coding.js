(() => {
  "use strict";

  const $ = (id) => document.getElementById(id);
  const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n));
  const rand = (lo, hi) => lo + Math.random() * (hi - lo);
  const pick = (list) => list[Math.floor(Math.random() * list.length)];
  const HOUR_MS = 40000;
  const SHUTTER_OPEN_Y = 3.12;
  const CAMERA_FEED_WIDTH = 640;
  const CAMERA_FEED_HEIGHT = 480;
  const NIGHT_COUNT = 5;
  const SAVE_KEY = "nightShift3D_progress_v1";
  const SETTINGS_KEY = "nightShift3D_settings_v1";
  const LEGACY_SAVE_KEYS = ["nightShiftSave_v4", "nightShiftSave_v3", "nightShiftSave_v2"];
  const LEGACY_SETTINGS_KEYS = ["nightShiftSettings_v5", "nightShiftSettings_v4"];
  // Number cameras from the office outward: nearest pair first, then each deeper pair.
  const HOTKEY_CAMERAS = ["west", "east", "storage", "loading", "arcade", "kitchen", "stage", "backstage", "dining"];
  const cameraMapPoints = {
    stage:[104,150],backstage:[332,118],dining:[412,310],arcade:[92,390],kitchen:[400,518],
    storage:[98,676],loading:[406,710],west:[188,822],east:[334,822]
  };
  const cameraMapLinks = [["stage","backstage"],["backstage","dining"],["stage","arcade"],["arcade","storage"],["storage","west"],["dining","kitchen"],["kitchen","loading"],["loading","east"],["west","east"]];
  const cameraLabels = {stage:"MAIN STAGE",dining:"DINING ROOM",west:"WEST HALL",east:"EAST HALL",storage:"PARTS STORAGE",kitchen:"KITCHEN",arcade:"ARCADE",backstage:"BACKSTAGE",loading:"LOADING DOCK"};
  const cameraNumbers = {west:"01",east:"02",storage:"03",loading:"04",arcade:"05",kitchen:"06",stage:"07",backstage:"08",dining:"09"};

  const cameraNames = Object.fromEntries(Object.entries(cameraLabels).map(([key,label])=>[key,`CAM ${cameraNumbers[key]} / ${label}`]));

  const records = [
    { id:0, title:"STAFF MEMO 01", rarity:"COMMON", text:"The dining lights are to remain on until the last employee leaves. Do not count the chairs after midnight. The manager says the old building makes noises. The manager has never worked a night shift." },
    { id:1, title:"INCIDENT REPORT 04", rarity:"UNCOMMON", text:"A night guard reported hearing footsteps in a corridor whose camera showed no movement. The guard's chair was found facing the wall. The report was closed as a ventilation issue." },
    { id:2, title:"INVENTORY NOTE 09", rarity:"RARE", text:"Four costume heads were logged into storage. Five shadows were visible in the loading-bay photograph. The extra shadow was dismissed as a camera defect." },
    { id:3, title:"CAMERA TECH NOTE", rarity:"RARE", text:"If a frame shows the office from behind the guard, report it. Do not turn around to verify the image. There is no camera installed behind the desk." },
    { id:4, title:"FINAL ENTRY", rarity:"EPIC", text:"The old night logs end at 6:00 AM every morning. The locks show no record of anyone leaving. Your employee number is already in next week's rota." },
    { id:5, title:"MAINTENANCE REEL", rarity:"RARE", hidden:true, text:"STAFF DEMONSTRATION / UNOFFICIAL COPY — Every mascot is shown carrying an orange-tipped prop blaster for a staff party skit. The props were confiscated after the bear knocked over a camera. Inventory lists five props. The photograph shows six." },
    { id:6, title:"FAN SERVICE FILE", rarity:"UNCOMMON", hidden:true, text:"The desk fan was replaced three times in one month. Each work order is signed by the same technician. The signature belongs to an employee who left the company eleven years earlier." },
    { id:7, title:"WALL CLOCK NOTE", rarity:"EPIC", hidden:true, text:"A folded note was found behind the clock: 'The schedule is not written for the living. When the hands reach six, count the shadows again.' The paper is warm, as if it has just been printed." },
    { id:8, title:"UNREGISTERED FRAMES", rarity:"EPIC", hidden:true, text:"Three separate camera recordings contain a figure that does not appear in the building's motion logs. In each frame, the figure is standing where the night guard should be." },
    { id:9, title:"FILE ZERO", rarity:"LEGENDARY", hidden:true, text:"PERSONNEL FILE / SUBJECT: YOU. The fifth shadow was never an intruder. It was the guard, recorded from the wrong side of the camera. The building has been counting you as one of its mascots since your first clock-in. The empty chair is not waiting for the next employee. It is waiting for you to leave it." },
    { id:10, title:"STAFF MEMO 02", rarity:"COMMON", text:"Four heads in storage. Five shadows in the loading-bay photograph. Security says it is a lighting issue. Do not send the photograph to head office. Do not make a copy." },
    { id:11, title:"NIGHT LINE", rarity:"UNCOMMON", hidden:true, text:"PHONE LOG / 02:43 — The handset was lifted. No caller ID appeared. The recording contains nine seconds of room tone, followed by a chair rolling across a floor. The phone was disconnected from the wall at the time." },
    { id:12, title:"SERVICE DRAWER", rarity:"RARE", hidden:true, text:"A maintenance slip was folded behind the bottom drawer. It lists a repair to the office intercom, the west shutter, and a camera that does not exist on the floor plan. The technician's initials match the signature on the fan work orders." },
    { id:13, title:"INTERCOM TRACE", rarity:"EPIC", hidden:true, text:"INTERCOM DIAGNOSTIC — Three requests were sent from the office. Three replies were returned from an extension that was never installed. The final reply contains the sound of the office fan, recorded from directly behind the microphone." },
    { id:14, title:"LOCAL BROADCAST LOG", rarity:"UNCOMMON", hidden:true, text:"RADIO SERVICE NOTE — The late-night station was removed from the building's receiver list years ago. It still appears between two empty frequencies. The signal becomes clearer when the office is empty." },
    { id:15, title:"CUPCAKE INSPECTION REPORT", rarity:"RARE", hidden:true, text:"MAINTENANCE ADDENDUM — A recurring impact was recorded beneath the security desk whenever the monitor remained raised for extended periods. The technician recommended inspecting the cavity with a handheld lamp. The report was marked 'resolved' despite the inspection being cancelled." }
  ];
  const rarityClass = { COMMON:"common", UNCOMMON:"uncommon", RARE:"rare", EPIC:"epic", LEGENDARY:"legendary" };
  const hiddenRecordIds = [5, 6, 7, 8];
  const CUSTOM_ENTITY_DEFS = [
    {key:"hush",name:"Hush",detail:"Side-hall crawler"},
    {key:"eyes",name:"The Eyes",detail:"Monitor stillness event"},
    {key:"sleeper",name:"Chica's Cupcake",detail:"Staged desk-cavity cupcake animatronic"},
    {key:"moth",name:"Moth",detail:"Ceiling-vent intruder"},
    {key:"tallow",name:"Tallow",detail:"Flashlight exposure"},
    {key:"wicker",name:"The Wicker",detail:"Camera-frame threat"},
    {key:"usher",name:"The Usher",detail:"Camera-tracking attendant"},
    {key:"attendant",name:"The Attendant",detail:"Hidden fifth-shadow animatronic",secret:true}
  ];
  const DEFAULT_CUSTOM_LEVELS = {hush:6,eyes:5,sleeper:5,moth:5,tallow:5,wicker:5,usher:5,attendant:0};
  const nightMemos = {
    1: { title:"FIRST SHIFT", memo:"STAFF MEMO — The dining lights stay on until the last employee leaves. Do not count the chairs after midnight.", record:0 },
    2: { title:"SECOND SHIFT", memo:"STAFF MEMO — Four heads in storage. Five shadows in the loading-bay photograph. Security calls it a lighting issue.", record:10 },
    3: { title:"THIRD SHIFT", memo:"INCIDENT REPORT — A technician heard footsteps in a corridor whose camera showed no movement.", record:1 },
    4: { title:"FOURTH SHIFT", memo:"INVENTORY NOTE — The costume room was locked. Something inside moved the shelving overnight.", record:2 },
    5: { title:"FINAL SHIFT", memo:"FINAL ENTRY — Your employee number is already on next week's rota.", record:4 }
  };

  const incidents = {
    hush: { title:"It reached the doorway.", name:"HUSH", text:"The footsteps stopped. Hush was standing at the threshold, waiting for the door to remain open.", tip:"Listen for footsteps and identify the side. Press A to close the west shutter or D to close the east shutter." },
    moth: { title:"The vent gave way.", name:"MOTH", text:"The ceiling grille buckled above the desk. The scratching had been a warning, not a distraction.", tip:"Look up at the ceiling vent. Use F for a brief flashlight check, then press SPACE or tap VENT / the grille while still aiming at it to seal it. The vent cannot be sealed from another view." },
    tallow: { title:"Something followed the beam.", name:"TALLOW", text:"The light stayed on for too long. Tallow traced the beam back to your desk.", tip:"Use short flashlight bursts. When the amber warning appears, switch the flashlight off and wait for the exposure to cool." },
    usher: { title:"The Usher found an empty camera.", name:"THE USHER", text:"You lost the shape between feeds. It moved whenever you stopped watching its corridor.", tip:"Watch the camera feeds for a tall, rigid silhouette that changes location. Keep the correct channel selected until it retreats." },
    wicker: { title:"The frame went white.", name:"THE WICKER", text:"It stood perfectly still between camera frames. The flash came too late.", tip:"A dry shutter click means The Wicker is in the building. Find its camera and press F to flash it. It takes two flashes on Night 4 and three on Night 5." },
    eyes: { title:"It saw you move.", name:"THE EYES", text:"The static stopped. Five pupils fixed on the office. A faint mechanical scanning sweep began and continued until the eyes closed.", tip:"The static warning starts at two seconds on Night 1 and gets shorter on later nights. A continuous, softly sweeping mechanical sound means the Eyes are open: do not operate A/D, W, F, the camera keys, or Space. Wait for the scanning sound to stop before resuming. Moving the mouse to look around and inspecting ordinary office props are safe." },
    underdesk: { title:"Something was waiting below.", name:"CHICA'S CUPCAKE", text:"The tapping became a scrape. You lowered the monitor, but not quickly enough to see what had been holding the desk from underneath.", tip:"Long camera sessions and extended looks toward the ceiling vent wake Chica's Cupcake. When you hear tapping beneath the desk, lower the monitor, face forward, aim down and click or tap the cupcake to close its jaw and eyes one stage at a time." },
    attendant: { title:"The chair was not empty.", name:"THE ATTENDANT", text:"The auxiliary generator stopped. The figure in the camera feed crossed the last room without making a sound. When the lights returned, its place was empty and your chair was warm.", tip:"The Attendant advances through camera rooms while the auxiliary generator is offline. Keep the rear generator running; restoring it makes the figure retreat." },
    power: { title:"The building went dark.", name:"POWER FAILURE", text:"The monitor faded, then the desk fan slowed. Something moved in the silence that followed.", tip:"The base load never drops below one unit. Active systems compound on top of it; an illuminated auxiliary-load bar means the generator has stopped." }
  };

  const defaultSettings = { language:"en", sensitivity:55, volume:65, ambient:24, environment:38, hints:false, reduceMotion:false, accessibility:false, clock:"digital", performanceMode:"balanced" };
  let settings = { ...defaultSettings };
  let state = "menu";
  let night = 1, isTutorial = false, hour = 0, power = 100, elapsed = 0, lastTick = 0;
  let loop = null, timers = [], view = "front", cameraYaw = 0, cameraPitch = 0, parallaxTargetYaw = 0, parallaxTargetPitch = 0, cameraYawVelocity=0, cameraPitchVelocity=0;
  let cameraOpen = false, cameraChannel = "stage", flashlight = false, flashlightBattery = 100, flashExposure = 0, tallowWarned = false, tallowSide = "left", tallowProgress = 0;
  let eyesState = "idle", eyeTimer = 0, pupilTimer = 0, hushSide = "", hushAtDoor = false, hushVersion = 0;
  let mothActive = false, mothVersion = 0, mothMovementStep = 0, ventSealed = false, usherActive = false, usherChannel = "stage", usherProgress = 0, usherWatch = 0, usherVersion = 0;
  let wickerActive = false, wickerChannel = "storage", wickerFlashes = 0, wickerVersion = 0, wickerEncounters = 0, wickerRequiredFlashes=2;
  let leftDoorClosed = false, rightDoorClosed = false, fanOn = false;
  let generatorOn=true, generatorWarning=false, generatorLoadPenalty=false, generatorTimer=90, generatorTimerMax=90, generatorRotor=null, generatorStatusLight=null;
  let generatorCrankWheel=null,generatorHands=null,generatorKeyHeld=false,generatorFacing=false,generatorReturning=false,generatorReturnYaw=0,generatorReturnPitch=0,generatorCranking=false,generatorCrankElapsed=0,generatorCrankDuration=2.45;
  let deskLampOn = false, deskLampEl = null, deskLampBulb = null, phoneIndicator = null, phoneHandset = null;
  let phoneRinging = false, phoneAnswered = false, phoneCallAttempted = false, phoneRingUntil = 0, nextPhoneRingAt = 0;
  let drawerGroup = null, drawerNote = null, drawerNoteHit = null, drawerOpen = false, intercomLight = null, intercomClicks = 0, radioDial = null, radioClicks = 0;
  let storageDoorGroup = null, diningDoorGroup = null, storageDoorOpen = false, diningDoorOpen = false;
  let underDeskRoot=null, underDeskEyes=[], underDeskClaws=[], cupcakeJaw=null,cupcakeEyes=[],cupcakeLids=[],deskExposure=0,deskThreatStage=0,deskThreatCooldownUntil=0,deskRepels=0,deskThreatSoundAt=0;
  let galleryTab="models",galleryPreviousBackground=null,galleryPreviousCamera=null;
  let touchLookPointerId=null,touchLookIdentifier=null,touchLookLastX=0,touchLookLastY=0,fKeyDownAt=0,fLongPressed=false;
  let fanClicks = 0, clockClicks = 0, rareSightings = 0, armedEgg = false, discovered = [], deathLessons = [], completedNights = [];
  let finishedWeek = false, afterAction = "menu", tutorialStep = 0, tutorialChannels = new Set(), tutorialFlags = {left:false,right:false,front:false,westClosed:false,eastClosed:false,flash:false,cameras:false,vent:false};
  let customNightLevels={...DEFAULT_CUSTOM_LEVELS},customNightRunLevels={...DEFAULT_CUSTOM_LEVELS},customNightActive=false,customNightWins=0,customNightBest=0;
  let attendantActive=false,attendantProgress=0,attendantChannel="loading",attendantLastStage=0,attendantVersion=0;
  const AUDIO_ASSET_NAMES=["menu_theme","office_ambience","eyes_scan","moth_duct","hush_steps","shutter_close","vent_seal","generator_start","fan_switch","monitor_toggle","camera_flash","scare_hush","scare_moth","scare_usher","scare_tallow","scare_wicker","scare_sleeper","scare_eyes","fan_loop","generator_loop"];
  let audio = null, sfxBus = null, musicBus = null, ambienceBus=null, audioCompressor=null, audioReverb=null, audioReverbReturn=null, audioBuffers=new Map(), audioBufferPromises=new Map(), audioPreloadStarted=false, ambientNodes = [], adaptiveScoreNodes=[], adaptiveScoreActive=false, adaptiveScoreStep=0, fanOsc = null, eyesScanNodes = [], eyesScanGain = null;
  let assetLoopPlayers = new Map(), assetTemplates = {}, assetTemplatePromises = {}, assetMotionProfiles = {}, assetVisuals = {}, galleryAssetLoads = new Set(), environmentTextureCache = {}, characterTexturesRequested=false;
  let sceneEl, cameraEl, cameraRig, root, torchEl, torchFillEl, heldFlashlight, lampEl, fanRotor, clockHourHand, clockMinuteHand, leftShutter, rightShutter, ventCover, eyesGroup, eyesOpenGroup, eyesClosedGroup;
  let sceneInitialized = false, officeDust = null;
  let monitorFeedMesh=null, monitorMapMesh=null, monitorFlashMesh=null, monitorScanMesh=null, monitorFeedHudMesh=null, monitorMapCanvas=null, monitorMapContext=null, monitorMapTexture=null, monitorScanTexture=null, monitorFeedHudCanvas=null, monitorFeedHudContext=null, monitorFeedHudTexture=null;
  let cameraRenderTargets={}, cameraRenderCameras={}, cameraFallbackTextures={}, cameraViewSpecs={}, cameraRenderTested=new Set(), cameraRenderFallback=new Set(), cameraRenderAttempts={}, cameraRenderFallbackAt={}, monitorMapHits=[], monitorZoom=0, monitorZoomTarget=0, monitorFlashUntil=0, monitorSignalGlitchUntil=0, lastCameraRender=0, lastCameraPanelCopy=0, cameraPanelPixelBuffer=null, cameraPanelImageData=null;
  let galleryRoot=null, galleryModels={}, galleryCurrent=null, galleryCurrentKey="hush", galleryDrag=false, galleryLastX=0, galleryLastY=0, galleryBigPedestal=null, galleryRing=null, gallerySmallPedestals=[];
  let galleryReelPlaying=false, galleryReelStart=0, galleryReelDuration=3000, galleryReelModel=null, galleryReelBase=null;
  let deskLampPoint = null, deskLampGroup = null, phoneGroup = null, drawerHit = null, phoneHit = null, intercomHit = null, radioHit = null, ventSealIndicator=null, ventStatusLight=null, ventHitbox=null, ventSealStartedAt=0, lastVentPulseAt=0, ventAnimationFrame=0;
  const hallwayLights = [];
  const cameraRoomMotion={stageCurtains:[],backstageCostumes:[],diningBalloons:[],kitchenPans:[],kitchenSteam:[],arcadeScreens:[],loadingBeacons:[],storageHanging:[]};
  let nextCctvGlitchAt=0,cctvGlitchUntil=0;
  let entityEls = {}, interactiveEls = {}, lastToastTimer = null, animationFrame = 0, rareFrame = false;
  const animatronicRigs = {};
  let mothWingPivots = [], mothLegPivots = [];
  let nextLampFlicker = 0, lampFlickerUntil = 0, lampFlickerIntensity = .25;
  let hushApproach = 0, hushVisualProgress = 0, hushWalkStart = 0, hushWalkDuration = 8, hushRevealTriggered = false, hushLungeUntil = 0, nextServoAt = 0, activeScare = null, scareEffectTimer = null;
  let leftDoorImpactAt = -10, rightDoorImpactAt = -10, cameraTransitionTimer = null, monitorClosing = false;
  const gameEventTimers = new Set();
  function queueGameEvent(fn,delay){
    const id=setTimeout(()=>{gameEventTimers.delete(id);fn();},Math.max(0,delay));
    gameEventTimers.add(id);return id;
  }
  function clearGameEvents(){gameEventTimers.forEach(clearTimeout);gameEventTimers.clear();}

  function setHidden(id, value) { const el = $(id); if (el) el.hidden = !!value; }
  function toast(text, duration=2600) {
    // During a shift, let the room communicate through machinery, lighting and sound.
    // The dedicated tutorial card and archive UI carry their own necessary instructions.
    if(state==="playing")return;
    const el = $("toast"); if (!el) return;
    el.textContent = text; el.classList.add("visible");
    if (lastToastTimer) clearTimeout(lastToastTimer);
    lastToastTimer = setTimeout(() => el.classList.remove("visible"), duration);
  }
  function saveProgress() {
    const data = { night, discovered, deathLessons, completedNights, rareSightings, armedEgg, fanClicks, clockClicks, phoneAnswered, drawerOpen, intercomClicks, radioClicks, deskRepels, customNightLevels, customNightWins, customNightBest };
    try { localStorage.setItem(SAVE_KEY, JSON.stringify(data)); } catch (_) {}
  }
  function loadProgress() {
    let data = null;
    try { data = JSON.parse(localStorage.getItem(SAVE_KEY) || "null"); } catch (_) {}
    if (!data) {
      for (const key of LEGACY_SAVE_KEYS) {
        try { data = JSON.parse(localStorage.getItem(key) || "null"); if (data) break; } catch (_) {}
      }
    }
    if (!data || typeof data !== "object") return;
    night = clamp(Number(data.night) || 1, 1, NIGHT_COUNT);
    discovered = Array.isArray(data.discovered) ? [...new Set(data.discovered.map(Number).filter(n => Number.isInteger(n) && n >= 0 && n <= 15))] : [];
    deathLessons = Array.isArray(data.deathLessons) ? [...new Set(data.deathLessons.filter(k => incidents[k]))] : [];
    completedNights = Array.isArray(data.completedNights) ? [...new Set(data.completedNights.map(Number).filter(n => n >= 1 && n <= 5))] : [];
    rareSightings = Math.max(0, Number(data.rareSightings) || 0);
    armedEgg = !!data.armedEgg;
    fanClicks = Math.max(0, Number(data.fanClicks) || 0);
    clockClicks = Math.max(0, Number(data.clockClicks) || 0);
    phoneAnswered = !!data.phoneAnswered;
    intercomClicks = Math.max(0, Number(data.intercomClicks) || 0);
    radioClicks = Math.max(0, Number(data.radioClicks) || 0);
    deskRepels = Math.max(0, Number(data.deskRepels) || 0);
    customNightLevels={...DEFAULT_CUSTOM_LEVELS,...(data.customNightLevels&&typeof data.customNightLevels==="object"?data.customNightLevels:{})};
    for(const def of CUSTOM_ENTITY_DEFS)customNightLevels[def.key]=clamp(Math.round(Number(customNightLevels[def.key])||0),0,20);
    customNightWins=Math.max(0,Number(data.customNightWins)||0);customNightBest=Math.max(0,Number(data.customNightBest)||0);
    customNightRunLevels={...customNightLevels};
    if (rareSightings >= 3) unlockRecord(8, false);
    checkFileZero(false);
    // Migrate records 5+ safely; older builds accidentally filtered them out.
    saveProgress();
  }
  function hasBeatenCampaign(){return [1,2,3,4,5].every(n=>completedNights.includes(n));}
  function hasAllLore(){return records.every(record=>discovered.includes(record.id));}
  function customEntityLevel(key){return customNightActive?(customNightRunLevels[key]||0):0;}
  function isCustomNightUnlocked(){return hasBeatenCampaign();}
  function openCustomNightPanel(){
    if(!isCustomNightUnlocked()){toast("CUSTOM NIGHT IS NOT AVAILABLE YET.",1600);return;}
    renderCustomNightPanel();$("customNightPanel").hidden=false;
  }
  function renderCustomNightPanel(){
    const host=$("customNightRoster");if(!host)return;host.innerHTML="";
    const secret=hasAllLore();
    CUSTOM_ENTITY_DEFS.filter(def=>!def.secret||secret).forEach(def=>{
      const row=document.createElement("article");row.className="custom-entity-row"+(def.secret?" secret-unlocked":"");
      const head=document.createElement("div");head.className="custom-entity-head";
      const name=document.createElement("b");name.textContent=def.name;
      const value=document.createElement("output");value.className="custom-entity-value";value.id=`customLevel-${def.key}`;
      const level=clamp(Number(customNightLevels[def.key]??0),0,20);value.textContent=level===0?"OFF":String(level);
      head.append(name,value);
      const detail=document.createElement("small");detail.textContent=def.secret?"ALL 16 RECORDS RECOVERED · SECRET ANIMATRONIC":def.detail;
      const controls=document.createElement("div");controls.className="custom-entity-control";
      const off=document.createElement("span");off.textContent="OFF";
      const slider=document.createElement("input");slider.type="range";slider.min="0";slider.max="20";slider.step="1";slider.value=String(level);slider.setAttribute("aria-label",`${def.name} difficulty, zero turns this animatronic off`);slider.dataset.customLevel=def.key;
      const max=document.createElement("span");max.textContent="20";
      slider.addEventListener("input",()=>{const next=clamp(Number(slider.value)||0,0,20);customNightLevels[def.key]=next;value.textContent=next===0?"OFF":String(next);row.classList.toggle("disabled",next===0);saveProgress();});
      controls.append(off,slider,max);row.append(head,detail,controls);row.classList.toggle("disabled",level===0);host.append(row);
    });
    const locked=$("customSecretLocked");if(locked)locked.hidden=secret;
    const best=$("customNightBest");if(best)best.textContent=`CUSTOM CLEARS ${customNightWins} · BEST TOTAL ${customNightBest}`;
  }
  function updateCustomNightMenu(){
    const card=$("customNightCard");if(card)card.hidden=!isCustomNightUnlocked();
    const secretHint=$("customNightSecretHint");if(secretHint)secretHint.textContent=hasAllLore()?"THE ATTENDANT HAS BEEN ADDED TO THE ROSTER.":`SECRET ROSTER SLOT · ${discovered.length}/${records.length} FILES RECOVERED`;
  }
  function startCustomNight(){
    if(!isCustomNightUnlocked())return;
    if(!CUSTOM_ENTITY_DEFS.some(def=>customNightLevels[def.key]>0)){toast("SELECT AT LEAST ONE ANIMATRONIC.",1600);return;}
    customNightRunLevels={...customNightLevels};customNightActive=true;$ ("customNightPanel").hidden=true;startShift(5,false,true);
  }

  function readSettings() {
    let stored = null;
    try { stored = JSON.parse(localStorage.getItem(SETTINGS_KEY) || "null"); } catch (_) {}
    if (!stored) for (const key of LEGACY_SETTINGS_KEYS) { try { stored = JSON.parse(localStorage.getItem(key) || "null"); if (stored) break; } catch (_) {} }
    if (stored && typeof stored === "object") settings = { ...defaultSettings, ...stored };
    settings.language = ["en","es"].includes(settings.language) ? settings.language : "en";
    settings.sensitivity = clamp(Number(settings.sensitivity) || 55, 10, 100);
    settings.volume = clamp(Number(settings.volume ?? 65), 0, 100);
    settings.ambient = clamp(Number(settings.ambient ?? 24), 0, 100);
    settings.environment = clamp(Number(settings.environment ?? 38), 0, 100);
    settings.clock = settings.clock === "analog" ? "analog" : "digital";
    settings.performanceMode = ["quality","balanced","performance"].includes(settings.performanceMode) ? settings.performanceMode : "balanced";
  }
  const translations = {
    en:{clockIn:"CLOCK IN",practice:"TUTORIAL",continue:"CONTINUE SHIFT",manual:"FIELD MANUAL",settings:"SETTINGS",archive:"ENTITY GALLERY",clockMeta:"NIGHT 1 · BEGIN YOUR SHIFT",tutorialMeta:"NIGHT 0 · LEARN THE SYSTEMS",manualDesc:"Controls & procedures",settingsDesc:"Audio & display",archiveDesc:"Models & recovered files",subtitle:"The building closes at midnight. Your shift does not."},
    es:{clockIn:"REGISTRAR ENTRADA",practice:"TUTORIAL",continue:"CONTINUAR TURNO",manual:"MANUAL",settings:"AJUSTES",archive:"GALERÍA DE ENTIDADES",clockMeta:"NOCHE 1 · INICIAR TURNO",tutorialMeta:"NOCHE 0 · APRENDER LOS SISTEMAS",manualDesc:"Controles y procedimientos",settingsDesc:"Audio y pantalla",archiveDesc:"Modelos y archivos",subtitle:"El edificio cierra a medianoche. Tu turno no."}
  };
  function applyLanguage(){
    const t=translations[settings.language]||translations.en;
    $("clockInLabel").textContent=t.clockIn;
    $("practiceLabel").textContent=t.practice;
    $("clockInMeta").textContent=t.clockMeta;
    $("practiceMeta").textContent=t.tutorialMeta;
    $("continueShift").textContent=`${t.continue} · NIGHT ${Math.max(1,night)}`;
    $("openManualLabel").textContent=t.manual;$("openSettingsLabel").textContent=t.settings;$("openArchiveLabel").textContent=t.archive;
    $("openManualDesc").textContent=t.manualDesc;$("openSettingsDesc").textContent=t.settingsDesc;$("openArchiveDesc").textContent=t.archiveDesc;
    document.querySelector(".subtitle").textContent=t.subtitle;
  }
  function saveSettings() {
    try { localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings)); } catch (_) {}
    $("languageSetting").value = settings.language; $("clockSetting").value = settings.clock; $("performanceSetting").value = settings.performanceMode;
    $("sensitivitySetting").value = settings.sensitivity; $("sensitivityOutput").textContent = `${settings.sensitivity}%`;
    $("volumeSetting").value = settings.volume; $("volumeOutput").textContent = `${settings.volume}%`;
    $("ambientSetting").value = settings.ambient; $("ambientOutput").textContent = `${settings.ambient}%`;
    $("environmentSetting").value = settings.environment; $("environmentOutput").textContent = `${settings.environment}%`;
    $("hintSetting").checked = !!settings.hints; $("motionSetting").checked = !!settings.reduceMotion; $("accessibilitySetting").checked = !!settings.accessibility;
    if (sfxBus) sfxBus.gain.value = settings.volume / 100;
    if (musicBus) musicBus.gain.value = settings.ambient / 100;
    if (ambienceBus) ambienceBus.gain.value = settings.environment / 100;
    document.body.classList.toggle("reduce-motion", !!settings.reduceMotion);
    document.body.classList.toggle("accessibility-on", !!settings.accessibility);
    document.body.dataset.performance=settings.performanceMode;
    applyPerformanceMode();
    applyLanguage();
  }

  function unlockRecord(id, announce=true) {
    if (!discovered.includes(id)) { discovered.push(id); saveProgress(); if (announce) toast(`RECORD RECOVERED · ${records.find(r=>r.id===id)?.title || "UNKNOWN FILE"}`, 3600); checkFileZero(announce); return true; }
    return false;
  }
  function checkFileZero(announce=true) {
    if (hiddenRecordIds.every(id => discovered.includes(id)) && !discovered.includes(9)) {
      discovered.push(9); saveProgress();
      if (announce) toast("LEGENDARY RECORD RECOVERED · FILE ZERO", 5000);
      return true;
    }
    return false;
  }
  function recordMarkup(record) {
    const rarity = rarityClass[record.rarity] || "common";
    const row = document.createElement("article"); row.className = `archive-entry rarity-${rarity}`;
    const meta = document.createElement("b"); meta.textContent = `${record.rarity} · ${record.title}`;
    const body = document.createElement("span"); body.textContent = record.text;
    row.append(meta, body); return row;
  }
  function renderArchive() {
    const target = $("archiveEntries"); target.innerHTML = "";
    const visible = records.filter(r => discovered.includes(r.id)).sort((a,b)=>a.id-b.id);
    if (!visible.length) {
      const blank = document.createElement("p"); blank.textContent = "No records recovered. Some files are hidden behind events that do not appear in the employee manual."; target.append(blank);
    } else visible.forEach(r => target.append(recordMarkup(r)));
    const summary = $("sightingSummary"); summary.hidden = rareSightings <= 0;
    summary.textContent = rareSightings ? `UNREGISTERED SIGHTINGS · ${rareSightings} / 3` : "";
    renderGalleryArchive();
  }
  function renderGalleryArchive(){
    const target=$("galleryArchiveEntries");if(!target)return;target.innerHTML="";
    const visible=records.filter(r=>discovered.includes(r.id)).sort((a,b)=>a.id-b.id);
    if(!visible.length){const blank=document.createElement("p");blank.textContent="No recovered files. The facility index updates as records are found during shifts.";target.append(blank);}
    else visible.forEach(r=>target.append(recordMarkup(r)));
    const summary=$("gallerySightingSummary");if(summary)summary.textContent=`UNREGISTERED SIGHTINGS · ${rareSightings} / 3`;
    const lessonTarget=$("galleryLessonEntries");if(lessonTarget){lessonTarget.innerHTML="";if(!deathLessons.length){const p=document.createElement("p");p.textContent="No incidents logged.";lessonTarget.append(p);}else deathLessons.forEach(k=>{const row=document.createElement("article");row.className="lesson-entry";const b=document.createElement("b");b.textContent=incidents[k].name;const s=document.createElement("span");s.textContent=incidents[k].tip;row.append(b,s);lessonTarget.append(row);});}
    const progress=$("galleryProgress");if(progress){const reels=Object.keys(galleryUnlockRules).filter(isGalleryReelUnlocked).length;progress.textContent=`FILES ${discovered.length}/${records.length} · REELS ${reels}/7`; }
  }
  function setGalleryTab(tab){
    galleryTab=tab;
    $("galleryModelsPanel").hidden=tab!=="models";
    $("galleryRecordsPanel").hidden=tab!=="records";
    document.body.classList.toggle("gallery-records-mode",tab==="records");
    document.querySelectorAll("[data-gallery-tab]").forEach(b=>b.classList.toggle("selected",b.dataset.galleryTab===tab));
    if(tab==="records")renderGalleryArchive();
  }

  function renderLessons() {
    const panel = $("lessonPanel"), target = $("lessonEntries"); target.innerHTML = "";
    if (!deathLessons.length) { panel.hidden = true; return; }
    panel.hidden = false;
    deathLessons.forEach(k => {
      const row = document.createElement("article"); row.className="lesson-entry";
      const title=document.createElement("b");title.textContent=incidents[k].name;
      const text=document.createElement("span");text.textContent=incidents[k].tip;
      row.append(title,text);target.append(row);
    });
  }
  function renderMenu() {
    state="menu";showScreen("menu");document.body.classList.remove("gallery-mode");$("modelGalleryPanel").hidden=true;if(root?.object3D)root.object3D.visible=true;if(galleryRoot)galleryRoot.visible=false;
    if(audio&&audio.state==="running")startMenuMusic();
    $("continueShift").hidden = !(night>1 || completedNights.length || discovered.length || deathLessons.length);
    applyLanguage();updateCustomNightMenu();
    renderArchive(); $("archivePanel").hidden=true; $("lessonPanel").hidden=true; document.body.classList.remove("gallery-records-mode"); renderGalleryArchive();
  }
  function resizeScene(){
    if(!sceneEl?.renderer)return;
    const host=$("game")||sceneEl;
    const bounds=host.getBoundingClientRect?.();
    const width=Math.max(1,Math.round(bounds?.width||window.innerWidth||document.documentElement.clientWidth||1));
    const height=Math.max(1,Math.round(bounds?.height||window.innerHeight||document.documentElement.clientHeight||1));
    const pixelCap=settings.performanceMode==="performance"?.72:settings.performanceMode==="quality"?1.5:1.15;
    sceneEl.renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,pixelCap));
    sceneEl.renderer.setSize(width,height,false);
    const canvas=sceneEl.canvas;if(canvas){canvas.style.width="100%";canvas.style.height="100%";}
    if(sceneEl.camera){
      sceneEl.camera.aspect=width/height;
      // Portrait phones have a very narrow horizontal field of view at the desktop
      // vertical FOV. Widen it moderately so the office remains legible without
      // forcing landscape orientation or stretching the scene.
      if((state==="playing"||state==="intro")&&!cameraOpen){
        const aspect=width/height;
        sceneEl.camera.fov=aspect<.82?clamp(52+(.82-aspect)*58,52,78):52;
      }
      sceneEl.camera.updateProjectionMatrix();
    }
    sceneEl.resize?.();
  }
  function showLoading(message="INITIALIZING SECURITY OFFICE"){
    const panel=$("loadingScreen");if(!panel)return;
    $("loadingStatus").textContent=message;$("loadingPercent").textContent="00%";
    panel.hidden=false;panel.classList.remove("loading-out");
    const started=performance.now();
    if(panel._progressTimer)clearInterval(panel._progressTimer);
    panel._progressTimer=setInterval(()=>{
      const p=clamp((performance.now()-started)/1650,0,.94);
      $("loadingPercent").textContent=`${String(Math.floor(p*100)).padStart(2,"0")}%`;
    },45);
  }
  function hideLoading(){
    const panel=$("loadingScreen");if(!panel||panel.hidden)return;
    if(panel._progressTimer)clearInterval(panel._progressTimer);
    $("loadingPercent").textContent="100%";panel.classList.add("loading-out");
    setTimeout(()=>{panel.hidden=true;panel.classList.remove("loading-out");},320);
  }
  function showBootError(message){
    hideLoading();
    const panel=$("bootError");if(!panel)return;
    panel.hidden=false;panel.textContent=`NIGHT SHIFT COULD NOT START THE 3D SCENE.\n\n${message}\n\nCheck that the A-Frame library loaded, then reload the CodeHS run page.`;
    console.error("Night Shift startup:",message);
  }
  function showScreen(which) {
    $("menu").hidden=which!=="menu";$("officeUI").hidden=which!=="office"&&which!=="gallery";$("endScreen").hidden=which!=="end";
    if(sceneEl){if(which==="office"||which==="gallery"){sceneEl.play?.();requestAnimationFrame(resizeScene);}else sceneEl.pause?.();}
  }

  function ensureAudio() {
    try {
      const AC=window.AudioContext||window.webkitAudioContext;if(!AC)return;
      if(!audio){
        audio=new AC();sfxBus=audio.createGain();musicBus=audio.createGain();ambienceBus=audio.createGain();
        sfxBus.gain.value=settings.volume/100;musicBus.gain.value=settings.ambient/100;ambienceBus.gain.value=settings.environment/100;
        audioCompressor=audio.createDynamicsCompressor();
        audioCompressor.threshold.value=-19;audioCompressor.knee.value=16;audioCompressor.ratio.value=2.35;
        audioCompressor.attack.value=.004;audioCompressor.release.value=.24;
        sfxBus.connect(audioCompressor);musicBus.connect(audioCompressor);ambienceBus.connect(audioCompressor);audioCompressor.connect(audio.destination);
        audioReverb=audio.createConvolver();
        const length=Math.max(1,Math.floor(audio.sampleRate*.82)),impulse=audio.createBuffer(2,length,audio.sampleRate);
        for(let channel=0;channel<2;channel++){const data=impulse.getChannelData(channel);for(let i=0;i<length;i++){const decay=Math.pow(1-i/length,2.8);data[i]=(Math.random()*2-1)*decay*.42;}}
        audioReverb.buffer=impulse;audioReverbReturn=audio.createGain();audioReverbReturn.gain.value=.085;
        audioReverb.connect(audioReverbReturn);audioReverbReturn.connect(audioCompressor);
      }
      if(audio.state==="suspended")audio.resume();
      preloadAudioAssets();
    }catch(_){audio=null;}
  }
  function assetAudioPath(name){return `assets/audio/${name}.ogg`;}
  function loadAssetBuffer(name){
    if(!audio||!AUDIO_ASSET_NAMES.includes(name))return Promise.resolve(null);
    if(audioBuffers.has(name))return Promise.resolve(audioBuffers.get(name));
    if(audioBufferPromises.has(name))return audioBufferPromises.get(name);
    const promise=fetch(assetAudioPath(name),{cache:"force-cache"}).then(response=>{if(!response.ok)throw new Error(`Audio asset unavailable: ${name}`);return response.arrayBuffer();})
      .then(bytes=>audio.decodeAudioData(bytes.slice(0))).then(buffer=>{audioBuffers.set(name,buffer);return buffer;}).catch(()=>null);
    audioBufferPromises.set(name,promise);return promise;
  }
  function preloadAudioAssets(){
    if(audioPreloadStarted||!audio)return;audioPreloadStarted=true;
    AUDIO_ASSET_NAMES.forEach(name=>loadAssetBuffer(name));
  }
  function connectAssetOutput(amp,panner,bus,reverbSend=.075){
    const destination=bus==="music"?musicBus:bus==="ambience"?ambienceBus:sfxBus,output=panner||amp;
    if(panner)amp.connect(panner);
    output.connect(destination);
    let send=null;
    if(audioReverb&&reverbSend>0){send=audio.createGain();send.gain.value=reverbSend;output.connect(send);send.connect(audioReverb);}
    return send;
  }
  function playAssetOneShot(name,{gain=.8,pan=0,bus="sfx",reverb=.075}={}){
    ensureAudio();
    if(!audio||document.body.classList.contains("muted"))return false;
    let source=null,amp=null,panner=null,send=null,element=null;
    try{
      const buffer=audioBuffers.get(name);
      amp=audio.createGain();amp.gain.setValueAtTime(clamp(gain,0,1.5),audio.currentTime);
      if(audio.createStereoPanner){panner=audio.createStereoPanner();panner.pan.value=clamp(pan,-1,1);}
      if(buffer){
        source=audio.createBufferSource();source.buffer=buffer;send=connectAssetOutput(amp,panner,bus,reverb);source.connect(amp);
        const cleanup=()=>{try{source.disconnect();amp.disconnect();panner?.disconnect();send?.disconnect();}catch(_){}};
        source.onended=cleanup;source.start(0);return true;
      }
      element=new Audio(assetAudioPath(name));element.preload="auto";element.loop=false;
      source=audio.createMediaElementSource(element);source.connect(amp);send=connectAssetOutput(amp,panner,bus,reverb);
      const cleanup=()=>{try{source.disconnect();amp.disconnect();panner?.disconnect();send?.disconnect();}catch(_){}};
      element.addEventListener("ended",cleanup,{once:true});element.addEventListener("error",cleanup,{once:true});
      const result=element.play();if(result?.catch)result.catch(()=>cleanup());return true;
    }catch(_){try{element?.pause();source?.disconnect();amp?.disconnect();panner?.disconnect();send?.disconnect();}catch(__){}return false;}
  }
  function startAssetLoop(name,{gain=.22,pan=0,bus="sfx"}={}){
    if(assetLoopPlayers.has(name))return true;
    ensureAudio();
    if(!audio||document.body.classList.contains("muted"))return false;
    let source=null,amp=null,panner=null,send=null,element=null;
    try{
      amp=audio.createGain();amp.gain.setValueAtTime(clamp(gain,0,1.5),audio.currentTime);
      if(audio.createStereoPanner){panner=audio.createStereoPanner();panner.pan.value=clamp(pan,-1,1);}
      const buffer=audioBuffers.get(name);
      if(buffer){
        source=audio.createBufferSource();source.buffer=buffer;source.loop=true;send=connectAssetOutput(amp,panner,bus,.035);source.connect(amp);
        const player={element:null,source,amp,panner,send,bufferSource:true};assetLoopPlayers.set(name,player);source.start(0);return true;
      }
      element=new Audio(assetAudioPath(name));element.preload="auto";element.loop=true;element.volume=1;
      source=audio.createMediaElementSource(element);source.connect(amp);send=connectAssetOutput(amp,panner,bus,.035);
      const player={element,source,amp,panner,send,bufferSource:false};assetLoopPlayers.set(name,player);
      element.addEventListener("error",()=>{if(assetLoopPlayers.get(name)===player)stopAssetLoop(name,0);},{once:true});
      const result=element.play();if(result?.catch)result.catch(()=>{if(assetLoopPlayers.get(name)===player)stopAssetLoop(name,0);});return true;
    }catch(_){try{element?.pause();source?.disconnect();amp?.disconnect();panner?.disconnect();send?.disconnect();}catch(__){}return false;}
  }
  function stopAssetLoop(name,fade=.16){
    const player=assetLoopPlayers.get(name);if(!player)return;
    assetLoopPlayers.delete(name);
    const duration=Math.max(.02,fade);
    try{
      const now=audio?.currentTime??0;player.amp.gain.cancelScheduledValues(now);player.amp.gain.setValueAtTime(Math.max(.0001,player.amp.gain.value),now);
      player.amp.gain.exponentialRampToValueAtTime(.0001,now+duration);
      if(player.bufferSource)try{player.source.stop(now+duration+.025);}catch(_){}
      setTimeout(()=>{try{player.element?.pause();if(player.element)player.element.currentTime=0;player.source.disconnect();player.amp.disconnect();player.panner?.disconnect();player.send?.disconnect();}catch(_){}},Math.max(40,duration*1000+35));
    }catch(_){try{player.element?.pause();player.source.disconnect();player.amp.disconnect();player.panner?.disconnect();player.send?.disconnect();}catch(__){}}
  }
  function stopAllAssetLoops(){Array.from(assetLoopPlayers.keys()).forEach(name=>stopAssetLoop(name,.08));}
  function startMenuMusic(){if(state==="menu"&&!document.body.classList.contains("muted")){ensureAudio();startAssetLoop("menu_theme",{bus:"music",gain:.74});}}

  function tone(freq,duration,type="sine",volume=.06,pan=0,endFreq=null,bus="sfx") {
    if(!audio||!sfxBus||document.body.classList.contains("muted")) return;
    try {
      const osc=audio.createOscillator(),gain=audio.createGain(),now=audio.currentTime;osc.type=type;osc.frequency.setValueAtTime(Math.max(1,freq),now);
      if(endFreq)osc.frequency.exponentialRampToValueAtTime(Math.max(1,endFreq),now+duration);
      gain.gain.setValueAtTime(Math.max(.0001,volume),now);gain.gain.exponentialRampToValueAtTime(.0001,now+duration);
      const dest=bus==="music"?musicBus:bus==="ambience"?ambienceBus:sfxBus;if(audio.createStereoPanner){const p=audio.createStereoPanner();p.pan.value=clamp(pan,-1,1);osc.connect(gain);gain.connect(p);p.connect(dest);}else{osc.connect(gain);gain.connect(dest);}
      osc.start(now);osc.stop(now+duration);
    }catch(_){}
  }
  function noise(duration=.25,volume=.05,pan=0,cutoff=3400,bus="sfx") {
    if(!audio||document.body.classList.contains("muted"))return;
    try{const len=Math.max(1,Math.floor(audio.sampleRate*duration)),buf=audio.createBuffer(1,len,audio.sampleRate),data=buf.getChannelData(0);for(let i=0;i<len;i++)data[i]=(Math.random()*2-1)*(1-i/len);const src=audio.createBufferSource(),filter=audio.createBiquadFilter(),gain=audio.createGain();src.buffer=buf;filter.type="bandpass";filter.frequency.value=cutoff;filter.Q.value=.7;gain.gain.value=volume;src.connect(filter);filter.connect(gain);const dest=bus==="music"?musicBus:bus==="ambience"?ambienceBus:sfxBus;if(audio.createStereoPanner){const p=audio.createStereoPanner();p.pan.value=clamp(pan,-1,1);gain.connect(p);p.connect(dest);}else gain.connect(dest);src.start();}catch(_){}
  }
  function startAmbience() {
    if(!audio)return;
    const assetStarted=startAssetLoop("office_ambience",{bus:"ambience",gain:.68});
    if(!assetStarted&&!ambientNodes.length){
      const a=audio.createOscillator(),b=audio.createOscillator(),g1=audio.createGain(),g2=audio.createGain(),filter=audio.createBiquadFilter();
      a.type="sine";a.frequency.value=43;b.type="triangle";b.frequency.value=52;g1.gain.value=.13;g2.gain.value=.055;filter.type="lowpass";filter.frequency.value=180;
      a.connect(g1);b.connect(g2);g1.connect(filter);g2.connect(filter);filter.connect(ambienceBus);a.start();b.start();ambientNodes=[a,b];
    }
    startAssetLoop("generator_loop",{bus:"sfx",gain:.12});
    function pulse(){if(state!=="playing")return;if(!assetStarted)tone(pick([82,98,110,146]),rand(1.1,2),"sine",.014,rand(-.25,.25),null,"ambience");queueGameEvent(pulse,rand(6500,10500));}queueGameEvent(pulse,3200);
  }
  function stopAdaptiveScore(){
    adaptiveScoreActive=false;
    adaptiveScoreNodes.forEach(node=>{try{node.gain.gain.cancelScheduledValues(audio.currentTime);node.gain.gain.setTargetAtTime(.0001,audio.currentTime,.16);node.osc.stop(audio.currentTime+.8);}catch(_){}});
    adaptiveScoreNodes=[];
  }
  function playAdaptiveNote(frequency,duration,level,wave="sine",pan=0){
    if(!audio||!musicBus||document.body.classList.contains("muted"))return;
    try{
      const now=audio.currentTime,osc=audio.createOscillator(),gain=audio.createGain(),filter=audio.createBiquadFilter();
      osc.type=wave;osc.frequency.setValueAtTime(frequency,now);
      filter.type="lowpass";filter.frequency.setValueAtTime(wave==="triangle"?820:520,now);filter.Q.value=.55;
      gain.gain.setValueAtTime(.0001,now);gain.gain.linearRampToValueAtTime(Math.max(.0001,level),now+Math.min(.9,duration*.3));
      gain.gain.setTargetAtTime(.0001,now+duration*.55,Math.max(.18,duration*.18));
      let output=gain;
      if(audio.createStereoPanner){const panner=audio.createStereoPanner();panner.pan.value=clamp(pan,-.8,.8);gain.connect(panner);output=panner;}
      osc.connect(filter);filter.connect(gain);output.connect(musicBus);
      const node={osc,gain};adaptiveScoreNodes.push(node);
      osc.onended=()=>{adaptiveScoreNodes=adaptiveScoreNodes.filter(item=>item!==node);try{osc.disconnect();filter.disconnect();gain.disconnect();}catch(_){}};
      osc.start(now);osc.stop(now+duration+1.1);
    }catch(_){}
  }
  function adaptiveDanger(){
    let danger=0;
    if(hushAtDoor)danger+=.48;else if(hushApproach>.25)danger+=.18;
    if(mothActive)danger+=.34;
    if(usherActive)danger+=.42;
    if(wickerActive)danger+=.38;
    if(eyesState==="open")danger+=.52;
    if(tallowProgress>.2)danger+=.25;
    if(deskThreatStage>0)danger+=.24;
    if(power<28)danger+=.16;
    if(generatorWarning||generatorLoadPenalty)danger+=.12;
    return clamp(danger,0,1);
  }
  function adaptiveScoreTick(){
    if(!adaptiveScoreActive)return;
    if(state!=="playing"){if(state==="paused")queueGameEvent(adaptiveScoreTick,1000);return;}
    const danger=adaptiveDanger(),rootNotes=[55,58.27,51.91,49],root=rootNotes[adaptiveScoreStep%rootNotes.length];
    const fifth=root*1.498,minorThird=root*1.189,upper=danger>.48?root*1.414:root*2;
    const melody=[220,261.63,233.08,196,174.61,207.65,185,164.81][adaptiveScoreStep%8];
    const base=.018+danger*.016;
    playAdaptiveNote(root,5.2,base,"sine",-.12);
    playAdaptiveNote(fifth,4.4,base*.52,"triangle",.14);
    if(danger>.18)playAdaptiveNote(minorThird*(danger>.62?1.059:1),3.1,base*(.48+danger*.18),"sine",.32);
    if(adaptiveScoreStep%2===0)playAdaptiveNote(upper,2.8,base*.32,"triangle",-.36);
    playAdaptiveNote(melody,2.6,.012+danger*.009,"triangle",.18);
    if(adaptiveScoreStep%3===1)playAdaptiveNote(melody*1.5,1.7,.0045+danger*.004,"sine",-.24);
    if(danger>.55){
      const pulse=audio.currentTime;
      [0,.38].forEach((offset,index)=>{
        const osc=audio.createOscillator(),gain=audio.createGain(),filter=audio.createBiquadFilter();
        osc.type="sine";osc.frequency.setValueAtTime(index?42:48,pulse+offset);filter.type="lowpass";filter.frequency.value=115;
        gain.gain.setValueAtTime(.0001,pulse+offset);gain.gain.linearRampToValueAtTime(.012+danger*.012,pulse+offset+.035);gain.gain.exponentialRampToValueAtTime(.0001,pulse+offset+.28);
        osc.connect(filter);filter.connect(gain);gain.connect(musicBus);osc.start(pulse+offset);osc.stop(pulse+offset+.31);
      });
    }
    adaptiveScoreStep++;
    queueGameEvent(adaptiveScoreTick,danger>.55?2900:danger>.2?3800:5200);
  }
  function startAdaptiveScore(){
    if(!audio||adaptiveScoreActive||document.body.classList.contains("muted"))return;
    adaptiveScoreActive=true;adaptiveScoreStep=0;adaptiveScoreTick();
  }
  function stopAmbience(){stopAdaptiveScore();ambientNodes.forEach(n=>{try{n.stop()}catch(_){}});ambientNodes=[];if(fanOsc){try{fanOsc.stop()}catch(_){}fanOsc=null;}stopAssetLoop("office_ambience",.28);stopAssetLoop("generator_loop",.22);stopAssetLoop("fan_loop",.18);stopAssetLoop("menu_theme",.3);}
  function setMuted(){document.body.classList.toggle("muted");const off=document.body.classList.contains("muted");if(sfxBus)sfxBus.gain.value=off?0:settings.volume/100;if(musicBus)musicBus.gain.value=off?0:settings.ambient/100;if(ambienceBus)ambienceBus.gain.value=off?0:settings.environment/100;toast(off?"SOUND OFF":"SOUND ON",1000);if(!off){tone(440,.06,"sine",.04);if(state==="menu")startMenuMusic();if(state==="playing")startAdaptiveScore();}}
  function playStaticWarning(duration=2){
    const d=clamp(duration,1.15,2);
    noise(d*.90,.095,0,3400);
    tone(78,d*.92,"sawtooth",.035,0,132);
    tone(183,Math.min(.74,d*.42),"triangle",.018,0,92);
  }
  function startEyesScanAudio(){
    stopEyesScanAudio();
    if(startAssetLoop("eyes_scan",{bus:"sfx",gain:.50}))return;
    if(!audio||!sfxBus||document.body.classList.contains("muted"))return;
    try{
      const now=audio.currentTime;
      const master=audio.createGain();
      master.gain.setValueAtTime(.0001,now);
      master.gain.exponentialRampToValueAtTime(.058,now+.24);
      const panner=audio.createStereoPanner?audio.createStereoPanner():null;
      if(panner){panner.pan.value=0;panner.connect(master);}
      const destination=panner||master;
      const scan=audio.createOscillator(),scanFilter=audio.createBiquadFilter(),scanGain=audio.createGain();
      const scanLfo=audio.createOscillator(),scanDepth=audio.createGain();
      scan.type="sine";scan.frequency.value=420;
      scanLfo.type="sine";scanLfo.frequency.value=.43;scanDepth.gain.value=138;
      scanLfo.connect(scanDepth);scanDepth.connect(scan.frequency);
      scanFilter.type="bandpass";scanFilter.frequency.value=760;scanFilter.Q.value=.72;scanGain.gain.value=.48;
      scan.connect(scanFilter);scanFilter.connect(scanGain);scanGain.connect(destination);

      const airBuffer=audio.createBuffer(1,audio.sampleRate,audio.sampleRate);
      const airData=airBuffer.getChannelData(0);
      for(let i=0;i<airData.length;i++)airData[i]=(Math.random()*2-1)*.42;
      const air=audio.createBufferSource(),airFilter=audio.createBiquadFilter(),airGain=audio.createGain();
      air.buffer=airBuffer;air.loop=true;airFilter.type="bandpass";airFilter.frequency.value=1750;airFilter.Q.value=.55;airGain.gain.value=.085;
      air.connect(airFilter);airFilter.connect(airGain);airGain.connect(destination);

      const motor=audio.createOscillator(),motorFilter=audio.createBiquadFilter(),motorGain=audio.createGain();
      motor.type="triangle";motor.frequency.value=88;motorFilter.type="lowpass";motorFilter.frequency.value=190;motorGain.gain.value=.13;
      motor.connect(motorFilter);motorFilter.connect(motorGain);motorGain.connect(destination);

      const panLfo=audio.createOscillator(),panDepth=audio.createGain();
      if(panner){panLfo.type="sine";panLfo.frequency.value=.19;panDepth.gain.value=.58;panLfo.connect(panDepth);panDepth.connect(panner.pan);panLfo.start(now);}
      master.connect(sfxBus);
      scan.start(now);scanLfo.start(now);air.start(now);motor.start(now);
      eyesScanGain=master;
      eyesScanNodes=[scan,scanLfo,air,motor,panLfo,scanFilter,scanGain,scanDepth,airFilter,airGain,motorFilter,motorGain,panDepth,panner,master].filter(Boolean);
    }catch(_){stopEyesScanAudio();}
  }
  function stopEyesScanAudio(){
    stopAssetLoop("eyes_scan",.13);
    const nodes=eyesScanNodes;eyesScanNodes=[];
    const master=eyesScanGain;eyesScanGain=null;
    if(!master){nodes.forEach(n=>{try{if(typeof n.stop==="function")n.stop();}catch(_){}try{n.disconnect();}catch(_){}});return;}
    try{
      const now=audio?.currentTime??0;
      master.gain.cancelScheduledValues(now);
      master.gain.setValueAtTime(Math.max(.0001,master.gain.value),now);
      master.gain.exponentialRampToValueAtTime(.0001,now+.13);
    }catch(_){}
    setTimeout(()=>nodes.forEach(n=>{try{if(typeof n.stop==="function")n.stop();}catch(_){}try{n.disconnect();}catch(_){}}),190);
  }
  function playSteps(side){const pan=side==="left"?-.82:.82;if(playAssetOneShot("hush_steps",{gain:.72,pan}))return;for(let i=0;i<3;i++)setTimeout(()=>{tone(67,.12,"sine",.09,pan,42);noise(.08,.028,pan,210)},i*570);}
  function playScratch(){noise(.32,.085,0,1550);tone(108,.3,"sawtooth",.03,0,76);}
  function playVentMovementCue(step){
    // Quiet panning makes the movement feel like it is travelling through the ductwork.
    const pans=[-.72,-.34,.28,.68,.42,-.24];
    const pan=pans[(step-1)%pans.length];
    if(playAssetOneShot("moth_duct",{gain:.28,pan}))return;
    tone(72+(step%3)*7,.22,"triangle",.018,pan,49);
    noise(.17,.018,pan,980);
    if(step%2===0)tone(245,.055,"sine",.008,pan,178);
  }
  function scheduleVentMovementCue(version,delay=1350){
    queueGameEvent(()=>{
      if(state!=="playing"||!mothActive||version!==mothVersion)return;
      mothMovementStep++;
      playVentMovementCue(mothMovementStep);
      const interval=Math.max(1800,rand(2600,3500)-(night-3)*220);
      scheduleVentMovementCue(version,interval);
    },delay);
  }
  function playChime(){tone(735,.25,"sine",.065,.25,610);setTimeout(()=>tone(550,.36,"sine",.06,-.25,410),270);}
  function playScare(who="hush"){
    const assetKey=who==="underdesk"?"sleeper":who;
    if(playAssetOneShot(`scare_${assetKey}`,{gain:.92,pan:who==="hush"?-.18:who==="moth"?.38:who==="usher"?-.32:who==="wicker"?.28:0}))return;
    if(who==="eyes"){
      noise(.34,.19,0,7200);tone(1180,.38,"sine",.10,0,90);
      setTimeout(()=>{tone(64,.74,"sawtooth",.18,0,29);noise(.42,.16,0,3600);},120);
      return;
    }
    const pan=who==="hush"?-.22:who==="moth"?.45:who==="usher"?-.42:who==="wicker"?.35:0;
    tone(who==="moth"?740:who==="wicker"?135:205,.12,"square",.055,pan,who==="moth"?220:66);
    noise(.22,.13,pan,who==="moth"?5200:2600);
    setTimeout(()=>{tone(who==="usher"?88:who==="wicker"?310:who==="moth"?1180:245,.52,"sawtooth",.17,pan,who==="moth"?180:42);noise(.62,.24,pan,1900);},90);
    setTimeout(()=>{tone(39,.72,"sine",.15,0,21);noise(.24,.12,-pan,6400);},210);
  }

  function aEntity(parent, tag, attrs={}, id=null) {
    const el=document.createElement(tag); if(id)el.id=id;
    for(const [k,v] of Object.entries(attrs))el.setAttribute(k,v);
    parent.appendChild(el); return el;
  }
  // Static 3D signage is painted to local canvas textures instead of A-Frame's
  // default a-text Roboto MSDF font, which otherwise downloads a remote web font.
  // This keeps every in-world label available when that font host is blocked.
  function canvasLabel(parent, attrs={}, id=null) {
    const value=String(attrs.value??"");
    const lines=value.split("\n");
    const width=Math.max(.1,Number(attrs.width)||1);
    const align=attrs.align||"left";
    const color=attrs.color||"#ffffff";
    const family='Arial, Helvetica, sans-serif';
    const canvas=document.createElement("canvas");
    canvas.width=1024;
    const ctx=canvas.getContext("2d");
    let fontSize=76;
    const fontFor=size=>`600 ${size}px ${family}`;
    ctx.font=fontFor(fontSize);
    const longest=Math.max(1,...lines.map(line=>ctx.measureText(line).width));
    if(longest>944)fontSize=Math.max(18,fontSize*944/longest);
    const lineHeight=Math.ceil(fontSize*1.22);
    const padY=Math.max(16,Math.round(fontSize*.22));
    canvas.height=Math.max(64,lines.length*lineHeight+padY*2);
    ctx.font=fontFor(fontSize);
    ctx.fillStyle=color;
    ctx.textAlign=align;
    ctx.textBaseline="middle";
    ctx.imageSmoothingEnabled=true;
    ctx.imageSmoothingQuality="high";
    const x=align==="center"?canvas.width/2:align==="right"?canvas.width-40:40;
    const firstY=padY+lineHeight/2;
    lines.forEach((line,index)=>ctx.fillText(line,x,firstY+index*lineHeight,canvas.width-80));
    const texture=new THREE.CanvasTexture(canvas);
    texture.colorSpace=THREE.SRGBColorSpace;
    texture.minFilter=THREE.LinearFilter;
    texture.magFilter=THREE.LinearFilter;
    texture.generateMipmaps=true;
    const planeHeight=width*canvas.height/canvas.width;
    const material=new THREE.MeshBasicMaterial({map:texture,transparent:true,side:THREE.DoubleSide,depthWrite:false,toneMapped:false});
    const mesh=new THREE.Mesh(new THREE.PlaneGeometry(width,planeHeight),material);
    mesh.frustumCulled=false;
    const el=document.createElement("a-entity");
    if(id)el.id=id;
    if(attrs.position)el.setAttribute("position",attrs.position);
    if(attrs.rotation)el.setAttribute("rotation",attrs.rotation);
    el.setObject3D("mesh",mesh);
    parent.appendChild(el);
    return el;
  }
  function box(parent,id,pos,size,color,opts={}) {
    return aEntity(parent,"a-box",{position:pos,geometry:`primitive: box; width: ${size[0]}; height: ${size[1]}; depth: ${size[2]}`,material:`color: ${color}; roughness: ${opts.roughness??.88}; metalness: ${opts.metalness??.08}; ${opts.emissive?`emissive:${opts.emissive}; emissiveIntensity:${opts.emissiveIntensity??.4};`:""} ${opts.opacity!==undefined?`opacity:${opts.opacity}; transparent:true;`:""} side: double`,...(opts.shadow?{shadow:"cast:true; receive:true"}:{}) ,...(opts.rotation?{rotation:opts.rotation}:{})},id);
  }
  function sphere(parent,id,pos,scale,color,opts={}) {
    return aEntity(parent,"a-sphere",{position:pos,scale:scale.join(" "),material:`color:${color}; roughness:${opts.roughness??.72}; metalness:${opts.metalness??.03}; ${opts.emissive?`emissive:${opts.emissive}; emissiveIntensity:${opts.emissiveIntensity??.4};`:""} side:double`,...(opts.shadow?{shadow:"cast:true; receive:true"}:{})},id);
  }
  function cylinder(parent,id,pos,radius,height,color,rotation="0 0 0",opts={}) {
    return aEntity(parent,"a-cylinder",{position:pos,rotation,geometry:`primitive:cylinder; radius:${radius}; height:${height}; segments:20`,material:`color:${color}; roughness:${opts.roughness??.8}; metalness:${opts.metalness??.1}`,...(opts.shadow?{shadow:"cast:true; receive:true"}:{})},id);
  }
  function torus(parent,id,pos,radius,tube,color,rotation="0 0 0") {
    return aEntity(parent,"a-torus",{position:pos,rotation,geometry:`primitive:torus; radius:${radius}; radius-tubular:${tube}; segments-radial:8; segments-tubular:48`,material:`color:${color}; roughness:.55; metalness:.42`},id);
  }
  function plane(parent,id,pos,size,color,rotation="0 0 0",opacity=1) {
    return aEntity(parent,"a-plane",{position:pos,rotation,geometry:`primitive:plane; width:${size[0]}; height:${size[1]}`,material:`color:${color}; roughness:.9; side:double; opacity:${opacity}; transparent:${opacity<1}`},id);
  }
  function pointLight(parent,id,pos,color,intensity,distance,opts={}) {
    return aEntity(parent,"a-entity",{position:pos,light:`type:${opts.type||"point"}; color:${color}; intensity:${intensity}; distance:${distance}; decay:${opts.decay||2}; castShadow:${!!opts.shadow}`},id);
  }

  function buildStageSet() {
    // The main stage is a fully modeled 3D room surface, not a CSS camera illustration.
    box(root,"stagePlatform","0 .36 -6.38",[8.4,.34,.92],"#3b3024",{metalness:.12,shadow:true});
    box(root,"stageFrontTrim","0 .34 -5.91",[8.5,.16,.08],"#76583d",{metalness:.3});
    box(root,"stageBackdrop","0 1.95 -6.94",[8.7,3.55,.12],"#262a25");
    box(root,"stageCenterBackdrop","0 2.02 -6.85",[4.8,3.35,.035],"#34352d");
    for(const side of [-1,1]){
      const x=side*3.88;
      const curtain=box(root,`stageCurtain${side}`,`${x} 1.88 -6.72`,[.95,3.45,.20],side===-1?"#462a2a":"#332a29",{roughness:.98});
      cameraRoomMotion.stageCurtains.push({el:curtain,x,phase:side*.8});
      for(let i=0;i<5;i++)box(root,`stageCurtainFold${side}_${i}`,`${x+side*(i-2)*.15} 1.9 -6.58`,[.065,3.25,.045],side===-1?"#68403a":"#513a35");
      box(root,`stageSpeaker${side}`,`${side*4.65} 1.08 -6.25`,[.42,1.75,.46],"#161c1a",{metalness:.28});
      torus(root,`stageSpeakerCone${side}`,`${side*4.65} 1.28 -5.99`,.18,.025,"#69736c","90 0 0");
      torus(root,`stageSpeakerTweeter${side}`,`${side*4.65} .72 -5.99`,.08,.018,"#879087","90 0 0");
      pointLight(root,`stageSpot${side}`,`${side*2.7} 3.32 -5.8`,side===-1?"#b4c1ad":"#d0a56c",.42,7);
    }
    box(root,"stageValance","0 3.48 -6.69",[8.6,.36,.30],"#262d28");
    for(let i=0;i<13;i++)box(root,`stageValancePleat${i}`,`${-4.05+i*.675} 3.28 -6.48`,[.24,.24,.22],i%2?"#4c3630":"#362a27");
    // Three low display risers and a microphone stand give the stage recognizable depth.
    for(const [i,x] of [-2.45,0,2.45].entries()){
      cylinder(root,`stageRiser${i}`,`${x} .63 -6.15`,.62,.20,"#4a3d2f","0 0 0",{metalness:.18});
      torus(root,`stageRiserTrim${i}`,`${x} .74 -6.15`,.59,.025,"#9a805d");
    }
    cylinder(root,"stageMicStand","1.35 1.03 -5.92",.025,1.35,"#8a8b7e");
    sphere(root,"stageMicrophone","1.35 1.73 -5.92",[.085,.045,.055],"#252b29",{metalness:.65});
    box(root,"stageMusicStand","1.35 1.35 -5.82",[.46,.32,.055],"#252d29",{metalness:.25});
    // Hanging acoustic panels and colored practicals are visible from the stage camera.
    for(let i=0;i<7;i++){
      const x=-3.6+i*1.2;
      cylinder(root,`stageHanger${i}`,`${x} 3.62 -6.7`,.018,.35,"#5d6259");
      sphere(root,`stagePractical${i}`,`${x} 3.38 -6.7`,[.09,.07,.09],i%2?"#a45f48":"#b99a62",{emissive:i%2?"#7a3025":"#8c6d35",emissiveIntensity:.35});
    }
    pointLight(root,"stageWarmWash","0 2.8 -5.9","#b68a5e",.48,8);
  }

  function buildBackstageRoom() {
    const room=aEntity(root,"a-entity",{position:"0 0 -12.45"},"backstageRoom");
    box(room,"backstageFloor","0 -.025 0",[7.2,.08,6.0],"#171b18");
    box(room,"backstageCeiling","0 3.32 0",[7.2,.12,6.0],"#101512");
    box(room,"backstageRearWall","0 1.62 -2.95",[7.2,3.25,.12],"#282b26");
    for(const x of [-3.55,3.55])box(room,`backstageSideWall${x}`,`${x} 1.62 0`,[.12,3.25,6],"#202722");
    // Costume rails, hanging fabric, trunks and work lights give the room a distinct silhouette.
    for(const x of [-2.35,0,2.35]){
      cylinder(room,`backstageRackPost${x}`,`${x} 1.53 -1.65`,.045,3.0,"#697066");
      cylinder(room,`backstageRackBar${x}`,`${x} 3.02 -1.65`,.035,2.2,"#9a927e","0 0 90",{metalness:.5});
      for(let i=0;i<3;i++){
        const px=x-.72+i*.72;
        const costume=box(room,`backstageCostume${x}_${i}`,`${px} 1.95 -1.61`,[.42,1.95,.12],["#46302d","#343c37","#62513c"][(i+Math.round(x))%3+3%3]||"#46302d");
        cameraRoomMotion.backstageCostumes.push({el:costume,phase:px*.9+i*.7});
        sphere(room,`backstageHanger${x}_${i}`,`${px} 2.94 -1.61`,[.12,.035,.04],"#a69b83");
      }
    }
    for(let i=0;i<3;i++){
      const x=-2.3+i*2.3;
      box(room,`backstageTrunk${i}`,`${x} .46 1.45`,[1.35,.85,1.05],i===1?"#4b4030":"#333c36",{metalness:.18});
      box(room,`backstageTrunkBand${i}`,`${x} .47 .91`,[1.28,.07,.035],"#8b7754",{metalness:.45});
      box(room,`backstageLabel${i}`,`${x} .57 .88`,[.42,.18,.02],"#b6a989");
    }
    box(room,"backstageMirrorFrame","-3.12 2.0 -.25",[.12,1.55,1.05],"#786b51",{metalness:.35});
    box(room,"backstageMirror","-3.045 2.0 -.25",[.025,1.34,.86],"#41504a",{metalness:.7,roughness:.18});
    pointLight(room,"backstageWorkLight","0 3.05 -.8","#b89a69",.46,5);
    pointLight(room,"backstageExitGlow","3.15 2.6 2.1","#a84b39",.22,3);
    box(room,"backstageDoor","0 1.18 2.92",[1.45,2.35,.10],"#292f29",{metalness:.2});
    canvasLabel(room,{value:"STAFF ONLY",align:"center",color:"#b5a98b",width:1.4,position:"0 2.25 2.84"});
  }

  function buildKitchenRoom() {
    const room=aEntity(root,"a-entity",{position:"14.8 0 4.35"},"kitchenRoom");
    box(room,"kitchenFloor","0 -.025 0",[5.7,.08,5.9],"#252925");
    box(room,"kitchenCeiling","0 3.32 0",[5.7,.12,5.9],"#131917");
    box(room,"kitchenBackWall","0 1.62 2.92",[5.7,3.25,.12],"#343b35");
    for(const x of [-2.82,2.82])box(room,`kitchenSideWall${x}`,`${x} 1.62 0`,[.12,3.25,5.9],"#252d28");
    // Stainless prep island, sink, pass-through and hanging cookware.
    box(room,"kitchenPrepIsland","0 .98 .15",[3.6,.18,1.25],"#778078",{metalness:.68,roughness:.34});
    for(const x of [-1.52,1.52])for(const z of [-.3,.6])box(room,`kitchenIslandLeg${x}_${z}`,`${x} .49 ${z}`,[.10,.98,.10],"#505b55",{metalness:.62});
    box(room,"kitchenSink","-.95 1.09 .15",[.85,.08,.66],"#252e29",{metalness:.62});
    torus(room,"kitchenTap","-.95 1.28 -.05",.11,.018,"#a6afa2","90 0 0");
    box(room,"kitchenRange","1.05 .58 -1.95",[1.8,1.05,.82],"#3d4540",{metalness:.56});
    for(let i=0;i<4;i++)torus(room,`kitchenBurner${i}`,`${.42+(i%2)*.78} 1.13 ${-2.18+Math.floor(i/2)*.42}`,.17,.025,"#1a201d");
    box(room,"kitchenPassThrough","0 2.15 2.82",[2.75,.95,.06],"#111816");
    box(room,"kitchenMenuBoard","-1.65 2.55 -2.80",[1.15,.72,.06],"#202b24");
    for(let i=0;i<4;i++)box(room,`kitchenMenuLine${i}`,`-1.65 ${2.75-i*.16} -2.755`,[.72-i*.07,.018,.012],"#b8a881");
    for(let i=0;i<5;i++){
      const x=-1.8+i*.9;
      const pan=cylinder(room,`kitchenPan${i}`,`${x} 2.88 -.75`,.22,.045,"#59645e","90 0 0",{metalness:.72});
      cameraRoomMotion.kitchenPans.push({el:pan,phase:i*.72});
      cylinder(room,`kitchenPanHandle${i}`,`${x+.23} 2.88 -.75`,.025,.48,"#68736b","0 0 90",{metalness:.65});
    }
    box(room,"kitchenCart","2.02 .56 .95",[.78,.10,1.15],"#46514a",{metalness:.5});
    for(const y of [.20,.90])for(const z of [.50,1.40])cylinder(room,`kitchenCartWheel${y}_${z}`,`2.02 ${y} ${z}`,.09,.09,"#151b18","90 0 0",{metalness:.5});
    pointLight(room,"kitchenFluorescent","0 3.0 0","#a7b9aa",.60,6);
    pointLight(room,"kitchenPassLight","0 2.25 2.45","#c49d63",.22,3);
    for(let i=0;i<4;i++){
      const puff=aEntity(room,"a-sphere",{position:`${.82+(i%2)*.28} ${1.42+i*.17} ${-1.92+Math.floor(i/2)*.12}`,geometry:"primitive:sphere; radius:.12; segmentsWidth:10; segmentsHeight:8",material:"color:#b9c2bb; opacity:.11; transparent:true; roughness:1; depthWrite:false"},`kitchenSteam${i}`);
      cameraRoomMotion.kitchenSteam.push({el:puff,baseY:1.42+i*.17,phase:i*.8});
    }
  }

  function buildArcadeRoom() {
    const room=aEntity(root,"a-entity",{position:"14.8 0 -4.35"},"arcadeRoom");
    box(room,"arcadeFloor","0 -.025 0",[5.7,.08,5.9],"#211f22");
    box(room,"arcadeCeiling","0 3.32 0",[5.7,.12,5.9],"#111417");
    box(room,"arcadeBackWall","0 1.62 -2.92",[5.7,3.25,.12],"#25272d");
    for(const x of [-2.82,2.82])box(room,`arcadeSideWall${x}`,`${x} 1.62 0`,[.12,3.25,5.9],"#1b2024");
    const colors=["#456b63","#76534b","#756342","#4b5c76"];
    for(let i=0;i<4;i++){
      const x=-2.0+i*1.32;
      const cab=aEntity(room,"a-entity",{position:`${x} 0 ${-1.65+(i%2)*.8}`},`arcadeCabinet${i}`);
      box(cab,`arcadeCabinetBody${i}`,"0 1.05 0",[.88,2.05,.72],"#252a28",{metalness:.25});
      box(cab,`arcadeCabinetTop${i}`,"0 2.0 .05",[.94,.42,.76],colors[i],{metalness:.12});
      const screen=box(cab,`arcadeScreen${i}`,"0 1.45 .375",[.68,.63,.025],"#142c2a",{emissive:colors[i],emissiveIntensity:.72});
      cameraRoomMotion.arcadeScreens.push({el:screen,phase:i*1.6,base:.72});
      box(cab,`arcadeControl${i}`,"0 1.0 .42",[.68,.15,.18],"#151a18",{metalness:.35});
      sphere(cab,`arcadeStick${i}`,"-.18 1.10 .49",[.045,.12,.045],"#b7a275",{metalness:.45});
      for(let b=0;b<3;b++)sphere(cab,`arcadeButton${i}_${b}`,`${.05+b*.13} 1.10 .49`,[.045,.035,.025],["#b64e42","#9c8b54","#4e8174"][b],{emissive:["#7c241d","#625327","#28574a"][b],emissiveIntensity:.28});
    }
    for(let i=0;i<3;i++){
      cylinder(room,`arcadeStoolPost${i}`,`${-1.5+i*1.5} .42 1.5`,.055,.78,"#505a54", "0 0 0",{metalness:.5});
      cylinder(room,`arcadeStoolSeat${i}`,`${-1.5+i*1.5} .83 1.5`,.34,.10,"#3c4640");
    }
    box(room,"arcadePrizeCounter","0 .84 2.48",[2.35,1.45,.55],"#493a2f");
    box(room,"arcadePrizeGlass","0 1.63 2.48",[2.25,.14,.50],"#8c9e93",{opacity:.30});
    for(let i=0;i<6;i++)sphere(room,`arcadePrizeBall${i}`,`${-.82+(i%3)*.8} 1.18 ${2.31+Math.floor(i/3)*.2}`,[.13,.13,.13],["#8b5347","#9f8854","#526f65"][i%3]);
    pointLight(room,"arcadeNeonWash","-1.8 2.85 -2.3","#7e9f9b",.42,5);
    pointLight(room,"arcadeCounterGlow","1.8 2.6 2.3","#ba8555",.25,4);
  }

  function buildLoadingDock() {
    const room=aEntity(root,"a-entity",{position:"-14.8 0 4.2"},"loadingDockRoom");
    box(room,"loadingFloor","0 -.03 0",[5.9,.10,6.1],"#252923");
    box(room,"loadingCeiling","0 3.38 0",[5.9,.12,6.1],"#111714");
    box(room,"loadingBackWall","0 1.62 2.98",[5.9,3.25,.12],"#252c27");
    for(const x of [-2.92,2.92])box(room,`loadingSideWall${x}`,`${x} 1.62 0`,[.12,3.25,6.1],"#1c2420");
    box(room,"loadingRollerDoor","0 1.55 2.88",[3.85,2.85,.12],"#515a52",{metalness:.62});
    for(let i=0;i<13;i++)box(room,`loadingDoorSlat${i}`,`0 ${.30+i*.20} 2.79`,[3.7,.035,.025],i%2?"#788078":"#626c64",{metalness:.55});
    box(room,"loadingDockBumperL","-2.05 .52 2.70",[.24,.65,.28],"#252a26");box(room,"loadingDockBumperR","2.05 .52 2.70",[.24,.65,.28],"#252a26");
    for(let i=0;i<4;i++){
      const x=-1.9+(i%2)*2.3,z=-1.2+Math.floor(i/2)*1.65;
      box(room,`loadingPallet${i}`,`${x} .16 ${z}`,[1.45,.22,1.2],"#6a5136");
      for(let p=0;p<3;p++)box(room,`loadingPalletSlat${i}_${p}`,`${x-.52+p*.52} .30 ${z}`,[.12,.10,1.1],"#8b7048");
      box(room,`loadingCrate${i}`,`${x} .88 ${z}`,[1.10,1.05,.92],i%2?"#524936":"#47483a");
      box(room,`loadingCrateBand${i}`,`${x} .89 ${z+.47}`,[.95,.06,.025],"#a0804d",{metalness:.32});
    }
    for(let i=0;i<5;i++)box(room,`loadingFloorStripe${i}`,`${-2.25+i*1.12} .025 -2.82`,[.42,.012,.11],i%2?"#a18a54":"#292f28",{rotation:"0 0 0"});
    box(room,"loadingNotice","2.5 2.1 -2.86",[.55,.82,.06],"#8a7a5c");
    canvasLabel(room,{value:"RECEIVING\nAFTER HOURS",align:"center",color:"#29271f",width:.7,position:"2.5 2.12 -2.81"});
    pointLight(room,"loadingSodiumLamp","0 3.0 -1.8","#b78c55",.48,6);
    const beacon=aEntity(room,"a-entity",{position:"-2.45 2.92 -2.45"},"loadingWarningBeacon");
    cylinder(beacon,"loadingBeaconBase","0 -.10 0",.16,.12,"#333b35","0 0 0",{metalness:.55});
    const beaconGlass=sphere(beacon,"loadingBeaconGlass","0 .04 0",[.14,.20,.14],"#8b3028",{emissive:"#b83b2d",emissiveIntensity:.8,roughness:.25});
    cameraRoomMotion.loadingBeacons.push({el:beaconGlass,phase:0});
  }

  function buildFacilityDressing(){
    // Office maintenance panel: fuses, screw heads, wiring ducts and tiny status lamps.
    const panel=aEntity(root,"a-entity",{position:"5.06 0 -6.84"},"officeBreakerAssembly");
    box(panel,"officeBreakerBack","0 2.06 0",[1.18,1.22,.12],"#202924",{metalness:.34});
    box(panel,"officeBreakerDoor","0 2.06 .075",[1.04,1.08,.045],"#39443c",{metalness:.46});
    box(panel,"officeBreakerLabel","0 2.48 .105",[.76,.20,.012],"#9b9276");
    canvasLabel(panel,{value:"MAIN / AUX",align:"center",color:"#252820",width:.8,position:"0 2.47 .115"});
    for(let i=0;i<5;i++){
      const x=-.34+i*.17;
      box(panel,`officeFuse${i}`,`${x} 2.08 .112`,[.075,.36,.025],"#151c18",{metalness:.26});
      box(panel,`officeFuseLever${i}`,`${x} 2.10 .137`,[.046,.13,.025],i===2?"#7e5140":"#818a7e",{metalness:.62,rotation:`0 0 ${i%2?10:-8}`});
      sphere(panel,`officeFuseLamp${i}`,`${x} 1.83 .132`,[.025,.025,.012],i===2?"#a14e40":"#6a9879",{emissive:i===2?"#6a241e":"#315c40",emissiveIntensity:.24});
    }
    for(const x of [-.46,.46])for(const y of [1.58,2.54])cylinder(panel,`officeBreakerScrew${x}_${y}`,`${x} ${y} .125`,.025,.014,"#b3a88d","90 0 0",{metalness:.8});
    // The former rota prop was removed because its tiny unreadable text looked like a floating panel.
    // The long ceiling tray and dangling cable bundle were removed; they read as stray poles.
    box(root,"officePowerStrip","3.55 .065 -2.80",[1.05,.10,.24],"#171e1b",{metalness:.25});
    for(let i=0;i<5;i++)sphere(root,`officePowerStripLed${i}`,`${3.16+i*.19} .125 -2.80`,[.025,.018,.018],i===4?"#a44c40":"#678b73",{emissive:i===4?"#72291f":"#31533c",emissiveIntensity:.20});
    // A worn fluorescent housing contrasts with the warm desk lamp without brightening the room.
    box(root,"officeFluoroHousing","-2.95 3.49 -1.70",[2.05,.12,.42],"#333c36",{metalness:.4});
    box(root,"officeFluoroTube","-2.95 3.41 -1.70",[1.78,.035,.18],"#8f9a8a",{emissive:"#a9bba7",emissiveIntensity:.13});
    for(let i=0;i<3;i++)box(root,`officeFluoroGuard${i}`,`${-3.65+i*.70} 3.37 -1.70`,[.035,.09,.32],"#1c2520",{metalness:.48});
    // Spare endoskeleton parts on a backstage repair bench: unmistakably mechanical, not organic remains.
    const bench=aEntity(root,"a-entity",{position:"-2.35 0 -13.72"},"backstageRepairBench");
    box(bench,"repairBenchTop","0 1.02 0",[2.35,.14,.82],"#453e31",{metalness:.22});
    for(const x of [-1.02,1.02])for(const z of [-.30,.30])box(bench,`repairBenchLeg${x}_${z}`,`${x} .49 ${z}`,[.09,.98,.09],"#333c36",{metalness:.48});
    const torso=aEntity(bench,"a-entity",{position:"-.20 1.16 -.04",rotation:"8 0 84"},"spareMascotEndoskeletonTorso");
    sphere(torso,"spareEndoBearing","0 0 0",[.22,.22,.20],"#737c73",{metalness:.85,roughness:.3});
    cylinder(torso,"spareEndoSpine","0 -.18 0",.075,.52,"#5c665e","0 0 0",{metalness:.8});
    for(const side of [-1,1]){
      cylinder(torso,`spareEndoShoulder${side}`,`${side*.28} .12 0`,.11,.10,"#8b9388","0 0 90",{metalness:.82});
      cylinder(torso,`spareEndoArm${side}`,`${side*.47} -.08 0`,.065,.42,"#5c675f","0 0 ${side*74}",{metalness:.78});
      torus(torso,`spareEndoElbow${side}`,`${side*.65} -.24 0`,.07,.022,"#a18b66","90 0 0",{metalness:.8});
    }
    cylinder(bench,"spareMascotHeadStand",".74 1.18 0",.055,.34,"#747d71","0 0 0",{metalness:.75});
    const head=sphere(bench,"spareMascotMask",".74 1.39 0",[.28,.25,.22],"#8d8976",{metalness:.18,roughness:.84});
    box(bench,"spareMaskEyeSlotL",".63 1.40 .205",[.07,.045,.018],"#121817");box(bench,"spareMaskEyeSlotR",".84 1.40 .205",[.07,.045,.018],"#121817");
    // The loading bay has battered safety barriers and a hand pallet truck, not a generic empty warehouse.
    for(const x of [-2.35,2.35]){
      cylinder(root,`loadingBollard${x}`,`${x} .48 6.24`,.085,.92,"#8a7849","0 0 0",{metalness:.52});
      for(let i=0;i<3;i++)box(root,`loadingBollardStripe${x}_${i}`,`${x} .28+i*.22 6.24`,[.18,.07,.18],"#b18e4a",{metalness:.16});
    }
    box(root,"loadingPalletTruckBase","-1.12 .18 5.85",[1.10,.14,.58],"#4e5a50",{metalness:.55});
    cylinder(root,"loadingPalletTruckWheelA","-1.52 .11 5.64",.12,.10,"#171d1a","90 0 0",{metalness:.4});
    cylinder(root,"loadingPalletTruckWheelB","-.72 .11 5.64",.12,.10,"#171d1a","90 0 0",{metalness:.4});
    cylinder(root,"loadingPalletTruckHandle","-1.12 .78 5.52",.035,1.10,"#6a756d","0 0 0",{metalness:.55});
  }

  function buildOfficeDust(){
    const THREE=window.AFRAME?.THREE;if(!THREE||!root||officeDust)return;
    const count=52,positions=new Float32Array(count*3);
    for(let i=0;i<count;i++){
      positions[i*3]=rand(-4.9,4.9);
      positions[i*3+1]=rand(.42,3.34);
      positions[i*3+2]=rand(-5.7,1.55);
    }
    const geometry=new THREE.BufferGeometry();geometry.setAttribute("position",new THREE.BufferAttribute(positions,3));
    // Fine atmospheric dust is intentional; the distracting objects were ceiling hardware.
    const material=new THREE.PointsMaterial({color:0x9b927e,size:.0085,transparent:true,opacity:.075,depthWrite:false,sizeAttenuation:true});
    officeDust=new THREE.Points(geometry,material);officeDust.name="office-dust-motes";officeDust.visible=true;officeDust.frustumCulled=false;root.object3D.add(officeDust);
  }

  function applyPerformanceMode(){
    const renderer=sceneEl?.renderer,THREE=window.AFRAME?.THREE;
    if(renderer){
      const quality=settings.performanceMode==="quality";
      renderer.shadowMap.enabled=settings.performanceMode!=="performance";
      if(THREE)renderer.shadowMap.type=quality?THREE.PCFSoftShadowMap:THREE.PCFShadowMap;
      renderer.shadowMap.autoUpdate=false;renderer.shadowMap.needsUpdate=true;
      renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,settings.performanceMode==="performance"?.72:quality?1.5:1.15));
    }
    if(officeDust)officeDust.visible=settings.performanceMode!=="performance";
    const feedWidth=settings.performanceMode==="performance"?480:CAMERA_FEED_WIDTH;
    const feedHeight=settings.performanceMode==="performance"?360:CAMERA_FEED_HEIGHT;
    Object.values(cameraRenderTargets).forEach(target=>target.setSize(feedWidth,feedHeight));
    document.body.dataset.performance=settings.performanceMode;
  }
  function configureSceneRendering(){
    const renderer=sceneEl?.renderer,THREE=window.AFRAME?.THREE;if(!renderer||!THREE)return;
    renderer.shadowMap.enabled=settings.performanceMode!=="performance";renderer.shadowMap.type=settings.performanceMode==="quality"?THREE.PCFSoftShadowMap:THREE.PCFShadowMap;renderer.shadowMap.autoUpdate=false;renderer.shadowMap.needsUpdate=true;
    if(THREE.SRGBColorSpace)renderer.outputColorSpace=THREE.SRGBColorSpace;
    if(THREE.ACESFilmicToneMapping!==undefined)renderer.toneMapping=THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure=1.04;
    const practical=lampEl?.components?.light?.light;
    if(practical){
      practical.castShadow=true;
      practical.shadow.mapSize.set(768,768);
      practical.shadow.bias=-.00022;practical.shadow.normalBias=.018;practical.shadow.radius=3;
      if(practical.shadow.camera){practical.shadow.camera.near=.25;practical.shadow.camera.far=7.5;practical.shadow.camera.updateProjectionMatrix();}
    }
    root?.object3D?.traverse(node=>{if(node.isMesh)node.receiveShadow=settings.performanceMode!=="performance";});
    applyPerformanceMode();
  }

  function buildWorld() {
    if(!sceneEl||!root||root.dataset.built)return;
    root.dataset.built="yes";
    // Lift shadow detail enough to read the architecture; the flashlight adds a much brighter, directional pool.
    aEntity(root,"a-entity",{light:"type: ambient; color: #a8b4a8; intensity: .020"},"officeAmbientLight");
    aEntity(root,"a-entity",{light:"type: directional; color: #c2c9ba; intensity: .007",position:"-3 5 2",rotation:"-48 -28 0"},"officeFillLight");
    // Architecture: real geometry, not a stretched office background.
    plane(root,"officeFloor",`0 0 -1.8`,[12,17],"#171c1b","-90 0 0");
    plane(root,"officeCeiling","0 3.8 -1.8",[12,17],"#101516","90 0 0");
    box(root,"backWall","0 1.9 -7.1",[12,3.8,.24],"#202725");
    box(root,"backTrim","0 .16 -6.95",[12,.18,.08],"#39413b");
    // Ceiling beams, cable runs and acoustic panels break up the empty overhead space.
    for(let i=0;i<5;i++){
      const x=-4.8+i*2.4;
      if(i===2){
        // A structural opening above the desk keeps the ceiling vent physically clear.
        box(root,"ceilingCrossBeam2A","0 3.68 -5.45",[.12,.18,5.15],"#252d29",{metalness:.22});
        box(root,"ceilingCrossBeam2B","0 3.68 1.72",[.12,.18,5.86],"#252d29",{metalness:.22});
      }else box(root,`ceilingCrossBeam${i}`,`${x} 3.68 -1.8`,[.12,.18,12.9],"#252d29",{metalness:.22});
      if(i!==2)box(root,`ceilingPanel${i}`,`${x+.95} 3.70 -1.8`,[1.62,.055,11.9],"#1a211e");
    }
    cylinder(root,"officeConduitA","-4.9 3.42 -2.3",.055,9.6,"#4b554d","90 0 0",{metalness:.55});
    cylinder(root,"officeConduitB","4.9 3.42 -2.3",.055,9.6,"#4b554d","90 0 0",{metalness:.55});
    box(root,"rearCableTray","0 3.27 -6.72",[9.5,.12,.20],"#323b35",{metalness:.42});
    // Side halls: each corridor has its own architecture, lighting and environmental story.
    for(const side of [-1,1]){
      const x=side*6;
      box(root,`sideWall${side}A`,`${x} 1.9 -4.25`,[.24,3.8,5.5],side===-1?"#1a2221":"#202422");
      box(root,`sideWall${side}B`,`${x} 1.9 4.15`,[.24,3.8,5.7],side===-1?"#1a2221":"#202422");
      box(root,`doorPost${side}A`,`${x} 1.42 -1.18`,[.34,2.84,.24],"#46504a");
      box(root,`doorPost${side}B`,`${x} 1.42 1.18`,[.34,2.84,.24],"#46504a");
      box(root,`doorLintel${side}`,`${x} 2.88 0`,[.38,.26,2.6],"#515b53");
      // Physical roll-up security shutter. The assembly lifts into the header and drops flush to the floor.
      const shutter=aEntity(root,"a-entity",{position:`${side*5.78} ${SHUTTER_OPEN_Y} 0`},side===-1?"westShutterAssembly":"eastShutterAssembly");
      box(shutter,side===-1?"westShutterCore":"eastShutterCore","0 1.47 0",[.18,2.94,2.72],"#424b46",{metalness:.48,roughness:.62,shadow:true});
      box(shutter,side===-1?"westShutterInner":"eastShutterInner","0 1.41 .075",[.10,2.80,2.58],"#303a35",{metalness:.38});
      const shutterFaceX=-side*.078,shutterRibX=-side*.094,shutterRailX=side*.095;
      for(let slat=0;slat<14;slat++){
        const y=.11+slat*.205;
        box(shutter,`${side===-1?"west":"east"}ShutterSlat${slat}`,`${shutterFaceX} ${y} .115`,[.028,.048,2.53],slat%2?"#68736c":"#56615a",{metalness:.62,roughness:.48});
        box(shutter,`${side===-1?"west":"east"}ShutterRib${slat}`,`${shutterRibX} ${y-.025} .115`,[.014,.014,2.48],"#242c28",{metalness:.55});
      }
      for(const z of [-1.08,1.08])box(shutter,`${side===-1?"west":"east"}ShutterRail${z}`,`${shutterRailX} 1.47 ${z}`,[.04,2.88,.075],"#879086",{metalness:.72});
      const doorHit=box(root,side===-1?"westDoorHotspot":"eastDoorHotspot",`${side*5.55} 1.41 0`,[.54,3.02,2.90],"#ffffff",{opacity:0});
      doorHit.setAttribute("material","color:#fff;opacity:0;transparent:true;side:double");doorHit.classList.add("clickable");doorHit.dataset.action=side===-1?"door-left":"door-right";interactiveEls[side===-1?"door-left":"door-right"]=doorHit;
      // Status lamp sits just inside the office-side jamb, and tracks the shutter state.
      box(root,side===-1?"westDoorLampHousing":"eastDoorLampHousing",`${side*5.57} 2.22 -1.43`,[.16,.27,.14],"#202a25",{metalness:.45});
      sphere(root,`doorIndicator${side}`,`${side*5.47} 2.22 -1.43`,[.055,.075,.035],"#52675b",{emissive:"#314b3a",emissiveIntensity:.10});
      if(side===-1)leftShutter=shutter;else rightShutter=shutter;
      box(root,`corridorFloor${side}`,`${side*8.7} -.035 0`,[5.7,.08,2.55],"#0e1313");
      box(root,`corridorCeiling${side}`,`${side*8.7} 3.45 0`,[5.7,.12,2.55],"#0c1111");
      box(root,`corridorInnerWall${side}`,`${side*8.7} 1.72 -1.34`,[5.7,3.5,.14],side===-1?"#151d1c":"#1b201d");
      // Split the outer wall around an open side-room doorway.
      box(root,`corridorOuterWall${side}A`,`${side*7.35} 1.72 1.34`,[2.35,3.5,.14],"#151d1c");
      box(root,`corridorOuterWall${side}B`,`${side*10.88} 1.72 1.34`,[1.24,3.5,.14],"#151d1c");
      box(root,`corridorEnd${side}`,`${side*11.55} 1.72 0`,[.16,3.5,2.8],"#151d1c");
      // Floor inlays and a central worn runner help the hallway read at low light.
      box(root,`hallRunner${side}`,`${side*8.75} .012 0`,[5.35,.014,.72],side===-1?"#242722":"#252521");
      for(let i=0;i<5;i++){
        const px=side*(6.45+i*1.08);
        box(root,`hallFloorSeam${side}_${i}`,`${px} .018 0`,[.018,.008,2.45],"#3a4038");
        box(root,`hallRib${side}_${i}`,`${side*(6.65+i*1.18)} 1.75 -1.24`,[.08,3.3,.09],i%2?"#293330":"#1f2926");
      }
      // Service conduit and a second pipe run overhead.
      box(root,`hallCableTray${side}`,`${side*8.75} 3.22 -.92`,[5.55,.13,.23],"#303934",{metalness:.34});
      cylinder(root,`hallPipe${side}`,`${side*8.75} 3.04 .72`,.075,5.45,"#596058","0 0 90",{metalness:.62});
      cylinder(root,`hallCable${side}`,`${side*8.75} 2.98 .90`,.022,5.45,"#171d1b","0 0 90",{metalness:.1});
      // Small wall fixtures are intentionally dim; flashlight still matters.
      for(let i=0;i<2;i++){
        const lx=side*(7.85+i*2.05);
        const fixture=box(root,`hallSconce${side}_${i}`,`${lx} 2.70 -1.22`,[.42,.15,.10],i===0?"#8d7852":"#65746b",{metalness:.22});
        sphere(root,`hallSconceBulb${side}_${i}`,`${lx} 2.70 -1.13`,[.12,.06,.035],i===0?"#bda06b":"#91a99a",{emissive:i===0?"#b78a4b":"#718f85",emissiveIntensity:.055});
        const hl=pointLight(root,`hallLamp${side}_${i}`,`${lx} 2.64 -.88`,i===0?"#b19a6c":"#91a89a",.0012,2.4);
        hallwayLights.push(hl);
      }
      // End wall dressing differs so the two halls never look like mirrored copies.
      if(side===-1){
        box(root,"westNoticeFrame","-11.40 2.05 -.55",[.06,.92,.78],"#40392d");
        box(root,"westNoticePaper","-11.35 2.05 -.55",[.025,.78,.62],"#81785e");
        canvasLabel(root,{value:"STAFF ONLY\nNO ENTRY",align:"center",color:"#28271f",width:1.1,position:"-11.32 2.10 -.55",rotation:"0 90 0"});
        box(root,"westFloorDrain","-8.8 .025 -.45",[.85,.025,.22],"#333b35");
        for(let i=0;i<4;i++)box(root,`westDrainSlot${i}`,`${-9.16+i*.23} .043 -.45`,[.025,.008,.18],"#080c0b");
      }else{
        box(root,"eastPosterFrame","11.40 2.12 -.30",[.06,1.06,.82],"#493e30");
        box(root,"eastPosterPaper","11.35 2.12 -.30",[.025,.92,.68],"#6e5941");
        canvasLabel(root,{value:"PARTY\nROOM",align:"center",color:"#c5ac7d",width:1.2,position:"11.32 2.20 -.30",rotation:"0 -90 0"});
        box(root,"eastCableLoop","9.5 2.75 -.98",[1.55,.06,.05],"#5b5444");
        box(root,"eastWallPatch","10.5 1.12 -1.255",[.62,.78,.035],"#292d28");
      }
      // The side-room door is a real hinged panel, not a flat overlay.
      const roomDoor=aEntity(root,"a-entity",{position:`${side*9.39-.79} 0 1.40`},side===-1?"storageDoorAssembly":"diningDoorAssembly");
      // Hinge at the left edge; the leaf swings into the adjoining room.
      box(roomDoor,side===-1?"storageDoorLeaf":"diningDoorLeaf",".79 1.10 0",[1.58,2.18,.12],side===-1?"#343c35":"#493a2d",{metalness:.18,shadow:true});
      box(roomDoor,side===-1?"storageDoorInset":"diningDoorInset",".79 1.13 .075",[1.28,1.76,.035],side===-1?"#252d28":"#30291f");
      sphere(roomDoor,side===-1?"storageDoorKnob":"diningDoorKnob",`${1.32} 1.05 .14`,[.075,.075,.075],"#a28b60",{metalness:.72});
      const roomHit=box(roomDoor,side===-1?"storageDoorHitbox":"diningDoorHitbox",".79 1.10 .16",[1.58,2.18,.28],"#ffffff",{opacity:0});
      roomHit.setAttribute("material","color:#fff;opacity:0;transparent:true;side:double");roomHit.classList.add("clickable");roomHit.dataset.action=side===-1?"storage-door":"dining-door";
      interactiveEls[side===-1?"storage-door":"dining-door"]=roomHit;
      if(side===-1)storageDoorGroup=roomDoor;else diningDoorGroup=roomDoor;
      const sign=box(root,side===-1?"storageSign":"diningSign",`${side*9.025} 2.58 1.88`,[1.10,.26,.055],"#222a25");
      canvasLabel(root,{value:side===-1?"STORAGE":"DINING",align:"center",color:side===-1?"#c1b58e":"#d0b58b",width:1.5,position:`${side*9.025} 2.58 1.845`,rotation:"0 0 0"});
    }
    // Two small adjoining rooms provide depth beyond the side halls.
    // West: cold storage, spare costume parts and shelving.
    const storage=aEntity(root,"a-entity",{position:"-9.025 0 0"},"storageRoom");
    box(storage,"storageFloor","0 -.02 4.62",[4.7,.08,5.15],"#151b18");
    box(storage,"storageCeiling","0 3.28 4.62",[4.7,.12,5.15],"#0c1110");
    for(const sx of [-2.32,2.32])box(storage,`storageSideWall${sx}`,`${sx} 1.62 4.62`,[.12,3.25,5.15],"#1c2420");
    box(storage,"storageBackWall","0 1.62 7.18",[4.7,3.25,.12],"#1a211d");
    for(const sx of [-1.55,0,1.55]){
      box(storage,`storageRackUpright${sx}A`,`${sx-.55} 1.45 5.55`,[.09,2.85,.10],"#4b5148",{metalness:.45});
      box(storage,`storageRackUpright${sx}B`,`${sx+.55} 1.45 5.55`,[.09,2.85,.10],"#4b5148",{metalness:.45});
      for(let shelf=0;shelf<3;shelf++)box(storage,`storageShelf${sx}_${shelf}`,`${sx} ${.55+shelf*.82} 5.55`,[1.25,.07,.82],"#343d36",{metalness:.35});
    }
    for(let i=0;i<5;i++){
      const px=-1.65+(i%3)*1.58, pz=4.95+Math.floor(i/3)*1.05;
      box(storage,`storageCrate${i}`,`${px} ${.34+(i%2)*.15} ${pz}`,[.72,.66,.70],i%2?"#3c3a2c":"#4b4232");
      box(storage,`storageCrateBand${i}`,`${px} .37 ${pz+.355}`,[.62,.035,.018],"#806c47",{metalness:.4});
    }
    pointLight(storage,"storageCeilingLight","0 2.95 4.35","#82958a",.28,5);
    sphere(storage,"spareMaskOne","-1.55 2.26 5.48",[.22,.25,.15],"#bbb49c");
    sphere(storage,"spareMaskTwo",".0 2.26 5.48",[.22,.25,.15],"#8a9a8b");
    sphere(storage,"spareMaskThree","1.55 2.26 5.48",[.22,.25,.15],"#a78c68");
    const hangingHead=aEntity(storage,"a-entity",{position:"1.72 2.72 2.05"},"storageSuspendedAnimatronicHead");
    cylinder(hangingHead,"storageHeadCable","0 .22 0",.018,.46,"#59635a");
    sphere(hangingHead,"storageHeadShell","0 -.12 0",[.30,.34,.27],"#756b56",{roughness:.88});
    box(hangingHead,"storageHeadFace","0 -.15 .235",[.38,.20,.045],"#242b26");
    for(const side of [-1,1])sphere(hangingHead,`storageHeadEye${side}`,`${side*.105} -.12 .265`,[.055,.045,.025],"#9a4638",{emissive:"#9a342b",emissiveIntensity:.28});
    box(hangingHead,"storageHeadJaw","0 -.37 .22",[.28,.09,.10],"#4a4c41");
    cameraRoomMotion.storageHanging.push({el:hangingHead,phase:1.1});
    // East: dining room, party table, chairs and decorations.
    const dining=aEntity(root,"a-entity",{position:"9.025 0 0"},"diningRoom");
    box(dining,"diningFloor","0 -.02 4.62",[4.7,.08,5.15],"#28241d");
    box(dining,"diningCeiling","0 3.28 4.62",[4.7,.12,5.15],"#161612");
    for(const sx of [-2.32,2.32])box(dining,`diningSideWall${sx}`,`${sx} 1.62 4.62`,[.12,3.25,5.15],"#30291f");
    box(dining,"diningBackWall","0 1.62 7.18",[4.7,3.25,.12],"#33271e");
    box(dining,"partyTableTop","0 1.03 4.85",[3.35,.15,1.25],"#6a5038");
    for(const xLeg of [-1.35,1.35])for(const zLeg of [4.42,5.28])box(dining,`partyTableLeg${xLeg}_${zLeg}`,`${xLeg} .5 ${zLeg}`,[.13,1,.13],"#30271e");
    for(let i=0;i<4;i++){
      const sx=-1.35+i*.90;
      cylinder(dining,`partyPlate${i}`,`${sx} 1.13 4.82`,.22,.018,"#c1b9a4","0 0 0");
      cylinder(dining,`partyCup${i}`,`${sx} 1.24 4.82`,.065,.20,i%2?"#8b4b43":"#466b60");
      box(dining,`chairSeat${i}`,`${sx} .57 5.85`,[.58,.10,.58],"#47382b");
      box(dining,`chairBack${i}`,`${sx} .99 6.12`,[.58,.84,.10],"#4e3c2d");
      for(const lx of [-.22,.22])box(dining,`chairLeg${i}_${lx}`,`${sx+lx} .28 5.66`,[.075,.56,.075],"#30271f");
    }
    for(let i=0;i<5;i++){
      const x=-1.7+i*.85;
      const balloon=sphere(dining,`partyBalloon${i}`,`${x} ${2.5+(i%2)*.32} 2.8`,[.22,.30,.20],i%2?"#8c5149":"#a88b5b");
      cameraRoomMotion.diningBalloons.push({el:balloon,y:2.5+(i%2)*.32,phase:i*.9});
      cylinder(dining,`balloonString${i}`,`${x} 2.12 2.8`,.008,.48,"#8c8270");
    }
    pointLight(dining,"diningWarmLight","0 2.9 4.2","#b98b55",.42,6);
    // Ceiling service vent: a real recessed shaft with a hinged grille, directly above the office desk.
    box(root,"ventCeilingFrame","0 3.69 -2.05",[2.28,.16,1.72],"#59635d",{metalness:.48});
    box(root,"ventCeilingRecess","0 3.595 -2.05",[1.98,.035,1.42],"#030606");
    box(root,"ventCeilingInteriorBack","0 3.51 -2.68",[1.82,.12,.08],"#171d19");
    for(let i=0;i<6;i++){
      const x=-.73+i*.292;
      box(root,`ventCeilingBlade${i}`,`${x} 3.53 -2.05`,[.038,.042,1.08],i%2?"#748078":"#59645c",{metalness:.68,roughness:.42,rotation:`0 0 ${i%2?10:-10}`});
      box(root,`ventCeilingScrew${i}`,`${x} 3.49 -2.69`,[.026,.020,.020],"#b0a58b",{metalness:.78});
    }
    ventCover=box(root,"ventCover","0 3.76 -2.05",[2.18,.075,1.62],"#39443e",{metalness:.62,roughness:.48});
    ventCover.object3D.rotation.x=0;ventCover.object3D.visible=false;
    ventHitbox=box(root,"ventInteractionHitbox","0 3.575 -2.05",[1.94,.10,1.38],"#ffffff",{opacity:0});
    ventHitbox.setAttribute("material","color:#fff;opacity:0;transparent:true;side:double;depthWrite:false");
    ventHitbox.classList.add("clickable");ventHitbox.dataset.action="vent";interactiveEls.vent=ventHitbox;
    // Flush rectangular indicator beside the vent; no loose ball on the ceiling.
    box(root,"ventIndicatorHousing","1.02 3.565 -2.67",[.25,.075,.12],"#242b26",{metalness:.52});
    ventSealIndicator=box(root,"ventSealIndicator","1.02 3.565 -2.595",[.17,.042,.025],"#d49a4c",{emissive:"#d17a2d",emissiveIntensity:.72});
    ventSealIndicator.dataset.state="open";
    ventStatusLight=pointLight(root,"ventEmergency","1.02 3.55 -2.48","#d18a42",.28,1.15);ventStatusLight.dataset.role="vent-glow";
    buildStageSet();
    buildBackstageRoom();
    buildKitchenRoom();
    buildArcadeRoom();
    buildLoadingDock();
    buildFacilityDressing();
    // No vent camera: the ceiling vent is an office hazard, not part of the CCTV network.
    // Office skirting, worn tile seams and cable access panels.
    box(root,"officeSkirtingLeft","-5.86 .13 -1.8",[.08,.24,10.2],"#343d37");
    box(root,"officeSkirtingRight","5.86 .13 -1.8",[.08,.24,10.2],"#343d37");
    box(root,"officeFloorRunner","0 .012 -2.35",[7.9,.018,4.5],"#222720");
    for(let i=0;i<7;i++)box(root,`officeTileSeam${i}`,`${-4.5+i*1.5} .024 -2.2`,[.018,.008,8.1],"#343b33");
    box(root,"floorCablePlate","-4.9 .035 -3.9",[.55,.025,.72],"#343c36",{metalness:.5});
    for(let i=0;i<5;i++)box(root,`floorCableSlot${i}`,`${-5.12+i*.11} .051 -3.9`,[.026,.006,.58],"#101512");
    // Desk, monitor, paperwork and small physical props.
    box(root,"deskTop","0 .82 -3.75",[5.4,.18,1.95],"#30271d",{roughness:.65,shadow:true});
    for(const x of [-2.35,2.35])for(const z of [-4.45,-3.05])box(root,`deskLeg${x}_${z}`,`${x} .39 ${z}`,[.16,.78,.16],"#171b19",{shadow:true});
    box(root,"monitorBody","0 1.54 -4.66",[1.92,1.35,.28],"#171d1c",{metalness:.18});
    plane(root,"monitorGlass","0 1.57 -4.505",[1.65,1.05],"#030808","0 0 0");
    box(root,"monitorFoot","0 .99 -4.58",[.45,.28,.38],"#202725");
    box(root,"monitorBase","0 .91 -4.52",[.95,.09,.52],"#252c28");
    const screen=plane(root,"monitorClickable","0 1.57 -4.49",[1.62,1.02],"#05100e","0 0 0",.005);screen.classList.add("clickable");screen.dataset.action="monitor";interactiveEls.monitor=screen;
    // Chica’s cupcake: a small animatronic under the desk with staged jaw and eyelid movement.
    underDeskRoot=aEntity(root,"a-entity",{position:"0 .20 -2.93",visible:"false"},"underDeskCupcake");
    const THREE=window.AFRAME.THREE;
    const cupcake=new THREE.Group();cupcake.name="chicas-cupcake";underDeskRoot.object3D.add(cupcake);
    const wrapperMat=new THREE.MeshStandardMaterial({color:0xc28c84,roughness:.68,metalness:.08});
    const wrapperRibMat=new THREE.MeshStandardMaterial({color:0x765b52,roughness:.74,metalness:.12});
    const frostingMat=new THREE.MeshStandardMaterial({color:0xd5a1ad,roughness:.48,metalness:.04});
    const icingMat=new THREE.MeshStandardMaterial({color:0xe6bac2,roughness:.42,metalness:.03});
    const eyeWhiteMat=new THREE.MeshStandardMaterial({color:0xe9e3d5,roughness:.3});
    const pupilMat=new THREE.MeshStandardMaterial({color:0x17191b,roughness:.18});
    const mouthMat=new THREE.MeshStandardMaterial({color:0x160d12,roughness:.86});
    const wrapper=new THREE.Mesh(new THREE.CylinderGeometry(.19,.31,.42,32),wrapperMat);wrapper.position.y=.23;wrapper.castShadow=true;cupcake.add(wrapper);
    for(let i=0;i<12;i++){const a=i*Math.PI/6,r=.254;const rib=new THREE.Mesh(new THREE.BoxGeometry(.018,.34,.018),wrapperRibMat);rib.position.set(Math.cos(a)*r,.23,Math.sin(a)*r);rib.rotation.y=-a;cupcake.add(rib);}
    const paperRim=new THREE.Mesh(new THREE.TorusGeometry(.235,.025,8,32),wrapperRibMat);paperRim.rotation.x=Math.PI/2;paperRim.position.y=.445;cupcake.add(paperRim);
    const cake=new THREE.Mesh(new THREE.SphereGeometry(.29,28,20),frostingMat);cake.scale.set(1,.68,.88);cake.position.set(0,.50,0);cake.castShadow=true;cupcake.add(cake);
    for(let i=0;i<3;i++){const swirl=new THREE.Mesh(new THREE.SphereGeometry(.145-i*.018,20,14),i===2?icingMat:frostingMat);swirl.scale.set(1,.72,.95);swirl.position.set((i-1)*.105,.66+Math.abs(i-1)*.018,.025);cupcake.add(swirl);}
    const cherry=new THREE.Mesh(new THREE.SphereGeometry(.065,16,12),new THREE.MeshStandardMaterial({color:0x8d3437,roughness:.3,metalness:.04}));cherry.position.set(0,.79,.02);cupcake.add(cherry);
    const mouthSocket=new THREE.Mesh(new THREE.SphereGeometry(1,20,14),mouthMat);mouthSocket.scale.set(.17,.105,.035);mouthSocket.position.set(0,.43,.255);cupcake.add(mouthSocket);
    cupcakeJaw=new THREE.Group();cupcakeJaw.name="cupcake-lower-jaw";cupcakeJaw.position.set(0,.405,.25);cupcake.add(cupcakeJaw);
    const jaw=new THREE.Mesh(new THREE.SphereGeometry(1,20,14),frostingMat);jaw.scale.set(.18,.075,.045);jaw.position.set(0,-.045,.015);cupcakeJaw.add(jaw);
    const teeth=new THREE.Mesh(new THREE.BoxGeometry(.22,.035,.025),eyeWhiteMat);teeth.position.set(0,-.005,.045);cupcakeJaw.add(teeth);
    for(const side of [-1,1]){
      const eyeGroup=new THREE.Group();eyeGroup.position.set(side*.115,.625,.205);cupcake.add(eyeGroup);cupcakeEyes.push(eyeGroup);
      const white=new THREE.Mesh(new THREE.SphereGeometry(.073,20,16),eyeWhiteMat);white.scale.set(1,1,.52);eyeGroup.add(white);
      const pupil=new THREE.Mesh(new THREE.SphereGeometry(.032,16,12),pupilMat);pupil.position.set(0,-.004,.035);eyeGroup.add(pupil);
      const lid=new THREE.Mesh(new THREE.SphereGeometry(.078,18,12),frostingMat);lid.scale.set(1,.15,.56);lid.position.set(0,.035,.004);eyeGroup.add(lid);cupcakeLids.push(lid);
    }
    const cupcakeHit=box(root,"cupcakeInspectHit","0 .62 -2.68",[.78,.78,.42],"#fff",{opacity:0});cupcakeHit.setAttribute("material","color:#fff;opacity:0;transparent:true;side:double");cupcakeHit.classList.add("secret-target");cupcakeHit.dataset.action="sleeper-inspect";interactiveEls.sleeper=cupcakeHit;
    // The actual live camera picture and room map are 3D planes mounted on this physical CRT.
    buildMonitorSystem();
    // Keyboard and paper clutter make the desk feel used rather than staged.
    box(root,"keyboardBase","0 .965 -3.15",[1.12,.065,.42],"#171e1b",{metalness:.22});
    for(let row=0;row<3;row++)for(let col=0;col<12;col++)box(root,`keyboardKey${row}_${col}`,`${-.49+col*.089} 1.012 ${-3.30+row*.105}`,[.065,.025,.065],(row+col)%5===0?"#6b7468":"#343c36");
    box(root,"paperStack","1.22 .965 -4.10",[.72,.045,.60],"#b4a88b");
    box(root,"paperTop","1.18 .994 -4.08",[.65,.018,.53],"#d0c5a8");
    box(root,"folderCover","1.40 1.015 -4.35",[.62,.055,.46],"#66705a");
    cylinder(root,"penCup","-2.42 1.12 -3.48",.16,.30,"#353d37");
    for(let i=0;i<4;i++)cylinder(root,`deskPen${i}`,`${-2.52+i*.065} 1.38 -3.48`,.014,.42,i%2?"#a18b63":"#536e69",`0 0 ${-12+i*7}`);
    cylinder(root,"coffeeMug","-1.05 1.035 -3.08",.17,.25,"#433c32");torus(root,"coffeeMugHandle","-1.05 1.035 -2.90",.105,.035,"#433c32","90 0 0");
    // Desk lamp: a real adjustable task light with a clickable base switch.
    deskLampGroup=aEntity(root,"a-entity",{position:"-2.18 .91 -3.62"},"deskLampAssembly");
    cylinder(deskLampGroup,"deskLampBase","0 .035 0",.28,.07,"#29322c");
    cylinder(deskLampGroup,"deskLampStem","0 .42 0",.035,.75,"#50594f","0 0 -8",{metalness:.55});
    sphere(deskLampGroup,"deskLampJoint","-.055 .77 0",[.09,.09,.09],"#8c8060",{metalness:.68});
    cylinder(deskLampGroup,"deskLampArm","-.27 .84 0",.028,.48,"#596257","0 0 74",{metalness:.5});
    cylinder(deskLampGroup,"deskLampShade","-.49 .91 .02",.22,.18,"#464b3f","0 0 0",{metalness:.32});
    sphere(deskLampGroup,"deskLampBulb","-.49 .81 .04",[.075,.045,.075],"#c3a16b",{emissive:"#c79b57",emissiveIntensity:.55});
    deskLampBulb=$("deskLampBulb");
    deskLampPoint=pointLight(root,"deskTaskLight","-2.67 1.02 -3.56","#d8b981",0,4);
    const deskLampHit=box(deskLampGroup,"deskLampSwitchHit","0 .10 .13",[.45,.20,.36],"#fff",{opacity:0});deskLampHit.setAttribute("material","color:#fff;opacity:0;transparent:true;side:double");deskLampHit.classList.add("clickable");deskLampHit.dataset.action="desk-lamp";interactiveEls["desk-lamp"]=deskLampHit;
    // Rotary telephone; it rings on later shifts and can be answered manually.
    phoneGroup=aEntity(root,"a-entity",{position:".95 .91 -3.35"},"deskTelephone");
    box(phoneGroup,"phoneBase","0 .07 0",[.62,.14,.40],"#252c29",{metalness:.22});
    box(phoneGroup,"phoneDialFace","0 .155 .02",[.43,.035,.29],"#41483f");
    for(let i=0;i<9;i++)cylinder(phoneGroup,`phoneKey${i}`,`${-.15+(i%3)*.15} .185 ${-.065+Math.floor(i/3)*.09}`,.035,.018,i===4?"#a28b62":"#171d1a");
    phoneHandset=aEntity(phoneGroup,"a-entity",{position:"0 .27 -.06"},"phoneHandset");
    box(phoneHandset,"phoneHandsetBody","0 0 0",[.60,.09,.11],"#171d1b");
    cylinder(phoneHandset,"phoneEarpieceL","-.27 0 0",.09,.10,"#101614","0 0 90");cylinder(phoneHandset,"phoneEarpieceR",".27 0 0",.09,.10,"#101614","0 0 90");
    phoneIndicator=sphere(phoneGroup,"phoneRingIndicator",".25 .19 .17",[.045,.045,.025],"#3b1c18",{emissive:"#9d3024",emissiveIntensity:.08});
    phoneHit=box(phoneGroup,"phoneHitbox","0 .19 .05",[.75,.42,.48],"#fff",{opacity:0});phoneHit.setAttribute("material","color:#fff;opacity:0;transparent:true;side:double");phoneHit.classList.add("clickable");phoneHit.dataset.action="phone";interactiveEls.phone=phoneHit;
    // Filing cabinet and a drawer that can actually slide out.
    const cabinet=aEntity(root,"a-entity",{position:"-4.82 0 -5.22"},"filingCabinet");
    box(cabinet,"cabinetBody","0 .98 0",[1.05,1.96,.86],"#343d37",{metalness:.38,shadow:true});
    for(let r=0;r<3;r++){
      const drawer=aEntity(cabinet,"a-entity",{position:`0 ${.42+r*.56} .45`},`cabinetDrawer${r}`);
      box(drawer,`cabinetDrawerFace${r}`,"0 0 0",[.94,.48,.08],r===2?"#414a40":"#3b443e",{metalness:.4});
      box(drawer,`cabinetDrawerLabel${r}`,"0 .07 .047",[.24,.09,.012],"#a99a73");
      box(drawer,`cabinetDrawerPull${r}`,"0 -.10 .075",[.22,.035,.035],"#92917b",{metalness:.75});
      if(r===2)drawerGroup=drawer;
    }
    drawerNote=box(drawerGroup,"cabinetHiddenSlip","0 .07 .19",[.62,.018,.38],"#d2c4a0");drawerNote.object3D.visible=false;
    canvasLabel(cabinet,{value:"MAINT.\nFILES",align:"center",color:"#292b23",width:.65,position:"0 .02 .68"});
    drawerHit=box(drawerGroup,"cabinetDrawerHit","0 0 .16",[.98,.48,.34],"#fff",{opacity:0});drawerHit.setAttribute("material","color:#fff;opacity:0;transparent:true;side:double");drawerHit.classList.add("clickable");drawerHit.dataset.action="drawer";interactiveEls.drawer=drawerHit;
    drawerNoteHit=box(drawerGroup,"cabinetSlipHit","0 .12 .22",[.68,.16,.40],"#fff",{opacity:0});drawerNoteHit.setAttribute("material","color:#fff;opacity:0;transparent:true;side:double");drawerNoteHit.classList.add("secret-target");drawerNoteHit.dataset.action="drawer-note";drawerNoteHit.object3D.visible=false;interactiveEls["drawer-note"]=drawerNoteHit;
    // Wall intercom with a physical push button. It returns tones, never spoken voice lines.
    const intercom=aEntity(root,"a-entity",{position:"5.70 2.04 -2.72",rotation:"0 -90 0"},"officeIntercom");
    box(intercom,"intercomPlate","0 0 0",[.72,.95,.10],"#3a433d",{metalness:.42});
    box(intercom,"intercomSpeaker","0 .22 .065",[.50,.29,.025],"#111714");
    for(let i=0;i<8;i++)box(intercom,`intercomSlot${i}`,`${-.19+(i%4)*.125} ${.16+Math.floor(i/4)*.09} .082`,[.075,.018,.012],"#68756b");
    sphere(intercom,"intercomButton","0 -.25 .095",[.105,.105,.045],"#7c4136",{emissive:"#8f302a",emissiveIntensity:.3});
    intercomLight=sphere(intercom,"intercomLight",".24 -.34 .085",[.032,.032,.018],"#6c2b22",{emissive:"#b43d32",emissiveIntensity:.12});
    intercomHit=box(intercom,"intercomHitbox","0 0 .13",[.82,1.04,.28],"#fff",{opacity:0});intercomHit.setAttribute("material","color:#fff;opacity:0;transparent:true;side:double");intercomHit.classList.add("clickable");intercomHit.dataset.action="intercom";interactiveEls.intercom=intercomHit;
    // A small tabletop radio can be tuned between dead frequencies.
    const radio=aEntity(root,"a-entity",{position:"-3.02 .91 -3.55"},"deskRadio");
    box(radio,"radioCase","0 .18 0",[.74,.38,.40],"#303934",{metalness:.25});box(radio,"radioGrille","0 .19 .21",[.48,.20,.025],"#101614");
    for(let i=0;i<7;i++)box(radio,`radioGrilleSlot${i}`,`${-.18+i*.06} .19 .23`,[.018,.16,.012],"#59645b");
    radioDial=torus(radio,"radioDial",".26 .19 .23",.075,.018,"#b29a69","90 0 0");
    sphere(radio,"radioPowerLed","-.28 .19 .23",[.025,.025,.018],"#547b60",{emissive:"#5cbb7b",emissiveIntensity:.4});
    radioHit=box(radio,"radioHitbox","0 .19 .26",[.82,.48,.18],"#fff",{opacity:0});radioHit.setAttribute("material","color:#fff;opacity:0;transparent:true;side:double");radioHit.classList.add("clickable");radioHit.dataset.action="radio";interactiveEls.radio=radioHit;
    // Chair, cable bundle and waste bin make the office feel occupied.
    cylinder(root,"chairPost","0 .48 -2.15",.075,.90,"#252d29");box(root,"chairSeat","0 .78 -2.15",[1.10,.17,.95],"#272d29");box(root,"chairBack","0 1.42 -2.62",[1.10,1.18,.16],"#303833");
    box(root,"chairBackInset","0 1.45 -2.52",[.78,.85,.035],"#1b2420");
    cylinder(root,"wasteBin","-4.3 .38 -2.35",.32,.72,"#222a26");
    // Maintenance clipboard on the back wall: a visible physical clue, but no gameplay instruction.
    box(root,"clipboardFrame","-.88 2.28 -6.91",[1.30,1.55,.065],"#675640");box(root,"clipboardPaper","-.88 2.28 -6.865",[1.14,1.39,.018],"#b8ad91");
    for(let i=0;i<6;i++)box(root,`clipboardLine${i}`,`-.88 ${2.70-i*.18} -6.845`,[.78-i*.035,.018,.008],"#696657");
    const clipHit=plane(root,"clipboardHit","-.88 2.28 -6.82",[1.25,1.50],"#fff","0 0 0",0);clipHit.setAttribute("material","color:#fff;opacity:0;transparent:true;side:double");clipHit.classList.add("clickable");clipHit.dataset.action="clipboard";interactiveEls.clipboard=clipHit;
    // Wall poster and warning note as in-world props.
    box(root,"posterFrame","-3.5 2.3 -6.93",[1.9,1.75,.08],"#403b31");plane(root,"posterPaper","-3.5 2.3 -6.875",[1.75,1.6],"#242824");
    canvasLabel(root,{value:"STAY\nALERT",align:"center",color:"#8a8b78",width:2.9,position:"-3.5 2.53 -6.82",rotation:"0 0 0"});
    box(root,"notePaper","3.25 2.35 -6.92",[1.1,1.3,.035],"#9a8b6d");
    canvasLabel(root,{value:"FOUR HEADS\nIN STORAGE",align:"center",color:"#28251d",width:1.0,position:"3.25 2.42 -6.88"});
    // Desk fan: cage and broad 3-blade rotor scaled to its cage, with actual rotation.
    const fan=aEntity(root,"a-entity",{position:"-1.83 1.62 -3.68",scale:"1.10 1.10 1"},"fanAssembly");
    // The base now sits on the desk and the broad blades nearly fill the photographed grille.
    cylinder(fan,"fanStand","0 -.31 0",.075,.65,"#343d39");cylinder(fan,"fanBase","0 -.66 .02",.43,.10,"#252d2a");
    torus(fan,"fanOuterRing","0 0 0",.65,.035,"#59645e");torus(fan,"fanInnerRing","0 0 .03",.52,.016,"#3f4b45");
    for(let i=0;i<14;i++){const ang=i*Math.PI/7;box(fan,`fanSpoke${i}`,`${Math.sin(ang)*.32} ${Math.cos(ang)*.32} .025`,[.024,.67,.025],"#49534e",{rotation:`0 0 ${i*180/7}`});}
    fanRotor=aEntity(fan,"a-entity",{position:"0 0 .075"},"fanRotor");
    for(let i=0;i<3;i++){
      const bladePivot=aEntity(fanRotor,"a-entity",{rotation:`0 0 ${i*120}`},`fanBladePivot${i}`);
      box(bladePivot,`fanBlade${i}`,"0 .30 0",[.31,.66,.055],"#182320",{metalness:.12});
      box(bladePivot,`fanBladeRib${i}`,"0 .30 .031",[.027,.56,.012],"#35413c",{metalness:.22});
    }
    sphere(fan,"fanHub","0 0 .13",[.15,.15,.11],"#9aa29a",{metalness:.35});
    const fanHit=sphere(fan,"fanHitbox","0 0 .02",[.94,.94,.28],"#ffffff",{opacity:0});fanHit.setAttribute("material","color:#ffffff;opacity:0;transparent:true;side:double");fanHit.classList.add("clickable");fanHit.dataset.action="fan";interactiveEls.fan=fanHit;
    // Wall clock built as separate 3D parts so the hands are animated, not baked into a picture.
    const clock= aEntity(root,"a-entity",{position:"4.35 2.72 -6.88"},"wallClock");
    cylinder(clock,"clockFace","0 0 0",.68,.10,"#b7b29c","90 0 0");torus(clock,"clockRim","0 0 .065",.68,.035,"#343d37");
    for(let i=0;i<12;i++){const a=i*Math.PI/6;box(clock,`clockTick${i}`,`${Math.sin(a)*.53} ${Math.cos(a)*.53} .075`,[.035,.11,.018],"#303832",{rotation:`0 0 ${-i*30}`});}
    const hourPivot=aEntity(clock,"a-entity",{position:"0 0 .105"},"clockHourPivot");
    const minutePivot=aEntity(clock,"a-entity",{position:"0 0 .12"},"clockMinutePivot");
    clockHourHand=hourPivot;clockMinuteHand=minutePivot;
    box(hourPivot,"clockHourHand","0 .15 0",[.055,.30,.025],"#17201c");
    box(minutePivot,"clockMinuteHand","0 .21 0",[.035,.42,.025],"#17201c");
    sphere(clock,"clockPin","0 0 .17",[.065,.065,.04],"#18201c");
    const clockHit=plane(clock,"clockHitbox","0 0 .16",[1.15,1.15],"#ffffff","0 0 0",0);clockHit.setAttribute("material","color:#fff;opacity:0;transparent:true;side:double");clockHit.classList.add("secret-target");clockHit.dataset.action="clock";interactiveEls.clock=clockHit;
    // Hidden desk mascot. No hover hint or hand cursor until the prop easter egg is found.
    const mascot=aEntity(root,"a-entity",{position:"2.1 1.06 -4.15",scale:".55 .55 .55"},"deskMascot");
    sphere(mascot,"mascotHead","0 .42 0",[.42,.38,.34],"#49352a");sphere(mascot,"mascotBody","0 -.05 0",[.32,.48,.29],"#4a372c");
    sphere(mascot,"mascotEyeL","-.15 .48 .29",[.055,.075,.035],"#eee2c4");sphere(mascot,"mascotEyeR",".15 .48 .29",[.055,.075,.035],"#eee2c4");cylinder(mascot,"mascotHat","0 .83 0",.25,.12,"#161a18");
    const mascotHit=sphere(mascot,"mascotHitbox","0 .35 .05",[.48,.75,.42],"#ffffff",{opacity:0});mascotHit.setAttribute("material","color:#fff;opacity:0;transparent:true;side:double");mascotHit.classList.add("secret-target");mascotHit.dataset.action="mascot";interactiveEls.mascot=mascotHit;
    // A slim rectangular industrial pendant: no circular cage or eye-like reflector.
    // The warm tube is shielded by a shallow metal hood and lights only the desk-side floor.
    const pendant=aEntity(root,"a-entity",{position:"0 3.77 .12"},"officePendantAssembly");
    box(pendant,"pendantCanopy","0 0 0",[.56,.055,.28],"#353d36",{metalness:.58});
    box(pendant,"pendantHousing","0 -.34 0",[1.18,.18,.48],"#3a433c",{metalness:.62,roughness:.5});
    box(pendant,"pendantShade","0 -.445 0",[1.05,.055,.39],"#6c6a55",{metalness:.48,roughness:.55});
    box(pendant,"pendantDiffuser","0 -.482 0",[.86,.018,.22],"#d3bd8c",{emissive:"#c6a66b",emissiveIntensity:.42,roughness:.32});
    for(const x of [-.48,.48])box(pendant,`pendantEndCap${x}`,`${x} -.45 0`,[.06,.075,.43],"#252e29",{metalness:.62});
    aEntity(root,"a-entity",{position:"0 .34 .12"},"pendantAim");
    lampEl=aEntity(root,"a-entity",{position:"0 2.98 .12",light:"type: spot; color: #d9b47e; intensity: .92; angle: 42; penumbra: .84; distance: 4.7; decay: 2; target: #pendantAim; castShadow: true"},"ceilingLamp");
    pointLight(root,"posterWash","-3.4 3.1 -5.7","#806b4b",.016,2.8);pointLight(root,"deskGlow","0 2.7 -3.6","#a68b60",.022,2.6);
    for(const side of [-1,1])pointLight(root,`officeSconce${side}`,`${side*5.4} 2.4 -1.0`,side===-1?"#a34c3e":"#687f76",.004,1.25);
    // Keep the warning stripe and service conduit as detail; the enclosed bay below
    // owns the floor, walls, ceiling and practical work light.
    box(root,"generatorBayWarningStripe","0 .035 5.25",[2.75,.018,.22],"#9a8050",{metalness:.15});
    cylinder(root,"generatorBayConduit","-3.42 2.92 5.55",.045,4.45,"#586158","90 0 0",{metalness:.65});
    for(let x of [-3.55,3.55])box(root,`generatorBayWallRib${x}`,`${x} 1.84 5.55`,[.08,3.55,5.0],"#343d36",{metalness:.48});
    // Waist-high power unit, sized for the operator rather than dominating the rear wall.
    // A compact, enclosed service bay gives the rear-facing view real depth and landmarks.
    box(root,"generatorBayBackWall","0 1.95 8.15",[7.4,3.9,.22],"#202824",{metalness:.12});
    box(root,"generatorBayLeftWall","-3.72 1.95 5.55",[.22,3.9,5.3],"#1a211e",{metalness:.12});
    box(root,"generatorBayRightWall","3.72 1.95 5.55",[.22,3.9,5.3],"#1a211e",{metalness:.12});
    box(root,"generatorBayCeiling","0 3.86 5.55",[7.4,.18,5.3],"#121916",{metalness:.18});
    box(root,"generatorBayFloor","0 .018 5.55",[7.3,.04,5.2],"#252b26",{roughness:.96});
    aEntity(root,"a-entity",{light:"type: point; color:#e4c995; intensity:1.35; distance:8.5; decay:1.7",position:"0 3.45 4.55"},"generatorBayLight");
    box(root,"generatorBayLampHousing","0 3.72 4.55",[.72,.12,.34],"#303a34",{metalness:.5});
    box(root,"generatorBayLampLens","0 3.64 4.55",[.58,.025,.22],"#d5c79d",{emissive:"#e5c991",emissiveIntensity:1.15});
    // Utility shelves and conduit fill the service bay without crowding the crank.
    for(const side of [-1,1]){
      const x=side*2.85;
      box(root,`generatorShelfFrame${side}`,`${x} 1.38 5.35`,[.12,2.42,1.55],"#39443d",{metalness:.58});
      for(const y of [.58,1.42,2.25])box(root,`generatorShelf${side}_${y}`,`${x-side*.10} ${y} 5.35`,[.42,.075,1.48],"#515c52",{metalness:.55});
      for(let i=0;i<3;i++)box(root,`generatorSpareCase${side}_${i}`,`${x-side*.25} ${.83+i*.13} ${4.95+i*.28}`,[.38,.22,.38],i===1?"#665b43":"#343d36",{metalness:.22});
      cylinder(root,`generatorBayPipe${side}`,`${side*3.42} 2.72 5.48`,.045,4.45,"#59645b","90 0 0",{metalness:.62});
    }
    for(let i=0;i<5;i++)box(root,`generatorFloorMark${i}`,`${-1.35+i*.68} .045 6.95`,[.32,.012,.08],i%2?"#665a3d":"#8b7650",{metalness:.24});
    const generator=aEntity(root,"a-entity",{position:"0 0 3.55"},"rearGenerator");
    box(generator,"generatorFooting","0 .12 0",[1.92,.22,1.02],"#1b211e",{metalness:.48});
    for(const x of [-.72,.72])box(generator,`generatorFoot${x}`,`${x} .30 0`,[.16,.30,.72],"#252e29",{metalness:.58});
    box(generator,"generatorBody","0 .98 0",[1.72,1.48,.72],"#303a34",{metalness:.42,roughness:.6});
    box(generator,"generatorTop","0 1.76 0",[1.84,.12,.82],"#48534b",{metalness:.62});
    box(generator,"generatorControlPanel","0 1.18 -.385",[1.42,.72,.045],"#121a17",{metalness:.26});
    for(let i=0;i<7;i++)box(generator,`generatorVentSlot${i}`,`${-.57+i*.19} .91 -.414`,[.095,.27,.018],"#647168",{metalness:.55});
    cylinder(generator,"generatorGauge","-.43 1.40 -.43",.17,.045,"#a89b78","90 0 0",{metalness:.4});
    torus(generator,"generatorGaugeRim","-.43 1.40 -.457",.17,.018,"#69756a","90 0 0");
    box(generator,"generatorNeedle","-.43 1.40 -.482",[.012,.13,.012],"#b94e45",{rotation:"0 0 -24"});
    generatorRotor=aEntity(generator,"a-entity",{position:".43 1.38 -.43"},"generatorRotor");
    cylinder(generatorRotor,"generatorRotorHub","0 0 0",.085,.06,"#879186","90 0 0",{metalness:.55});
    for(let i=0;i<3;i++)box(generatorRotor,`generatorRotorBlade${i}`,"0 .15 0",[.05,.29,.025],"#647067",{rotation:`0 0 ${i*120}`,metalness:.45});
    generatorCrankWheel=aEntity(generator,"a-entity",{position:".79 1.20 -.48"},"generatorCrankWheel");
    torus(generatorCrankWheel,"generatorCrankRim","0 0 0",.315,.035,"#92998d",null,{metalness:.78,roughness:.38});
    cylinder(generatorCrankWheel,"generatorCrankHub","0 0 -.025",.085,.06,"#4d5750","90 0 0",{metalness:.78});
    for(let i=0;i<3;i++)box(generatorCrankWheel,`generatorCrankSpoke${i}`,"0 .155 0",[.035,.30,.035],"#68736b",{rotation:`0 0 ${i*120}`,metalness:.75});
    cylinder(generatorCrankWheel,"generatorCrankGripStem",".275 0 -.015",.035,.14,"#a28c68","0 0 90",{metalness:.58});
    sphere(generatorCrankWheel,"generatorCrankGrip",".345 0 -.015",[.075,.06,.06],"#302e26",{metalness:.38,roughness:.78});
    generatorStatusLight=sphere(generator,"generatorStatusLight",".61 .80 -.405",[.05,.05,.025],"#477b55",{emissive:"#3d9c57",emissiveIntensity:.6});
    canvasLabel(generator,{value:"AUXILIARY POWER",align:"center",color:"#a9b69e",width:1.55,position:"0 1.91 -.42"});
    const generatorHit=box(generator,"generatorHitbox",".79 1.20 -.60",[.78,.78,.14],"#ffffff",{opacity:0});
    generatorHit.setAttribute("material","color:#fff;opacity:0;transparent:true;side:double");generatorHit.classList.add("clickable");generatorHit.dataset.action="generator";interactiveEls.generator=generatorHit;
    // The power unit is a practical system rather than a background prop.
    buildOfficeDust();
    buildAnimatronics();
    buildCameraViews();
    updateClockHands();
    const canvas=sceneEl.canvas;if(canvas)bindMouseLook(canvas);
    sceneEl.renderer.shadowMap.enabled=true;
    if(sceneEl.renderer.shadowMap.type!==undefined)sceneEl.renderer.shadowMap.type=window.AFRAME.THREE.PCFSoftShadowMap;
    configureSceneRendering();
    sceneEl.addEventListener("renderstart",()=>{configureSceneRendering();applyPerformanceMode();resizeScene();});
  }

  // Custom Three.js character workshop. These models are built from real meshes,
  // grouped into articulated parts, and animated in the render loop below.
  function modelMaterial(THREE, color, roughness=.72, metalness=.18, emissive=null, emissiveIntensity=.0) {
    return new THREE.MeshStandardMaterial({
      color, roughness, metalness,
      ...(emissive ? { emissive, emissiveIntensity } : {})
    });
  }
  function modelMesh(THREE, parent, name, geometry, material, position=[0,0,0], rotation=[0,0,0], scale=[1,1,1]) {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.name = name;
    mesh.position.set(...position);
    mesh.rotation.set(...rotation);
    mesh.scale.set(...scale);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  }
  function modelGroup(THREE, parent, name, position=[0,0,0], rotation=[0,0,0]) {
    const group = new THREE.Group();
    group.name = name;
    group.position.set(...position);
    group.rotation.set(...rotation);
    parent.add(group);
    return group;
  }
  function modelBox(THREE,parent,name,pos,size,mat,rot=[0,0,0]) {
    return modelMesh(THREE,parent,name,new THREE.BoxGeometry(...size),mat,pos,rot);
  }
  function modelBall(THREE,parent,name,pos,size,mat) {
    return modelMesh(THREE,parent,name,new THREE.SphereGeometry(1,20,16),mat,pos,[0,0,0],size);
  }
  function modelCylinder(THREE,parent,name,pos,rTop,rBottom,height,mat,rot=[0,0,0],segments=14) {
    return modelMesh(THREE,parent,name,new THREE.CylinderGeometry(rTop,rBottom,height,segments),mat,pos,rot);
  }
  function modelRod(THREE,parent,name,a,b,radius,mat,radiusEnd=radius) {
    const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), delta = new THREE.Vector3().subVectors(B,A);
    const mesh = modelMesh(THREE,parent,name,new THREE.CylinderGeometry(radiusEnd,radius,delta.length(),12),mat,A.clone().add(B).multiplyScalar(.5).toArray());
    mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),delta.normalize());
    return mesh;
  }
  function modelTube(THREE,parent,name,points,radius,mat) {
    const curve = new THREE.CatmullRomCurve3(points.map(p=>new THREE.Vector3(...p)));
    return modelMesh(THREE,parent,name,new THREE.TubeGeometry(curve,24,radius,7,false),mat);
  }
  function addFaceCracks(THREE,head,mat) {
    const points = [
      [-.19,.25,.205,-.11,.13,.292],[-.11,.13,.292,-.16,.025,.31],[-.16,.025,.31,-.095,-.09,.33],
      [.17,.27,.20,.105,.17,.295],[.105,.17,.295,.19,.08,.27],[.19,.08,.27,.13,-.04,.32],
      [-.02,.30,.31,.02,.18,.345],[.02,.18,.345,-.045,.10,.355]
    ];
    const verts=[];points.forEach(p=>verts.push(p[0],p[1],p[2],p[3],p[4],p[5]));
    const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(verts,3));
    const lines=new THREE.LineSegments(geo,mat);lines.name='porcelain-hairline-cracks';head.add(lines);
  }
  function addFinger(THREE,hand,name,x,mat,clawMat,angle=0) {
    const finger=modelGroup(THREE,hand,name,[x,-.095,.025],[0,0,angle]);
    modelBall(THREE,finger,`${name}-proximal`,[0,-.055,.015],[.038,.09,.04],mat);
    modelBall(THREE,finger,`${name}-distal`,[0,-.125,.035],[.032,.065,.034],mat);
    modelCylinder(THREE,finger,`${name}-claw`,[0,-.174,.065],.009,.025,.055,clawMat,[.15,0,0],8);
    return finger;
  }
  function makeAnimatronicGun(THREE, parent, id, metal, gripMat, accent) {
    const rig=modelGroup(THREE,parent,`${id}-staff-prop`,[.30,.80,.30],[0,0,-.48]);
    rig.visible=!!armedEgg;
    modelBox(THREE,rig,`${id}-prop-stock`,[-.17,.012,-.22],[.17,.16,.36],gripMat,[0,0,-.10]);
    modelBox(THREE,rig,`${id}-prop-receiver`,[0,0,.04],[.18,.15,.40],metal);
    modelCylinder(THREE,rig,`${id}-prop-barrel`,[0,.012,.32],.048,.048,.32,metal,[Math.PI/2,0,0],12);
    modelBox(THREE,rig,`${id}-prop-foregrip`,[0,-.12,.18],[.105,.20,.12],gripMat,[.12,0,0]);
    modelBox(THREE,rig,`${id}-prop-trigger-guard`,[0,-.115,.05],[.11,.035,.12],accent);
    modelBox(THREE,rig,`${id}-prop-orange-tip`,[0,.012,.49],[.10,.10,.075],modelMaterial(THREE,'#e77b37',.45,.12));
    modelBall(THREE,rig,`${id}-prop-sight`,[0,.10,.19],[.025,.025,.045],accent);
    return rig;
  }
  function buildCustomAnimatronic(parent,id,config,opts={}) {
    const THREE=window.AFRAME.THREE;
    const outer=aEntity(parent,'a-entity',{position:opts.position||'0 0 0',visible:'false'},id);
    const model=modelGroup(THREE,outer.object3D,`${id}-complete-model`);
    const shell=modelMaterial(THREE,config.shell||'#26332f',.62,.58);
    const shellDark=modelMaterial(THREE,config.dark||'#111817',.84,.42);
    const edge=modelMaterial(THREE,config.edge||'#6d766c',.48,.76);
    const mask=modelMaterial(THREE,config.mask||'#c9c5b5',.36,.12);
    const maskShade=modelMaterial(THREE,config.maskShade||'#817e70',.54,.2);
    const rubber=modelMaterial(THREE,'#100f12',.95,.02);
    const inner=modelMaterial(THREE,config.inner||'#42263f',.8,.12);
    const eye=modelMaterial(THREE,config.eye||'#bb58dc',.30,.16,config.eye||'#a22bd4',config.eyeIntensity??.72);
    const eyeDark=modelMaterial(THREE,'#0a0910',.28,.12);
    const cable=modelMaterial(THREE,config.cable||'#6d5140',.46,.66);
    const claw=modelMaterial(THREE,'#b6b3a2',.34,.72);
    const crack=new THREE.LineBasicMaterial({color:'#4a3832',transparent:true,opacity:.78});
    const accent=modelMaterial(THREE,config.accent||'#8a6744',.42,.7);

    // Pelvis, spine and chest: layered shells leave the central mechanism visible.
    const pelvis=modelGroup(THREE,model,`${id}-pelvis`,[0,.88,0]);
    modelBall(THREE,pelvis,`${id}-pelvis-shell`,[0,0,0],[config.width||.34,.25,.27],shell);
    modelCylinder(THREE,pelvis,`${id}-hip-bearing`,[0,.03,0],.24,.24,.16,edge,[0,0,0],16);
    const torso=modelGroup(THREE,model,`${id}-torso`,[0,1.23,0]);
    modelCylinder(THREE,torso,`${id}-spine-column`,[0,0,-.015],.14,.19,.62,shellDark,[0,0,0],12);
    modelBall(THREE,torso,`${id}-chest-shell`,[0,.13,.015],[config.width||.43,.43,.30],shell);
    modelBox(THREE,torso,`${id}-breastplate`,[0,.10,.265],[.48,.43,.095],maskShade,[.06,0,0]);
    modelBox(THREE,torso,`${id}-sternum-inset`,[0,.07,.323],[.20,.31,.035],shellDark);
    for(let r=0;r<4;r++){
      const y=.27-r*.125, w=.27-r*.015;
      modelRod(THREE,torso,`${id}-rib-${r}-L`,[-w,y,.24],[-.08,y-.04,.325],.022,edge,.016);
      modelRod(THREE,torso,`${id}-rib-${r}-R`,[w,y,.24],[.08,y-.04,.325],.022,edge,.016);
    }
    modelBall(THREE,torso,`${id}-sternum-bolt`,[0,.08,.35],[.045,.045,.025],accent);
    modelTorusSafe(THREE,torso,`${id}-collar-bearing`,[0,.48,0],.22,.045,edge,[0,0,0]);
    modelTube(THREE,torso,`${id}-chest-cable-L`,[[-.27,.36,.10],[-.37,.18,.12],[-.30,-.08,.15],[-.19,-.24,.10]],.024,cable);
    modelTube(THREE,torso,`${id}-chest-cable-R`,[[.27,.36,.10],[.37,.18,.12],[.30,-.08,.15],[.19,-.24,.10]],.024,cable);
    for(const side of [-1,1]){
      modelBall(THREE,torso,`${id}-shoulder-bearing-${side}`,[side*.42,.39,0],[.19,.19,.19],edge);
      modelBall(THREE,torso,`${id}-shoulder-shell-${side}`,[side*.45,.43,.055],[.22,.20,.24],shell);
      modelBall(THREE,torso,`${id}-shoulder-bolt-${side}`,[side*.50,.43,.265],[.035,.035,.025],accent);
    }

    // Neck is deliberately exposed: cables, a central actuator and a rotating bearing.
    modelCylinder(THREE,torso,`${id}-neck-piston`,[0,.54,0],.095,.12,.30,edge,[0,0,0],12);
    modelRod(THREE,torso,`${id}-neck-wire-L`,[-.12,.48,.04],[-.19,.74,.06],.018,cable);
    modelRod(THREE,torso,`${id}-neck-wire-R`,[.12,.48,.04],[.19,.74,.06],.018,cable);

    // Head is a separate pivot. Its ceramic face has sockets, muzzle plates and a hinged jaw.
    const head=modelGroup(THREE,model,`${id}-head-pivot`,[0,1.94,.025]);
    modelBall(THREE,head,`${id}-rear-skull`,[0,.02,-.045],[.34,.34,.30],shellDark);
    modelBall(THREE,head,`${id}-face-mask`,[0,.015,.11],[config.headWidth||.34,.34,.25],mask);
    modelBall(THREE,head,`${id}-forehead-plate`,[0,.20,.20],[.23,.15,.09],mask);
    // A worn brow and two recessed eye sockets.
    const eyePupils=[];
    for(const side of [-1,1]){
      modelBall(THREE,head,`${id}-eye-socket-${side}`,[side*.145,.055,.315],[.112,.125,.055],eyeDark);
      modelTorusSafe(THREE,head,`${id}-eye-rim-${side}`,[side*.145,.055,.349],.108,.018,edge,[0,0,0]);
      modelBall(THREE,head,`${id}-glowing-eye-${side}`,[side*.145,.052,.366],[.055,.068,.031],eye);
      const pupil=modelBall(THREE,head,`${id}-pupil-${side}`,[side*.145,.05,.393],[.022,.040,.014],eyeDark);
      eyePupils.push({mesh:pupil,baseX:side*.145,baseY:.05,phase:rand(0,Math.PI*2)});
      modelBox(THREE,head,`${id}-brow-${side}`,[side*.145,.19,.31],[.22,.055,.09],shell,[0,0,side*.12]);
      modelBall(THREE,head,`${id}-temple-rivet-${side}`,[side*.30,.15,.20],[.035,.035,.035],accent);
    }
    modelBall(THREE,head,`${id}-muzzle-left`,[-.105,-.105,.31],[.15,.105,.12],maskShade);
    modelBall(THREE,head,`${id}-muzzle-right`,[.105,-.105,.31],[.15,.105,.12],maskShade);
    modelBall(THREE,head,`${id}-nose`,[0,-.08,.405],[.055,.045,.028],rubber);
    const mouth=modelGroup(THREE,head,`${id}-jaw-pivot`,[0,-.20,.23]);
    modelBall(THREE,mouth,`${id}-lower-jaw`,[0,-.035,.075],[.235,.115,.17],shell);
    modelBox(THREE,mouth,`${id}-jaw-front-plate`,[0,-.02,.20],[.30,.085,.07],maskShade);
    for(let tooth=0;tooth<5;tooth++)modelBox(THREE,mouth,`${id}-lower-tooth-${tooth}`,[-.15+tooth*.075,.035,.22],[.032,.07,.035],claw,[0,0,(tooth-2)*.06]);
    for(let tooth=0;tooth<4;tooth++)modelBox(THREE,head,`${id}-upper-tooth-${tooth}`,[-.12+tooth*.08,-.205,.405],[.035,.07,.03],claw);
    addFaceCracks(THREE,head,crack);
    // Ears distinguish the lead mascot from the other characters; each has its own pivot.
    const ears=[];
    if(config.ears){
      for(const side of [-1,1]){
        const ear=modelGroup(THREE,head,`${id}-ear-pivot-${side}`,[side*.20,.28,.015],[0,0,side===-1?-.12:.20]);
        const length=(side===1&&config.tornEar)?.34:(config.earLength||.62);
        modelBall(THREE,ear,`${id}-ear-shell-${side}`,[0,length*.34,0],[.115,length*.62,.075],shell);
        modelCylinder(THREE,ear,`${id}-ear-tip-${side}`,[0,length*.76,0],.015,.105,.23,shell,[0,0,0],10);
        modelBall(THREE,ear,`${id}-ear-inner-${side}`,[0,length*.36,.065],[.058,length*.43,.018],inner);
        modelBall(THREE,ear,`${id}-ear-base-${side}`,[0,.025,.02],[.14,.12,.10],edge);
        ears.push(ear);
      }
    }
    if(config.hat){
      modelCylinder(THREE,head,`${id}-hat-brim`,[0,.36,-.01],.31,.31,.07,shellDark,[0,0,0],16);
      modelCylinder(THREE,head,`${id}-hat-crown`,[0,.53,-.01],.22,.26,.34,shellDark,[0,0,0],14);
      modelTorusSafe(THREE,head,`${id}-hat-band`,[0,.49,.005],.225,.025,accent,[0,0,0]);
    }
    if(config.spikes){
      for(let i=0;i<3;i++)modelCylinder(THREE,head,`${id}-crown-spike-${i}`,[(-1+i)*.18,.34,-.02],.008,.075,.22,accent,[0,0,(i-1)*.24],8);
    }

    // Articulated arms: upper arm, elbow bearing, forearm shell, palm and separate fingers.
    const arms=[];
    for(const side of [-1,1]){
      const arm=modelGroup(THREE,model,`${id}-arm-pivot-${side}`,[side*.48,1.54,.01]);
      modelBall(THREE,arm,`${id}-upper-arm-shell-${side}`,[0,-.19,0],[.15,.28,.15],shell);
      modelCylinder(THREE,arm,`${id}-upper-actuator-${side}`,[side*.035,-.20,.04],.045,.055,.31,edge,[0,0,0],10);
      modelBall(THREE,arm,`${id}-elbow-bearing-${side}`,[0,-.40,.02],[.125,.13,.13],edge);
      const fore=modelGroup(THREE,arm,`${id}-forearm-pivot-${side}`,[0,-.42,.025]);
      modelBall(THREE,fore,`${id}-forearm-shell-${side}`,[0,-.18,.01],[.135,.25,.15],shell);
      modelBox(THREE,fore,`${id}-forearm-guard-${side}`,[0,-.17,.125],[.20,.29,.045],maskShade,[side*.08,0,side*.06]);
      modelRod(THREE,fore,`${id}-forearm-piston-${side}`,[side*.075,-.03,-.08],[side*.075,-.34,-.07],.025,cable);
      modelTorusSafe(THREE,fore,`${id}-wrist-ring-${side}`,[0,-.37,.02],.105,.026,edge,[0,0,0]);
      const hand=modelGroup(THREE,fore,`${id}-hand-${side}`,[0,-.48,.055]);
      modelBall(THREE,hand,`${id}-palm-${side}`,[0,-.015,.02],[.12,.13,.075],shellDark);
      for(let f=0;f<3;f++)addFinger(THREE,hand,`${id}-finger-${side}-${f}`,-.075+f*.075,edge,claw,(f-1)*.12);
      const thumb=modelGroup(THREE,hand,`${id}-thumb-${side}`,[side*.105,.01,.045],[0,0,side*.55]);
      modelBall(THREE,thumb,`${id}-thumb-base-${side}`,[0,-.04,0],[.045,.075,.045],edge);
      modelBall(THREE,thumb,`${id}-thumb-tip-${side}`,[0,-.10,.025],[.035,.055,.035],edge);
      if(config.hallCrawler){arm.scale.set(1.04,1.16,1.13);hand.scale.setScalar(1.18);}
      arms.push({shoulder:arm,forearm:fore,hand,side});
    }

    // Legs have independent hips and knees for a real alternating walk cycle.
    const legs=[];
    for(const side of [-1,1]){
      const leg=modelGroup(THREE,model,`${id}-leg-pivot-${side}`,[side*.22,.91,0]);
      modelBall(THREE,leg,`${id}-thigh-shell-${side}`,[0,-.19,0],[.18,.28,.19],shell);
      modelCylinder(THREE,leg,`${id}-thigh-piston-${side}`,[0,-.22,.025],.055,.055,.34,edge,[0,0,0],10);
      modelBall(THREE,leg,`${id}-knee-bearing-${side}`,[0,-.42,.055],[.13,.13,.13],edge);
      const shin=modelGroup(THREE,leg,`${id}-shin-${side}`,[0,-.44,.025]);
      modelBall(THREE,shin,`${id}-shin-shell-${side}`,[0,-.20,0],[.145,.27,.15],shellDark);
      modelBox(THREE,shin,`${id}-shin-armor-${side}`,[0,-.18,.12],[.19,.27,.06],maskShade);
      modelCylinder(THREE,shin,`${id}-ankle-bearing-${side}`,[0,-.40,.015],.10,.10,.12,accent,[0,0,0],12);
      const foot=modelGroup(THREE,shin,`${id}-foot-${side}`,[0,-.48,.10]);
      modelBox(THREE,foot,`${id}-foot-shell-${side}`,[0,-.015,.065],[.25,.15,.39],shell);
      for(let toe=0;toe<3;toe++)modelBox(THREE,foot,`${id}-toe-${side}-${toe}`,[-.085+toe*.085,-.045,.235],[.065,.065,.13],edge,[.05,0,(toe-1)*.07]);
      legs.push({hip:leg,shin,foot,side});
    }

    // Back service spine, screw heads and loose cable loops provide a readable silhouette.
    modelBox(THREE,model,`${id}-backplate`,[0,1.34,-.245],[.38,.66,.10],shellDark);
    for(let i=0;i<4;i++){
      modelCylinder(THREE,model,`${id}-back-bolt-${i}`,[0,1.10+i*.16,-.31],.035,.035,.035,accent,[Math.PI/2,0,0],8);
    }
    modelTube(THREE,model,`${id}-rear-cable`,[[.16,1.65,-.22],[.32,1.48,-.28],[.29,1.12,-.30],[.15,.98,-.28]],.025,cable);
    if(config.heavy){modelBall(THREE,torso,`${id}-belly-shell`,[0,-.26,.02],[.35,.28,.29],shell);modelBox(THREE,torso,`${id}-belly-plate`,[0,-.24,.275],[.38,.26,.07],accent);}
    if(config.coat){
      modelBox(THREE,torso,`${id}-coat-tail-L`,[-.25,-.30,-.08],[.16,.64,.12],shellDark,[0,0,-.15]);
      modelBox(THREE,torso,`${id}-coat-tail-R`,[.25,-.30,-.08],[.16,.64,.12],shellDark,[0,0,.15]);
      for(let button=0;button<3;button++)modelBall(THREE,torso,`${id}-coat-button-${button}`,[0,.18-button*.17,.338],[.035,.035,.018],accent);
    }
    if(config.staffBadge){
      modelTube(THREE,torso,`${id}-lanyard`,[[-.13,.43,.32],[0,.25,.34],[.13,.43,.32]],.014,accent);
      modelBox(THREE,torso,`${id}-staff-badge-frame`,[0,.12,.382],[.23,.17,.045],edge);
      modelBox(THREE,torso,`${id}-staff-badge-face`,[0,.12,.411],[.18,.12,.018],mask);
      modelBox(THREE,torso,`${id}-badge-photo`,[ -.045,.12,.424],[.045,.07,.012],shellDark);
      modelBox(THREE,torso,`${id}-badge-barcode`,[.045,.12,.424],[.035,.07,.012],accent);
      modelTube(THREE,model,`${id}-loose-uniform-cable`,[[.28,1.55,.04],[.39,1.27,.09],[.34,1.02,.16],[.20,.86,.10]],.025,cable);
    }
    if(config.hallCrawler){
      // Long tendon runs and raised shoulder blades make Hush read as a low, lunging crawler.
      modelTube(THREE,torso,`${id}-tendon-left`,[[-.31,.38,.08],[-.46,.12,.12],[-.38,-.16,.17],[-.22,-.38,.20]],.032,cable);
      modelTube(THREE,torso,`${id}-tendon-right`,[[.31,.38,.08],[.46,.12,.12],[.38,-.16,.17],[.22,-.38,.20]],.032,cable);
      modelBox(THREE,torso,`${id}-shoulder-blade-left`,[-.34,.31,-.18],[.23,.31,.12],shellDark,[0,0,-.25]);
      modelBox(THREE,torso,`${id}-shoulder-blade-right`,[.34,.31,-.18],[.23,.31,.12],shellDark,[0,0,.25]);
    }
    if(config.heavy){
      for(const side of [-1,1]){
        modelCylinder(THREE,torso,`${id}-exhaust-stack-${side}`,[side*.29,.37,-.20],.09,.12,.34,shellDark,[side*.10,0,0],10);
        modelTorusSafe(THREE,torso,`${id}-exhaust-rim-${side}`,[side*.29,.55,-.20],.095,.025,accent,[0,0,0]);
        modelRod(THREE,torso,`${id}-hydraulic-strut-${side}`,[side*.36,.32,-.12],[side*.46,-.18,-.06],.045,edge,.035);
      }
    }
    if(config.spikes){
      for(const side of [-1,1]){
        modelCylinder(THREE,head,`${id}-temple-thorn-${side}`,[side*.31,.08,-.02],.008,.055,.27,accent,[0,0,side*.95],7);
        modelTube(THREE,torso,`${id}-wire-wrap-${side}`,[[side*.35,.39,.08],[side*.43,.13,.12],[side*.34,-.12,.10],[side*.25,-.32,.08]],.015,cable);
      }
    }
    // A rare staff-party prop is held diagonally across the torso; hands sit around receiver and foregrip.
    const gun=makeAnimatronicGun(THREE,model,id,shellDark,cable,accent);
    outer.object3D.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true;}});
    animatronicRigs[id]={model,torso,pelvis,head,jaw:mouth,ears,arms,legs,gun,eyePupils,seed:rand(0,Math.PI*2),config,servoKick:0,servoSide:1};
    return outer;
  }
  function modelTorusSafe(THREE,parent,name,pos,radius,tube,mat,rot=[0,0,0]) {
    return modelMesh(THREE,parent,name,new THREE.TorusGeometry(radius,tube,8,24),mat,pos,rot);
  }
  function buildHumanoid(parent,id,colors={},opts={}) {
    const configs={
      hush:{shell:'#263b38',dark:'#111b1b',edge:'#66766d',mask:'#d4cdb8',maskShade:'#938d7d',accent:'#97734e',cable:'#76513c',inner:'#39352c',eye:'#c5a96f',eyeIntensity:.34,ears:true,earLength:.70,tornEar:true,width:.36,headWidth:.34,hallCrawler:true},
      usher:{shell:'#303b37',dark:'#151b1a',edge:'#87918a',mask:'#89928a',maskShade:'#555f59',accent:'#b29b70',cable:'#8a7558',inner:'#283b36',eye:'#9bd4c4',hat:true,coat:true,width:.39,headWidth:.33},
      tallow:{shell:'#796842',dark:'#29251c',edge:'#b59b62',mask:'#e0cb91',maskShade:'#9d8757',accent:'#d5a84c',cable:'#8e6038',inner:'#493321',eye:'#ffbc59',heavy:true,width:.48,headWidth:.39},
      wicker:{shell:'#4b4031',dark:'#1e211c',edge:'#98815b',mask:'#b5a47d',maskShade:'#655b43',accent:'#c29354',cable:'#9b7044',inner:'#4b2d27',eye:'#edc47a',spikes:true,width:.30,headWidth:.32,coat:true},
      attendant:{shell:'#35443d',dark:'#111815',edge:'#9a9b84',mask:'#d7d1b6',maskShade:'#766f5d',accent:'#b79a60',cable:'#765541',inner:'#3b3028',eye:'#879e92',width:.39,headWidth:.35,coat:true,staffBadge:true,heavy:true}
    };
    const key=id.startsWith('hush')?'hush':id.startsWith('usher')?'usher':id.startsWith('tallow')?'tallow':id.startsWith('attendant')?'attendant':'wicker';
    const cfg={...configs[key],...(colors.shell?{shell:colors.shell}:{}),...(colors.mask?{mask:colors.mask}:{}),...(colors.eye?{eye:colors.eye}:{})};
    return buildCustomAnimatronic(parent,id,cfg,opts);
  }
  function createMothModel(parent) {
    const THREE=window.AFRAME.THREE;
    const outer=aEntity(parent,'a-entity',{position:'0 2 6.45',rotation:'0 180 0',visible:'false'},'mothModel');
    const model=modelGroup(THREE,outer.object3D,'moth-complete-model');
    const fur=modelMaterial(THREE,'#4d3524',.98,.02), furLight=modelMaterial(THREE,'#836342',.95,.02);
    const wingMat=modelMaterial(THREE,'#765a3c',.86,.02);wingMat.side=THREE.DoubleSide;
    const wingDark=modelMaterial(THREE,'#30251d',.93,.02);wingDark.side=THREE.DoubleSide;
    const vein=modelMaterial(THREE,'#b28e5c',.88,.02), eyeMat=modelMaterial(THREE,'#d6ac62',.28,.18,'#c58b34',1.2);
    const black=modelMaterial(THREE,'#100d0a',.72,.08), claw=modelMaterial(THREE,'#a58b67',.5,.25);
    // Thorax and banded abdomen.
    modelBall(THREE,model,'moth-thorax',[0,0,0],[.25,.29,.22],fur);
    modelBall(THREE,model,'moth-head',[0,.31,.035],[.21,.19,.19],furLight);
    modelBall(THREE,model,'moth-face-shield',[0,.29,.19],[.14,.12,.045],wingDark);
    modelBall(THREE,model,'moth-abdomen',[0,-.35,-.02],[.19,.48,.20],fur);
    for(let i=0;i<6;i++){
      const y=-.12-i*.105, r=.176-i*.012;
      modelTorusSafe(THREE,model,`moth-abdomen-band-${i}`,[0,y,-.015],r,.018,i%2?furLight:wingDark,[Math.PI/2,0,0]);
    }
    // Large compound eyes and branching antennae.
    for(const side of [-1,1]){
      modelBall(THREE,model,`moth-compound-eye-${side}`,[side*.145,.34,.16],[.085,.105,.065],black);
      for(let i=0;i<5;i++)modelBall(THREE,model,`moth-eye-facet-${side}-${i}`,[side*(.13+i*.009),.30+i*.018,.213],[.018,.018,.012],eyeMat);
      modelTube(THREE,model,`moth-antenna-${side}`,[[side*.07,.46,.04],[side*.12,.62,.05],[side*.24,.75,.08],[side*.30,.78,.09]],.018,furLight);
      // Six hooked legs with visible joints.
      const legY=[.10,-.02,-.16];
      legY.forEach((y,i)=>{
        const hip=[side*.16,y,0],knee=[side*(.34+i*.035),y-.12,.08],foot=[side*(.42+i*.045),y-.31,.16];
        const localKnee=knee.map((v,j)=>v-hip[j]),localFoot=foot.map((v,j)=>v-hip[j]);
        const pivot=modelGroup(THREE,model,`moth-leg-pivot-${side}-${i}`,hip);
        modelRod(THREE,pivot,`moth-leg-${side}-${i}-upper`,[0,0,0],localKnee,.022,furLight,.015);
        modelBall(THREE,pivot,`moth-leg-${side}-${i}-joint`,localKnee,[.035,.035,.035],claw);
        modelRod(THREE,pivot,`moth-leg-${side}-${i}-lower`,localKnee,localFoot,.014,claw,.008);
        modelBall(THREE,pivot,`moth-leg-${side}-${i}-tarsus`,[localFoot[0]*1.08,localFoot[1]-.025,localFoot[2]+.035],[.025,.055,.025],claw);
        mothLegPivots.push({group:pivot,side,phase:i*.85+(side===1?Math.PI:0)});
      });
    }
    const wingShape=(hind=false)=>{
      const sh=new THREE.Shape();
      if(!hind){sh.moveTo(0,0);sh.quadraticCurveTo(.20,.25,.46,.34);sh.quadraticCurveTo(.70,.43,.82,.22);sh.quadraticCurveTo(.72,.02,.60,-.12);sh.quadraticCurveTo(.34,-.20,.08,-.10);sh.closePath();}
      else{sh.moveTo(0,0);sh.quadraticCurveTo(.18,.17,.43,.14);sh.quadraticCurveTo(.58,.02,.48,-.22);sh.quadraticCurveTo(.34,-.36,.13,-.25);sh.closePath();}
      return new THREE.ShapeGeometry(sh,12);
    };
    mothWingPivots=[];mothLegPivots=[];
    for(const side of [-1,1]){
      const fore=modelGroup(THREE,model,`moth-forewing-pivot-${side}`,[side*.15,.13,.015]);fore.scale.x=side;
      modelMesh(THREE,fore,`moth-forewing-${side}`,wingShape(false),wingMat,[0,0,0]);
      const hind=modelGroup(THREE,model,`moth-hindwing-pivot-${side}`,[side*.13,-.01,-.015]);hind.scale.x=side;
      modelMesh(THREE,hind,`moth-hindwing-${side}`,wingShape(true),wingDark,[0,0,0]);
      // Decorative eye-spots and veins are separate geometry, so the wing stays genuinely 3D.
      modelBall(THREE,fore,`moth-wing-spot-${side}`,[.49,.11,.012],[.12,.075,.014],wingDark);
      modelBall(THREE,fore,`moth-wing-glint-${side}`,[.49,.11,.03],[.045,.029,.012],vein);
      modelTube(THREE,fore,`moth-wing-vein-${side}`,[[.03,0,.015],[.23,.10,.015],[.48,.17,.015],[.77,.24,.015]],.008,vein);
      modelTube(THREE,fore,`moth-wing-vein-lower-${side}`,[[.03,0,.015],[.22,-.04,.015],[.43,-.10,.015],[.62,-.12,.015]],.006,vein);
      mothWingPivots.push({group:fore,side,phase:0},{group:hind,side,phase:.75});
    }
    const proboscis=modelTube(THREE,model,'moth-proboscis',[[0,.24,.22],[.015,.12,.31],[.045,-.02,.34]],.012,claw);
    outer.object3D.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true;}});
    return outer;
  }
  function buildAnimatronics() {
    entityEls.hush=buildHumanoid(root,'hushModel',{},{position:'-9 0 0'});
    entityEls.hush.setAttribute('scale','1.00 1.00 1.00');
    entityEls.usher=buildHumanoid(root,'usherModel',{},{position:'9 0 0'});
    entityEls.usher.setAttribute('scale','1.04 1.12 1.0');
    entityEls.moth=createMothModel(root);
    entityEls.tallow=buildHumanoid(root,'tallowModel',{},{position:'0 0 -11'});
    entityEls.tallow.setAttribute('scale','1.18 1.12 1.18');
    entityEls.wicker=buildHumanoid(root,'wickerModel',{},{position:'0 0 -15'});
    entityEls.wicker.setAttribute('scale','1.03 1.10 1.03');
    entityEls.attendant=buildHumanoid(root,'attendantModel',{},{position:'-14.8 0 5.7'});
    entityEls.attendant.setAttribute('scale','.97 1.04 .97');
    [entityEls.usher,entityEls.hush,entityEls.moth,entityEls.tallow,entityEls.wicker,entityEls.attendant].forEach(el=>el.setAttribute('visible',false));
    syncGunProps();
  }
  function syncGunProps(){Object.values(animatronicRigs).forEach(rig=>{if(rig.gun)rig.gun.visible=!!armedEgg;});Object.values(galleryModels).forEach(model=>model.traverse(node=>{if(node.name.includes("staff-prop"))node.visible=!!armedEgg;}));}

  function buildModelGallery(){
    if(galleryRoot)return;
    const THREE=window.AFRAME.THREE;
    galleryRoot=new THREE.Group();galleryRoot.name="night-shift-entity-archive-gallery";galleryRoot.position.x=2.35;sceneEl.object3D.add(galleryRoot);galleryRoot.visible=false;
    const floor=new THREE.Mesh(new THREE.BoxGeometry(22,.16,28),new THREE.MeshStandardMaterial({color:0x0b100d,roughness:.88,metalness:.12}));floor.position.set(0,-.08,0);floor.receiveShadow=true;galleryRoot.add(floor);
    galleryRing=new THREE.Mesh(new THREE.TorusGeometry(2.58,.035,10,80),new THREE.MeshStandardMaterial({color:0x9a7952,metalness:.65,roughness:.38}));galleryRing.rotation.x=Math.PI/2;galleryRing.position.y=.01;galleryRoot.add(galleryRing);
    const back=new THREE.Mesh(new THREE.BoxGeometry(22,9,.24),new THREE.MeshStandardMaterial({color:0x101713,roughness:.94}));back.position.set(0,4.5,-13.5);galleryRoot.add(back);
    const sideLeft=new THREE.Mesh(new THREE.BoxGeometry(.22,9,28),new THREE.MeshStandardMaterial({color:0x141b16,roughness:.92}));sideLeft.position.set(-11,4.5,0);galleryRoot.add(sideLeft);
    const sideRight=sideLeft.clone();sideRight.position.x=11;galleryRoot.add(sideRight);
    const ceiling=new THREE.Mesh(new THREE.BoxGeometry(22,.18,28),new THREE.MeshStandardMaterial({color:0x080d0a,roughness:.96}));ceiling.position.set(0,9,0);galleryRoot.add(ceiling);
    galleryBigPedestal=new THREE.Group();galleryBigPedestal.name="single-entity-display-pedestal";galleryRoot.add(galleryBigPedestal);
    const pedestal=new THREE.Mesh(new THREE.CylinderGeometry(.92,1.05,.44,48),new THREE.MeshStandardMaterial({color:0x343b32,metalness:.46,roughness:.48}));pedestal.position.set(0,.20,0);pedestal.castShadow=true;pedestal.receiveShadow=true;galleryBigPedestal.add(pedestal);
    const pedestalTop=new THREE.Mesh(new THREE.CylinderGeometry(.91,.91,.055,48),new THREE.MeshStandardMaterial({color:0x827253,metalness:.62,roughness:.36}));pedestalTop.position.set(0,.45,0);galleryBigPedestal.add(pedestalTop);
    const gallerySlots=[-3.5,-2.5,-1.5,-.5,.5,1.5,2.5,3.5];
    gallerySmallPedestals=[];
    for(const x of gallerySlots){
      const stand=new THREE.Group();stand.position.x=x;
      const base=new THREE.Mesh(new THREE.CylinderGeometry(.55,.62,.30,36),new THREE.MeshStandardMaterial({color:0x343b32,metalness:.46,roughness:.48}));base.position.y=.15;
      const top=new THREE.Mesh(new THREE.CylinderGeometry(.54,.54,.045,36),new THREE.MeshStandardMaterial({color:0x827253,metalness:.62,roughness:.36}));top.position.y=.322;
      stand.add(base,top);galleryRoot.add(stand);stand.visible=false;gallerySmallPedestals.push(stand);
    }
    const ambient=new THREE.HemisphereLight(0x9eaa9f,0x0a0e0c,.52);ambient.position.set(0,6,0);galleryRoot.add(ambient);
    const key=new THREE.SpotLight(0xffe7c2,20,20,Math.PI/3,.62,1.4);key.position.set(-2.2,7.4,4.5);key.target.position.set(0,1.0,0);galleryRoot.add(key,key.target);key.castShadow=true;
    const rim=new THREE.PointLight(0x80649b,3.5,12,2);rim.position.set(2.7,3.2,-1);galleryRoot.add(rim);
    // The first five are the original mascot models. Chica's Cupcake and Eyes are cloned
    // from their real in-game geometry so the archive shows all seven presences.
    const sources={
      hush:animatronicRigs.hushModel?.model,
      moth:entityEls.moth?.object3D?.children?.[0],
      usher:animatronicRigs.usherModel?.model,
      tallow:animatronicRigs.tallowModel?.model,
      wicker:animatronicRigs.wickerModel?.model,
      eyes:eyesOpenGroup?.object3D,
      ...(hasAllLore()?{attendant:animatronicRigs.attendantModel?.model}: {})
    };
    for(const [keyName,source] of Object.entries(sources)){
      if(!source)continue;
      const clone=source.clone(true);clone.name=`gallery-${keyName}`;clone.visible=true;
      clone.traverse(node=>{
        if(node.isMesh){node.castShadow=true;node.receiveShadow=true;node.frustumCulled=false;}
        if(node.name.includes("staff-prop")&&!armedEgg)node.visible=false;
      });
      clone.position.set(0,0,0);clone.rotation.set(0,Math.PI,0);clone.scale.setScalar(1);
      clone.visible=false;galleryRoot.add(clone);galleryModels[keyName]=clone;
    }
    selectGalleryModel("all");
    ["hush","moth","usher","tallow","wicker","eyes",...(hasAllLore()?["attendant"]:[])].forEach(loadGalleryGLB);
    loadGalleryGLB("sleeper");
  }
  const galleryDescriptions={
    hush:"Porcelain-faced hall mascot · long ears · exposed neck actuators",
    moth:"Ceiling-service-vent intruder · four veined wings · segmented body and hooked legs",
    usher:"Ceremonial attendant · top hat · narrow coat silhouette",
    tallow:"Heavy maintenance mascot · rounded armor · broad stance",
    wicker:"Wood-and-wire figure · crown spikes · fractured mask plating",
    sleeper:"Chica’s cupcake · pink icing, hinged jaw and staged eye movement",
    eyes:"Five-eye monitor anomaly · opens behind the CRT glass after a static warning",
    attendant:"Former staff mascot · faded uniform shell, brass ID badge, exposed service cabling and a damaged endoskeleton"
  };
  const galleryEntityNotes={
    hush:{
      behavior:"Hush advances through one side hall at a time. Footsteps are the main warning; a quiet camera feed does not guarantee an empty corridor.",
      response:"Listen for the footsteps and close the matching shutter: A for the west/left door, D for the east/right door.",
      evidence:"The first incident report describes footsteps in a corridor whose camera showed no movement. Treat sound as a warning, not as proof that the camera is broken.",recordId:1
    },
    moth:{
      behavior:"Moth enters through the recessed ceiling vent above the desk. The first scratch is the arrival warning; faint, shifting metallic scrapes follow as it moves through the duct.",
      response:"Look up until the view label reads CEILING VENT. Use F to illuminate the shaft. Press Space or click the grille only while you are still aiming at it; sealing from another view does nothing.",
      evidence:"The vent is an office hazard, not a CCTV channel. The movement cue pans across the stereo field to suggest its position changing inside the duct. A lit inspection is needed to see into the shaft."
    },
    usher:{
      behavior:"The Usher relocates between camera rooms whenever its current channel is left unwatched. A two-note chime signals that it is active.",
      response:"Raise the monitor with W, find the camera showing the tall figure, and leave that feed selected until it retreats. If it moves, follow the new channel.",
      evidence:"The camera network is its route. Watching the correct feed is the countermeasure; repeatedly changing cameras without tracking it gives it room to move."
    },
    tallow:{
      behavior:"Tallow is attracted to prolonged flashlight use. Extended beam exposure builds danger, especially on later nights.",
      response:"Use brief flashlight checks. When the amber warning appears, switch the beam off and let exposure cool before using it again.",
      evidence:"The flashlight uses its own rechargeable battery rather than the building supply. Prolonged beam exposure still attracts Tallow, which becomes active on Night 4."
    },
    wicker:{
      behavior:"The Wicker appears in one camera feed. A dry shutter click is its audio tell; it can remain still between frames.",
      response:"Find the occupied camera and press F to flash it. It requires two flashes on Night 4 and three on Night 5, so keep the correct channel selected while you work.",
      evidence:"It is a camera-based threat rather than an office-door threat. The frame must be flashed; closing a shutter or shining the office flashlight will not repel it."
    },
    sleeper:{
      behavior:"Chica's Cupcake gathers pressure while the monitor stays raised or while you spend too long looking toward the ceiling vent. Its eyes open and its jaw drops in stages; click it to close each stage in reverse.",
      response:"Face forward, look down beneath the desk and click or tap the cupcake. Each press closes its jaw and eyelids by one stage; close all stages before it fully wakes.",
      evidence:"The Cupcake Inspection Report documents a small animatronic beneath the security desk and its staged jaw-and-eye response. The report is unlocked after three successful staged closures.",recordId:15
    },
    eyes:{
      behavior:"The Eyes are an office-side anomaly. Their static warning starts at two seconds on Night 1 and shortens on later nights. When they open, a faint mechanical scanning sweep runs continuously; it stops when the Eyes close. Their pupils shift while they watch the office.",
      response:"When the scanning sound begins, stop operating the shutters, monitor, flashlight, camera controls, and vent seal. Wait until the scanning sound stops before resuming. Moving the mouse to look around and using ordinary office interactables remain safe.",
      evidence:"The Eyes are a stillness test, not a camera-network failure. The scanning sound remains audible even while the CCTV monitor is raised, so the player knows not to change feeds or lower the monitor. Its silence confirms that controls are safe again. Mouse-position viewing and ordinary prop interactions are not treated as control actions. The event can begin during any active task, including while the monitor is raised."
    },
    attendant:{
      behavior:"The Attendant is a decommissioned staff mascot with an old employee badge and a rebuilt service endoskeleton. It advances through camera rooms only while the auxiliary generator is offline.",
      response:"Keep the auxiliary generator running. If it drops out, turn toward the rear station and hold the crank wheel until the generator catches. Restored power makes The Attendant retreat.",
      evidence:"The recovered personnel records reveal that the building has counted the night guard as a mascot. The Attendant is the spare staff-facing suit assigned to that missing roster slot. It is only catalogued after every record is recovered.",recordId:9
    }
  };
  const galleryUnlockRules={
    hush:{night:1,incident:"hush",name:"HUSH"},
    eyes:{night:1,incident:"eyes",name:"THE EYES"},
    sleeper:{night:2,incident:"underdesk",name:"CHICA'S CUPCAKE"},
    moth:{night:3,incident:"moth",name:"MOTH"},
    tallow:{night:4,incident:"tallow",name:"TALLOW"},
    wicker:{night:4,incident:"wicker",name:"THE WICKER"},
    usher:{night:5,incident:"usher",name:"THE USHER"},
    attendant:{night:5,incident:"attendant",name:"THE ATTENDANT"}
  };
  function isGalleryKnowledgeUnlocked(key){
    const rule=galleryUnlockRules[key];if(!rule)return false;
    return completedNights.some(done=>done>=rule.night)||deathLessons.includes(rule.incident);
  }
  function isGalleryReelUnlocked(key){
    const rule=galleryUnlockRules[key];return !!rule&&deathLessons.includes(rule.incident);
  }
  function resetGalleryReelPose(){
    if(galleryReelModel&&galleryReelBase){galleryReelModel.position.copy(galleryReelBase.position);galleryReelModel.rotation.copy(galleryReelBase.rotation);galleryReelModel.scale.copy(galleryReelBase.scale);}
    galleryReelModel=null;galleryReelBase=null;
  }
  function renderGalleryReel(key){
    resetGalleryReelPose();
    const player=$("galleryVideoPlayer"),lock=$("galleryVideoLock"),lockTitle=$("galleryVideoLockTitle"),lockHint=$("galleryVideoLockHint"),title=$("galleryVideoTitle"),status=$("galleryVideoStatus"),button=$("galleryAnimationButton"),hint=$("galleryAnimationHint"),progress=$("galleryVideoProgress"),time=$("galleryVideoTime");
    if(!player||!lock||!button)return;
    galleryReelPlaying=false;player.classList.remove("playing","complete","lock-pulse");player.classList.add("locked");player.dataset.entity=key||"all";
    if(progress)progress.style.width="0%";if(time)time.textContent="00:00 / 00:03";
    if(key==="all"||!galleryUnlockRules[key]){
      lock.hidden=false;if(lockTitle)lockTitle.textContent="SELECT A PRESENCE";if(lockHint)lockHint.textContent=hasAllLore()?"Choose one of the eight catalogued animatronics to inspect its animation unlock requirement.":"Choose one of the seven catalogued presences to inspect its animation unlock requirement.";
      if(title)title.textContent="NO REEL SELECTED";if(status)status.textContent="AWAITING SELECTION";button.textContent="OPEN SCARE REEL";if(hint)hint.textContent="Select an entity. Each scare reel is recovered separately through its incident report.";return;
    }
    const rule=galleryUnlockRules[key],unlocked=isGalleryReelUnlocked(key);
    if(title)title.textContent=`${rule.name} / INCIDENT REEL`;
    if(status)status.textContent=unlocked?"FOOTAGE RECOVERED":"ACCESS SEALED";
    if(unlocked){
      lock.hidden=true;player.classList.remove("locked");button.textContent="PLAY SCARE REEL";
      if(hint)hint.textContent="Recovered footage is available. Playback is a short stylized recreation; it does not affect your save or shift.";
    }else{
      lock.hidden=false;if(lockTitle)lockTitle.textContent="die to this entity first!";
      if(lockHint)lockHint.textContent=`Be killed by ${rule.name} during a shift to unlock this scare animation.`;
      button.textContent="OPEN LOCKED PLAYER";
      if(hint)hint.textContent=`LOCKED · Die to ${rule.name} once during a shift. This button still opens the sealed player.`;
    }
  }
  function playGalleryReel(){
    if(state!=="gallery")return;
    const key=galleryCurrentKey;
    if(key==="all"||!galleryUnlockRules[key]){renderGalleryReel("all");const player=$("galleryVideoPlayer");player?.classList.add("lock-pulse");return;}
    if(!isGalleryReelUnlocked(key)){
      const player=$("galleryVideoPlayer");player?.classList.add("lock-pulse");player?.classList.add("locked");
      $("galleryVideoLock").hidden=false;
      $("galleryVideoStatus").textContent="ACCESS DENIED";
      $("galleryVideoLockTitle").textContent="die to this entity first!";
      const rule=galleryUnlockRules[key];
      $("galleryVideoLockHint").textContent=`Be killed by ${rule.name} during a shift to unlock this scare animation.`;
      toast("die to this entity first!",1800);
      return;
    }
    const player=$("galleryVideoPlayer");if(!player)return;
    galleryReelPlaying=true;galleryReelStart=performance.now();galleryReelModel=galleryModels[key]||null;galleryReelBase=galleryReelModel?{position:galleryReelModel.position.clone(),rotation:galleryReelModel.rotation.clone(),scale:galleryReelModel.scale.clone()}:null;
    player.classList.remove("locked","complete","lock-pulse");player.classList.add("playing");player.dataset.entity=key;
    $("galleryVideoLock").hidden=true;$("galleryVideoStatus").textContent="PLAYING / RECOVERED";$("galleryAnimationButton").textContent="REPLAY SCARE REEL";
    $("galleryVideoProgress").style.width="0%";$("galleryVideoTime").textContent="00:00 / 00:03";
  }
  function animateGalleryReel(now){
    if(!galleryReelPlaying)return;
    const progress=clamp((now-galleryReelStart)/galleryReelDuration,0,1);
    if(galleryReelModel&&galleryReelBase){const ease=1-Math.pow(1-progress,3);galleryReelModel.position.z=galleryReelBase.position.z+ease*.36;galleryReelModel.position.y=galleryReelBase.position.y+Math.sin(progress*Math.PI)*.055;galleryReelModel.rotation.set(Math.sin(progress*Math.PI*5)*.045,galleryReelBase.rotation.y+Math.sin(progress*Math.PI*7)*.12,Math.sin(progress*Math.PI*4)*.035);galleryReelModel.scale.copy(galleryReelBase.scale).multiplyScalar(1+ease*.19);animateAssetModel(galleryReelModel,now/1000,1.4,"scare");}
    const bar=$("galleryVideoProgress"),time=$("galleryVideoTime");if(bar)bar.style.width=`${progress*100}%`;
    if(time)time.textContent=`00:0${Math.min(2,Math.floor(progress*3))} / 00:03`;
    if(progress>=1){galleryReelPlaying=false;resetGalleryReelPose();const player=$("galleryVideoPlayer");player?.classList.remove("playing");player?.classList.add("complete");$("galleryVideoStatus").textContent="PLAYBACK COMPLETE";$("galleryAnimationButton").textContent="REPLAY SCARE REEL";if(time)time.textContent="00:03 / 00:03";}
  }
  function renderGalleryKnowledge(key){
    const behavior=$("galleryBehavior"),counter=$("galleryCountermeasure"),evidence=$("galleryEvidence"),status=$("galleryKnowledgeStatus");
    if(!behavior||!counter||!evidence||!status)return;
    if(key==="all"){
      behavior.textContent=hasAllLore()?"Eight presences are catalogued: seven known threats and The Attendant, the hidden staff mascot revealed by the complete personnel archive.":"Seven presences are catalogued: five original mascot animatronics, Chica's Cupcake and the Eyes. Recover every personnel record to reveal the hidden eighth animatronic.";
      counter.textContent="Each threat has a different response. Knowledge is added to the archive as shifts are completed or incident reports are recovered.";
      evidence.textContent="Some observations remain classified until you complete the night when that presence first appears or recover its incident report. The recovered-files tab and scare reels have their own unlocks.";
      status.textContent=hasAllLore()?"8 ANIMATRONICS CATALOGUED · FULL LORE RECOVERED":"7 PRESENCES CATALOGUED · INTEL PARTIAL";
      renderGalleryReel("all");
      return;
    }
    const note=galleryEntityNotes[key];
    if(!note)return;
    if(!isGalleryKnowledgeUnlocked(key)){
      const rule=galleryUnlockRules[key];
      behavior.textContent="OBSERVATION FILE SEALED. The archive has a silhouette, but not enough verified evidence to describe this presence.";
      counter.textContent="No countermeasure has been cleared for staff distribution yet.";
      evidence.textContent=`UNLOCK CONDITION · Complete Night ${rule.night} or recover the ${rule.name} incident report.`;
      status.textContent="CLASSIFIED · FIELD INTELLIGENCE LOCKED";
    }else{
      behavior.textContent=note.behavior;counter.textContent=note.response;evidence.textContent=note.evidence;
      const record=note.recordId!==undefined?records.find(r=>r.id===note.recordId):null;
      status.textContent=record&&discovered.includes(record.id)?`RELATED FILE RECOVERED · ${record.title}`:"FIELD NOTES · SHIFT OBSERVATIONS";
    }
    renderGalleryReel(key);
  }
  function fitGalleryModel(model,targetHeight,maxWidth,maxDepth,baseY){
    if(!model)return;
    const THREE=window.AFRAME.THREE;
    const parent=model.parent;
    parent?.updateMatrixWorld(true);
    model.updateMatrixWorld(true);
    const targetX=model.position.x,targetZ=model.position.z;
    let bounds=new THREE.Box3().setFromObject(model),size=bounds.getSize(new THREE.Vector3());
    const factor=Math.min(targetHeight/Math.max(.01,size.y),maxWidth/Math.max(.01,size.x),maxDepth/Math.max(.01,size.z),1.0);
    model.scale.multiplyScalar(factor);model.updateMatrixWorld(true);
    bounds=new THREE.Box3().setFromObject(model);
    const center=bounds.getCenter(new THREE.Vector3());
    const localCenter=parent?parent.worldToLocal(center.clone()):center.clone();
    const localMin=parent?parent.worldToLocal(bounds.min.clone()):bounds.min.clone();
    model.position.x+=targetX-localCenter.x;model.position.z+=targetZ-localCenter.z;model.position.y+=baseY-localMin.y;
    model.updateMatrixWorld(true);
  }

  function selectGalleryModel(key){
    const keys=["hush","moth","usher","tallow","wicker","sleeper","eyes",...(hasAllLore()&&galleryModels.attendant?["attendant"]:[])];
    if(key!=="all"&&!galleryModels[key])return;
    const baseY={hush:.49,moth:1.18,usher:.49,tallow:.49,wicker:.49,sleeper:.48,eyes:.76,attendant:.49};
    const baseScale={hush:1.03,moth:2.05,usher:1.03,tallow:1.03,wicker:1.03,sleeper:2.1,eyes:2.15};
    Object.entries(galleryModels).forEach(([name,model])=>{
      model.visible=false;model.position.set(0,baseY[name]??.49,0);model.rotation.set(0,model.userData.assetNormalized?0:Math.PI,0);model.scale.setScalar(model.userData.assetNormalized?(model.userData.galleryScale??1):(baseScale[name]??1.03));
    });
    const all=key==="all";
    if(galleryBigPedestal)galleryBigPedestal.visible=!all;
    if(galleryRing)galleryRing.visible=!all;
    const compactGallery=window.innerWidth<=650;
    const slots=compactGallery?[-1.5,-.5,.5,1.5,-1.5,-.5,.5,1.5]:[-3.5,-2.5,-1.5,-.5,.5,1.5,2.5,3.5];
    const depths=compactGallery?[.7,.7,.7,.7,-1.7,-1.7,-1.7,-1.7]:[0,0,0,0,0,0,0,0];
    gallerySmallPedestals.forEach((stand,i)=>{stand.visible=all;stand.position.set(slots[i],0,depths[i]);});
    if(all){
      const scales={hush:.76,moth:.58,usher:.76,tallow:.76,wicker:.76,sleeper:.82,eyes:.82,attendant:.76};
      const heights={hush:.39,moth:.63,usher:.39,tallow:.39,wicker:.39,sleeper:.39,eyes:.72,attendant:.39};
      keys.forEach((name,i)=>{
        const model=galleryModels[name];if(!model)return;
        model.visible=true;model.position.set(slots[i],heights[name],depths[i]);model.scale.setScalar(scales[name]);model.rotation.set(0,model.userData.assetNormalized?0:Math.PI,0);fitGalleryModel(model,compactGallery?1.08:1.42,compactGallery?.78:.82,compactGallery?.88:.92,.345);
      });
      galleryCurrentKey="all";galleryCurrent=null;
      if(state==="gallery"){const cam=cameraEl.components.camera.camera;const compactGallery=window.innerWidth<=650;
        cameraRig.object3D.position.set(compactGallery?2.35:0,compactGallery?2.4:2.35,compactGallery?10.5:13.4);
        cameraEl.object3D.rotation.set(compactGallery?-.22:-.105,0,0);
        cam.fov=compactGallery?46:64;cam.updateProjectionMatrix();}
      $("galleryModelName").textContent="ALL KNOWN ENTITIES";$("galleryModelDescription").textContent=hasAllLore()?"Eight animatronics · complete personnel archive · drag to inspect":"Seven known presences · recover every record to reveal the eighth animatronic";
    }else{
      galleryCurrentKey=key;galleryCurrent=galleryModels[key];galleryCurrent.visible=true;if(galleryCurrent.userData.assetNormalized)galleryCurrent.scale.setScalar(galleryCurrent.userData.galleryScale??1);fitGalleryModel(galleryCurrent,2.12,1.55,1.55,.477);
      if(state==="gallery"){
        const cam=cameraEl.components.camera.camera;
        const large=["moth","sleeper","eyes"].includes(key);
        const compactGallery=window.innerWidth<=650;
        cameraRig.object3D.position.set(compactGallery?2.35:0,compactGallery?1.75:key==="moth"?1.72:key==="sleeper"?1.55:1.62,compactGallery?6.5:large?8.35:7.45);
        cameraEl.object3D.rotation.set(compactGallery?-.035:-.06,0,0);cam.fov=compactGallery?43:large?56:51;cam.updateProjectionMatrix();
      }
      $("galleryModelName").textContent=key==="usher"?"THE USHER":key==="sleeper"?"CHICA’S CUPCAKE":key.toUpperCase();$("galleryModelDescription").textContent=galleryDescriptions[key]||"Original procedural 3D character";
    }
    renderGalleryKnowledge(key);
    document.querySelectorAll("[data-gallery-model]").forEach(btn=>{if(btn.dataset.galleryModel==="attendant")btn.hidden=!hasAllLore();btn.classList.toggle("selected",btn.dataset.galleryModel===key);});
  }
  function openModelGallery(tab="models"){
    if(!sceneEl?.hasLoaded||!sceneInitialized){setTimeout(()=>openModelGallery(tab),450);return;}
    if(hasAllLore())loadGalleryGLB("attendant");
    if(!galleryRoot){
      try{buildModelGallery();}
      catch(error){showBootError(error?.stack||error?.message||String(error));return;}
    }
    if(hasAllLore()&&!galleryModels.attendant&&animatronicRigs.attendantModel?.model){
      const secret=animatronicRigs.attendantModel.model.clone(true);secret.name="gallery-attendant";secret.visible=false;secret.traverse(node=>{if(node.isMesh){node.castShadow=true;node.receiveShadow=true;node.frustumCulled=false;}});galleryRoot.add(secret);galleryModels.attendant=secret;
    }
    galleryPreviousBackground=sceneEl.hasAttribute("background")?sceneEl.getAttribute("background"):null;sceneEl.setAttribute("background","color: #030605");
    galleryPreviousCamera={position:cameraRig.object3D.position.clone(),rotation:cameraEl.object3D.rotation.clone(),fov:cameraEl.components.camera.camera.fov};
    state="gallery";showScreen("gallery");root.object3D.visible=false;galleryRoot.visible=true;
    cameraRig.object3D.position.set(window.innerWidth<=650?2.35:0,2.35,window.innerWidth<=650?10.5:10.5);cameraEl.object3D.rotation.set(-.12,0,0);
    const galleryCamera=cameraEl.components.camera.camera;galleryCamera.fov=60;galleryCamera.updateProjectionMatrix();
    resizeScene();
    document.body.classList.add("gallery-mode");$("modelGalleryPanel").hidden=false;$("cameraPanel").hidden=true;
    const secretButton=document.querySelector('[data-gallery-model="attendant"]');if(secretButton)secretButton.hidden=!hasAllLore();
    selectGalleryModel("all");setGalleryTab(tab);renderGalleryArchive();
  }
  function closeModelGallery(){
    if(state!=="gallery")return;
    galleryReelPlaying=false;resetGalleryReelPose();$("galleryVideoPlayer")?.classList.remove("playing");
    state="menu";root.object3D.visible=true;galleryRoot.visible=false;if(galleryPreviousBackground)sceneEl.setAttribute("background",galleryPreviousBackground);else sceneEl.removeAttribute("background");galleryPreviousBackground=null;document.body.classList.remove("gallery-mode","gallery-records-mode");$("modelGalleryPanel").hidden=true;
    if(galleryPreviousCamera){cameraRig.object3D.position.copy(galleryPreviousCamera.position);cameraEl.object3D.rotation.copy(galleryPreviousCamera.rotation);const cam=cameraEl.components.camera.camera;cam.fov=galleryPreviousCamera.fov;cam.updateProjectionMatrix();galleryPreviousCamera=null;}
    showScreen("menu");resizeScene();renderMenu();
  }

  function buildPlayerFlashlight(){
    if(!cameraEl||heldFlashlight)return;
    heldFlashlight=aEntity(cameraEl,"a-entity",{position:"0.34 -0.27 -0.62",rotation:"0 0 -8",visible:"false"},"heldFlashlight");
    cylinder(heldFlashlight,"flashlightBody","0 0 0",.036,.25,"#202725","90 0 0",{metalness:.72,roughness:.42});
    cylinder(heldFlashlight,"flashlightHead","0 0 -.145",.059,.085,"#626b62","90 0 0",{metalness:.78,roughness:.34});
    torus(heldFlashlight,"flashlightBezel","0 0 -.191",.047,.008,"#a7a58e");
    sphere(heldFlashlight,"flashlightLens","0 0 -.194",[.039,.039,.012],"#f2dba6",{emissive:"#e9c982",emissiveIntensity:.85,roughness:.22});
    box(heldFlashlight,"flashlightGripRidge","0 .036 .045",[.055,.014,.11],"#3b433d",{roughness:.8});
    const grip=aEntity(heldFlashlight,"a-entity",{position:"0 -.015 .105",rotation:"-8 0 0"},"flashlightGripHand");
    box(grip,"flashlightGlovePalm","0 0 0",[.115,.075,.145],"#4b5048",{roughness:.94});
    box(grip,"flashlightGloveKnuckle","0 .032 -.035",[.12,.035,.085],"#606457",{roughness:.92});
    for(let i=0;i<3;i++)box(grip,`flashlightGloveFinger${i}`,`${-.039+i*.039} -.015 -.078`,[.027,.045,.105],"#51594d",{roughness:.96});
    box(grip,"flashlightGloveThumb",".071 .002 -.015",[.035,.047,.09],"#646858",{rotation:"0 0 -28",roughness:.94});
    box(grip,"flashlightSleeve","0 -.02 .125",[.17,.13,.14],"#242c2a",{roughness:.98});
    generatorHands=aEntity(cameraEl,"a-entity",{position:"0 -.20 -.56",visible:"false"},"generatorHands");
    for(const side of [-1,1]){
      const arm=aEntity(generatorHands,"a-entity",{position:`${side*.22} -.03 0`,rotation:`${side*7} 0 ${side*12}`},`generatorArm${side}`);
      box(arm,`generatorSleeve${side}`,"0 -.07 -.11",[.17,.20,.42],"#252e2b",{roughness:.96});
      box(arm,`generatorGlove${side}`,"0 -.13 -.31",[.15,.105,.15],"#596052",{roughness:.94});
      for(let i=0;i<3;i++)box(arm,`generatorFinger${side}_${i}`,`${(i-1)*.042} -.155 -.39`,[.033,.055,.13],"#666b5b",{roughness:.96});
      box(arm,`generatorThumb${side}`,`${side*.085} -.105 -.31`,[.045,.07,.13],"#777968",{rotation:`0 0 ${side*28}`,roughness:.96});
    }
  }

  function buildEyes() {
    eyesGroup=aEntity(root,"a-entity",{position:"0 1.57 -4.43",visible:"false"},"monitorEyes");
    eyesClosedGroup=aEntity(eyesGroup,"a-entity",{visible:"true"},"closedEyeGroup");
    eyesOpenGroup=aEntity(eyesGroup,"a-entity",{visible:"false"},"openEyeGroup");
    const eyeSpecs=[{x:0,y:0,s:.29},{x:-.57,y:.20,s:.13},{x:.57,y:.20,s:.13},{x:-.48,y:-.27,s:.11},{x:.48,y:-.27,s:.11}];
    eyeSpecs.forEach((p,i)=>{
      sphere(eyesOpenGroup,`eyeBall${i}`,`${p.x} ${p.y} .015`,[p.s*1.28,p.s,.055],"#dce4dc",{roughness:.35});
      sphere(eyesOpenGroup,`eyePupil${i}`,`${p.x} ${p.y} .078`,[p.s*.34,p.s*.43,.045],"#332719",{emissive:"#8c7040",emissiveIntensity:.30,roughness:.28});
      sphere(eyesOpenGroup,`eyeGlint${i}`,`${p.x-.035} ${p.y+.04} .115`,[.025,.025,.018],"#fff",{emissive:"#fff",emissiveIntensity:.7});
      const lid=box(eyesClosedGroup,`eyeLid${i}`,`${p.x} ${p.y} .09`,[p.s*2.25,.045,.025],"#d6e2dd");lid.setAttribute("rotation",`0 0 ${i%2?8:-5}`);
    });
  }

  function bindInteractive() {
    const beginIfWheelHovered=()=>{const hits=$("mouseCursor")?.components?.raycaster?.intersectedEls||[];if(generatorFacing&&hits.some(hit=>hit.dataset?.action==="generator"))beginGeneratorCrank();};
    sceneEl?.canvas?.addEventListener("pointerdown",beginIfWheelHovered);
    sceneEl?.canvas?.addEventListener("pointerup",endGeneratorCrank);
    sceneEl?.canvas?.addEventListener("pointercancel",endGeneratorCrank);
    window.addEventListener("blur",endGeneratorCrank);
    document.querySelectorAll(".clickable,.secret-target").forEach(el=>{
      el.addEventListener("click",(ev)=>{
        const action=el.dataset.action;if(action&&action!=="generator")handleAction(action);
      });
      if(el.dataset.action==="generator"){
        el.addEventListener("mousedown",ev=>{if(ev.button===0)beginGeneratorCrank();});
        el.addEventListener("touchstart",ev=>{ev.preventDefault();beginGeneratorCrank();},{passive:false});
      }
      el.addEventListener("mouseenter",()=>{if(el.classList.contains("clickable"))document.body.classList.add("over-hotspot");});
      el.addEventListener("mouseleave",()=>document.body.classList.remove("over-hotspot"));
    });
    document.addEventListener("pointerup",endGeneratorCrank);
    document.addEventListener("mouseup",endGeneratorCrank);
    document.addEventListener("touchend",endGeneratorCrank,{passive:true});
  }

  const ASSET_MODEL_HEIGHTS={hush:1.39,moth:1.28,usher:2.18,tallow:2.02,wicker:2.22,sleeper:1.05,eyes:.96,attendant:2.12};
  function loadGLBTemplate(key){
    if(assetTemplates[key])return Promise.resolve(assetTemplates[key]);
    if(assetTemplatePromises[key])return assetTemplatePromises[key];
    assetTemplatePromises[key]=new Promise(resolve=>{
      if(!sceneEl||!window.AFRAME?.components?.["gltf-model"]){resolve(null);return;}
      const host=document.createElement("a-entity");host.setAttribute("visible","false");host.setAttribute("gltf-model",`url(assets/models/${key}.glb)`);
      let settled=false;
      const finish=model=>{
        if(settled)return;settled=true;clearTimeout(timeout);
        let template=null;
        try{if(model){template=model.clone(true);template.name=`${key}-asset-template`;template.traverse(node=>{if(node.isMesh){node.frustumCulled=true;node.castShadow=true;node.receiveShadow=true;}});assetTemplates[key]=template;}}catch(error){console.warn("Night Shift model clone failed",key,error);}
        host.parentNode?.removeChild(host);resolve(template);
      };
      const timeout=setTimeout(()=>finish(null),16000);
      host.addEventListener("model-loaded",event=>finish(event.detail?.model||host.getObject3D("mesh")),{once:true});
      host.addEventListener("model-error",()=>finish(null),{once:true});
      sceneEl.appendChild(host);
    });
    return assetTemplatePromises[key];
  }
  function normalizeAssetModel(key,template,targetOverride=null){
    const THREE=window.AFRAME.THREE,wrapper=new THREE.Group(),model=template.clone(true);
    model.name=`${key}-saved-model`;
    model.updateMatrixWorld(true);
    const bounds=new THREE.Box3().setFromObject(model),size=bounds.getSize(new THREE.Vector3());
    const height=Math.max(.05,size.y),target=targetOverride||ASSET_MODEL_HEIGHTS[key]||2;
    model.position.y-=bounds.min.y;
    wrapper.add(model);wrapper.scale.setScalar(target/height);if(key==="hush"){wrapper.scale.z*=.68;wrapper.scale.x*=.92;}wrapper.rotation.y=Math.PI;
    wrapper.userData.assetKey=key;wrapper.userData.assetNormalized=true;
    wrapper.traverse(node=>{if(node.isMesh){node.frustumCulled=true;node.castShadow=false;node.receiveShadow=true;}});
    return wrapper;
  }
  function attachGameplayAsset(key,template,outer,proceduralRig){
    if(!template||!outer?.object3D||assetVisuals[key])return;
    const targetHeight=key==="sleeper"?.72:ASSET_MODEL_HEIGHTS[key];
    const visual=normalizeAssetModel(key,template,targetHeight);
    applyCharacterTextures(visual,key);
    const parentScaleY=Math.max(.1,Math.abs(outer.object3D.scale.y||1));
    visual.scale.multiplyScalar(1/parentScaleY);
    visual.rotation.y=0;
    visual.name=`${key}-saved-runtime-visual`;
    outer.object3D.add(visual);assetVisuals[key]=visual;
    if(proceduralRig?.model)proceduralRig.model.visible=false;
    if(key==="moth"){
      const old=outer.object3D.children.find(child=>child!==visual&&child.name==="moth-complete-model");
      if(old)old.visible=false;
    }
    if(key==="sleeper")outer.object3D.children.forEach(child=>{if(child!==visual)child.visible=false;});
  }
  function loadGameplayAnimatronicAssets(keys=["hush"]){
    loadCharacterTexturesOnce();
    const targets={
      hush:[entityEls.hush,animatronicRigs.hushModel],moth:[entityEls.moth,null],
      usher:[entityEls.usher,animatronicRigs.usherModel],tallow:[entityEls.tallow,animatronicRigs.tallowModel],
      wicker:[entityEls.wicker,animatronicRigs.wickerModel],attendant:[entityEls.attendant,animatronicRigs.attendantModel]
    };
    keys.forEach((key,index)=>{
      const target=targets[key];if(!target)return;
      setTimeout(()=>{const [outer,rig]=target;loadGLBTemplate(key).then(template=>{if(template)attachGameplayAsset(key,template,outer,rig);});},index*260);
    });
  }
  function loadAssetsForNight(){
    // Load the known cast in the background; never block the night transition on a model decode.
    const roster=customNightActive?CUSTOM_ENTITY_DEFS.filter(def=>customEntityLevel(def.key)>0&&def.key!=="eyes"&&def.key!=="sleeper").map(def=>def.key):["hush","moth","usher","tallow","wicker","attendant"];
    loadGameplayAnimatronicAssets(roster);
    loadGLBTemplate("eyes");
  }
  function loadAssetMotionProfiles(){
    fetch("assets/animations/entity_motions.json").then(response=>{if(!response.ok)throw new Error("Motion profile unavailable");return response.json();}).then(data=>{assetMotionProfiles=data.entities||{};}).catch(error=>console.warn("Night Shift motion profiles unavailable; static model fallback",error));
  }
  function animateAssetModel(model,time,weight=1,mode="idle"){
    const key=model?.userData?.assetKey;
    if(!key)return;
    const dt=clamp(time-(model.userData.animLastTime??time-.016),.001,.06);
    model.userData.animLastTime=time;
    // Slightly slower servo response gives the costume plates and endoskeleton a weighted, mechanical stop/start.
    const response=mode==="scare"?20:mode==="walk"?9.2:mode==="threat"?7.0:5.2;
    const smooth=1-Math.exp(-dt*response);
    const pose={};
    const profile=assetMotionProfiles[key]||{};
    const motionParts=mode==="scare"?(profile.scareParts||profile.parts):mode==="walk"?(profile.walkParts||profile.parts):mode==="threat"?(profile.threatParts||profile.parts):profile.parts;
    const motionValues=Object.values(motionParts||{});
    const savedSpeed=motionValues.length?motionValues.reduce((sum,part)=>sum+(Number(part.speed)||0),0)/motionValues.length:0;
    const savedAmplitude=motionValues.length?motionValues.reduce((sum,part)=>sum+(Number(part.amp)||0),0)/motionValues.length:0;
    const phase=time*(savedSpeed>0?savedSpeed:(key==="moth"?10.8:key==="hush"?6.8:key==="usher"?3.2:key==="tallow"?2.0:key==="wicker"?3.7:4.6));
    const amplitudeScale=clamp(savedAmplitude>0?savedAmplitude/.32:1,.82,1.15);
    const servoWave=value=>Math.sign(value)*Math.pow(Math.abs(value),.78);
    const a=servoWave(Math.sin(phase)),b=servoWave(Math.sin(phase+Math.PI));
    const abs=(v)=>Math.max(0,v);
    const set=(node,rot)=>{pose[node]=rot;};
    const limb=(left,right,axis,leftValue,rightValue)=>{set(left,{[axis]:leftValue});set(right,{[axis]:rightValue});};
    const intensity=mode==="idle"?.30:mode==="walk"?1:mode==="threat"?1.12:mode==="scare"?1.42:.7;

    if(key==="hush"){
      const crawl=mode==="walk"||mode==="threat"||mode==="scare";
      set("hush_BodyPivot",{x:crawl?.32+Math.sin(phase*1.08)*.055:Math.sin(time*1.8)*.018,z:Math.sin(phase)*.075*intensity});
      set("hush_HeadPivot",{x:crawl?.24+Math.sin(phase+1.1)*.11:Math.sin(time*2.1)*.035,y:Math.sin(time*1.3)*.035,z:Math.sin(time*2.6)*.055});
      // Alternating reach / plant / drag cycle: one metal hand leads, grips the floor, then pulls the chest through.
      const reachA=Math.max(0,Math.sin(phase*.54));
      const reachB=Math.max(0,Math.sin(phase*.54+Math.PI));
      const plantA=Math.pow(reachA,.62),plantB=Math.pow(reachB,.62);
      limb("hush_Arm-1Pivot","hush_Arm1Pivot","x",crawl?-1.35+.20*reachA+.07*Math.sin(phase*1.08):- .10+.05*a,crawl?-1.35+.20*reachB+.07*Math.sin(phase*1.08+Math.PI):- .10+.05*b);
      limb("hush_Forearm-1Pivot","hush_Forearm1Pivot","x",crawl?-.22-.42*plantA:.04+.025*a,crawl?-.22-.42*plantB:.04+.025*b);
      limb("hush_Haunch-1Pivot","hush_Haunch1Pivot","x",crawl?.24+.25*b:.02+.02*b,crawl?.24+.25*a:.02+.02*a);
      limb("hush_Shin-1","hush_Shin1","x",crawl?-.18+.25*plantA:0,crawl?-.18+.25*plantB:0);
      limb("hush_Hand-1Pivot","hush_Hand1Pivot","z",crawl?-.22+.08*reachA:0,crawl?.22-.08*reachB:0);
      limb("hush_Hand-1Pivot","hush_Hand1Pivot","x",crawl?-.18+.14*plantB:0,crawl?-.18+.14*plantA:0);
      if(mode==="scare"){
        set("hush_HeadPivot",{x:-.42+Math.sin(time*17)*.11,z:Math.sin(time*24)*.20});
        limb("hush_Arm-1Pivot","hush_Arm1Pivot","x",-1.45+.16*a,-1.52+.13*b);
      }
    }else if(key==="moth"){
      const flap=mode==="idle"?.22:mode==="threat"?1.05:mode==="scare"?1.35:.65;
      limb("moth_Forewing-1Pivot","moth_Forewing1Pivot","z",flap*Math.sin(phase),-flap*Math.sin(phase));
      limb("moth_Hindwing-1Pivot","moth_Hindwing1Pivot","z",flap*.68*Math.sin(phase+.62),-flap*.68*Math.sin(phase+.62));
      set("moth_ThoraxPivot",{y:Math.sin(phase*.45)*.07*intensity,x:Math.sin(phase*.9)*.025*intensity});
      limb("moth_Leg-1_0Pivot","moth_Leg1_0Pivot","x",.18+.12*a,.18+.12*b);
      limb("moth_Leg-1_1Pivot","moth_Leg1_1Pivot","x",-.16+.10*b,-.16+.10*a);
      limb("moth_Leg-1_2Pivot","moth_Leg1_2Pivot","z",.08*a,-.08*b);
      set("moth_Antenna-1",{z:Math.sin(time*4.4)*.09});set("moth_Antenna1",{z:-Math.sin(time*4.4+.6)*.09});
    }else if(key==="usher"){
      const walking=mode==="walk"||mode==="threat"||mode==="scare";
      const stride=walking?.46:.035;
      set("usher_TorsoPivot",{x:walking?-.035+Math.sin(phase*2)*.035:Math.sin(time*.8)*.012,z:Math.sin(phase)*.018});
      set("usher_HeadPivot",{x:walking?.035+Math.sin(phase+1)*.055:Math.sin(time*.62)*.025,y:Math.sin(time*.42)*.045,z:Math.sin(time*1.7)*.025});
      limb("usher_Leg-1Pivot","usher_Leg1Pivot","x",Math.sin(phase)*stride,-Math.sin(phase)*stride);
      limb("usher_Arm-1Pivot","usher_Arm1Pivot","x",-.12+Math.sin(phase+Math.PI)*.23,-.12+Math.sin(phase)*.23);
      limb("usher_Forearm-1Pivot","usher_Forearm1Pivot","x",-.24+.08*a,-.24+.08*b);
      set("usher_HatPivot",{z:Math.sin(time*1.1)*.025+Math.sin(phase)*.018});
      set("usher_CanePivot",{x:walking?Math.sin(phase)*.10:.025*Math.sin(time*.8),z:Math.sin(phase*.5)*.025});
      set("usher_LeftCoatTail",{z:Math.sin(phase+1)*.11});set("usher_RightCoatTail",{z:Math.sin(phase+2.2)*.11});
      if(mode==="scare"){set("usher_HeadPivot",{x:-.38+Math.sin(time*15)*.13,y:Math.sin(time*25)*.20,z:.15});limb("usher_Arm-1Pivot","usher_Arm1Pivot","x",-.95,-.86);}
    }else if(key==="tallow"){
      const heavy=mode==="threat"||mode==="walk"||mode==="scare";
      const stomp=heavy?Math.pow(abs(Math.sin(phase)),5):abs(Math.sin(phase*.35))*.08;
      set("tallow_TorsoPivot",{x:heavy?-.07+stomp*.09:Math.sin(time*.7)*.012,z:Math.sin(phase*.5)*.018*intensity});
      set("tallow_HeadPivot",{x:Math.sin(phase*.6+1)*.045*intensity,y:Math.sin(time*.9)*.025,z:Math.sin(time*1.4)*.035});
      limb("tallow_Leg-1Pivot","tallow_Leg1Pivot","x",heavy?Math.sin(phase)*.25:Math.sin(phase*.4)*.018,heavy?-Math.sin(phase)*.25:-Math.sin(phase*.4)*.018);
      limb("tallow_Arm-1Pivot","tallow_Arm1Pivot","x",heavy?-.16+.08*a:-.04,heavy?-.16+.08*b:-.04);
      limb("tallow_Forearm-1Pivot","tallow_Forearm1Pivot","x",heavy?.12+.08*abs(a):.02,heavy?.12+.08*abs(b):.02);
      set("tallow_BackExhaust0",{z:Math.sin(time*2.4)*.06});set("tallow_BackExhaust1",{z:Math.sin(time*2.4+2.1)*.06});
    }else if(key==="wicker"){
      const twitch=mode==="threat"||mode==="scare"?1:.26;
      const erratic=Math.sin(time*2.1)*Math.sin(time*4.7);
      set("wicker_TorsoPivot",{x:Math.sin(phase*.75)*.055*twitch,y:Math.sin(time*1.8)*.08*twitch,z:Math.sin(time*2.8)*.04*twitch});
      set("wicker_HeadPivot",{x:.035+Math.sin(time*2.4)*.09*twitch,y:Math.sin(time*1.1)*.16*twitch,z:Math.sin(time*3.4)*.13*twitch+erratic*.08*twitch});
      limb("wicker_Arm-1Pivot","wicker_Arm1Pivot","x",-.24+Math.sin(phase*.7)*.24*twitch,.30+Math.sin(phase*.81+1)*.31*twitch);
      limb("wicker_Forearm-1Pivot","wicker_Forearm1Pivot","z",.13+Math.sin(time*3.2)*.16*twitch,-.18+Math.sin(time*2.8+1)*.18*twitch);
      limb("wicker_Leg-1Pivot","wicker_Leg1Pivot","x",Math.sin(phase*.5)*.10*twitch,-Math.sin(phase*.5)*.08*twitch);
      set("wicker_CrownTwig-1",{z:Math.sin(time*2.7)*.11});set("wicker_CrownTwig1",{z:Math.sin(time*3.2+1)*.10});
      if(mode==="scare"){set("wicker_HeadPivot",{x:-.20+Math.sin(time*20)*.20,y:Math.sin(time*23)*.30,z:erratic*.24});limb("wicker_Arm-1Pivot","wicker_Arm1Pivot","x",-1.0,-.75);}
    }else if(key==="sleeper"){
      const awake=mode==="threat"||mode==="scare";
      const crawl=awake?1:.24;
      set("sleeper_BodyPivot",{x:-.08*crawl+Math.sin(phase*1.5)*.04*crawl,z:Math.sin(phase)*.045*crawl});
      set("sleeper_HeadPivot",{x:Math.sin(time*3.2)*.09*crawl,y:Math.sin(time*1.4)*.12*crawl,z:Math.sin(time*4.6)*.08*crawl});
      limb("sleeper_Arm-1Pivot","sleeper_Arm1Pivot","x",-.70+.42*a*crawl,-.70+.42*b*crawl);
      limb("sleeper_Hand-1Pivot","sleeper_Hand1Pivot","z",-.10+.10*b*crawl,.10-.10*a*crawl);
      for(let i=0;i<5;i++)set(`sleeper_BackCable${i}`,{x:Math.sin(time*2.8+i*.72)*.12*crawl,z:Math.sin(time*2.2+i)*.10*crawl});
      if(mode==="scare")limb("sleeper_Arm-1Pivot","sleeper_Arm1Pivot","x",-1.15,-1.35);
    }else if(key==="attendant"){
      const moving=mode==="walk"||mode==="threat"||mode==="scare";
      const stiff=moving?1:.22;
      set("attendant_BodyPivot",{x:moving?-.035+Math.sin(phase*2)*.028:Math.sin(time*.55)*.01,z:Math.sin(phase)*.014*stiff});
      set("attendant_HeadPivot",{x:Math.sin(time*.7)*.035+(mode==="scare"?-.34:0),y:Math.sin(time*.42)*.06,z:Math.sin(time*1.9)*.035});
      limb("attendant_Arm-1Pivot","attendant_Arm1Pivot","x",moving?-.16+.25*a:-.025,-.16+.25*b);
      limb("attendant_Forearm-1Pivot","attendant_Forearm1Pivot","x",moving?-.18-.12*abs(a):.02,moving?-.18-.12*abs(b):.02);
      limb("attendant_Leg-1Pivot","attendant_Leg1Pivot","x",moving?Math.sin(phase)*.26:0,moving?-Math.sin(phase)*.26:0);
      limb("attendant_Shin-1Pivot","attendant_Shin1Pivot","x",moving?Math.max(0,Math.sin(phase+.5))*.22:0,moving?Math.max(0,Math.sin(phase+.5+Math.PI))*.22:0);
      set("attendant_HatPivot",{z:Math.sin(time*1.6)*.025});set("attendant_JawPivot",{x:mode==="scare"?-.42+Math.sin(time*23)*.12:Math.sin(time*1.3)*.018});
      set("attendant_CablePivot",{x:Math.sin(time*4.4)*.12*stiff,z:Math.sin(time*3.7)*.08*stiff});
    }else if(key==="eyes"){
      for(let i=0;i<5;i++)set(`eyes_Eye${i}Pivot`,{y:Math.sin(time*(1.8+i*.23)+i)*.16,z:Math.sin(time*2.4+i*1.6)*.07});
    }

    const cache=model._animBoneCache||(model._animBoneCache=Object.create(null));
    const animated=model._animNodes||(model._animNodes=new Set());
    for(const nodeName of Object.keys(pose)){
      let node=cache[nodeName];if(node===undefined){node=model.getObjectByName(nodeName)||null;cache[nodeName]=node;}
      if(node&&!node.userData.assetBaseRotation)node.userData.assetBaseRotation={x:node.rotation.x,y:node.rotation.y,z:node.rotation.z};
      if(node)animated.add(node);
    }
    for(const node of animated){
      const base=node.userData.assetBaseRotation||node.rotation;
      const target=pose[node.name]||{};
      node.rotation.x+=(base.x+(target.x||0)*weight*amplitudeScale-node.rotation.x)*smooth;
      node.rotation.y+=(base.y+(target.y||0)*weight*amplitudeScale-node.rotation.y)*smooth;
      node.rotation.z+=(base.z+(target.z||0)*weight*amplitudeScale-node.rotation.z)*smooth;
    }
  }
  function characterMaterialForNode(node,key){
    const name=(node.name||"").toLowerCase();
    if(/fabric|cloth|coat|rag|cap|tie|velvet|tail|costume/.test(name))return "mascotVelvet";
    if(/cable|wire|bellows|rubber|hose|sleeve|flex/.test(name))return "animatronicBellows";
    if(/face|mask|porcelain|shell|enamel|cheek|brow|ear|muzzle|chest|jacket|plate|armor|paint/.test(name))return "mascotPaint";
    if(/bolt|actuator|spine|metal|hinge|exhaust|cane|rivet|arm|forearm|leg|shin|boot|cylinder|bracket|knuckle|finger|claw|piston|bearing|joint|endoskeleton|servo|shaft/.test(name))return "animatronicMetal";
    return key==="wicker"||key==="moth"?"mascotVelvet":"mascotPaint";
  }
  function applyCharacterTextures(model,key){
    if(!model)return;
    model.traverse(node=>{
      if(!node.isMesh||!node.material||node.userData.assetTextureApplied)return;
      const kind=characterMaterialForNode(node,key),maps=environmentTextureCache[kind];if(!maps?.base)return;
      const apply=source=>{
        const material=source.clone();
        const base=maps.base.clone();base.wrapS=base.wrapT=window.AFRAME.THREE.RepeatWrapping;base.repeat.set(1.6,1.6);base.needsUpdate=true;
        material.map=base;
        if(maps.normal){const normal=maps.normal.clone();normal.wrapS=normal.wrapT=window.AFRAME.THREE.RepeatWrapping;normal.repeat.set(1.6,1.6);normal.needsUpdate=true;material.normalMap=normal;material.normalScale?.set(.12,.12);}
        material.roughness=Math.max(.42,material.roughness??.78);material.needsUpdate=true;return material;
      };
      node.material=Array.isArray(node.material)?node.material.map(apply):apply(node.material);
      node.userData.assetTextureApplied=true;
    });
  }
  function loadCharacterTexturesOnce(){
    if(characterTexturesRequested||!window.AFRAME?.THREE?.TextureLoader)return;characterTexturesRequested=true;
    const THREE=window.AFRAME.THREE,loader=new THREE.TextureLoader();
    const specs={mascotVelvet:"mascot_velvet",mascotPaint:"mascot_painted_metal",animatronicMetal:"animatronic_endoskeleton",animatronicBellows:"animatronic_bellows"};
    const load=(url,color)=>new Promise(resolve=>loader.load(url,t=>{t.wrapS=t.wrapT=THREE.RepeatWrapping;t.colorSpace=color?THREE.SRGBColorSpace:THREE.NoColorSpace;t.anisotropy=Math.min(8,sceneEl.renderer?.capabilities?.getMaxAnisotropy?.()||1);resolve(t);},undefined,()=>resolve(null)));
    Promise.all(Object.entries(specs).map(async([key,base])=>{const [map,normal]=await Promise.all([load(`assets/textures/${base}_base.jpg`,true),load(`assets/textures/${base}_normal.jpg`,false)]);if(map)environmentTextureCache[key]={base:map,normal};})).then(()=>refreshSavedModelTextures());
  }
  function refreshSavedModelTextures(key=null){
    Object.entries(assetTemplates).forEach(([name,template])=>{if(!key||key===name)applyCharacterTextures(template,name);});
    Object.entries(assetVisuals).forEach(([name,model])=>{if(!key||key===name)applyCharacterTextures(model,name);});
    Object.entries(galleryModels).forEach(([name,model])=>{if(!key||key===name)applyCharacterTextures(model,name);});
  }
  function loadEnvironmentTextures(){
    const THREE=window.AFRAME?.THREE;if(!THREE?.TextureLoader)return;
    const loader=new THREE.TextureLoader();
    const materialSpecs={
      concrete:{ids:["officeFloor","corridorFloor-1","corridorFloor1","backstageFloor","loadingFloor","kitchenFloor","arcadeFloor","officeFloorRunner","officeFloorAccessInset"],repeat:3.6,roughness:.86,normal:.34,metalness:.06},
      steel:{ids:["officeCeiling","officeSecurityPlaqueFrame","officeServicePanelFrame","officeFloorAccessFrame","westShutterCore","eastShutterCore","loadingRollerDoor","kitchenPrepIsland","officeBreakerDoor","officeBreakerBack","officeFluoroHousing","officePowerStrip","loadingPalletTruckBase"],repeat:2,roughness:.66,normal:.42,metalness:.28},
      plaster:{ids:["backWall","officeSecurityPlaqueFace","stageBackdrop","backstageRearWall","kitchenBackWall","arcadeBackWall","officeRotaPaper","officeBreakerLabel"],repeat:2.4,roughness:.92,normal:.22},
      leather:{ids:["stageCenterBackdrop","chairSeat","chairBack","backstageCostume-2.35_0","backstageCostume0_1","backstageCostume2.35_2"],repeat:2.2,roughness:.86,normal:.20}
    };
    const loadTexture=(url,color)=>new Promise(resolve=>loader.load(url,texture=>{texture.wrapS=texture.wrapT=THREE.RepeatWrapping;texture.colorSpace=color?THREE.SRGBColorSpace:THREE.NoColorSpace;texture.anisotropy=Math.min(8,sceneEl.renderer?.capabilities?.getMaxAnisotropy?.()||1);resolve(texture);},undefined,()=>resolve(null)));
    Object.entries(materialSpecs).forEach(([name,spec])=>{
      Promise.all([loadTexture(`assets/textures/${name}_base.jpg`,true),loadTexture(`assets/textures/${name}_normal.jpg`,false)]).then(([base,normal])=>{
        if(!base)return;environmentTextureCache[name]={base,normal};
        refreshSavedModelTextures();
        spec.ids.forEach(id=>{
          const el=$(id);if(!el?.object3D)return;
          el.object3D.traverse(node=>{
            if(!node.isMesh||!node.material)return;
            const apply=mat=>{const m=mat.clone();m.map=base.clone();m.map.repeat.set(spec.repeat,spec.repeat);m.map.needsUpdate=true;if(normal){m.normalMap=normal.clone();m.normalMap.repeat.set(spec.repeat,spec.repeat);m.normalMap.needsUpdate=true;m.normalScale?.set(spec.normal,spec.normal);}m.roughness=spec.roughness;if(spec.metalness!==undefined)m.metalness=spec.metalness;m.color?.set(0xffffff);m.needsUpdate=true;return m;};
            node.material=Array.isArray(node.material)?node.material.map(apply):apply(node.material);
          });
        });
      });
    });
  }
  function loadGalleryGLB(key){
    if(key==="sleeper"){
      if(galleryAssetLoads.has(key))return;
      const source=underDeskRoot?.object3D?.children?.find(child=>child.name==="chicas-cupcake");
      if(!source||!galleryRoot)return;
      galleryAssetLoads.add(key);
      const model=source.clone(true);
      model.name="gallery-chicas-cupcake";
      model.position.set(0,0,0);model.rotation.set(0,0,0);model.scale.setScalar(1);
      model.userData.assetNormalized=true;model.userData.galleryScale=2.1;
      model.traverse(object=>{
        if(!object.isMesh)return;
        object.castShadow=true;object.receiveShadow=true;
        if(Array.isArray(object.material))object.material=object.material.map(material=>material.clone());
        else if(object.material)object.material=object.material.clone();
      });
      galleryRoot.add(model);model.visible=false;galleryModels.sleeper=model;
      if(state==="gallery")selectGalleryModel(galleryCurrentKey||"all");
      return;
    }
    if(galleryAssetLoads.has(key))return;galleryAssetLoads.add(key);loadCharacterTexturesOnce();
    loadGLBTemplate(key).then(template=>{
      if(!template||!galleryRoot)return;
      const model=normalizeAssetModel(key,template),previous=galleryModels[key];
      applyCharacterTextures(model,key);
      model.name=`gallery-${key}-saved`;
      if(previous)galleryRoot.remove(previous);
      galleryRoot.add(model);model.visible=false;galleryModels[key]=model;
      if(state==="gallery")selectGalleryModel(galleryCurrentKey||"all");
    });
  }


  function buildOfficeDetailPass(){
    if(!root||$("officeSecurityPlaqueFrame"))return;
    // Worn staff terminal plaque behind the CRT.
    box(root,"officeSecurityPlaqueFrame","0 2.68 -6.91",[2.62,.58,.075],"#303a34",{metalness:.62,roughness:.74});
    box(root,"officeSecurityPlaqueFace","0 2.68 -6.858",[2.43,.42,.018],"#101714",{metalness:.18,roughness:.94});
    canvasLabel(root,{value:"MERIDIAN  /  STAFF TERMINAL 04",align:"center",anchor:"center",color:"#a9b4a1",width:2.5,position:"0 2.70 -6.835"});
    sphere(root,"officePlaqueLamp","1.12 2.70 -6.82",[.035,.035,.018],"#9a5947",{emissive:"#a84b3e",emissiveIntensity:.38});
    // An old service breaker sits at the edge of the room, not over the vent or the player's sightline.
    box(root,"officeServicePanelFrame","-5.76 1.36 -4.42",[.10,1.18,1.04],"#343d37",{metalness:.48});
    box(root,"officeServicePanelDoor","-5.69 1.36 -4.42",[.035,1.02,.88],"#171f1b",{metalness:.32});
    for(let i=0;i<4;i++)box(root,`officeServiceBreaker${i}`,`-5.665 ${1.67-i*.205} -4.42`,[.022,.085,.43],i===3?"#75433c":"#5b695f",{metalness:.38});
    cylinder(root,"officeServiceConduit","-5.54 1.30 -4.42",.035,1.54,"#59645a","0 0 90",{metalness:.62});
    // Cable loops under the desk and a small floor access grate make the office feel maintained badly, not empty.
    for(let i=0;i<3;i++){
      cylinder(root,`deskCableRun${i}`,`${-1.72+i*.18} .46 -4.63`,.024,.96,["#171d1c","#3e3029","#3b473e"][i],"90 0 0",{metalness:.18});
      torus(root,`deskCableLoop${i}`,`${-1.62+i*.18} .40 -4.18`,.105,.016,["#252c28","#47352e","#50574b"][i],{rotation:"90 0 0"});
    }
    box(root,"officeFloorAccessFrame","3.95 .028 -4.72",[.92,.04,.78],"#343d37",{metalness:.62});
    box(root,"officeFloorAccessInset","3.95 .052 -4.72",[.78,.012,.64],"#080d0b",{metalness:.45});
    for(let i=0;i<7;i++)box(root,`officeFloorAccessBar${i}`,`${3.66+i*.096} .054 -4.72`,[.025,.008,.60],"#252d28",{metalness:.32,roughness:.88});
    // Small clipped-on maintenance tags and exposed wire loops along the side jambs.
    box(root,"westJambServiceTag","-5.48 2.43 -1.42",[.022,.32,.22],"#78684a",{metalness:.18});
    box(root,"eastJambServiceTag","5.48 2.43 -1.42",[.022,.32,.22],"#394b43",{metalness:.18});
    for(const side of [-1,1]){
      cylinder(root,`officeJambWire${side}`,`${side*5.43} 1.62 -1.36`,.018,.92,side<0?"#6b4935":"#3d514b","90 0 0",{metalness:.12});
      sphere(root,`officeJambWireClip${side}`,`${side*5.43} 2.12 -1.36`,[.045,.035,.028],"#8c8b72",{metalness:.72});
    }
  }
  function init3D() {
    sceneEl=$("world");root=$("worldRoot");cameraEl=$("playerCamera");cameraRig=$("cameraRig");torchEl=$("torchLight");torchFillEl=$("torchFill");
    if(!window.AFRAME){showBootError("A-Frame did not load. The environment cannot be built without the 3D engine.");return;}
    let initialized=false;
    const initialize=()=>{
      if(initialized)return;
      try{
        buildWorld();buildOfficeDetailPass();buildEyes();buildPlayerFlashlight();configureSceneRendering();bindInteractive();
        loadEnvironmentTextures();loadAssetMotionProfiles();
        resizeScene();
        // The selected performance preset controls shadow quality and resolution.
        sceneInitialized=true;initialized=true;hideLoading();
        $("bootError").hidden=true;
        startAnimationLoop();
      }catch(error){showBootError(error?.stack||error?.message||String(error));}
    };
    sceneEl.addEventListener("loaded",initialize,{once:true});
    if(sceneEl.hasLoaded)initialize();
    window.addEventListener("resize",()=>{resizeScene();Object.values(cameraRenderTargets).forEach(rt=>rt.setSize(CAMERA_FEED_WIDTH,CAMERA_FEED_HEIGHT));});
    document.addEventListener("fullscreenchange",()=>requestAnimationFrame(resizeScene));
    if(window.ResizeObserver){window.__nightShiftResizeObserver=new ResizeObserver(()=>requestAnimationFrame(resizeScene));window.__nightShiftResizeObserver.observe($("officeUI"));window.__nightShiftResizeObserver.observe($("game"));}
    window.visualViewport?.addEventListener("resize",()=>requestAnimationFrame(resizeScene));
  }
  function bindMouseLook(canvas) {
    if(!canvas||canvas.dataset.mouseBound)return;canvas.dataset.mouseBound="1";
    canvas.style.touchAction="none";
    const canTouchLook=()=>state==="playing"&&!cameraOpen&&$("modelGalleryPanel").hidden&&$("settingsModal").hidden&&$("manualModal").hidden;
    const applyTouchLook=(dx,dy)=>{
      if(generatorFacing){if(Math.abs(dx)>8&&!generatorCranking){generatorKeyHeld=false;returnFromGenerator();}return;}
      if(generatorReturning)return;
      const dragScale=(0.22+settings.sensitivity/100*0.30);
      parallaxTargetYaw=clamp(parallaxTargetYaw-dx*dragScale,-78,78);
      parallaxTargetPitch=clamp(parallaxTargetPitch+dy*dragScale,-36,72);
    };
    canvas.addEventListener("touchstart",e=>{
      if(!canTouchLook()||!e.changedTouches.length)return;
      const touch=e.changedTouches[0];touchLookIdentifier=touch.identifier;touchLookLastX=touch.clientX;touchLookLastY=touch.clientY;
    },{passive:true});
    canvas.addEventListener("touchmove",e=>{
      if(touchLookIdentifier===null||!canTouchLook())return;
      const touch=[...e.changedTouches].find(item=>item.identifier===touchLookIdentifier);
      if(!touch)return;
      const dx=touch.clientX-touchLookLastX,dy=touch.clientY-touchLookLastY;touchLookLastX=touch.clientX;touchLookLastY=touch.clientY;
      applyTouchLook(dx,dy);e.preventDefault();
    },{passive:false});
    const finishTouch=()=>{touchLookIdentifier=null;};
    canvas.addEventListener("touchend",finishTouch,{passive:true});
    canvas.addEventListener("touchcancel",finishTouch,{passive:true});
    canvas.addEventListener("pointerdown",e=>{
      if(e.pointerType==="touch"&&state==="playing"&&!cameraOpen&&$("modelGalleryPanel").hidden&&$("settingsModal").hidden&&$("manualModal").hidden){
        touchLookPointerId=e.pointerId;touchLookLastX=e.clientX;touchLookLastY=e.clientY;
        try{canvas.setPointerCapture(e.pointerId);}catch(_){}
        return;
      }
      if(e.button!==0||state!=="gallery")return;
      galleryDrag=true;galleryLastX=e.clientX;galleryLastY=e.clientY;
      try{canvas.setPointerCapture(e.pointerId);}catch(_){}
    });
    window.addEventListener("pointermove",e=>{
      if(state==="gallery"&&galleryDrag){
        const dx=e.clientX-galleryLastX,dy=e.clientY-galleryLastY;galleryLastX=e.clientX;galleryLastY=e.clientY;
        if(galleryCurrent){galleryCurrent.rotation.y+=dx*.012;galleryCurrent.rotation.x=clamp(galleryCurrent.rotation.x+dy*.008,-.35,.35);}
        else if(galleryCurrentKey==="all"){Object.values(galleryModels).filter(m=>m.visible).forEach(m=>{m.rotation.y+=dx*.012;m.rotation.x=clamp(m.rotation.x+dy*.008,-.24,.24);});}
        return;
      }
      if(e.pointerType==="touch"&&touchLookPointerId===e.pointerId&&touchLookIdentifier===null&&state==="playing"&&!cameraOpen){
        const dx=e.clientX-touchLookLastX,dy=e.clientY-touchLookLastY;touchLookLastX=e.clientX;touchLookLastY=e.clientY;
        applyTouchLook(dx,dy);
        e.preventDefault();return;
      }
      if(state!=="playing"||cameraOpen)return;
      const rect=canvas.getBoundingClientRect();
      if(!rect.width||!rect.height)return;
      const nx=clamp(((e.clientX-rect.left)/rect.width)*2-1,-1,1);
      const ny=clamp(1-((e.clientY-rect.top)/rect.height)*2,-1,1);
      if(generatorReturning)return;
      const sensitivity=1.02+settings.sensitivity/300;
      // Pointer position sets a restrained target; a damped spring handles all motion.
      const easedX=Math.sign(nx)*Math.pow(Math.max(0,(Math.abs(nx)-.06)/.94),1.28);
      const easedY=Math.sign(ny)*Math.pow(Math.max(0,(Math.abs(ny)-.05)/.95),1.30);
      // Sensitivity adjusts response, not the maximum camera travel. The previous direct
      // multiplier made the default 55% setting cap horizontal look at only ~62 degrees.
      const sensitivityScale=.96+(sensitivity/100)*.12;
      const earlyTurnX=Math.sign(nx)*Math.pow(Math.max(0,(Math.abs(nx)-.035)/.66),.62);
      const nextYaw=generatorFacing?clamp(180-easedX*14*sensitivityScale,164,196):clamp(-earlyTurnX*104*sensitivityScale,-78,78);
      const nextPitch=generatorFacing?clamp(easedY*7*sensitivityScale,-5,5):clamp(easedY>=0?easedY*74*sensitivityScale:easedY*38*sensitivityScale,-36,72);
      // Keep look input active over hotspots too; the pointer should not need to reach a screen edge to see either hall.
      parallaxTargetYaw=nextYaw;
      parallaxTargetPitch=nextPitch;
    });
    const finish=e=>{galleryDrag=false;if(touchLookPointerId===e.pointerId)touchLookPointerId=null;};
    canvas.addEventListener("pointerup",finish);canvas.addEventListener("pointercancel",finish);canvas.addEventListener("lostpointercapture",finish);
  }
  function applyCameraRotation(){if(!cameraEl?.object3D)return;const r=cameraEl.object3D.rotation;r.order="YXZ";r.set(cameraPitch*Math.PI/180,cameraYaw*Math.PI/180,0,"YXZ");cameraEl.object3D.updateMatrix();}
  function focusView(yaw=0,pitch=0){cameraYaw=clamp(yaw,-112,112);cameraPitch=clamp(pitch,-36,72);parallaxTargetYaw=cameraYaw;parallaxTargetPitch=cameraPitch;cameraYawVelocity=0;cameraPitchVelocity=0;applyCameraRotation();updateViewState();}
  function isLookingAtVent(){
    // The vent is above and slightly in front of the desk: require a real upward aim, not just a rear/side glance.
    return !cameraOpen&&Math.abs(cameraYaw)<=28&&cameraPitch>=36&&cameraPitch<=68;
  }
  function updateViewState(){
    const deskReveal=deskThreatStage>=1&&Math.abs(cameraYaw)<35&&!cameraOpen&&cameraPitch<-4;
    if(underDeskRoot&&underDeskRoot.object3D.visible!==deskReveal){
      underDeskRoot.setAttribute("visible",deskReveal);
      if(interactiveEls.sleeper)interactiveEls.sleeper.object3D.visible=deskReveal;
      updateScene();
    }
    const leftThreshold=view==="left"?40:47;
    const rightThreshold=view==="right"?-40:-47;
    const next=(generatorFacing||(generatorReturning&&cameraYaw>90))?"generator":isLookingAtVent()?"vent":cameraYaw>leftThreshold?"left":cameraYaw<rightThreshold?"right":"front";
    if(next!==view){view=next;$ ("viewName").textContent=next==="front"?"":next==="left"?"WEST HALL":next==="right"?"EAST HALL":next==="vent"?"CEILING VENT":"AUXILIARY GENERATOR";updateScene();
    }
    if(isTutorial&&state==="playing"&&tutorialStep===0){
      if(next==="left")tutorialFlags.left=true;
      if(next==="right")tutorialFlags.right=true;
      if(next==="front")tutorialFlags.front=true;
      if(tutorialFlags.left&&tutorialFlags.right&&tutorialFlags.front)advanceTutorial();
    }
    const frontFacing=Math.abs(cameraYaw)<35;
  }
  function currentLoad(){return 1+(deskLampOn?1:0)+(cameraOpen?1:0)+(leftDoorClosed?1:0)+(rightDoorClosed?1:0)+(generatorLoadPenalty?1:0);}
  function updateHUD(){
    const h=["12 AM","1 AM","2 AM","3 AM","4 AM","5 AM","6 AM"][Math.min(6,hour)];
    $("digitalClock").textContent=h;$("digitalClock").hidden=settings.clock!=="digital";
    $("nightLabel").textContent=isTutorial?"TUTORIAL":"NIGHT "+night;
    $("powerValue").textContent=`${Math.max(0,Math.round(power))}%`;$("powerBar").style.width=`${clamp(power,0,100)}%`;$("powerBar").style.background=power<24?"#bd594c":"#83baa5";
    const load=currentLoad();[...$("usageMeter").children].forEach((n,i)=>n.classList.toggle("active",i<Math.min(6,load)));
    updateGeneratorVisuals();
    $("usageMeter").dataset.load=String(load);
    $("usageMeter").title=`Power usage: ${load} units`;$("flashIndicator").classList.toggle("on",flashlight);$("flashIndicator").title=flashlight?"Flashlight on":"Flashlight off";
    const battery=Math.max(0,Math.round(flashlightBattery));
    $("flashBatteryValue").textContent=`${battery}%`;$("flashBatteryBar").style.width=`${battery}%`;
    $("flashBatteryHUD").classList.toggle("low",battery<20);$("flashBatteryHUD").classList.toggle("charging",!flashlight&&battery<100);
    $("flashBatteryHUD").title=flashlight?"Flashlight battery draining":battery<100?"Flashlight battery recharging":"Flashlight battery full";
    $("cameraTime").textContent=h;
    if(clockHourHand&&clockMinuteHand)updateClockHands();
  }
  function updateClockHands(){
    if(!clockHourHand||!clockMinuteHand)return;
    const progress=clamp((elapsed%HOUR_MS)/HOUR_MS,0,1),hourAngle=((hour%12)+progress)*30,minuteAngle=progress*360;
    clockHourHand.setAttribute("rotation",`0 0 ${-hourAngle}`);clockMinuteHand.setAttribute("rotation",`0 0 ${-minuteAngle}`);
  }
  function triggerHushHallReveal(){
    if(hushRevealTriggered||!hushSide)return;
    hushRevealTriggered=true;hushLungeUntil=performance.now()/1000+.42;
    tone(58,.26,"sawtooth",.11,hushSide==="left"?-.45:.45,24);
    noise(.20,.07,hushSide==="left"?-.52:.52,1450);
    const overlay=$("hallRevealJolt");
    if(overlay){overlay.hidden=false;overlay.classList.remove("active");void overlay.offsetWidth;overlay.classList.add("active");setTimeout(()=>{overlay.classList.remove("active");overlay.hidden=true;},settings.reduceMotion?220:390);}
  }
  function updateScene(){
    if(!sceneEl)return;
    const front=Math.abs(cameraYaw)<35;
    // The Eyes event continues during CCTV; only its in-world visual is suppressed by the raised monitor.
    if(eyesGroup)eyesGroup.setAttribute("visible",false);
    const eyesOverlay=$("eyesEventOverlay");
    if(eyesOverlay){
      const active=eyesState!=="idle",visualActive=active&&!cameraOpen;
      eyesOverlay.hidden=!visualActive;
      eyesOverlay.style.display=visualActive?"block":"none";
      eyesOverlay.classList.toggle("warning",visualActive&&eyesState==="warning");
      eyesOverlay.classList.toggle("open",visualActive&&eyesState==="open");
      eyesOverlay.setAttribute("aria-hidden",String(!visualActive));
    }
    if(eyesClosedGroup)eyesClosedGroup.setAttribute("visible",false);
    if(eyesOpenGroup)eyesOpenGroup.setAttribute("visible",false);
    if(torchEl)torchEl.setAttribute("light","intensity",flashlight?13.2:0);
    if(torchFillEl)torchFillEl.setAttribute("light","intensity",flashlight?0.14:0);
    if(heldFlashlight)heldFlashlight.setAttribute("visible",flashlight&&!cameraOpen);
    const ventInterior=$("ventCeilingRecess");if(ventInterior)ventInterior.setAttribute("material",flashlight?"color:#554a35;roughness:1":"color:#030606;roughness:1");
    $("cameraPanel").hidden=!cameraOpen;
    const cameraEyes=$("feedEyes");if(cameraEyes){cameraEyes.hidden=!cameraOpen||eyesState==="idle";cameraEyes.classList.toggle("warning",cameraOpen&&eyesState==="warning");cameraEyes.classList.toggle("open",cameraOpen&&eyesState==="open");}
    if(generatorHands)generatorHands.setAttribute("visible",generatorCranking);
    const generatorPrompt=$("generatorPrompt");if(generatorPrompt){generatorPrompt.hidden=!(generatorFacing||generatorReturning||generatorCranking);generatorPrompt.classList.toggle("cranking",generatorCranking);}
    if(monitorFeedMesh)monitorFeedMesh.visible=!!cameraOpen;
    if(monitorScanMesh)monitorScanMesh.visible=!!cameraOpen;
    if(monitorFeedHudMesh)monitorFeedHudMesh.visible=!!cameraOpen;
    if(cameraOpen)drawMonitorFeedHud();
    if(monitorMapMesh)monitorMapMesh.visible=!!cameraOpen;
    monitorMapHits.forEach(hit=>hit.object3D.visible=!!cameraOpen);
    if(monitorFlashMesh)monitorFlashMesh.visible=!!cameraOpen&&performance.now()<monitorFlashUntil;
    $("tutorialCard").hidden=!isTutorial;
    const cupcakeVisible=deskThreatStage>0&&!cameraOpen&&Math.abs(cameraYaw)<35&&cameraPitch<-4;const touchDevice=window.matchMedia?.("(pointer:coarse)").matches||navigator.maxTouchPoints>0||window.innerWidth<=900;const hint=cupcakeVisible?"TAP CHICA’S CUPCAKE TO CLOSE ITS JAW AND EYES":generatorFacing||generatorReturning?"HOLD THE CRANK WHEEL TO RESTORE POWER · RELEASE BACK TO RETURN WHEN NOT CRANKING":touchDevice?"DRAG TO LOOK · LEFT / RIGHT SHUTTERS · CAM · LIGHT / FLASH · VENT · BACK · SOUND":"A / D SHUTTERS · W MONITOR · TAP F LIGHT / FLASH · HOLD F FULLSCREEN · SPACE SEAL VENT · HOLD S TURN TO GENERATOR · M SOUND";
    const keyHint=$("keyHint");if(keyHint)keyHint.textContent=hint;
    if(entityEls.hush){
      const onHall=!!(hushSide&&view===hushSide&&!cameraOpen&&flashlight);
      const onFeed=!!(cameraOpen&&((cameraChannel==="west"&&hushSide==="left")||(cameraChannel==="east"&&hushSide==="right")));
      entityEls.hush.setAttribute("visible",!!(onHall||onFeed));
      if(onHall&&!hushRevealTriggered)triggerHushHallReveal();
      const hallX=11.05-(hushVisualProgress*4.95);
      const hx=hushSide==="left"?-hallX:hallX;
      entityEls.hush.setAttribute("position",`${hx} 0 0`);
      entityEls.hush.setAttribute("rotation",hushSide==="left"?"0 90 0":"0 -90 0");
    }
    if(entityEls.moth){entityEls.moth.setAttribute("visible",mothActive&&view==="vent"&&flashlight&&!cameraOpen);entityEls.moth.setAttribute("position","0 2.78 -2.05");entityEls.moth.setAttribute("rotation","180 0 0");}
    if(underDeskRoot){const reveal=deskThreatStage>=1&&front&&!cameraOpen&&cameraPitch<-4;underDeskRoot.setAttribute("visible",reveal);}
    const cupcakeHit=interactiveEls.sleeper;if(cupcakeHit)cupcakeHit.object3D.visible=deskThreatStage>=1&&front&&!cameraOpen&&cameraPitch<-4;
    if(entityEls.usher){
      entityEls.usher.setAttribute("visible",usherActive&&(cameraOpen?cameraChannel===usherChannel:view===channelView(usherChannel)));
      const positions={west:"-10.4 0 0",east:"10.4 0 0",storage:"-9.0 0 6.25",dining:"9.0 0 6.25",stage:"0 0 -6.25",kitchen:"14.8 0 5.5",arcade:"14.8 0 -6.0",backstage:"0 0 -14.0",loading:"-14.8 0 5.7"};
      entityEls.usher.setAttribute("position",positions[usherChannel]||"0 0 -6.25");
      entityEls.usher.setAttribute("rotation",usherChannel==="west"?"0 90 0":usherChannel==="east"?"0 -90 0":usherChannel==="loading"?"0 180 0":usherChannel==="backstage"?"0 0 0":"0 180 0");
    }
    if(entityEls.tallow){
      const tallowChannel=tallowSide==="left"?"west":"east";
      const inHall=tallowWarned&&!cameraOpen&&view===tallowSide&&flashlight;
      const inFeed=cameraOpen&&tallowWarned&&cameraChannel===tallowChannel;
      const hallX=11.12-tallowProgress*4.85;
      entityEls.tallow.setAttribute("visible",!!(inHall||inFeed));
      entityEls.tallow.setAttribute("position",`${tallowSide==="left"?-hallX:hallX} 0 0`);
      entityEls.tallow.setAttribute("rotation",tallowSide==="left"?"0 90 0":"0 -90 0");
    }
    if(entityEls.attendant){
      const inOffice=false;const inFeed=cameraOpen&&attendantActive&&cameraChannel===attendantChannel;
      entityEls.attendant.setAttribute("visible",!!(customNightActive&&attendantActive&&inFeed));
      const positions={loading:"-14.8 0 5.7",backstage:"0 0 -14.0",stage:"0 0 -6.25",storage:"-9.0 0 5.85",west:"-10.2 0 0",east:"10.2 0 0"};
      entityEls.attendant.setAttribute("position",positions[attendantChannel]||positions.loading);
      entityEls.attendant.setAttribute("rotation",attendantChannel==="west"?"0 90 0":attendantChannel==="east"?"0 -90 0":attendantChannel==="loading"?"0 180 0":"0 180 0");
    }
    if(entityEls.wicker){
      const wickerView=channelView(wickerChannel);
      const inCurrentView=view===wickerView&&!cameraOpen&&(view==="front"||flashlight);
      const inFeed=cameraOpen&&cameraChannel===wickerChannel;
      entityEls.wicker.setAttribute("visible",wickerActive&&(inCurrentView||inFeed));
      const positions={west:"-10.2 0 0",east:"10.2 0 0",dining:"9.0 0 5.85",storage:"-9.0 0 5.85",stage:"0 0 -6.35",kitchen:"14.8 0 5.7",arcade:"14.8 0 -5.9",backstage:"0 0 -14.0",loading:"-14.8 0 5.8"};
      entityEls.wicker.setAttribute("position",positions[wickerChannel]||"0 0 -6.35");
      entityEls.wicker.setAttribute("rotation",wickerChannel==="west"?"0 90 0":wickerChannel==="east"?"0 -90 0":wickerChannel==="loading"?"0 180 0":"0 180 0");
    }
    updateCameraFeed();updateHUD();
  }
  function channelView(channel){return channel==="west"?"left":channel==="east"?"right":"front";}
  function cameraStatus(){
    // The monitor reports equipment state only. It never labels an occupied room or identifies a threat.
    return rareFrame?"SIGNAL DISTORTION":"SIGNAL ACTIVE";
  }
  function drawMonitorMap(){
    if(!monitorMapContext||!monitorMapTexture)return;
    const roundedRect=(ctx,x,y,w,h,r)=>{
      const rr=Math.min(r,w/2,h/2);ctx.beginPath();ctx.moveTo(x+rr,y);ctx.lineTo(x+w-rr,y);ctx.quadraticCurveTo(x+w,y,x+w,y+rr);ctx.lineTo(x+w,y+h-rr);ctx.quadraticCurveTo(x+w,y+h,x+w-rr,y+h);ctx.lineTo(x+rr,y+h);ctx.quadraticCurveTo(x,y+h,x,y+h-rr);ctx.lineTo(x,y+rr);ctx.quadraticCurveTo(x,y,x+rr,y);ctx.closePath();
    };
    const ctx=monitorMapContext,w=monitorMapCanvas.width,h=monitorMapCanvas.height;
    ctx.clearRect(0,0,w,h);ctx.fillStyle="#08100e";ctx.fillRect(0,0,w,h);
    ctx.strokeStyle="#34473d";ctx.lineWidth=3;ctx.strokeRect(12,12,w-24,h-24);
    ctx.fillStyle="#91ad9b";ctx.font="bold 25px Courier New";ctx.fillText("FACILITY MAP",28,48);
    ctx.fillStyle="#d1a176";ctx.font="bold 17px Courier New";ctx.fillText(cameraNames[cameraChannel]||"CAMERA OFFLINE",28,78);
    ctx.fillStyle="#c36e62";ctx.beginPath();ctx.arc(w-42,40,7,0,Math.PI*2);ctx.fill();
    ctx.fillStyle="#c36e62";ctx.font="bold 17px Courier New";ctx.fillText("REC",w-92,46);
    // FNaF-style top-down facility plan. Corridors are drawn first so room blocks sit cleanly over them.
    ctx.lineCap="square";ctx.strokeStyle="#26382e";ctx.lineWidth=19;
    for(const [a,b] of cameraMapLinks){ctx.beginPath();ctx.moveTo(...cameraMapPoints[a]);ctx.lineTo(...cameraMapPoints[b]);ctx.stroke();}
    ctx.beginPath();ctx.moveTo(188,822);ctx.lineTo(188,884);ctx.lineTo(334,884);ctx.lineTo(334,822);ctx.stroke();
    ctx.strokeStyle="#647c68";ctx.lineWidth=11;
    for(const [a,b] of cameraMapLinks){ctx.beginPath();ctx.moveTo(...cameraMapPoints[a]);ctx.lineTo(...cameraMapPoints[b]);ctx.stroke();}
    ctx.beginPath();ctx.moveTo(188,822);ctx.lineTo(188,884);ctx.lineTo(334,884);ctx.lineTo(334,822);ctx.stroke();
    ctx.fillStyle="#111a15";ctx.strokeStyle="#53685a";ctx.lineWidth=3;
    for(const [key,[x,y]] of Object.entries(cameraMapPoints)){
      const rw=(key==="west"||key==="east")?124:118,rh=(key==="west"||key==="east")?64:82;
      roundedRect(ctx,x-rw/2,y-rh/2,rw,rh,5);ctx.fill();ctx.stroke();
    }
    ctx.fillStyle="#283c32";ctx.strokeStyle="#d0aa70";ctx.lineWidth=3;roundedRect(ctx,170,884,172,58,5);ctx.fill();ctx.stroke();
    ctx.fillStyle="#e0c99d";ctx.font="bold 19px Courier New";ctx.textAlign="center";ctx.fillText("OFFICE",256,909);ctx.font="12px Courier New";ctx.fillText("SECURITY",256,928);
    const labels=cameraLabels;
    for(const [key,[x,y]] of Object.entries(cameraMapPoints)){
      const active=key===cameraChannel;
      ctx.fillStyle=active?"#b5cbb6":"#1b2921";ctx.strokeStyle=active?"#e0ead8":"#78907a";ctx.lineWidth=4;
      roundedRect(ctx,x-52,y-31,104,62,4);ctx.fill();ctx.stroke();
      ctx.fillStyle=active?"#101a14":"#c0cbbd";ctx.font="bold 21px Courier New";ctx.textAlign="center";ctx.fillText(cameraNumbers[key],x,y-5);
      ctx.font="bold 10px Courier New";ctx.fillText(labels[key],x,y+17);
      const threat=(hushSide&&((key==="west"&&hushSide==="left")||(key==="east"&&hushSide==="right")))||(usherActive&&usherChannel===key)||(wickerActive&&wickerChannel===key)||(attendantActive&&attendantChannel===key)||(tallowWarned&&((key==="west"&&tallowSide==="left")||(key==="east"&&tallowSide==="right")));
      if(threat){ctx.fillStyle="#e0a15e";ctx.beginPath();ctx.arc(x+42,y-22,6+Math.sin(performance.now()/90)*1.8,0,Math.PI*2);ctx.fill();}
    }
    ctx.textAlign="left";ctx.fillStyle="#8ca18f";ctx.font="bold 13px Courier New";ctx.fillText("SELECT CAMERA  /  1–9",28,h-25);
    monitorMapTexture.needsUpdate=true;
  }
  function drawMonitorFeedHud(){
    if(!monitorFeedHudContext||!monitorFeedHudTexture)return;
    const ctx=monitorFeedHudContext,w=monitorFeedHudCanvas.width,h=monitorFeedHudCanvas.height;
    ctx.clearRect(0,0,w,h);
    ctx.fillStyle="rgba(2,8,7,.70)";ctx.fillRect(0,0,w,34);
    ctx.strokeStyle="rgba(168,197,177,.32)";ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(0,34);ctx.lineTo(w,34);ctx.stroke();
    ctx.fillStyle="#b5c8b6";ctx.font="bold 16px Courier New";ctx.textAlign="left";ctx.fillText(cameraNames[cameraChannel],12,22);
    ctx.globalAlpha=.55+.45*(.5+.5*Math.sin(performance.now()/210));ctx.fillStyle="#c05e50";ctx.beginPath();ctx.arc(w-56,17,5,0,Math.PI*2);ctx.fill();ctx.globalAlpha=1;
    ctx.fillStyle="#d69b83";ctx.font="bold 13px Courier New";ctx.fillText("REC",w-44,22);
    ctx.fillStyle="rgba(2,8,7,.62)";ctx.fillRect(0,h-24,w,24);
    ctx.fillStyle="#9fb4a2";ctx.font="13px Courier New";ctx.fillText(cameraStatus(),12,h-8);
    ctx.fillStyle="rgba(180,210,185,.20)";ctx.fillRect(0,h-25,w,1);
    const fallback= cameraRenderFallback.has(cameraChannel);
    const presence=attendantActive&&attendantChannel===cameraChannel?"attendant":wickerActive&&wickerChannel===cameraChannel?"wicker":usherActive&&usherChannel===cameraChannel?"usher":hushSide&&((cameraChannel==="west"&&hushSide==="left")||(cameraChannel==="east"&&hushSide==="right"))?"hush":"";
    if(fallback&&presence){
      ctx.save();ctx.translate(w*.67,h*.69);ctx.fillStyle="#030807";ctx.strokeStyle="#829286";ctx.lineWidth=3;ctx.shadowColor="#a8b7aa";ctx.shadowBlur=10;
      if(presence==="hush"){
        ctx.beginPath();ctx.ellipse(0,12,48,18,-.12,0,Math.PI*2);ctx.fill();ctx.beginPath();ctx.ellipse(5,-7,20,18,0,0,Math.PI*2);ctx.fill();
        for(const side of [-1,1]){ctx.beginPath();ctx.moveTo(side*22,8);ctx.lineTo(side*62,23);ctx.lineTo(side*84,41);ctx.stroke();ctx.beginPath();ctx.arc(side*84,41,8,0,Math.PI*2);ctx.fill();}
      }else if(presence==="usher"){
        ctx.fillRect(-8,-70,16,28);ctx.fillRect(-19,-76,38,7);ctx.beginPath();ctx.moveTo(-16,-40);ctx.lineTo(-28,16);ctx.lineTo(28,16);ctx.lineTo(16,-40);ctx.closePath();ctx.fill();
        ctx.beginPath();ctx.moveTo(24,-20);ctx.lineTo(44,35);ctx.stroke();ctx.beginPath();ctx.arc(44,37,4,0,Math.PI*2);ctx.fill();
      }else{
        ctx.beginPath();ctx.moveTo(-5,-44);ctx.lineTo(9,-38);ctx.lineTo(17,-8);ctx.lineTo(8,17);ctx.lineTo(-11,17);ctx.lineTo(-19,-9);ctx.closePath();ctx.fill();
        ctx.beginPath();ctx.moveTo(-13,-8);ctx.lineTo(-48,8);ctx.lineTo(-66,35);ctx.moveTo(13,-8);ctx.lineTo(48,7);ctx.lineTo(65,34);ctx.stroke();
      }
      ctx.restore();
    }
    monitorFeedHudTexture.needsUpdate=true;
  }
  function copyCameraRenderToPanel(renderer,target){
    const panelCanvas=$("cameraFallbackCanvas");
    if(!panelCanvas||!renderer?.readRenderTargetPixels||!target)return false;
    const width=target.width,height=target.height,ctx=panelCanvas.getContext("2d");
    if(!ctx)return false;
    try{
      if(!cameraPanelPixelBuffer||cameraPanelPixelBuffer.length!==width*height*4){
        cameraPanelPixelBuffer=new Uint8Array(width*height*4);
        cameraPanelImageData=ctx.createImageData(width,height);
      }
      renderer.readRenderTargetPixels(target,0,0,width,height,cameraPanelPixelBuffer);
      const rowBytes=width*4;
      // WebGL render-target pixels start at the lower-left; flip rows for the DOM canvas.
      for(let row=0;row<height;row++){
        const source=(height-1-row)*rowBytes;
        cameraPanelImageData.data.set(cameraPanelPixelBuffer.subarray(source,source+rowBytes),row*rowBytes);
      }
      ctx.putImageData(cameraPanelImageData,0,0);
      panelCanvas.style.visibility="visible";panelCanvas.style.opacity="1";
      panelCanvas.dataset.live3d="true";
      const feed=$("cameraFeed");if(feed)feed.dataset.live3d="true";
      return true;
    }catch(error){
      delete panelCanvas.dataset.live3d;
      return false;
    }
  }
  function updateCameraPanelFallback(){
    const panelCanvas=$("cameraFallbackCanvas");if(!panelCanvas)return;
    delete panelCanvas.dataset.live3d;
    const feed=$("cameraFeed");if(feed)delete feed.dataset.live3d;
    const tex=cameraFallbackTextures[cameraChannel];const source=tex?.image;
    if(panelCanvas.width!==CAMERA_FEED_WIDTH)panelCanvas.width=CAMERA_FEED_WIDTH;if(panelCanvas.height!==CAMERA_FEED_HEIGHT)panelCanvas.height=CAMERA_FEED_HEIGHT;
    const ctx=panelCanvas.getContext("2d");if(!ctx)return;
    if(source){ctx.clearRect(0,0,panelCanvas.width,panelCanvas.height);ctx.drawImage(source,0,0,panelCanvas.width,panelCanvas.height);}else{ctx.fillStyle="#050807";ctx.fillRect(0,0,panelCanvas.width,panelCanvas.height);ctx.fillStyle="#91a394";ctx.font="bold 18px monospace";ctx.fillText("CAMERA FEED INITIALIZING",18,32);}
  }
  function updateCameraFeed(){
    const feed=$("cameraFeed");
    if(feed){feed.className=`camera-feed feed-${cameraChannel}`;delete feed.dataset.live3d;$("cameraName").textContent=cameraNames[cameraChannel];}
    const panelCanvas=$("cameraFallbackCanvas");if(panelCanvas){panelCanvas.style.visibility="hidden";panelCanvas.style.opacity="0";}
    updateCameraPanelFallback();
    const silhouette=$("feedAnimatronic");
    let presence="";
    if((cameraChannel==="west"&&hushSide==="left")||(cameraChannel==="east"&&hushSide==="right"))presence="hush";
    else if(usherActive&&usherChannel===cameraChannel)presence="usher";
    else if(wickerActive&&wickerChannel===cameraChannel)presence="wicker";
    else if(customNightActive&&attendantActive&&attendantChannel===cameraChannel)presence="attendant";
    else if(tallowWarned&&(cameraChannel==="west"||cameraChannel==="east"))presence="tallow";
    if(silhouette){silhouette.className=`feed-animatronic${presence?` show entity-${presence}`:""}`;silhouette.style.setProperty("--approach",String(.72+hushVisualProgress*.28));}
    const feedEyes=$("feedEyes");if(feedEyes){const actualEyes=cameraOpen&&!!cameraRoomEntityClones[`eyes:${cameraChannel}`]?.visible;feedEyes.hidden=eyesState==="idle"||actualEyes;feedEyes.classList.toggle("warning",eyesState==="warning");feedEyes.classList.toggle("open",eyesState==="open");}
    let status=cameraStatus();
    if($("feedStatus"))$("feedStatus").textContent=status;
    document.querySelectorAll("[data-camera]").forEach(btn=>{
      btn.classList.toggle("active",btn.dataset.camera===cameraChannel);
      btn.classList.remove("motion");
    });
    drawMonitorMap();drawMonitorFeedHud();
  }

  function buildMonitorSystem(){
    const THREE=window.AFRAME.THREE;
    monitorMapCanvas=document.createElement("canvas");monitorMapCanvas.width=512;monitorMapCanvas.height=960;monitorMapContext=monitorMapCanvas.getContext("2d");
    monitorMapTexture=new THREE.CanvasTexture(monitorMapCanvas);if(THREE.SRGBColorSpace)monitorMapTexture.colorSpace=THREE.SRGBColorSpace;
    // A deep, heavy CRT cabinet sits directly on the desk; it is not a thin laptop display.
    box(root,"deskMonitorCabinet","-.285 1.57 -4.66",[1.42,1.13,.42],"#252d28",{metalness:.42,roughness:.62});
    box(root,"deskMonitorCabinetTop","-.285 2.125 -4.58",[1.38,.055,.34],"#343e37",{metalness:.5});
    box(root,"deskMonitorCabinetLowerVent","-.285 1.20 -4.438",[.64,.09,.025],"#141a16",{metalness:.38});
    for(let i=0;i<9;i++)box(root,`deskMonitorVentSlot${i}`,`${-.57+i*.071} 1.20 -4.418`,[.018,.055,.012],"#667166",{metalness:.48});
        // Desk-mounted CRT: dark olive casing, a short stand and a proper foot on the tabletop.
    box(root,"deskMonitorBezelTop","-.285 2.045 -4.49",[1.22,.075,.13],"#303a34",{metalness:.55,roughness:.42});
    box(root,"deskMonitorBezelBottom","-.285 1.095 -4.49",[1.22,.075,.13],"#303a34",{metalness:.55,roughness:.42});
    box(root,"deskMonitorBezelLeft","-.865 1.57 -4.49",[.075,.88,.13],"#303a34",{metalness:.55,roughness:.42});
    box(root,"deskMonitorBezelRight",".295 1.57 -4.49",[.075,.88,.13],"#303a34",{metalness:.55,roughness:.42});
    box(root,"deskMonitorStand","-.285 1.015 -4.47",[.34,.18,.22],"#414a42",{metalness:.62});
    box(root,"deskMonitorFoot","-.285 .925 -4.31",[.78,.075,.48],"#303a34",{metalness:.55});
    box(root,"deskMonitorPowerLed",".22 1.135 -4.415",[.025,.025,.012],"#78927a",{emissive:"#426b4a",emissiveIntensity:.35});
    monitorFeedMesh=new THREE.Mesh(new THREE.PlaneGeometry(1.08,.84),new THREE.MeshBasicMaterial({color:0xffffff,side:THREE.DoubleSide,toneMapped:false,depthTest:false,depthWrite:false}));
    monitorFeedMesh.name="physical-monitor-live-camera-feed";monitorFeedMesh.position.set(-.285,1.57,-4.438);monitorFeedMesh.renderOrder=90;root.object3D.add(monitorFeedMesh);monitorFeedMesh.visible=false;
    const scanCanvas=document.createElement("canvas");scanCanvas.width=512;scanCanvas.height=512;const scanCtx=scanCanvas.getContext("2d");
    scanCtx.clearRect(0,0,512,512);for(let y=1;y<512;y+=4){scanCtx.fillStyle="rgba(205,230,211,0.17)";scanCtx.fillRect(0,y,512,1);}for(let i=0;i<80;i++){scanCtx.fillStyle=`rgba(220,235,220,${Math.random()*.09})`;scanCtx.fillRect(Math.random()*512,Math.random()*512,Math.random()*14+1,1);}
    monitorScanTexture=new THREE.CanvasTexture(scanCanvas);monitorScanTexture.wrapS=monitorScanTexture.wrapT=THREE.RepeatWrapping;monitorScanTexture.repeat.set(1,1);
    monitorScanMesh=new THREE.Mesh(new THREE.PlaneGeometry(1.08,.84),new THREE.MeshBasicMaterial({map:monitorScanTexture,transparent:true,opacity:.28,depthWrite:false,side:THREE.DoubleSide,toneMapped:false}));
    monitorScanMesh.name="monitor-crt-scanlines";monitorScanMesh.position.set(-.285,1.57,-4.425);monitorScanMesh.renderOrder=92;root.object3D.add(monitorScanMesh);monitorScanMesh.visible=false;
    monitorFeedHudCanvas=document.createElement("canvas");monitorFeedHudCanvas.width=CAMERA_FEED_WIDTH;monitorFeedHudCanvas.height=CAMERA_FEED_HEIGHT;monitorFeedHudContext=monitorFeedHudCanvas.getContext("2d");monitorFeedHudTexture=new THREE.CanvasTexture(monitorFeedHudCanvas);if(THREE.SRGBColorSpace)monitorFeedHudTexture.colorSpace=THREE.SRGBColorSpace;
    monitorFeedHudMesh=new THREE.Mesh(new THREE.PlaneGeometry(1.08,.84),new THREE.MeshBasicMaterial({map:monitorFeedHudTexture,transparent:true,depthWrite:false,side:THREE.DoubleSide,toneMapped:false}));monitorFeedHudMesh.name="monitor-camera-feed-hud";monitorFeedHudMesh.position.set(-.285,1.57,-4.412);monitorFeedHudMesh.renderOrder=94;root.object3D.add(monitorFeedHudMesh);monitorFeedHudMesh.visible=false;
    monitorMapMesh=new THREE.Mesh(new THREE.PlaneGeometry(.44,.84),new THREE.MeshBasicMaterial({map:monitorMapTexture,side:THREE.DoubleSide,toneMapped:false}));
    monitorMapMesh.name="physical-monitor-camera-map";monitorMapMesh.position.set(.515,1.57,-4.47);monitorMapMesh.renderOrder=7;root.object3D.add(monitorMapMesh);monitorMapMesh.visible=false;
    const flashMat=new THREE.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:0,depthWrite:false,side:THREE.DoubleSide,toneMapped:false});
    monitorFlashMesh=new THREE.Mesh(new THREE.PlaneGeometry(1.53,.84),flashMat);monitorFlashMesh.position.set(-.005,1.57,-4.449);monitorFlashMesh.renderOrder=12;root.object3D.add(monitorFlashMesh);monitorFlashMesh.visible=false;
    for(const [channel,[px,py]] of Object.entries(cameraMapPoints)){
      const x=.515+(px/512-.5)*.44,y=1.57+(.5-py/960)*.84;
      const hit=box(root,`monitorMapHit_${channel}`,`${x} ${y} -4.435`,[.086,.060,.035],"#fff",{opacity:0});
      hit.setAttribute("material","color:#fff;opacity:0;transparent:true;side:double");hit.classList.add("clickable");hit.dataset.action=`camera-${channel}`;hit.object3D.visible=false;monitorMapHits.push(hit);
    }
    drawMonitorMap();
  }

  function createCameraFallbackTexture(channel){
    const THREE=window.AFRAME.THREE,canvas=document.createElement("canvas");
    canvas.width=CAMERA_FEED_WIDTH;canvas.height=CAMERA_FEED_HEIGHT;
    const ctx=canvas.getContext("2d"),w=canvas.width,h=canvas.height;
    const palettes={
      stage:{wall:"#211d1a",edge:"#68483a",floor:"#0b1010",light:"#9d7950"},
      west:{wall:"#111918",edge:"#39443d",floor:"#080d0d",light:"#7c8c78"},
      dining:{wall:"#29221b",edge:"#69513b",floor:"#0d0d0b",light:"#a08050"},
      east:{wall:"#151a18",edge:"#4b4a3d",floor:"#090c0b",light:"#7d8c7b"},
      storage:{wall:"#191d19",edge:"#55513d",floor:"#080b09",light:"#8b7950"},
      kitchen:{wall:"#222a27",edge:"#728079",floor:"#0a0e0d",light:"#9aab9f"},
      arcade:{wall:"#191b22",edge:"#4b5364",floor:"#080a0d",light:"#758d91"},
      backstage:{wall:"#201d1a",edge:"#685c49",floor:"#0a0d0b",light:"#8a7755"},
      loading:{wall:"#1b211d",edge:"#6a6048",floor:"#090c0a",light:"#92764c"}
    };
    const c=palettes[channel]||palettes.stage;
    ctx.fillStyle="#030606";ctx.fillRect(0,0,w,h);
    const glow=ctx.createRadialGradient(w*.5,h*.46,5,w*.5,h*.48,w*.72);glow.addColorStop(0,c.wall);glow.addColorStop(1,"#030505");ctx.fillStyle=glow;ctx.fillRect(0,0,w,h);
    ctx.fillStyle="#070b0a";ctx.beginPath();ctx.moveTo(0,0);ctx.lineTo(w,0);ctx.lineTo(w*.77,h*.68);ctx.lineTo(w*.23,h*.68);ctx.closePath();ctx.fill();
    ctx.fillStyle=c.floor;ctx.beginPath();ctx.moveTo(0,h);ctx.lineTo(w,h);ctx.lineTo(w*.77,h*.66);ctx.lineTo(w*.23,h*.66);ctx.closePath();ctx.fill();
    ctx.strokeStyle="#69786e55";ctx.lineWidth=1;
    for(let i=0;i<7;i++){const y=h*.70+i*i*2.4;ctx.beginPath();ctx.moveTo(0,y);ctx.lineTo(w,y);ctx.stroke();}
    ctx.strokeStyle="#56675b66";for(let i=-5;i<=5;i++){ctx.beginPath();ctx.moveTo(w*.5,h*.66);ctx.lineTo(w*.5+i*55,h);ctx.stroke();}
    const box=(x,y,bw,bh,fill,stroke="#080d0b")=>{ctx.fillStyle=fill;ctx.fillRect(x,y,bw,bh);ctx.strokeStyle=stroke;ctx.lineWidth=2;ctx.strokeRect(x,y,bw,bh);};
    const beam=(x,y,r,color)=>{const g=ctx.createRadialGradient(x,y,1,x,y,r);g.addColorStop(0,color+"55");g.addColorStop(1,color+"00");ctx.fillStyle=g;ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fill();};
    if(channel==="stage"){
      box(18,35,48,190,"#3d2928");box(w-66,35,48,190,"#342827");
      for(let x=22;x<65;x+=9){ctx.fillStyle="#755048";ctx.fillRect(x,42,3,175);}for(let x=w-62;x<w-20;x+=9){ctx.fillStyle="#665047";ctx.fillRect(x,42,3,175);}
      box(50,176,w-100,40,"#332d24");box(70,162,w-140,15,"#66503a");for(let x=90;x<w-80;x+=55)beam(x,70,38,c.light);
    }else if(channel==="west"||channel==="east"){
      box(w*.39,44,w*.22,138,"#080d0c");box(w*.42,54,w*.16,117,"#222c27");
      for(let y=55;y<205;y+=30){ctx.strokeStyle="#59645a66";ctx.beginPath();ctx.moveTo(0,y);ctx.lineTo(w*.39,y*.92);ctx.moveTo(w,y);ctx.lineTo(w*.61,y*.92);ctx.stroke();}
      beam(w*.5,34,52,c.light);box(w*.46,176,w*.08,18,"#252d27");
    }else if(channel==="dining"){
      box(55,160,w-110,18,"#594631");for(let x=80;x<w-70;x+=55){box(x,177,7,70,"#342a20");ctx.beginPath();ctx.arc(x+3,152,11,0,Math.PI*2);ctx.fillStyle="#b5a98e";ctx.fill();}
      for(let x=48;x<w-32;x+=46){ctx.strokeStyle="#705b42";ctx.beginPath();ctx.moveTo(x,58);ctx.lineTo(x,132);ctx.stroke();}
    }else if(channel==="storage"){
      for(let x=18;x<w-40;x+=90){box(x,44,9,184,"#4b5148");for(let y=85;y<220;y+=48){box(x+8,y,74,7,"#646050");box(x+15,y-29,54,27,"#393a30");}}
      beam(w*.5,35,48,c.light);
    }else if(channel==="kitchen"){
      box(26,43,w-52,28,"#56625c");for(let x=50;x<w-40;x+=48){box(x,77,30,53,"#252e2a");ctx.strokeStyle="#aab8ab77";ctx.strokeRect(x+5,82,20,43);}
      box(48,161,w-96,24,"#7a847d");box(64,185,w-128,40,"#39423d");
      for(let x=60;x<w-50;x+=57){ctx.beginPath();ctx.arc(x,45,12,0,Math.PI*2);ctx.strokeStyle="#9ca89f";ctx.stroke();}
    }else if(channel==="arcade"){
      for(let x=28;x<w-65;x+=78){box(x,65,56,138,"#1b2525");box(x+6,80,44,62,"#496b64");beam(x+28,108,30,c.light);box(x+8,151,40,15,"#303b34");}
    }else if(channel==="backstage"){
      for(let x=25;x<w-30;x+=82){ctx.strokeStyle="#8b8068";ctx.lineWidth=4;ctx.beginPath();ctx.moveTo(x,45);ctx.lineTo(x,235);ctx.stroke();for(let j=0;j<3;j++){box(x+6+j*18,82,17,110,["#49302d","#39453e","#65523b"][j]);}}
      box(45,201,w-90,31,"#37382e");
    }else if(channel==="loading"){
      box(62,46,w-124,165,"#414941");for(let y=61;y<205;y+=12){ctx.fillStyle="#768078";ctx.fillRect(70,y,w-140,3);}
      for(let x=18;x<w-85;x+=104){box(x,166,78,57,"#534735");ctx.strokeStyle="#9a8051";ctx.strokeRect(x+8,174,62,40);}
    }
    beam(w*.5,h*.20,40,c.light);
    const vg=ctx.createRadialGradient(w/2,h/2,h*.18,w/2,h/2,h*.82);vg.addColorStop(0,"#0000");vg.addColorStop(1,"#000b");ctx.fillStyle=vg;ctx.fillRect(0,0,w,h);
    ctx.fillStyle="#c7d4c8";ctx.font="10px monospace";ctx.fillText("MERIDIAN / CCTV",9,14);
    ctx.fillStyle="#be6d61";ctx.fillRect(w-24,8,5,5);ctx.fillStyle="#9eaba0";ctx.fillText("REC",w-48,14);
    for(let y=0;y<h;y+=4){ctx.fillStyle="rgba(210,230,215,.045)";ctx.fillRect(0,y,w,1);}
    const texture=new THREE.CanvasTexture(canvas);if(THREE.SRGBColorSpace)texture.colorSpace=THREE.SRGBColorSpace;texture.minFilter=THREE.LinearFilter;texture.magFilter=THREE.LinearFilter;texture.generateMipmaps=false;
    return texture;
  }
  function applyCameraTexture(texture){
    if(!monitorFeedMesh?.material||!texture)return;
    if(monitorFeedMesh.material.map!==texture){monitorFeedMesh.material.map=texture;monitorFeedMesh.material.needsUpdate=true;}
  }
  function cameraTargetHasImage(renderer,target){
    try{
      if(!renderer.readRenderTargetPixels)return true;
      const width=target.width,height=target.height;
      if(!width||!height)return false;
      const pixels=new Uint8Array(width*height*4);
      renderer.readRenderTargetPixels(target,0,0,width,height,pixels);
      // Sample across the entire frame. A centered-only test mistakes intentionally dark hallways
      // for a failed render and incorrectly replaces a valid live camera with its static fallback.
      let lit=0;
      for(let gy=1;gy<=8;gy++)for(let gx=1;gx<=12;gx++){
        const x=Math.min(width-1,Math.floor(gx*width/13));
        const y=Math.min(height-1,Math.floor(gy*height/9));
        const offset=(y*width+x)*4;
        if(pixels[offset]+pixels[offset+1]+pixels[offset+2]>12)lit++;
      }
      return lit>=3;
    }catch(_){return false;}
  }
  function buildCameraViews(){
    cameraViewSpecs={
      stage:{position:[-2.65,2.20,-4.92],target:[0,1.28,-6.55]},
      west:{position:[-6.34,1.78,-.82],target:[-10.88,1.28,.18]},
      dining:{position:[10.78,1.88,2.38],target:[8.95,1.05,5.32]},
      east:{position:[6.34,1.78,.82],target:[10.88,1.28,-.18]},
      storage:{position:[-10.78,1.86,2.20],target:[-8.95,1.12,5.72]},
      kitchen:{position:[13.08,1.86,1.72],target:[15.35,1.18,4.95]},
      arcade:{position:[16.36,1.84,-2.08],target:[14.42,1.20,-5.12]},
      backstage:{position:[2.55,1.88,-14.78],target:[-.55,1.22,-12.05]},
      loading:{position:[-16.38,1.86,1.35],target:[-14.55,1.14,5.30]}
    };
    for(const name of Object.keys(cameraViewSpecs))cameraFallbackTextures[name]=createCameraFallbackTexture(name);
    applyCameraTexture(cameraFallbackTextures[cameraChannel]||cameraFallbackTextures.stage);
    updateCameraFeed();
  }
  function ensureCameraView(channel){
    if(cameraRenderTargets[channel]&&cameraRenderCameras[channel])return true;
    const spec=cameraViewSpecs[channel],THREE=window.AFRAME?.THREE;
    if(!spec||!THREE||!sceneEl?.object3D||!sceneEl?.renderer)return false;
    try{
      const cam=new THREE.PerspectiveCamera(54,CAMERA_FEED_WIDTH/CAMERA_FEED_HEIGHT,.05,110);
      cam.position.set(...spec.position);cam.up.set(0,1,0);cam.lookAt(...spec.target);cam.layers.enableAll();cam.updateProjectionMatrix();
      cam.userData.cctvBasePosition=spec.position.slice();cam.userData.cctvBaseTarget=spec.target.slice();
      sceneEl.object3D.add(cam);cam.updateMatrixWorld(true);cameraRenderCameras[channel]=cam;
      const target=new THREE.WebGLRenderTarget(CAMERA_FEED_WIDTH,CAMERA_FEED_HEIGHT,{depthBuffer:true,stencilBuffer:false});
      if(THREE.SRGBColorSpace)target.texture.colorSpace=THREE.SRGBColorSpace;
      target.texture.generateMipmaps=false;target.texture.minFilter=THREE.LinearFilter;target.texture.magFilter=THREE.LinearFilter;
      cameraRenderTargets[channel]=target;return true;
    }catch(error){console.warn("CCTV render target unavailable; showing room fallback",channel,error);return false;}
  }

  const cameraRoomEntityClones={};
  function cameraEntityAssignments(){
    const entries=[];
    if(hushSide)entries.push({key:"hush",channel:hushSide==="left"?"west":"east",mode:"walk",phase:0});
    if(usherActive)entries.push({key:"usher",channel:usherChannel,mode:"walk",phase:1});
    if(wickerActive)entries.push({key:"wicker",channel:wickerChannel,mode:"threat",phase:2});
    if(tallowWarned)entries.push({key:"tallow",channel:tallowSide==="left"?"west":"east",mode:"threat",phase:3});
    if(mothActive)entries.push({key:"moth",channel:"backstage",mode:"threat",phase:4});
    if(customNightActive&&attendantActive)entries.push({key:"attendant",channel:attendantChannel,mode:"walk",phase:5});
    if(eyesState!=="idle")entries.push({key:"eyes",channel:cameraChannel,mode:eyesState==="open"?"threat":"idle",phase:6,allRooms:true});
    return entries;
  }
  function updateCameraRoomEntities(now){
    if(!sceneEl?.object3D)return;
    const assignments=cameraEntityAssignments(),active=new Set();
    for(const entry of assignments){
      const channels=entry.allRooms?Object.keys(cameraViewSpecs):[entry.channel];
      const template=assetTemplates[entry.key];
      if(!template&&entry.key==="eyes")loadGLBTemplate("eyes");
      if(!template)continue;
      for(const channel of channels){
        const id=entry.key+":"+channel;active.add(id);
        let clone=cameraRoomEntityClones[id];
        if(!clone){
          clone=normalizeAssetModel(entry.key,template,entry.key==="eyes"?.58:undefined);
          applyCharacterTextures(clone,entry.key);
          clone.name="cctv-"+id.replace(":","-");clone.visible=false;
          clone.traverse(node=>{node.layers.set(1);if(node.isMesh){node.castShadow=false;node.receiveShadow=false;}});
          sceneEl.object3D.add(clone);cameraRoomEntityClones[id]=clone;
        }
        const spec=cameraViewSpecs[channel];if(!spec)continue;
        const dx=spec.target[0]-spec.position[0],dz=spec.target[2]-spec.position[2],length=Math.hypot(dx,dz)||1;
        clone.position.set(spec.target[0]+dx/length*.42,entry.key==="eyes"?spec.target[1]+.45:0.025,spec.target[2]+dz/length*.42);
        clone.rotation.set(0,Math.atan2(spec.position[0]-clone.position.x,spec.position[2]-clone.position.z),0);
        clone.visible=!!cameraOpen&&channel===cameraChannel;
        if(clone.visible)animateAssetModel(clone,now/1000+entry.phase,1,entry.mode);
      }
    }
    Object.entries(cameraRoomEntityClones).forEach(([id,clone])=>{if(!active.has(id))clone.visible=false;});
  }
  function renderActiveCameraFeed(){
    if(!cameraOpen||!sceneEl?.renderer)return;
    if(!ensureCameraView(cameraChannel)){applyCameraTexture(cameraFallbackTextures[cameraChannel]);return;}
    const now=performance.now();if(now-lastCameraRender<100)return;lastCameraRender=now;updateCameraRoomEntities(now);
    const eyesModel=cameraRoomEntityClones[`eyes:${cameraChannel}`],feedEyes=$("feedEyes");
    if(feedEyes)feedEyes.hidden=eyesState==="idle"||!!eyesModel?.visible;
    const renderer=sceneEl.renderer,targetTexture=cameraRenderTargets[cameraChannel],camera=cameraRenderCameras[cameraChannel];
    if(cameraRenderFallback.has(cameraChannel)){
      if(now-(cameraRenderFallbackAt[cameraChannel]||0)<2600){applyCameraTexture(cameraFallbackTextures[cameraChannel]);return;}
      cameraRenderFallback.delete(cameraChannel);cameraRenderAttempts[cameraChannel]=0;
    }
    const previousTarget=renderer.getRenderTarget?renderer.getRenderTarget():null;
    const feedWas=monitorFeedMesh?.visible,scanWas=monitorScanMesh?.visible,hudWas=monitorFeedHudMesh?.visible,mapWas=monitorMapMesh?.visible,flashWas=monitorFlashMesh?.visible;
    const spec=cameraViewSpecs[cameraChannel],base=camera.userData.cctvBasePosition||spec.position,target=camera.userData.cctvBaseTarget||spec.target;
    const t=now/1000,phase=HOTKEY_CAMERAS.indexOf(cameraChannel)*.73;
    const microJitter=now<cctvGlitchUntil?Math.sin(t*91)*.026:0;
    camera.position.set(base[0]+Math.sin(t*.62+phase)*.012+microJitter,base[1]+Math.sin(t*.91+phase)*.008,base[2]+Math.cos(t*.54+phase)*.012);
    camera.lookAt(target[0]+Math.sin(t*.38+phase)*.012,target[1]+Math.sin(t*.71+phase)*.008,target[2]);
    if(monitorFeedMesh)monitorFeedMesh.visible=false;if(monitorScanMesh)monitorScanMesh.visible=false;if(monitorFeedHudMesh)monitorFeedHudMesh.visible=false;if(monitorMapMesh)monitorMapMesh.visible=false;if(monitorFlashMesh)monitorFlashMesh.visible=false;
    monitorMapHits.forEach(hit=>hit.object3D.visible=false);
    let rendered=false;
    try{
      sceneEl.object3D.updateMatrixWorld(true);camera.updateMatrixWorld(true);
      renderer.setRenderTarget(targetTexture);renderer.clear(true,true,true);renderer.render(sceneEl.object3D,camera);
      rendered=true;
    }catch(error){
      console.warn("CCTV render attempt failed",cameraChannel,error);
      rendered=false;
    }finally{
      renderer.setRenderTarget(previousTarget||null);
      if(monitorFeedMesh)monitorFeedMesh.visible=!!feedWas;if(monitorScanMesh)monitorScanMesh.visible=!!scanWas;if(monitorFeedHudMesh)monitorFeedHudMesh.visible=!!hudWas;if(monitorMapMesh)monitorMapMesh.visible=!!mapWas;if(monitorFlashMesh)monitorFlashMesh.visible=!!flashWas;
      monitorMapHits.forEach(hit=>hit.object3D.visible=!!cameraOpen);
    }
    if(!cameraRenderFallback.has(cameraChannel)&&!cameraRenderTested.has(cameraChannel)){
      const attempts=(cameraRenderAttempts[cameraChannel]||0)+1;cameraRenderAttempts[cameraChannel]=attempts;
      // Dark hallways are valid CCTV images. Only a failed render should use the fallback drawing.
      const hasImage=rendered&&cameraTargetHasImage(renderer,targetTexture);
      if(hasImage)cameraRenderTested.add(cameraChannel);
      else if(attempts>=3){cameraRenderFallback.add(cameraChannel);cameraRenderFallbackAt[cameraChannel]=now;drawMonitorFeedHud();}
    }
    if(cameraRenderFallback.has(cameraChannel)||!cameraRenderTested.has(cameraChannel))applyCameraTexture(cameraFallbackTextures[cameraChannel]);
    else{
      applyCameraTexture(targetTexture.texture);
      drawMonitorFeedHud();
      // The raised CCTV panel mirrors the same live 3D render target (including the actual GLB animatronics).
      if(now-lastCameraPanelCopy>=100){
        const copied=copyCameraRenderToPanel(renderer,targetTexture),panelCanvas=$("cameraFallbackCanvas"),feed=$("cameraFeed");
        if(panelCanvas){panelCanvas.style.visibility=copied?"visible":"hidden";panelCanvas.style.opacity=copied?"1":"0";}
        if(feed)feed.dataset.live3d=copied?"true":"false";
        lastCameraPanelCopy=now;
      }
    }
  }

  function eyesActionCheck(){
    if(state==="playing"&&eyesState==="open"){
      scare("eyes");
      return false;
    }
    return true;
  }
  function handleAction(action){
    if(state!=="playing")return;
    switch(action){
      case"door-left":toggleDoor("left");break;case"door-right":toggleDoor("right");break;
      case"monitor":toggleMonitor();break;case"vent":if(mothActive||(isTutorial&&tutorialStep===5))sealVent();else inspectVent();break;case"fan":toggleFan();break;case"generator":break;
      case"clock":secretClock();break;case"mascot":secretMascot();break;case"sleeper-inspect":repelUnderDesk();break;
      case"desk-lamp":toggleDeskLamp();break;case"phone":answerPhone();break;case"drawer":toggleDrawer();break;case"drawer-note":readDrawerNote();break;
      case"intercom":pressIntercom();break;case"radio":tuneRadio();break;case"storage-door":toggleSideRoomDoor("storage");break;case"dining-door":toggleSideRoomDoor("dining");break;case"clipboard":readClipboard();break;
      default: if(action.startsWith("camera-"))selectCamera(action.slice(7));break;
    }
  }
  let shutterAnimationFrames={west:0,east:0};
  function animateShutter(shutter,closed){
    if(!shutter)return;
    const side=shutter===leftShutter?"west":"east",start=shutter.object3D.position.y,target=closed?0:SHUTTER_OPEN_Y,started=performance.now(),duration=settings.reduceMotion?1:430;
    if(shutterAnimationFrames[side])cancelAnimationFrame(shutterAnimationFrames[side]);
    const step=now=>{
      const p=clamp((now-started)/duration,0,1),ease=1-Math.pow(1-p,3);
      shutter.object3D.position.y=start+(target-start)*ease;
      if(p<1)shutterAnimationFrames[side]=requestAnimationFrame(step);else shutterAnimationFrames[side]=0;
    };
    shutterAnimationFrames[side]=requestAnimationFrame(step);
  }
  function showShutterFeedback(side,closed){
    const panel=$("shutterFeedback");if(!panel)return;
    panel.textContent=`${side==="left"?"WEST":"EAST"} SHUTTER · ${closed?"SEALED":"OPEN"}`;
    panel.classList.toggle("closed",closed);panel.classList.remove("show");void panel.offsetWidth;panel.classList.add("show");
    clearTimeout(panel._hideTimer);panel._hideTimer=setTimeout(()=>panel.classList.remove("show"),1150);
  }
  function toggleDoor(side){
    if(state!=="playing"||!eyesActionCheck())return;
    if(side==="left")leftDoorClosed=!leftDoorClosed;else rightDoorClosed=!rightDoorClosed;
    const closed=side==="left"?leftDoorClosed:rightDoorClosed;
    const shutter=side==="left"?leftShutter:rightShutter;
    // Door shutter drops to the floor; a/D controls operate the same physical panel.
    if(shutter)animateShutter(shutter,closed);
    if(closed){if(side==="left")leftDoorImpactAt=performance.now()/1000;else rightDoorImpactAt=performance.now()/1000;}
    showShutterFeedback(side,closed);
    if(!playAssetOneShot("shutter_close",{gain:closed?.78:.46,pan:side==="left"?-.42:.42})){tone(closed?86:145,.2,"square",.07,side==="left"?-.45:.45,closed?49:90);noise(closed?.18:.11,closed?.055:.035,side==="left"?-.5:.5,closed?520:820);}
    if(hushAtDoor&&hushSide===side&&closed){hushVersion++;hushAtDoor=false;hushSide="";hushApproach=0;hushVisualProgress=0;hushRevealTriggered=false;queueGameEvent(()=>{if(state==="playing")scheduleHush()},rand(26000,38000));}
    if(isTutorial&&tutorialStep===1&&side==="left"){
      if(closed)tutorialFlags.westClosed=true;else if(tutorialFlags.westClosed)advanceTutorial();
    }else if(isTutorial&&tutorialStep===2&&side==="right"){
      if(closed)tutorialFlags.eastClosed=true;else if(tutorialFlags.eastClosed)advanceTutorial();
    }
    const indicator=$(side==="left"?"doorIndicator-1":"doorIndicator1");
    if(indicator)indicator.setAttribute("material",closed?"color:#b34a3c;emissive:#9b332b;emissiveIntensity:.55":"color:#52675b;emissive:#314b3a;emissiveIntensity:.10");
    updateScene();
  }
  function toggleMonitor(){
    if(state!=="playing"||!eyesActionCheck())return;
    if(generatorFacing||generatorReturning){generatorKeyHeld=false;generatorCranking=false;generatorFacing=false;generatorReturning=true;parallaxTargetYaw=0;return;}
    if(cameraOpen){
      cameraOpen=false;monitorClosing=true;monitorZoomTarget=0;
      focusView(0,0);
      if(!playAssetOneShot("monitor_toggle",{gain:.62})) {tone(175,.07,"square",.035);noise(.12,.025,0,1100);}
      updateScene();
      if(cameraTransitionTimer)clearTimeout(cameraTransitionTimer);
      cameraTransitionTimer=queueGameEvent(()=>{monitorClosing=false;cameraTransitionTimer=null;updateScene();},380);
    }else{
      cameraOpen=true;monitorClosing=false;monitorZoomTarget=1;cameraChannel="stage";lastCameraRender=0;
      document.querySelectorAll(".camera-map .map-node").forEach(node=>node.classList.toggle("active",node.dataset.camera==="stage"));
      applyCameraTexture(cameraFallbackTextures.stage);
      focusView(0,0);
      if(!playAssetOneShot("monitor_toggle",{gain:.68})) {tone(830,.06,"square",.04);noise(.08,.018,0,2600);}updateScene();
    }
    if(isTutorial&&cameraOpen&&tutorialStep===4)tutorialChannels=new Set();
    else if(isTutorial&&!cameraOpen&&tutorialStep===4&&tutorialChannels.size===HOTKEY_CAMERAS.length)advanceTutorial();
  }
  function selectCamera(channel,fromHotkey=false){
    if(state!=="playing"||!cameraOpen||!cameraNames[channel]||!eyesActionCheck())return;
    cameraChannel=channel;rareFrame=false;lastCameraRender=0;lastCameraPanelCopy=0;
    document.querySelectorAll(".camera-map .map-node").forEach(node=>node.classList.toggle("active",node.dataset.camera===channel));
    if(wickerActive&&cameraChannel===wickerChannel)monitorSignalGlitchUntil=performance.now()+680;
    applyCameraTexture(cameraFallbackTextures[channel]);
    // Ordinary unregistered camera frames are uncommon; the armed prop demonstration is 1 in 500.
    if(!isTutorial&&Math.random()<.035){rareFrame=true;rareSightings++;if(!discovered.includes(3))unlockRecord(3,false);if(rareSightings>=3)unlockRecord(8,false);saveProgress();toast("UNREGISTERED FRAME",2200);queueGameEvent(()=>{rareFrame=false;updateCameraFeed()},1850);}
    if(!isTutorial&& !armedEgg && Math.random()<1/500){armedEgg=true;unlockRecord(5,false);syncGunProps();toast("A FRAME SHOWS THE MASCOTS HOLDING STAFF-DEMO PROPS.",4500);}
    updateScene();tone(710,.055,"square",.032,0,470);noise(.035,.012,0,2300);
    if(isTutorial&&tutorialStep===4){tutorialChannels.add(channel);tutorialFlags.cameras=tutorialChannels.size===HOTKEY_CAMERAS.length;if(tutorialFlags.cameras)toast("ALL NINE CAMERAS CHECKED · LOWER THE MONITOR",1600);}
  }
  function toggleFlashlight(){
    if(state!=="playing"||!eyesActionCheck()||cameraOpen)return;
    if(!flashlight&&flashlightBattery<=0){toast("FLASHLIGHT BATTERY EMPTY · LET IT RECHARGE",1500);return;}
    flashlight=!flashlight;
    if(flashlight){tone(320,.075,"square",.045,0,210);noise(.045,.015,0,1750);}
    else{tone(205,.07,"square",.035,0,145);noise(.035,.010,0,1250);}
    updateScene();updateHUD();
    if(isTutorial&&tutorialStep===3&&flashlight)tutorialFlags.flash=true;else if(isTutorial&&tutorialStep===3&&tutorialFlags.flash)advanceTutorial();
  }
  function cameraFlash(){
    if(state!=="playing"||!eyesActionCheck()||!cameraOpen)return;
    const feed=$("cameraFeed");if(feed){feed.classList.remove("flashing");void feed.offsetWidth;feed.classList.add("flashing");}
    monitorFlashUntil=performance.now()+230;if(monitorFlashMesh){monitorFlashMesh.visible=true;monitorFlashMesh.material.opacity=.9;}
    if(!playAssetOneShot("camera_flash",{gain:.78})) {tone(1250,.06,"square",.08);noise(.06,.035,0,6600);}power=Math.max(0,power-1);
    if(wickerActive&&cameraChannel===wickerChannel){wickerFlashes++;if(wickerFlashes>=(customNightActive?(wickerRequiredFlashes||1):(night>=5?3:2))){
      wickerActive=false;wickerVersion++;unlockRecord(3,false);
      if(night>=5&&wickerEncounters<2)startWicker(true);
    }}
    updateHUD();if(power<=0)scare("power");
  }
  function toggleFan(){
    if(state!=="playing")return;
    fanOn=!fanOn;fanClicks++;if(fanRotor)fanRotor.dataset.on=fanOn?"true":"false";
    if(fanOsc){try{fanOsc.stop()}catch(_){}fanOsc=null;}
    if(fanOn){if(!startAssetLoop("fan_loop",{bus:"sfx",gain:.20})&&audio&&!document.body.classList.contains("muted")){try{fanOsc=audio.createOscillator();const gain=audio.createGain(),filter=audio.createBiquadFilter();fanOsc.type="sawtooth";fanOsc.frequency.value=58;filter.type="lowpass";filter.frequency.value=145;gain.gain.value=.012;fanOsc.connect(filter);filter.connect(gain);gain.connect(sfxBus);fanOsc.start();}catch(_){}}}
    else stopAssetLoop("fan_loop",.22);
    const fanClickRecorded=playAssetOneShot("fan_switch",{gain:.62});
    if(fanClicks>=6)unlockRecord(6,false);
    if(!fanClickRecorded)tone(fanOn?150:105,.14,"triangle",.03);saveProgress();
  }
  function toggleDeskLamp(){
    if(state!=="playing")return;
    deskLampOn=!deskLampOn;
    if(deskLampPoint){const light=deskLampPoint.components.light?.light;if(light)light.intensity=deskLampOn?0.72:0;}
    if(deskLampBulb)deskLampBulb.setAttribute("material",deskLampOn?"color:#e7c98e;emissive:#e6b86e;emissiveIntensity:1.8":"color:#786b50;emissive:#302717;emissiveIntensity:.1");
    tone(deskLampOn?260:155,.055,"square",.035);
    updateHUD();
  }
  function schedulePhoneCall(){
    if(isTutorial||night<2||phoneCallAttempted)return;
    phoneCallAttempted=true;
    queueGameEvent(()=>{
      if(state!=="playing"||phoneAnswered)return;
      phoneRinging=true;phoneRingUntil=performance.now()/1000+10;nextPhoneRingAt=0;
    },rand(26000,39000)-(night-2)*1200);
  }
  function answerPhone(){
    if(state!=="playing")return;
    cameraRoomMotion.stageCurtains.forEach(({el,x,phase})=>{el.object3D.position.x=x+Math.sin(t*.72+phase)*.018;el.object3D.rotation.y=Math.sin(t*.58+phase)*.012;});
    cameraRoomMotion.backstageCostumes.forEach(({el,phase})=>{el.object3D.rotation.z=Math.sin(t*.84+phase)*.035;});
    cameraRoomMotion.diningBalloons.forEach(({el,y,phase})=>{el.object3D.position.y=y+Math.sin(t*1.35+phase)*.045;el.object3D.rotation.z=Math.sin(t*.9+phase)*.045;});
    cameraRoomMotion.kitchenPans.forEach(({el,phase})=>{el.object3D.rotation.z=Math.sin(t*.62+phase)*.025;});
    cameraRoomMotion.kitchenSteam.forEach(({el,baseY,phase})=>{const rise=(t*.24+phase)%1;el.object3D.position.y=baseY+rise*.72;const scale=.7+rise*.9;el.object3D.scale.set(scale,scale*1.45,scale);const material=el.getObject3D("mesh")?.material;if(material)material.opacity=.11*(1-rise);});
    cameraRoomMotion.storageHanging.forEach(({el,phase})=>{el.object3D.rotation.z=Math.sin(t*.72+phase)*.045;el.object3D.rotation.x=Math.sin(t*.48+phase)*.025;});
    cameraRoomMotion.arcadeScreens.forEach(({el,phase,base})=>{const mesh=el.getObject3D("mesh");if(mesh?.material){const flicker=Math.sin(t*3.2+phase)>.94?.18:Math.sin(t*1.4+phase)*.06;mesh.material.emissiveIntensity=Math.max(.24,base+flicker);}});
    cameraRoomMotion.loadingBeacons.forEach(({el,phase})=>{const mesh=el.getObject3D("mesh");if(mesh?.material){const pulse=.12+.88*(.5+.5*Math.sin(t*4.2+phase));mesh.material.emissiveIntensity=pulse*1.35;el.object3D.scale.y=.92+Math.sin(t*4.2)*.08;}});
    if(phoneRinging){
      phoneRinging=false;phoneAnswered=true;
      tone(470,.12,"sine",.045);setTimeout(()=>tone(315,.20,"sine",.035,0,230),140);
      noise(.22,.018,0,850);
      unlockRecord(11,true);
      saveProgress();
    }else if(phoneAnswered){tone(180,.07,"sine",.018,0,120);}
    else{tone(310,.045,"square",.018);}
  }
  function toggleDrawer(){
    if(state!=="playing")return;
    drawerOpen=!drawerOpen;
    if(drawerGroup)drawerGroup.object3D.position.z=drawerOpen?.40:0;
    if(drawerNote)drawerNote.object3D.visible=drawerOpen;
    if(drawerNoteHit)drawerNoteHit.object3D.visible=drawerOpen;
    tone(drawerOpen?210:155,.11,"square",.035,0,drawerOpen?125:95);
    noise(.08,.022,0,900);
  }
  function readDrawerNote(){
    if(!drawerOpen)return;
    unlockRecord(12,true);tone(580,.09,"sine",.025,0,440);
  }
  function pressIntercom(){
    if(state!=="playing")return;
    intercomClicks++;
    tone(intercomClicks%2?690:510,.075,"square",.035,0,intercomClicks%2?430:360);
    setTimeout(()=>tone(230,.10,"sine",.018,0,160),110);
    if(intercomClicks>=3){unlockRecord(13,true);intercomClicks=0;}
    if(intercomLight)intercomLight.setAttribute("material","color:#b24b38;emissive:#d64c36;emissiveIntensity:1.3");
    queueGameEvent(()=>{if(intercomLight)intercomLight.setAttribute("material","color:#6c2b22;emissive:#b43d32;emissiveIntensity:.12");},260);
    saveProgress();
  }
  function tuneRadio(){
    if(state!=="playing")return;
    radioClicks++;const freqs=[430,612,780,1020,350];const f=freqs[(radioClicks-1)%freqs.length];
    tone(f,.16,"sine",.028,0,f*.72);noise(.12,.028,0,700+radioClicks*170);
    if(radioDial)radioDial.object3D.rotation.z+=.42;
    if(radioClicks>=5)unlockRecord(14,true);
    saveProgress();
  }
  function toggleSideRoomDoor(which){
    const isStorage=which==="storage",opened=isStorage?storageDoorOpen:diningDoorOpen;
    if(isStorage)storageDoorOpen=!opened;else diningDoorOpen=!opened;
    const group=isStorage?storageDoorGroup:diningDoorGroup;
    if(group)group.dataset.open=(isStorage?storageDoorOpen:diningDoorOpen)?"true":"false";
    tone(opened?150:220,.09,"square",.028,0,opened?105:180);
  }
  function readClipboard(){
    if(state!=="playing")return;
    tone(440,.07,"sine",.02);
  }
  function secretClock(){clockClicks++;tone(640,.12,"sine",.03,0,420);if(clockClicks>=3)unlockRecord(7,true);saveProgress();}
  function secretMascot(){/* Intentional hidden object: no prompt, no cursor change. */if(!armedEgg&&Math.random()<1/500){armedEgg=true;unlockRecord(5,false);syncGunProps();toast("A STAFF-DEMO FRAME WAS RECOVERED.",4000);}}
  function setCameraYawView(viewName){const y=viewName==="left"?74:viewName==="right"?-74:0;focusView(y,0);}
  function inspectVent(){
    if(state!=="playing"||!eyesActionCheck()||cameraOpen)return;
    if(!isLookingAtVent()||view!=="vent"){tone(125,.04,"triangle",.012);return;}
    if(flashlight){
      if(mothActive){tone(74,.16,"sawtooth",.075,0,42);noise(.12,.045,0,1250);}
      else {tone(510,.045,"sine",.018);}
    }else{tone(190,.07,"triangle",.025);}
  }
  function animateVentCover(closed){
    if(!ventCover)return;
    if(ventAnimationFrame)cancelAnimationFrame(ventAnimationFrame);
    const startY=ventCover.object3D.position.y,startX=ventCover.object3D.rotation.x;
    const targetY=closed?3.98:3.76,targetX=closed?-.34:0;
    const started=performance.now(),duration=settings.reduceMotion?1:560;
    if(closed)ventCover.object3D.visible=true;
    const step=now=>{
      const p=clamp((now-started)/duration,0,1),ease=p<.5?4*p*p*p:1-Math.pow(-2*p+2,3)/2;
      ventCover.object3D.position.y=startY+(targetY-startY)*ease;
      ventCover.object3D.rotation.x=startX+(targetX-startX)*ease;
      ventCover.object3D.rotation.z=closed?.018*ease:.018*(1-ease);
      if(p<1)ventAnimationFrame=requestAnimationFrame(step);
      else{ventAnimationFrame=0;if(!closed)ventCover.object3D.visible=false;}
    };
    ventAnimationFrame=requestAnimationFrame(step);
  }
  function setVentStatus(closed){
    if(ventSealIndicator){
      ventSealIndicator.dataset.state=closed?"sealed":"open";
      ventSealIndicator.setAttribute("material",closed
        ?"color:#a8e6a7;emissive:#8bdb91;emissiveIntensity:2.35"
        :"color:#d49a4c;emissive:#d17a2d;emissiveIntensity:.72");
      ventSealIndicator.object3D.scale.setScalar(closed?1.12:1);
    }
    if(ventStatusLight){
      const light=ventStatusLight.components?.light?.light;
      if(light){light.color.set(closed?"#83d59a":"#d18a42");light.intensity=closed?.9:.28;}
    }
  }
  function sealVent(){
    if(state!=="playing"||!eyesActionCheck())return false;
    if(cameraOpen||!isLookingAtVent()||view!=="vent")return false;
    if(!mothActive&&!isTutorial)return false;
    mothActive=false;ventSealed=true;mothVersion++;mothMovementStep=0;ventSealStartedAt=performance.now()/1000;
    // The cover travels down into its frame; a permanently visible amber/green status lamp shows open/sealed.
    animateVentCover(true);setVentStatus(true);
    if(!playAssetOneShot("vent_seal",{gain:.94})){tone(94,.24,"square",.10,0,38);noise(.24,.075,0,620);tone(245,.13,"triangle",.04,0,112);}
    if(isTutorial&&tutorialStep===5){tutorialFlags.vent=true;advanceTutorial();}
    else {
      queueGameEvent(()=>{
        ventSealed=false;
        animateVentCover(false);setVentStatus(false);
        if(state==="playing"&&!isTutorial){
          const retryDelay=Math.max(30000,rand(36000,45000)-(night-3)*2800);
          scheduleMoth(retryDelay);
        }
      },4500);
    }
    updateScene();
    return true;
  }

  function startEyes(){
    if(state!=="playing"||isTutorial||eyesState!=="idle"||(customNightActive&&customEntityLevel("eyes")<=0))return;
    // The event is allowed to begin during CCTV, while looking away, or alongside another threat.
    // CCTV hides the apparition only; the warning timer, open window, scan audio and action punishment remain live.
    const eyeLevel=customNightActive?customEntityLevel("eyes"):0;
    const warningDuration=customNightActive?Math.max(.92,2.05-eyeLevel*.055):Math.max(1.2,2-(night-1)*.2);
    eyesState="warning";playStaticWarning(warningDuration);updateScene();updateCameraFeed();drawMonitorFeedHud();
    eyeTimer=queueGameEvent(()=>{
      if(state!=="playing")return;
      eyesState="open";startEyesScanAudio();updateScene();updateCameraFeed();drawMonitorFeedHud();pupilTimer=setInterval(dartPupils,260);
      queueGameEvent(()=>{eyesState="idle";clearInterval(pupilTimer);stopEyesScanAudio();updateScene();updateCameraFeed();drawMonitorFeedHud();scheduleEyes();},rand(1350,1600));
    },warningDuration*1000);
  }
  function dartPupils(){if(eyesState!=="open"||!eyesOpenGroup)return;for(let i=0;i<5;i++){const p=$("eyePupil"+i);if(p)p.setAttribute("position",`${[-.57,0,.57,-.48,.48][i]+rand(-.035,.035)} ${[.20,0,.20,-.27,-.27][i]+rand(-.04,.04)} .095`);}}
  function scheduleEyes(first=false){if(isTutorial||(customNightActive&&customEntityLevel("eyes")<=0))return;const lv=customNightActive?customEntityLevel("eyes"):0;const min=customNightActive?Math.max(15000,67000-lv*2400):(first?15000:Math.max(23000,33000-night*1600)),max=customNightActive?Math.max(min+4000,82000-lv*2600):(first?21000:Math.max(28000,41000-night*2100));queueGameEvent(()=>{if(state==="playing")startEyes()},rand(min,max));}
  function scheduleHush(){if(customNightActive&&customEntityLevel("hush")<=0)return;const lv=customEntityLevel("hush");const delay=customNightActive?Math.max(18000,rand(76000,93000)-lv*2900):Math.max(22000,rand(52000,66000)-(night-1)*7500);queueGameEvent(()=>{if(state==="playing"&&!isTutorial)startHush()},delay);}
  function startHush(){
    if(state!=="playing"||hushSide)return;
    loadGameplayAnimatronicAssets(["hush"]);
    hushSide=Math.random()<.5?"left":"right";
    hushApproach=0;hushVisualProgress=0;hushRevealTriggered=false;hushLungeUntil=0;
    hushAtDoor=false;hushWalkStart=performance.now()/1000;
    playSteps(hushSide);
    updateScene();
    hushVersion++;
    const v=hushVersion;
    const hushLevel=customNightActive?customEntityLevel("hush"):0;
    const advanceDelay=customNightActive?Math.max(2300,rand(7200,9800)-hushLevel*245):Math.max(3600,rand(5200,7200)-(night-1)*420);
    const finalApproachDelay=customNightActive?Math.max(1150,rand(3000,4400)-hushLevel*92):Math.max(1800,rand(2300,3400)-(night-1)*120);
    hushWalkDuration=(advanceDelay+finalApproachDelay)/1000;
    queueGameEvent(()=>{
      if(state!=="playing"||v!==hushVersion||!hushSide)return;
      const blockedSide=hushSide;
      const alreadyClosed=blockedSide==="left"?leftDoorClosed:rightDoorClosed;
      if(alreadyClosed){
        hushSide="";hushApproach=0;hushVisualProgress=0;hushAtDoor=false;
        tone(54,.22,"sine",.035,blockedSide==="left"?-.6:.6,38);
        queueGameEvent(()=>{if(state==="playing")scheduleHush();},rand(26000,38000));
        updateScene();return;
      }
      hushApproach=.58;
      playSteps(hushSide);
      queueGameEvent(()=>{
        if(state!=="playing"||v!==hushVersion||!hushSide)return;
        hushApproach=1;hushVisualProgress=1;hushAtDoor=true;
        playSteps(hushSide);
        updateScene();
        queueGameEvent(()=>{if(state==="playing"&&v===hushVersion&&hushAtDoor)scare("hush");},customNightActive?Math.max(1900,5700-hushLevel*165):Math.max(3200,5900-night*430));
      },finalApproachDelay);
    },advanceDelay);
  }

  function scheduleMoth(delayOverride=null){
    if(state!=="playing"||isTutorial||(!customNightActive&&night<3)||(customNightActive&&customEntityLevel("moth")<=0))return;
    const lv=customEntityLevel("moth");
    const delay=delayOverride??(customNightActive?Math.max(19000,rand(76000,94000)-lv*2850):Math.max(42000,rand(62000,76000)-(night-3)*7000));
    queueGameEvent(()=>{
      if(state!=="playing"||mothActive)return;
      // Keep the ceiling-vent response separate from the camera-only threats.
      if(wickerActive||usherActive){scheduleMoth(rand(8000,12000));return;}
      mothActive=true;loadGameplayAnimatronicAssets(["moth"]);mothMovementStep=0;mothVersion++;
      const v=mothVersion;
      playScratch();updateScene();
      scheduleVentMovementCue(v,rand(1100,1750));
      const responseWindow=customNightActive?Math.max(4900,13500-lv*405):Math.max(8900,11800-(night-3)*1450);
      queueGameEvent(()=>{if(state==="playing"&&mothActive&&v===mothVersion)scare("moth");},responseWindow);
    },Math.max(0,delay));
  }
  function startWicker(repeat=false,delayOverride=null){
    if(state!=="playing"||isTutorial||(!customNightActive&&night<4)||(customNightActive&&customEntityLevel("wicker")<=0))return;
    const lv=customEntityLevel("wicker");
    const delay=delayOverride??(customNightActive?Math.max(21000,rand(72000,90000)-lv*2550):(repeat?rand(30000,42000):rand(55000,78000)-night*1500));
    queueGameEvent(()=>{
      if(state!=="playing"||wickerActive)return;
      if(mothActive||usherActive){startWicker(repeat,rand(8000,12000));return;}
      if(night>=5&&wickerEncounters>=2)return;
      wickerEncounters++;wickerActive=true;loadGameplayAnimatronicAssets(["wicker"]);wickerFlashes=0;
      wickerChannel=pick(["stage","dining","storage","kitchen","arcade","backstage","loading"]);
      if(cameraOpen&&cameraChannel===wickerChannel)monitorSignalGlitchUntil=performance.now()+680;
      updateCameraFeed();updateScene();wickerVersion++;const v=wickerVersion;
      const responseWindow=customNightActive?Math.max(8500,33000-lv*1050):Math.max(21000,30000-night*1500);
      wickerRequiredFlashes=customNightActive?(lv>=15?3:lv>=7?2:1):(night>=5?3:2);
      queueGameEvent(()=>{if(state==="playing"&&wickerActive&&v===wickerVersion)scare("wicker");},responseWindow);
    },Math.max(0,delay));
  }
  function startUsher(delayOverride=null){
    if(state!=="playing"||isTutorial||(!customNightActive&&night<5)||(customNightActive&&customEntityLevel("usher")<=0))return;
    const lv=customEntityLevel("usher");
    queueGameEvent(()=>{
      if(state!=="playing"||usherActive)return;
      if(mothActive||wickerActive){startUsher(rand(8000,12000));return;}
      usherActive=true;loadGameplayAnimatronicAssets(["usher"]);
      const route=["stage","dining","west","east","storage","kitchen","arcade","backstage","loading"];
      usherChannel=pick(route);usherProgress=0;usherWatch=0;
      // The Usher never announces itself; its silhouette must be found on the correct feed.
      usherVersion++;const v=usherVersion;
      const track=()=>{
        if(state!=="playing"||!usherActive||v!==usherVersion)return;
        if(cameraOpen&&cameraChannel===usherChannel){
          usherWatch++;
          if(usherWatch>=(customNightActive?Math.max(2,7-Math.floor(lv/4)):5)){usherActive=false;unlockRecord(3,false);updateScene();return;}
          tone(82,.07,"sine",.018,0,62);
        }else{
          usherProgress++;
          // It relocates when its current room is not being watched.
          if(usherProgress%4===0){
            const options=route.filter(c=>c!==usherChannel);
            usherChannel=pick(options);
            tone(980,.035,"square",.018,rand(-.7,.7));
            /* The camera image itself is the clue; no text callout. */
          }
        }
        if(usherProgress>=(customNightActive?Math.max(7,19-lv*.55):18)){scare("usher");return;}
        updateScene();
        queueGameEvent(track,1000);
      };
      queueGameEvent(track,1000);
    },delayOverride??(customNightActive?Math.max(25000,rand(108000,132000)-lv*3700):rand(85000,105000)));
  }
  const ATTENDANT_ROUTE=["loading","backstage","stage","storage","west","east"];
  function scheduleAttendant(){
    if(!customNightActive||customEntityLevel("attendant")<=0||state!=="playing")return;
    loadGameplayAnimatronicAssets(["attendant"]);
    const level=customEntityLevel("attendant");
    queueGameEvent(()=>{
      if(state!=="playing"||!customNightActive||customEntityLevel("attendant")<=0)return;
      attendantActive=true;attendantProgress=0;attendantChannel=ATTENDANT_ROUTE[0];attendantLastStage=0;attendantVersion++;updateScene();
    },Math.max(18000,rand(72000,98000)-level*2100));
  }
  function updateAttendant(delta){
    if(!customNightActive||!attendantActive||state!=="playing")return;
    const level=customEntityLevel("attendant");if(level<=0){attendantActive=false;updateScene();return;}
    if(generatorOn){attendantProgress=Math.max(0,attendantProgress-delta*(.72+level*.018));}
    else{attendantProgress+=delta*(.25+level*.036);}
    const stage=Math.min(ATTENDANT_ROUTE.length-1,Math.floor(attendantProgress/2));
    if(stage!==attendantLastStage){attendantLastStage=stage;attendantChannel=ATTENDANT_ROUTE[stage];if(!playAssetOneShot("servo_settle",{gain:.12,pan:stage%2?-.32:.32}))tone(44+stage*3,.15,"sawtooth",.009,stage%2?-.32:.32,26);updateScene();}
    if(attendantProgress<=0&&generatorOn&&attendantLastStage>0){attendantActive=false;attendantChannel="loading";attendantLastStage=0;attendantVersion++;updateScene();scheduleAttendant();return;}
    if(attendantProgress>=12){scare("attendant");return;}
    if(entityEls.attendant){
      const pos={loading:"-14.8 0 5.7",backstage:"0 0 -14.0",stage:"0 0 -6.25",storage:"-9.0 0 5.85",west:"-10.2 0 0",east:"10.2 0 0"};
      entityEls.attendant.setAttribute("position",pos[attendantChannel]||pos.loading);
    }
  }

  function updateTallow(delta){
    const enabled=customNightActive?customEntityLevel("tallow")>0:night>=4;
    const limit=customNightActive?Math.max(2.8,11.2-customEntityLevel("tallow")*.39):(night===4?8.0:6.3);
    if(isTutorial||!enabled||!flashlight){
      flashExposure=Math.max(0,flashExposure-delta*.8);
      if(tallowWarned){tallowProgress=clamp((flashExposure-limit*.68)/(limit*.52),0,1);if(flashExposure<1.2){tallowWarned=false;tallowProgress=0;updateScene();}}
      return;
    }
    flashExposure+=delta;
    if(!tallowWarned&&flashExposure>=limit*.68){
      tallowWarned=true;tallowSide=Math.random()<.5?"left":"right";tallowProgress=0;
      loadGameplayAnimatronicAssets(["tallow"]);
      if(!playAssetOneShot("generator_start",{gain:.24,pan:tallowSide==="left"?-.35:.35})) {tone(82,.16,"triangle",.045,tallowSide==="left"?-.35:.35,48);noise(.11,.022,tallowSide==="left"?-.35:.35,540);}
      updateScene();
    }
    if(tallowWarned)tallowProgress=clamp((flashExposure-limit*.68)/(limit*.52),0,1);
    if(flashExposure>=limit+2)scare("tallow");
  }

  function repelUnderDesk(){
    if(deskThreatStage<=0||cameraOpen||Math.abs(cameraYaw)>=35||cameraPitch>=-4)return false;
    deskThreatStage=Math.max(0,deskThreatStage-1);
    deskExposure=deskThreatStage===0?0:Math.max(0,deskExposure-3.2);
    if(deskThreatStage===0){deskThreatCooldownUntil=elapsed+8500;deskThreatSoundAt=0;}
    deskRepels++;tone(620,.07,"triangle",.045,0,360);noise(.09,.025,0,1850);
    if(deskRepels>=3)unlockRecord(15,true);
    updateScene();saveProgress();return true;
  }
  function updateUnderDesk(delta){
    if(isTutorial||(!customNightActive&&night<2)||(customNightActive&&customEntityLevel("sleeper")<=0)||state!=="playing")return;
    if(elapsed<deskThreatCooldownUntil){deskExposure=Math.max(0,deskExposure-delta*2.2);return;}
    let pressure=0;
    if(cameraOpen)pressure=1;
    else if(view==="vent")pressure=1.18;
    else if(view==="left"||view==="right")pressure=.18;
    const sleeperScale=customNightActive?(.68+customEntityLevel("sleeper")*.043):(1+(night-2)*.10);
    if(pressure>0)deskExposure+=delta*pressure*sleeperScale;
    else deskExposure=Math.max(0,deskExposure-delta*(view==="front"?1.6:.55));
    const warningAt=customNightActive?Math.max(5.0,12.2-customEntityLevel("sleeper")*.34):Math.max(7.2,11.5-(night-2)*.85);
    const revealAt=warningAt+(customNightActive?3.0:4.0);
    const killAt=warningAt+(customNightActive?7.0:9.2);
    if(deskExposure>=warningAt&&deskThreatStage<1){
      deskThreatStage=1;noise(.22,.035,0,540);tone(48,.38,"sine",.032,0,36);updateScene();
    }
    if(deskExposure>=revealAt&&deskThreatStage<2){
      deskThreatStage=2;noise(.28,.05,0,1050);tone(64,.34,"sawtooth",.026,0,42);updateScene();
    }
    if(deskThreatStage<3&&deskExposure>=revealAt+(killAt-revealAt)*.52){deskThreatStage=3;noise(.12,.028,0,1450);tone(82,.22,"sine",.024,0,54);updateScene();}
    if(deskExposure>=killAt){scare("underdesk");}
  }
  function drainPower(delta){if(isTutorial)return;const base=.12+night*.013,cameraDrain=cameraOpen ? .115 : 0,doorDrain=(leftDoorClosed ? .085 : 0)+(rightDoorClosed ? .085 : 0),deskLampDrain=deskLampOn ? .035 : 0,generatorDrain=generatorLoadPenalty?.105:0;power=Math.max(0,power-(base+cameraDrain+doorDrain+deskLampDrain+generatorDrain)*delta);if(power<=0)scare("power");}
  function updateFlashlightBattery(delta){
    if(isTutorial){flashlightBattery=100;return;}
    const before=flashlightBattery;
    flashlightBattery=clamp(flashlightBattery+(flashlight?-1.7:.55)*delta,0,100);
    if(before>0&&flashlightBattery<=0&&flashlight){
      flashlight=false;
      tone(125,.18,"square",.045,0,55);noise(.12,.025,0,520);
      toast("FLASHLIGHT BATTERY DEPLETED",1500);updateScene();
    }
  }
  function tick(){if(state!=="playing")return;const now=performance.now(),delta=clamp((now-lastTick)/1000,0,.35);lastTick=now;elapsed+=delta*1000;updateAttendant(delta);if(state!=="playing")return;const next=Math.min(6,Math.floor(elapsed/HOUR_MS));if(next!==hour){hour=next;tone(620,.4,"sine",.025,0,420);if(hour>=6){if(isTutorial){hour=5;elapsed=5*HOUR_MS;toast("TRAINING COMPLETE · FINISH THE LAST DRILL",1800);}else winNight();return;}}updateGenerator(delta);drainPower(delta);updateFlashlightBattery(delta);if(state!=="playing")return;updateTallow(delta);if(state!=="playing")return;updateUnderDesk(delta);if(state!=="playing")return;updateClockHands();updateHUD();}
  function animateScare(delta){
    if(!activeScare)return;
    const s=activeScare;s.elapsed+=delta;
    const p=clamp(s.elapsed/s.duration,0,1);
    const ease=1-Math.pow(1-p,3);
    if(s.isAsset){
      const scareProfile=assetMotionProfiles[s.who]||{};
      const targetScale=Math.max(1.72,Number(scareProfile.scare?.scalePunch)||1.42);
      const lunge=clamp((p-.16)/.84,0,1);
      const impactEase=1-Math.pow(1-lunge,4);
      const recoil=p>.82?Math.sin((p-.82)/.18*Math.PI)*.045:0;
      const scale=s.baseScale*(.64+impactEase*(targetScale-.64)-recoil);
      s.clone.scale.setScalar(scale);
      s.clone.position.z=(s.isMoth?-1.42:-1.48)+impactEase*.88;
      s.clone.position.y=(s.isMoth?-.66:-.78)+Math.sin(p*Math.PI)*-.15;
      s.clone.rotation.set(Math.sin(s.elapsed*62)*(.035+.055*impactEase),Math.sin(s.elapsed*51)*.16*impactEase,Math.sin(s.elapsed*73)*.055*impactEase);
      animateAssetModel(s.clone,performance.now()/1000,1.5,"scare");
      if(s.joints.arms.length)s.joints.arms.forEach((arm,i)=>{const base=arm.userData.scareBaseRotation||arm.rotation;arm.rotation.x=base.x+(s.isHush?-1.18:-.78)*ease;arm.rotation.z=base.z+(i?-.30:.30)*ease;});
      return;
    }
    const lunge=clamp((p-.12)/.88,0,1);
    const impactEase=1-Math.pow(1-lunge,4);
    const scale=s.isMoth?.055+impactEase*2.18:.075+impactEase*1.52;
    s.clone.scale.setScalar(scale);
    s.clone.position.z=(s.isMoth?-1.18:-1.34)+impactEase*(s.isMoth?1.12:1.62);
    s.clone.position.y=(s.isMoth?-.33:-.98)+Math.sin(p*Math.PI)*-.12;
    const shake=p>.30?Math.sin(s.elapsed*62)*(.035+.11*p):0;
    s.clone.rotation.set(shake,Math.sin(s.elapsed*51)*.09*p,Math.sin(s.elapsed*73)*.035*p);
    if(s.joints.jaw)s.joints.jaw.rotation.x=-.65*ease;
    if(s.joints.head)s.joints.head.rotation.z=Math.sin(s.elapsed*27)*.09*ease;
    s.joints.arms.forEach((arm,i)=>{
      if(s.isHush){arm.rotation.x=-1.48*ease;arm.rotation.z=(i?-.16:.16)*ease;}
      else{arm.rotation.x=(i?-.85:.65)*ease;arm.rotation.z=(i?-.32:.32)*ease;}
    });
    s.joints.wings.forEach((wing,i)=>{wing.rotation.z=Math.sin(s.elapsed*48+i)*.85;});
    s.joints.legs.forEach((leg,i)=>{leg.rotation.z=Math.sin(s.elapsed*31+i)*.22;leg.rotation.x=Math.cos(s.elapsed*27+i)*.16;});
  }

  function animateWorld(delta){
    const t=performance.now()/1000;
    if(tallowWarned&&entityEls.tallow){
      // Tallow advances continuously in world space; CCTV swaps only change the view, never the AI position.
      const hallX=11.12-tallowProgress*4.85;
      entityEls.tallow.object3D.position.x=tallowSide==="left"?-hallX:hallX;
      entityEls.tallow.object3D.position.y=.012+Math.sin(t*3.2)*.012;
    }
    if(officeDust){
      const attribute=officeDust.geometry.attributes.position,array=attribute.array;
      for(let i=0;i<array.length;i+=3){
        array[i]+=Math.sin(t*.34+i*.17)*delta*.010;
        array[i+1]+=(.012+Math.sin(t*.8+i*.11)*.008)*delta;
        array[i+2]+=Math.cos(t*.27+i*.13)*delta*.006;
        if(array[i+1]>3.48){array[i+1]=.36;array[i]=rand(-4.9,4.9);array[i+2]=rand(-5.7,1.55);}
      }
      attribute.needsUpdate=true;
    }
    animateScare(delta);
    if(state==="playing"&&!cameraOpen){
      const turnToGenerator=generatorFacing||generatorReturning;
      const yawTarget=generatorFacing?clamp(parallaxTargetYaw,164,196):generatorReturning?clamp(generatorReturnYaw,-78,78):clamp(parallaxTargetYaw,-78,78);
      const pitchTarget=turnToGenerator?0:clamp(generatorReturning?generatorReturnPitch:parallaxTargetPitch,-36,72);
      const returnDistance=Math.abs(yawTarget-cameraYaw);
      const yawSpring=generatorReturning?28+Math.min(14,returnDistance*.20):generatorFacing?25:9.5;
      const pitchSpring=turnToGenerator?22:generatorReturning?20:9.5;
      const yawError=yawTarget-cameraYaw;
      const pitchError=pitchTarget-cameraPitch;
      // Critically damped spring: pointer targets remain smooth without the old sluggish, underpowered velocity update.
      cameraYawVelocity+=(yawError*yawSpring*yawSpring-cameraYawVelocity*2*yawSpring)*delta;
      cameraPitchVelocity+=(pitchError*pitchSpring*pitchSpring-cameraPitchVelocity*2*pitchSpring)*delta;
      cameraYawVelocity=clamp(cameraYawVelocity,-(turnToGenerator?680:340),turnToGenerator?680:340);
      cameraPitchVelocity=clamp(cameraPitchVelocity,-78,78);
      const yawStep=cameraYawVelocity*delta;
      const pitchStep=cameraPitchVelocity*delta;
      const nextYaw=clamp(cameraYaw+yawStep,generatorFacing?0:-78,generatorFacing?196:78);
      const nextPitch=clamp(cameraPitch+pitchStep,turnToGenerator?-3:-36,turnToGenerator?3:72);
      if(Math.abs(nextYaw-cameraYaw)>.018||Math.abs(nextPitch-cameraPitch)>.018){
        cameraYaw=nextYaw;cameraPitch=nextPitch;applyCameraRotation();updateViewState();
      }else{cameraYaw=nextYaw;cameraPitch=nextPitch;}
      if(generatorReturning&&Math.abs(cameraYaw-generatorReturnYaw)<1.4&&Math.abs(cameraPitch-generatorReturnPitch)<1.8){generatorReturning=false;generatorFacing=false;cameraYaw=generatorReturnYaw;cameraPitch=generatorReturnPitch;cameraYawVelocity=0;cameraPitchVelocity=0;parallaxTargetYaw=generatorReturnYaw;parallaxTargetPitch=generatorReturnPitch;applyCameraRotation();updateViewState();}
    }
    // Ease the player toward the physical CRT instead of opening a floating camera window.
    if(cameraRig){const desiredZ=-2.05*monitorZoomTarget;cameraRig.object3D.position.z+=(desiredZ-cameraRig.object3D.position.z)*Math.min(1,delta*5.2);monitorZoom=monitorZoomTarget?clamp(-cameraRig.object3D.position.z/2.05,0,1):clamp(-cameraRig.object3D.position.z/2.05,0,1);}
    if(cameraEl?.components?.camera?.camera){const cam=cameraEl.components.camera.camera;const aspect=window.innerWidth/Math.max(1,window.innerHeight);const targetFov=cameraOpen?46:aspect<.82?clamp(52+(.82-aspect)*58,52,78):52;cam.fov+=(targetFov-cam.fov)*Math.min(1,delta*5.2);cam.updateProjectionMatrix();}
    if(monitorScanTexture&&monitorScanTexture.offset){monitorScanTexture.offset.y=(performance.now()/1000*.035)%1;}
    if(monitorScanMesh?.material){const glitchLeft=Math.max(monitorSignalGlitchUntil-performance.now(),cctvGlitchUntil-performance.now());monitorScanMesh.material.opacity=glitchLeft>0?.50+Math.sin(t*74)*.14:.28;}
    if(monitorFlashMesh){const left=monitorFlashUntil-performance.now();monitorFlashMesh.material.opacity=left>0?Math.min(.92,left/230):0;monitorFlashMesh.visible=left>0&&cameraOpen;}
    if(cameraOpen){
      if(t>=nextCctvGlitchAt){if(Math.random()<.42)cctvGlitchUntil=performance.now()+rand(75,155);nextCctvGlitchAt=t+rand(10,19);}
      renderActiveCameraFeed();
    }
    if(state==="gallery")animateGalleryReel(performance.now());
    if(state==="gallery"&&galleryCurrent&&!galleryReelPlaying){galleryCurrent.rotation.y+=delta*.28;galleryCurrent.rotation.x=Math.sin(performance.now()/1900)*.025;animateAssetModel(galleryCurrent,t,.88);}
    else if(state==="gallery"&&galleryCurrentKey==="all"){Object.values(galleryModels).filter(m=>m.visible).forEach((m,i)=>{m.rotation.y+=delta*.16;m.position.y+=( (m.name.includes("moth")?.78:.34)+Math.sin(t*1.4+i*.8)*.018-m.position.y)*Math.min(1,delta*2);animateAssetModel(m,t,.62);});}
    Object.entries(assetVisuals).forEach(([key,model])=>{if(!model.visible||state!=="playing")return;let mode="idle";if(key==="hush"&&hushSide)mode=hushAtDoor?"threat":"walk";else if(key==="usher"&&usherActive)mode="walk";else if(key==="tallow"&&tallowWarned)mode="threat";else if(key==="moth"&&mothActive)mode="threat";else if(key==="wicker"&&wickerActive)mode="threat";else if(key==="sleeper"&&deskThreatStage>0)mode="threat";else if(key==="attendant"&&attendantActive)mode="walk";animateAssetModel(model,t,1,mode);});
    if(fanRotor&&fanOn)fanRotor.object3D.rotation.z-=delta*11.5;
    if(generatorRotor&&generatorOn)generatorRotor.object3D.rotation.z-=delta*5.2;
    if(generatorCrankWheel&&generatorCranking){generatorCrankWheel.object3D.rotation.z-=delta*6.4;if(generatorHands){const pulse=Math.sin(t*10);generatorHands.object3D.position.y=-.20+Math.abs(pulse)*.035;generatorHands.object3D.rotation.z=pulse*.045;}}
    if(phoneRinging){
      if(t>=phoneRingUntil){phoneRinging=false;}
      else if(t>=nextPhoneRingAt){tone(520,.22,"sine",.055,.12,610);tone(485,.24,"sine",.045,-.12,560);nextPhoneRingAt=t+.92;}
      if(phoneIndicator){const pulse=.25+.75*(.5+.5*Math.sin(t*12));phoneIndicator.setAttribute("material",`color:#d94f39;emissive:#e64a30;emissiveIntensity:${pulse*1.8}`);}
      if(phoneHandset)phoneHandset.object3D.rotation.z=Math.sin(t*18)*.045;
    }else{
      if(phoneIndicator)phoneIndicator.setAttribute("material","color:#3b1c18;emissive:#9d3024;emissiveIntensity:.08");
      if(phoneHandset)phoneHandset.object3D.rotation.z+=(0-phoneHandset.object3D.rotation.z)*Math.min(1,delta*8);
    }
    if(storageDoorGroup){const target=storageDoorOpen?-1.22:0;storageDoorGroup.object3D.rotation.y+=(target-storageDoorGroup.object3D.rotation.y)*Math.min(1,delta*7);}
    if(diningDoorGroup){const target=diningDoorOpen?-1.22:0;diningDoorGroup.object3D.rotation.y+=(target-diningDoorGroup.object3D.rotation.y)*Math.min(1,delta*7);}
    hallwayLights.forEach((fixture,i)=>{
      const light=fixture.components.light?.light;
      if(light){const pulse=.92+Math.sin(t*(1.1+i*.23)+i*2.1)*.045;const failure=Math.sin(t*.37+i*8.1)>.997?.28:1;light.intensity=.0012*pulse*failure;}
    });
    if(lampEl){
      const light=lampEl.components.light?.light,now=performance.now()/1000;
      if(light){
        if(now>=nextLampFlicker){
          if(Math.random()<.24){lampFlickerUntil=now+rand(.045,.13);lampFlickerIntensity=rand(.22,.48);}
          nextLampFlicker=now+rand(2.8,6.5);
        }
        light.intensity=now<lampFlickerUntil?lampFlickerIntensity:.92*(.97+Math.sin(now*1.7)*.025);
      }
    }
    if(deskLampPoint){const light=deskLampPoint.components.light?.light;if(light)light.intensity+=( (deskLampOn?.42:0)-light.intensity)*Math.min(1,delta*8);}
    if(leftShutter){
      const target=leftDoorClosed?0:SHUTTER_OPEN_Y,age=t-leftDoorImpactAt;
      const recoil=leftDoorClosed&&age>=0&&age<.34?Math.sin(age*76)*.035*(1-age/.34):0;
      leftShutter.object3D.position.y+=(target+recoil-leftShutter.object3D.position.y)*Math.min(1,delta*13);
    }
    if(rightShutter){
      const target=rightDoorClosed?0:SHUTTER_OPEN_Y,age=t-rightDoorImpactAt;
      const recoil=rightDoorClosed&&age>=0&&age<.34?Math.sin(age*76)*.035*(1-age/.34):0;
      rightShutter.object3D.position.y+=(target+recoil-rightShutter.object3D.position.y)*Math.min(1,delta*13);
    }
    if(ventSealed){
      const sealAge=Math.max(0,t-ventSealStartedAt);
      if(ventSealIndicator&&t-lastVentPulseAt>.075){
        lastVentPulseAt=t;
        const pulse=sealAge<1.05?1.0+1.25*(.5+.5*Math.sin(t*10.5)):.72;
        ventSealIndicator.setAttribute("material",`color:#a8e6a7;emissive:#8bdb91;emissiveIntensity:${pulse}`);
        ventSealIndicator.object3D.scale.setScalar(sealAge<1.05?1.12+.22*(.5+.5*Math.sin(t*10.5)):1.12);
      }
    }else if(ventSealIndicator)ventSealIndicator.object3D.scale.setScalar(1);
    if(underDeskRoot){
      const stage=deskThreatStage,awake=stage>=1;
      underDeskRoot.object3D.position.y=.20+(awake?Math.sin(t*4.6)*.012:0);
      underDeskRoot.object3D.rotation.z=awake?Math.sin(t*2.8)*.025:0;
      if(cupcakeJaw){const open=[0,.14,.42,.82][Math.min(3,stage)];cupcakeJaw.rotation.x=-open+(awake?Math.sin(t*5.5)*.018:0);}
      cupcakeEyes.forEach((eye,i)=>{eye.rotation.y=Math.sin(t*1.8+i*.55)*(.08+stage*.055);eye.rotation.x=Math.sin(t*1.2+i)*.035;});
      cupcakeLids.forEach(lid=>{const openness=[.13,.42,.76,1][Math.min(3,stage)];lid.scale.y=.15+(1-openness)*.88;lid.position.y=.035+(1-openness)*.018;});
    }
    if(entityEls.moth&&mothActive){
      mothWingPivots.forEach(w=>{const flap=Math.sin(t*17+w.phase)*.62;w.group.rotation.z=w.side*(.12+flap);});
      mothLegPivots.forEach(leg=>{leg.group.rotation.z=Math.sin(t*8.5+leg.phase)*.12*leg.side;leg.group.rotation.x=Math.cos(t*7.2+leg.phase)*.075;});
      const mothModel=entityEls.moth.object3D.children[0];
      if(mothModel){
        mothModel.rotation.y=Math.sin(t*2.1)*.08;
        mothModel.position.x=Math.sin(t*1.35)*.12;
        mothModel.position.y=.06+Math.sin(t*5.2)*.045;
        mothModel.position.z=Math.cos(t*1.8)*.035;
        mothModel.rotation.x=Math.sin(t*3.7)*.035;
      }
    }
    Object.entries(animatronicRigs).forEach(([id,rig])=>{
      if((id==="hushModel"&&assetVisuals.hush)||(id==="usherModel"&&assetVisuals.usher)||(id==="tallowModel"&&assetVisuals.tallow)||(id==="wickerModel"&&assetVisuals.wicker))return;
      const threat=id==='hushModel'?!!hushSide:id==='usherModel'?usherActive:id==='tallowModel'?tallowWarned:id==='wickerModel'?wickerActive:false;
      const weight=threat?1:.22,speed=threat?5.4:1.15;
      const phase=t*speed+rig.seed;
      const gait=threat&&state==='playing';
      const isHush=id==='hushModel',isUsher=id==='usherModel',isTallow=id==='tallowModel',isWicker=id==='wickerModel';
      if(isWicker&&t>=(rig.nextTwitch||0)){
        rig.twitchUntil=t+.12;rig.twitchSide=Math.random()<.5?-1:1;rig.nextTwitch=t+rand(3.2,7.8);
      }
      const twitch=isWicker&&t<(rig.twitchUntil||0)?1-(t-(rig.twitchUntil-.12))/.12:0;
      const isCrawler=isHush&&gait;
      const modelLean=isCrawler?.48:0;
      rig.model.rotation.x+=(modelLean-rig.model.rotation.x)*Math.min(1,delta*3.8);
      rig.model.position.y+=( (isCrawler?.045:0)-rig.model.position.y)*Math.min(1,delta*5);
      rig.model.rotation.z+=( (isCrawler?Math.sin(phase*.5)*.055:0)-rig.model.rotation.z)*Math.min(1,delta*4.5);
      rig.torso.rotation.z=Math.sin(phase*.55)*(isUsher?.009:.018+.028*weight);
      rig.torso.rotation.x=gait?(isHush?.26+Math.sin(phase*.65)*.10:(isTallow?Math.sin(phase*.5)*.09:Math.sin(phase*.5)*.055)):Math.sin(phase*.35)*.012;
      if(isWicker){rig.torso.rotation.z+=(rig.twitchSide||1)*twitch*.18;rig.head.rotation.x+=twitch*.16;}
      if(isTallow&&threat){rig.torso.rotation.y=Math.sin(t*1.8+rig.seed)*.035;rig.pelvis.rotation.x=Math.sin(t*2.4+rig.seed)*.055;}
      if(isUsher){rig.model.position.y+=Math.sin(t*1.15+rig.seed)*.012;rig.head.rotation.y+=Math.sin(t*.31+rig.seed)*.04;}
      rig.torso.scale.y=1+Math.sin(phase*.8)*(.008+.012*weight);
      rig.pelvis.rotation.z=gait?Math.sin(phase)*.045:0;
      rig.head.rotation.y=Math.sin(t*(isUsher?.42:1.15)+rig.seed)*(.035+.11*weight)+(gait?Math.sin(phase*.42)*.08:0);
      rig.head.rotation.z=Math.sin(t*(isWicker?1.7:.85)+rig.seed)*(.018+.035*weight)+(isWicker?(rig.twitchSide||1)*twitch*.21:0);
      rig.head.rotation.x=isCrawler?-.34+Math.sin(t*2.8)*.10:(isHush&&hushAtDoor?Math.sin(t*10)*.06:(isTallow?Math.sin(phase*.4)*.035:0));
      rig.jaw.rotation.x=.025+Math.max(0,Math.sin(t*(isUsher?.7:2.1)+rig.seed))*(threat?(isTallow?.11:.17):.045);
      rig.ears.forEach((ear,i)=>{ear.rotation.z=(i===0?-.12:.20)+Math.sin(t*2.2+rig.seed+i)*(.035+.11*weight);});
      rig.arms.forEach((arm,i)=>{
        const armPhase=phase+(i?Math.PI:0);
        if(armedEgg){
          // The rare staff prop is carried low across the chest, with both arms braced around it.
          arm.shoulder.rotation.x=i===0?-.72:-.48;
          arm.shoulder.rotation.z=i===0?-.40:.34;
          arm.forearm.rotation.x=i===0?-.58:-.82;
          arm.forearm.rotation.z=i===0?-.22:.20;
          arm.hand.rotation.z=i===0?.10:-.12;
        }else if(isCrawler){
          // Hush advances low, leading with long hooked hands instead of swinging its arms like a person.
          const reach=Math.sin(armPhase*.72);
          const pull=Math.max(0,Math.cos(armPhase*.72));
          arm.shoulder.rotation.x=-1.10+reach*.12;
          arm.shoulder.rotation.z=arm.side*(.16+Math.sin(armPhase*.36)*.045);
          arm.forearm.rotation.x=-.62+pull*.36;
          arm.forearm.rotation.z=arm.side*(.12+Math.sin(armPhase*.72)*.055);
          arm.hand.rotation.x=.22+pull*.18;
          arm.hand.rotation.z=arm.side*(.14+Math.sin(armPhase*.72)*.045);
        }else{
          const swing=gait?(isUsher?0.20:(isTallow?0.27:0.36)):(.035+.04*weight);
          arm.shoulder.rotation.x=Math.sin(armPhase)*swing;
          arm.shoulder.rotation.z=arm.side*(isUsher?.025:.07+Math.sin(armPhase*.6)*(.025+.05*weight));
          arm.forearm.rotation.x=isUsher?-.22:-.08+Math.sin(armPhase+.7)*(.025+.08*weight);
          arm.forearm.rotation.z=isWicker?(rig.twitchSide||1)*twitch*.16:0;
          arm.hand.rotation.z=Math.sin(armPhase*.7)*.035;
        }
      });
      rig.legs.forEach((leg,i)=>{
        const legPhase=phase+(i?Math.PI:0);
        const limp=(isHush&&i===1)?0.64:1;
        const stride=isUsher?0.72:(isTallow?1.18:1);
        leg.hip.rotation.x=isCrawler?.34+Math.sin(legPhase)*.24*limp:(gait?Math.sin(legPhase)*.48*limp*stride:Math.sin(legPhase)*.018);
        leg.shin.rotation.x=isCrawler?-.38+Math.max(0,Math.sin(legPhase+.55))*.42*limp:(gait?Math.max(0,Math.sin(legPhase+.55))*.52*limp*stride:Math.max(0,Math.sin(legPhase+.55))*.015);
        leg.foot.rotation.x=isCrawler?Math.sin(legPhase+.8)*.20:(gait?Math.max(0,Math.sin(legPhase+.8))*.16:0);
      });
      rig.eyePupils?.forEach((p,i)=>{
        const dart=threat?.09:.035;
        p.mesh.position.x=p.baseX+Math.sin(t*(threat?4.7:1.1)+p.phase)*dart;
        p.mesh.position.y=p.baseY+Math.cos(t*(threat?3.8:.9)+p.phase)*dart*.55;
      });
      rig.ears.forEach((ear,i)=>{if(threat&&Math.random()<.002)ear.rotation.z+=(Math.random()-.5)*.4;});
      if(rig.gun)rig.gun.visible=!!armedEgg;
      if(threat&&state==='playing'&&t>=nextServoAt){
        const side=id==='hushModel'?(hushSide==='left'?-1:1):rand(-1,1);
        tone(pick([420,510,670]),rand(.025,.06),'square',.009,side*.55,rand(250,390));
        nextServoAt=t+rand(2.8,5.5);
      }
    });
    if(entityEls.hush&&hushSide){
      hushVisualProgress=Math.max(hushVisualProgress,clamp((t-hushWalkStart)/Math.max(.1,hushWalkDuration),0,1));
      const hallX=11.05-hushVisualProgress*4.95;
      const lunge=Math.max(0,1-Math.abs((hushLungeUntil-t)/.21));
      const x=(hushSide==="left"?-1:1)*(hallX-lunge*.30);
      entityEls.hush.object3D.position.set(x,.015+Math.sin(t*7.5)*.009,0);
      entityEls.hush.object3D.scale.set(.82,.84,.82);
      const rig=animatronicRigs.hushModel;
      if(rig&&hushAtDoor){rig.head.rotation.x=-.27+Math.sin(t*10)*.09;}
    }
  }

  function startAnimationLoop(){
    if(animationFrame)cancelAnimationFrame(animationFrame);
    let previous=performance.now();
    const frame=(now)=>{
      const delta=clamp((now-previous)/1000,0,.05);previous=now;
      if(!document.hidden&&(state==="playing"||state==="intro"||state==="gallery"||activeScare))animateWorld(delta);
      animationFrame=requestAnimationFrame(frame);
    };
    animationFrame=requestAnimationFrame(frame);
  }
  function startSystems(){if(loop)clearInterval(loop);elapsed=0;lastTick=performance.now();loop=setInterval(tick,100);}
  function stopSystems(){if(loop)clearInterval(loop);loop=null;timers.forEach(clearTimeout);timers=[];clearGameEvents();stopAmbience();stopEyesScanAudio();clearInterval(pupilTimer);phoneRinging=false;}

  function beginNight(){
    if(state!=="intro")return;setHidden("intro",true);state="playing";document.body.dataset.gameState=state;startSystems();startAdaptiveScore();schedulePhoneCall();
    if(customNightActive){
      if(customEntityLevel("eyes")>0)scheduleEyes(true);
      if(customEntityLevel("hush")>0)scheduleHush();
      if(customEntityLevel("moth")>0)scheduleMoth();
      if(customEntityLevel("wicker")>0)startWicker();
      if(customEntityLevel("usher")>0)startUsher();
      if(customEntityLevel("attendant")>0)scheduleAttendant();
      return;
    }
    scheduleEyes(true);scheduleHush();if(night>=3)scheduleMoth();if(night>=4)startWicker();if(night>=5)startUsher();
  }
  function startShift(target,tutorial=false,custom=false){showLoading(`PREPARING NIGHT ${tutorial?"0":target} · CHECKING SYSTEMS`);customNightActive=!!custom;customNightRunLevels={...customNightLevels};attendantActive=false;attendantProgress=0;attendantChannel="loading";attendantLastStage=0;attendantVersion++;stopSystems();generatorKeyHeld=false;generatorFacing=false;generatorReturning=false;generatorCranking=false;generatorCrankElapsed=0;if(generatorHands)generatorHands.setAttribute("visible",false);cameraOpen=false;monitorClosing=false;monitorZoomTarget=0;if(root?.object3D)root.object3D.visible=true;if(galleryRoot)galleryRoot.visible=false;document.body.classList.remove("gallery-mode");$("modelGalleryPanel").hidden=true;monitorZoom=0;monitorZoomTarget=0;if(cameraRig)cameraRig.object3D.position.z=0;if(cameraEl?.components?.camera?.camera){cameraEl.components.camera.camera.fov=52;cameraEl.components.camera.camera.updateProjectionMatrix();}clearTimeout(eyeTimer);clearInterval(pupilTimer);isTutorial=tutorial;night=tutorial?0:target;state="intro";document.body.dataset.gameState=state;hour=0;power=100;flashlightBattery=100;elapsed=0;cameraYaw=0;cameraPitch=0;parallaxTargetYaw=0;parallaxTargetPitch=0;view="front";cameraOpen=false;cameraChannel="stage";flashlight=false;flashExposure=0;tallowWarned=false;tallowSide="left";tallowProgress=0;eyesState="idle";hushSide="";hushApproach=0;hushVisualProgress=0;hushRevealTriggered=false;hushAtDoor=false;mothActive=false;mothMovementStep=0;mothVersion++;attendantActive=false;attendantProgress=0;attendantChannel="loading";monitorClosing=false;rareFrame=false;ventSealed=false;generatorOn=true;generatorWarning=false;generatorLoadPenalty=false;generatorTimerMax=90-(Math.max(1,night)-1)*9;generatorTimer=generatorTimerMax;generatorCranking=false;generatorCrankElapsed=0;usherActive=false;wickerActive=false;wickerEncounters=0;deskExposure=0;deskThreatStage=0;deskThreatCooldownUntil=0;deskThreatSoundAt=0;leftDoorClosed=false;rightDoorClosed=false;leftDoorImpactAt=-10;rightDoorImpactAt=-10;for(const side of ["west","east"]){if(shutterAnimationFrames[side])cancelAnimationFrame(shutterAnimationFrames[side]);shutterAnimationFrames[side]=0;}clear3DJumpscare();$("cameraPanel").classList.remove("lowering");setFanState(false);if(ventAnimationFrame){cancelAnimationFrame(ventAnimationFrame);ventAnimationFrame=0;}ventCover?.object3D&&(ventCover.object3D.position.y=3.76,ventCover.object3D.rotation.set(0,0,0),ventCover.object3D.visible=false);setVentStatus(false);ventSealStartedAt=0;
    deskLampOn=false;phoneRinging=false;phoneAnswered=false;phoneCallAttempted=false;phoneRingUntil=0;nextPhoneRingAt=0;drawerOpen=false;storageDoorOpen=false;diningDoorOpen=false;
    if(drawerGroup)drawerGroup.object3D.position.z=0;if(drawerNote)drawerNote.object3D.visible=false;if(drawerNoteHit)drawerNoteHit.object3D.visible=false;
    if(storageDoorGroup)storageDoorGroup.object3D.rotation.y=0;if(diningDoorGroup)diningDoorGroup.object3D.rotation.y=0;
    if(deskLampPoint){const l=deskLampPoint.components.light?.light;if(l)l.intensity=0;}
    showScreen("office");
    setTimeout(hideLoading,1750);
    setTimeout(resizeScene,80);
    focusView(0,0);updateScene();updateDoorPositions();updateGeneratorVisuals();updateHUD();ensureAudio();stopAssetLoop("menu_theme",.3);startAmbience();setTimeout(()=>{if(state==="playing"||state==="intro")loadAssetsForNight();},300);
    const memo=tutorial?"STAFF ORIENTATION · BASIC OFFICE CONTROLS.":customNightActive?"CUSTOM NIGHT · PERSONNEL CONFIGURATION ACTIVE.":nightMemos[night].memo;
    const intro=document.createElement("div");intro.id="shiftTitleCard";intro.className="shift-title-card";intro.innerHTML=`<small>${tutorial?"TUTORIAL / NIGHT 0":customNightActive?"CUSTOM NIGHT / CONFIGURED ROSTER":`NIGHT ${night} / 5`}</small><b>${tutorial?"TUTORIAL":customNightActive?"CUSTOM NIGHT":nightMemos[night].title}</b><span></span><p>${memo}</p>`;$("officeUI").appendChild(intro);
    setTimeout(()=>{intro.classList.add("dismiss");setTimeout(()=>intro.remove(),420);if(tutorial)beginTutorial();else beginNight();},2250);
  }
  function updateGeneratorVisuals(){
    if(generatorStatusLight){
      const color=generatorLoadPenalty?"#b94e45":generatorWarning?"#d0a45f":"#477b55";
      generatorStatusLight.setAttribute("material",`color:${color};emissive:${color};emissiveIntensity:${generatorLoadPenalty?1.5:generatorWarning?1.15:.6}`);
    }
    const readout=$("generatorReadout");
    const reserve=generatorOn?clamp(generatorTimer/Math.max(1,generatorTimerMax),0,1):0;
    const fill=$("generatorLoadFill");
    if(fill)fill.style.setProperty("width",`${reserve*100}%`,"important");
    if(readout){
      readout.hidden=isTutorial;
      readout.textContent=generatorLoadPenalty?"AUX GENERATOR OFFLINE · MAIN LOAD INCREASED":generatorWarning?`AUX RESERVE LOW · ${Math.ceil(generatorTimer)}s`:`AUX RESERVE · ${Math.ceil(generatorTimer)}s`;
      readout.classList.toggle("warning",generatorWarning||generatorLoadPenalty);
    }
    const bar=$("generatorLoad");
    if(bar){bar.classList.toggle("warning",generatorWarning);bar.classList.toggle("offline",generatorLoadPenalty);bar.title=generatorLoadPenalty?"Auxiliary reserve depleted; main power drain increased":"Auxiliary reserve drains while the generator runs";}
  }
  function faceGenerator(){
    if(state!=="playing"||cameraOpen||generatorFacing||!eyesActionCheck())return;
    generatorReturnYaw=clamp(cameraYaw,-78,78);generatorReturnPitch=clamp(cameraPitch,-36,72);
    generatorKeyHeld=true;generatorFacing=true;generatorReturning=false;parallaxTargetYaw=180;parallaxTargetPitch=0;updateScene();
  }
  function returnFromGenerator(){
    if(generatorCranking||generatorKeyHeld)return;
    generatorFacing=false;generatorReturning=true;parallaxTargetYaw=generatorReturnYaw;parallaxTargetPitch=generatorReturnPitch;
  }
  function beginGeneratorCrank(){
    if(state!=="playing"||!generatorFacing||cameraOpen||generatorCranking||!eyesActionCheck())return;
    generatorCranking=true;generatorCrankElapsed=0;generatorCrankDuration=2.45+Math.max(0,night-1)*.08;
    if(generatorHands)generatorHands.setAttribute("visible",true);
    if(generatorCrankWheel)generatorCrankWheel.dataset.cranking="true";
    if($("generatorCrankStatus"))$("generatorCrankStatus").textContent="KEEP HOLDING THE WHEEL";
    if($("generatorCrankFill"))$("generatorCrankFill").style.width="0%";
    startAssetLoop("generator_loop",{bus:"sfx",gain:.16});
    if(!playAssetOneShot("generator_start",{gain:.18}))tone(74,.09,"square",.018,0,55);
    updateScene();
  }
  function endGeneratorCrank(){
    if(!generatorCranking)return;
    generatorCranking=false;
    if(generatorHands)generatorHands.setAttribute("visible",false);
    if(generatorCrankWheel)delete generatorCrankWheel.dataset.cranking;
    stopAssetLoop("generator_loop",.12);
    if($("generatorCrankStatus"))$("generatorCrankStatus").textContent="CRANK INTERRUPTED";
    if(!generatorKeyHeld){generatorFacing=false;returnFromGenerator();}
  }
  function updateGeneratorCrank(delta){
    if(!generatorCranking)return;
    if(eyesState==="open"){generatorCranking=false;if(generatorHands)generatorHands.setAttribute("visible",false);stopAssetLoop("generator_loop",.08);scare("eyes");return;}
    generatorCrankElapsed+=delta;
    const progress=clamp(generatorCrankElapsed/generatorCrankDuration,0,1);
    if($("generatorCrankFill"))$("generatorCrankFill").style.width=`${progress*100}%`;
    if($("generatorCrankStatus"))$("generatorCrankStatus").textContent=progress>.92?"DRIVE CATCHING...":"KEEP TURNING";
    if(progress>=1){
      generatorCranking=false;if(generatorHands)generatorHands.setAttribute("visible",false);
      if(generatorCrankWheel)delete generatorCrankWheel.dataset.cranking;
      stopAssetLoop("generator_loop",.08);serviceGenerator();
      if(!generatorKeyHeld){generatorFacing=false;returnFromGenerator();}
    }
  }

  function serviceGenerator(){
    if(state!=="playing"||!eyesActionCheck())return;
    generatorOn=true;generatorWarning=false;generatorLoadPenalty=false;generatorTimerMax=90-(Math.max(1,night)-1)*9;generatorTimer=generatorTimerMax;generatorCranking=false;generatorCrankElapsed=0;
    if(generatorRotor)generatorRotor.object3D.rotation.set(0,0,0);
    stopAssetLoop("generator_loop",.08);startAssetLoop("generator_loop",{bus:"sfx",gain:.12});
    if(!playAssetOneShot("generator_start",{gain:.72})){tone(145,.12,"triangle",.04,0,210);noise(.10,.025,0,760);}
    updateGeneratorVisuals();updateHUD();
    if(isTutorial&&tutorialStep===6)advanceTutorial();
  }
  function updateGenerator(delta){
    if(state!=="playing")return;
    updateGeneratorCrank(delta);
    if(isTutorial)return;
    generatorTimer-=delta;
    if(generatorTimer<=10&&!generatorWarning&&generatorOn){generatorWarning=true;tone(92,.22,"sine",.035);updateGeneratorVisuals();}
    if(generatorTimer<=0&&generatorOn){generatorTimer=0;generatorOn=false;generatorWarning=false;generatorLoadPenalty=true;stopAssetLoop("generator_loop",.35);if(!playAssetOneShot("generator_start",{gain:.35}))noise(.25,.055,0,460);tone(54,.42,"sawtooth",.045,0,31);updateGeneratorVisuals();updateHUD();}
    else {
      const reserve=generatorOn?clamp(generatorTimer/Math.max(1,generatorTimerMax),0,1):0;
      const fill=$("generatorLoadFill");
      if(fill)fill.style.setProperty("width",`${reserve*100}%`,"important");
      if(Math.floor(generatorTimer)!==Math.floor(generatorTimer+delta))updateGeneratorVisuals();
    }
  }
  function setFanState(on){fanOn=on;if(fanRotor)fanRotor.dataset.on=on?"true":"false";}
  function updateDoorPositions(){
    if(leftShutter)leftShutter.object3D.position.y=leftDoorClosed?0:SHUTTER_OPEN_Y;
    if(rightShutter)rightShutter.object3D.position.y=rightDoorClosed?0:SHUTTER_OPEN_Y;
    const west=$("doorIndicator-1"),east=$("doorIndicator1");
    if(west)west.setAttribute("material",leftDoorClosed?"color:#b34a3c;emissive:#9b332b;emissiveIntensity:.55":"color:#52675b;emissive:#314b3a;emissiveIntensity:.10");
    if(east)east.setAttribute("material",rightDoorClosed?"color:#b34a3c;emissive:#9b332b;emissiveIntensity:.55":"color:#52675b;emissive:#314b3a;emissiveIntensity:.10");
  }

  const tutorialSteps=[
    "LOOK AROUND — Move the mouse pointer to inspect the office and both side halls.",
    "WEST SHUTTER — Press A to close the west shutter, then press A again to open it.",
    "EAST SHUTTER — Press D to close the east shutter, then press D again to open it.",
    "FLASHLIGHT — Press F to switch the flashlight on, then press F again to switch it off.",
    "CAMERAS — Press W to raise the monitor. Check the feeds with the map or keys 1–9, then press W to lower it.",
    "VENT — Look up at the ceiling grille, then press SPACE to seal it. You do not need the flashlight on.",
    "GENERATOR — Hold S to face the rear generator. Hold the crank wheel with your mouse or finger until it catches. Release S to return unless you are still cranking.",
    "TOUCH CONTROLS — Drag across the office to look around. Use the on-screen LEFT, RIGHT, CAM, LIGHT, VENT, BACK and SOUND controls; tap or hold the crank wheel when facing the generator."
  ];
  function beginTutorial(){state="playing";document.body.dataset.gameState=state;startSystems();tutorialStep=0;tutorialChannels=new Set();tutorialFlags={left:false,right:false,front:false,westClosed:false,eastClosed:false,flash:false,cameras:false,vent:false};$("tutorialCard").hidden=false;$("skipTutorialStep").hidden=false;updateTutorial();toast("TUTORIAL ONLINE · NO THREATS ACTIVE",2200);}
  function updateTutorial(){$("tutorialText").textContent=tutorialSteps[tutorialStep]||"TUTORIAL COMPLETE";$("tutorialStep").textContent=`${tutorialStep+1} / ${tutorialSteps.length}`;}
  function advanceTutorial(){tutorialStep++;if(tutorialStep>=tutorialSteps.length){finishTutorial();return;}updateTutorial();}
  function skipTutorialStep(){const card=$("tutorialCard");if(!card||card.hidden)return;toast("TUTORIAL PART SKIPPED",900);advanceTutorial();}
  function finishTutorial(){state="over";document.body.dataset.gameState=state;stopSystems();isTutorial=false;$("tutorialCard").hidden=true;$("skipTutorialStep").hidden=true;unlockRecord(0,false);night=1;saveProgress();showEnd("Tutorial complete.","You know the office, shutters, flashlight, monitor, vent and generator. Your first real shift is ready.","TUTORIAL / COMPLETE","CLOCK IN · NIGHT 1","TRAINING LOG — The simulation was last completed by an employee whose file has since been removed.");afterAction="night1";}

  function begin3DJumpscare(who){
    if(who==="eyes"||!cameraEl||!window.AFRAME?.THREE)return false;
    const THREE=window.AFRAME.THREE;
    const assetKey=who==="underdesk"?"sleeper":who;
    const key=who==="moth"?"mothModel":who==="usher"?"usherModel":who==="tallow"?"tallowModel":who==="wicker"?"wickerModel":who==="attendant"?"attendantModel":who==="underdesk"?"sleeperModel":"hushModel";
    const assetSource=assetVisuals[assetKey];
    let source=assetSource||animatronicRigs[key]?.model;
    if(who==="moth"&&!assetSource&&entityEls.moth?.object3D?.children?.length)source=entityEls.moth.object3D.children[0];
    if(who==="underdesk"&&!assetSource&&underDeskRoot?.object3D)source=underDeskRoot.object3D;
    if(!source)return false;
    const clone=source.clone(true),isAsset=!!assetSource;
    clone.visible=true;clone.traverse(node=>{node.visible=true;node.frustumCulled=false;if(node.isMesh){node.castShadow=false;node.receiveShadow=false;node.layers.enableAll();}});
    cameraEl.object3D.add(clone);
    const isMoth=who==="moth",isHush=who==="hush";
    if(isAsset){clone.position.set(0,isMoth?-.66:who==="underdesk"?-.78:-.78,isMoth?-1.16:-1.22);clone.rotation.set(0,0,0);clone.scale.multiplyScalar(isMoth?.72:.70);}
    else if(who==="underdesk"){clone.position.set(0,-.22,-.88);clone.rotation.set(0,0,0);clone.scale.setScalar(1.35);}
    else{clone.position.set(0,isMoth?-.32:-1.02,isMoth?-.98:-1.12);clone.rotation.set(0,0,0);clone.scale.setScalar(isMoth?.075:.095);}
    const joints={jaw:null,head:null,arms:[],wings:[],legs:[]};
    clone.traverse(node=>{
      const name=node.name.toLowerCase();
      if(name.includes("jaw-pivot")||name.includes("jawpivot"))joints.jaw=node;
      if(name.includes("head-pivot")||name.includes("headpivot"))joints.head=node;
      if(name.includes("arm")&&name.includes("pivot")&&!name.includes("forearm")){node.userData.scareBaseRotation={x:node.rotation.x,y:node.rotation.y,z:node.rotation.z};joints.arms.push(node);}
      if(name.includes("forewing")&&name.includes("pivot")||name.includes("hindwing")&&name.includes("pivot"))joints.wings.push(node);
      if(name.includes("leg")&&name.includes("pivot"))joints.legs.push(node);
    });
    const scareDuration=Number(assetMotionProfiles[assetKey]?.scare?.duration)||(isMoth?1.15:1.3);
    activeScare={clone,who,elapsed:0,duration:settings.accessibility?0.86:scareDuration,joints,isMoth,isHush,isAsset,baseScale:isAsset?clone.scale.x:1};
    return true;
  }
  function clear3DJumpscare(){
    if(activeScare?.clone?.parent)activeScare.clone.parent.remove(activeScare.clone);
    activeScare=null;
    const screen=$("scareScreen");screen.className="scare-screen";
    $("scareFigure").style.display="";
  }
  function scare(who){
    if(state!=="playing")return;
    if(isTutorial){toast("TUTORIAL RESET · TRY THE CONTROL AGAIN",2000);clearThreats();return;}
    state="over";stopSystems();
    if(!deathLessons.includes(who))deathLessons.push(who);
    saveProgress();
    const item=incidents[who];
    const has3D=begin3DJumpscare(who);
    const screen=$("scareScreen");
    screen.className=`scare-screen ${has3D?"active-3d":""} scare-${who}`;
    $("scareFigure").className=`scare-figure scare-${who}`;
    $("scareFigure").style.display=has3D?"none":"";
    screen.hidden=false;
    playScare(who);
    if(scareEffectTimer)clearTimeout(scareEffectTimer);
    scareEffectTimer=setTimeout(()=>{
      clear3DJumpscare();screen.hidden=true;
      showEnd(item.title,item.text,`INCIDENT REPORT / ${item.name}`,`RETRY · NIGHT ${night}`,"",item.tip);
      afterAction="retry";
    },settings.accessibility?1250:1900);
  }
  function clearThreats(){eyesState="idle";hushSide="";hushAtDoor=false;mothActive=false;mothMovementStep=0;mothVersion++;usherActive=false;wickerActive=false;clearInterval(pupilTimer);updateScene();}
  function showEnd(title,text,eyebrow,buttonText,recordText="",tipText=""){$("endTitle").textContent=title;$("endText").textContent=text;$("endEyebrow").textContent=eyebrow;$("endContinue").textContent=buttonText;$("endTip").hidden=!tipText;$("endTip").textContent=tipText?`TIP: ${tipText.replace(/^Tip:\s*/i,"")}`:"";$ ("endRecord").hidden=!recordText;$ ("endRecord").textContent=recordText;showScreen("end");}
  function winNight(){if(state!=="playing")return;state="over";document.body.dataset.gameState=state;stopSystems();
    if(customNightActive){
      const total=CUSTOM_ENTITY_DEFS.reduce((sum,def)=>sum+(customNightRunLevels[def.key]||0),0);customNightWins++;customNightBest=Math.max(customNightBest,total);customNightActive=false;night=1;saveProgress();
      showEnd("6 AM. Custom shift cleared.","The configured roster has been survived. Every enabled animatronic has returned to its assigned room.","CUSTOM NIGHT / SHIFT CLEARED", "RETURN TO TERMINAL",`ROSTER TOTAL · ${total}/160\nCUSTOM CLEARS · ${customNightWins}\nPERSONNEL RECORDS PRESERVED.`);afterAction="customMenu";return;
    }
    completedNights=[...new Set([...completedNights,night])].sort((a,b)=>a-b);const completed=night,recordId=nightMemos[completed].record,wasNew=unlockRecord(recordId,false);let note="";if(wasNew){const r=records.find(x=>x.id===recordId);note=`${r.rarity} · ${r.title}\n\n${r.text}`;}
    if(completed<NIGHT_COUNT){night=completed+1;saveProgress();showEnd("6 AM. You made it.",`Night ${completed} is complete. The day crew still has not arrived. Night ${night} is on your schedule.`,`SHIFT CLEARED / NIGHT ${completed}`,`START NIGHT ${night}`,note);afterAction="next";}
    else{night=1;finishedWeek=true;saveProgress();const epilogue="The front doors unlock at 6:00 AM. Outside, the parking lot is empty. The office monitor is still on. It shows a chair facing the desk — and someone sitting in it. The next shift is already clocked in.";showEnd("Your week is over.","Five nights survived. The sun is up, but the building is not empty.","FINAL REPORT / CONTRACT COMPLETE","RETURN TO ARCHIVE",`${records[4].rarity} · ${records[4].title}\n\n${records[4].text}\n\n${epilogue}`);afterAction="menu";}
  }
  function retryOrAdvance(){if(afterAction==="customMenu"){customNightActive=false;renderMenu();return;}if(afterAction==="night1"){startShift(1,false);return;}if(afterAction==="next"){startShift(night,false);return;}if(afterAction==="menu"||finishedWeek){finishedWeek=false;renderMenu();return;}startShift(Math.max(1,night),false);}

  function openModal(id){if(state==="playing"){state="paused";sceneEl?.pause?.();}$(id).hidden=false;}
  function closeModal(id){$(id).hidden=true;if(state==="paused"){state="playing";sceneEl?.play?.();requestAnimationFrame(resizeScene);}}
  function toggleGameFullscreen(){
    const target=$("game");
    if(document.fullscreenElement){document.exitFullscreen?.().catch?.(()=>{});return;}
    const request=target?.requestFullscreen?.({navigationUI:"hide"});
    if(request?.catch)request.catch(()=>toast("FULLSCREEN IS NOT AVAILABLE IN THIS BROWSER",1800));
  }
  function onKeyDown(e){const k=e.key.toLowerCase();if(state==="gallery"&&k==="escape"){closeModelGallery();return;}if(k==="?"||k==="/"){if($("manualModal").hidden)openModal("manualModal");else closeModal("manualModal");e.preventDefault();return;}if(k==="escape"){if(state==="playing"&&eyesState==="open"&&(cameraOpen||Math.abs(cameraYaw)>5||Math.abs(cameraPitch)>5)){eyesActionCheck();return;}if(!$("manualModal").hidden){closeModal("manualModal");return;}if(!$("settingsModal").hidden){closeModal("settingsModal");return;}if(cameraOpen){toggleMonitor();return;}if(generatorFacing||generatorReturning){generatorKeyHeld=false;generatorCranking=false;generatorFacing=false;generatorReturning=true;parallaxTargetYaw=0;return;}if(Math.abs(cameraYaw)>5||Math.abs(cameraPitch)>5){focusView(0,0);return;}return;}if(k==="m"){setMuted();return;}if(k==="f"){e.preventDefault();e.stopPropagation();if(!e.repeat){fKeyDownAt=performance.now();fLongPressed=false;return;}if(!fLongPressed&&fKeyDownAt&&performance.now()-fKeyDownAt>=650){fLongPressed=true;toggleGameFullscreen();}return;}if(state!=="playing"||e.repeat)return;
    if(k==="a"){e.preventDefault();toggleDoor("left");}
    else if(k==="d"){e.preventDefault();toggleDoor("right");}
    else if(k==="s"){e.preventDefault();faceGenerator();}
    else if(k==="w"){e.preventDefault();toggleMonitor();}

    else if(k===" "){e.preventDefault();sealVent();}
    else if(cameraOpen&&["1","2","3","4","5","6","7","8","9"].includes(k)){selectCamera(HOTKEY_CAMERAS[Number(k)-1],true);}
  }

  function onKeyUp(e){
    const k=e.key.toLowerCase();
    if(k==="f"){
      const wasLong=fLongPressed;
      fKeyDownAt=0;fLongPressed=false;
      if(!wasLong&&state==="playing"){if(cameraOpen)cameraFlash();else toggleFlashlight();}
      return;
    }
    if(k==="s"&&generatorKeyHeld){generatorKeyHeld=false;if(!generatorCranking){generatorFacing=false;returnFromGenerator();}}
  }
  function initUI(){
    $("clockIn").addEventListener("click",()=>{finishedWeek=false;startShift(1,false);});
    $("customNightCard").addEventListener("click",openCustomNightPanel);
    $("closeCustomNight").addEventListener("click",()=>$("customNightPanel").hidden=true);
    $("cancelCustomNight").addEventListener("click",()=>$("customNightPanel").hidden=true);
    $("startCustomNight").addEventListener("click",startCustomNight);
    $("continueShift").addEventListener("click",()=>startShift(Math.max(1,night),false));
    $("practice").addEventListener("click",()=>startShift(0,true));
    $("endContinue").addEventListener("click",retryOrAdvance);$("endMenu").addEventListener("click",()=>{finishedWeek=false;renderMenu();});
    $("openArchive").addEventListener("click",()=>openModelGallery("models"));
    $("closeArchive").addEventListener("click",()=>$("archivePanel").hidden=true);
    document.querySelectorAll("[data-touch-action]").forEach(button=>{
      const action=button.dataset.touchAction;
      if(action==="generator")button.addEventListener("click",()=>{if(state!=="playing")return;if(generatorFacing){generatorKeyHeld=false;returnFromGenerator();}else{faceGenerator();generatorKeyHeld=false;}});
      else button.addEventListener("click",()=>{
        if(state!=="playing")return;
        if(action==="left")toggleDoor("left");
        else if(action==="right")toggleDoor("right");
        else if(action==="monitor")toggleMonitor();
        else if(action==="flashlight")cameraOpen?cameraFlash():toggleFlashlight();
        else if(action==="vent")sealVent();
        else if(action==="mute")setMuted();
      });
    });
    $("closeModelGallery").addEventListener("click",closeModelGallery);
    document.querySelectorAll("[data-gallery-tab]").forEach(btn=>btn.addEventListener("click",()=>setGalleryTab(btn.dataset.galleryTab)));
    document.querySelectorAll("[data-gallery-model]").forEach(btn=>btn.addEventListener("click",()=>selectGalleryModel(btn.dataset.galleryModel)));
    $("galleryAnimationButton").addEventListener("click",playGalleryReel);
    $("skipTutorialStep").addEventListener("click",skipTutorialStep);
    $("openManual").addEventListener("click",()=>openModal("manualModal"));$("manualButton").addEventListener("click",()=>openModal("manualModal"));
    $("openSettingsMenu").addEventListener("click",()=>openModal("settingsModal"));$("settingsButton").addEventListener("click",()=>openModal("settingsModal"));
    document.querySelectorAll("[data-close]").forEach(b=>b.addEventListener("click",()=>closeModal(b.dataset.close)));
    document.querySelectorAll("[data-camera]").forEach(b=>b.addEventListener("click",()=>selectCamera(b.dataset.camera)));
    $("cameraFlash").addEventListener("click",cameraFlash);
    $("languageSetting").addEventListener("change",e=>{settings.language=e.target.value;saveSettings();});
    $("clockSetting").addEventListener("change",e=>{settings.clock=e.target.value;saveSettings();});
    $("performanceSetting").addEventListener("change",e=>{settings.performanceMode=e.target.value;saveSettings();resizeScene();});
    for(const [id,key,out] of [["sensitivitySetting","sensitivity","sensitivityOutput"],["volumeSetting","volume","volumeOutput"],["ambientSetting","ambient","ambientOutput"],["environmentSetting","environment","environmentOutput"]])$(id).addEventListener("input",e=>{settings[key]=Number(e.target.value);$(out).textContent=`${settings[key]}%`;if(key==="volume"&&sfxBus)sfxBus.gain.value=settings.volume/100;if(key==="ambient"&&musicBus)musicBus.gain.value=settings.ambient/100;if(key==="environment"&&ambienceBus)ambienceBus.gain.value=settings.environment/100;saveSettings();});
    $("hintSetting").addEventListener("change",e=>{settings.hints=e.target.checked;saveSettings();});$("motionSetting").addEventListener("change",e=>{settings.reduceMotion=e.target.checked;saveSettings();});$("accessibilitySetting").addEventListener("change",e=>{settings.accessibility=e.target.checked;saveSettings();});
    window.addEventListener("keydown",onKeyDown,true);
    window.addEventListener("keyup",onKeyUp,true);
    document.addEventListener("visibilitychange",()=>{if(document.hidden&&state==="playing"){state="paused";sceneEl?.pause?.();}else if(!document.hidden&&state==="paused"&&$("manualModal").hidden&&$("settingsModal").hidden){state="playing";sceneEl?.play?.();requestAnimationFrame(resizeScene);}});
  }
  function loadMenuArtwork(){const menu=$("menu");if(menu)menu.style.setProperty("--menu-art",'url("assets/images/menu_background.webp?v=nightshift-audit-v55")');}

  function boot(){
    window.addEventListener("error",event=>{
      if(!sceneInitialized&&event?.message)showBootError(event.message);
    });
    showLoading("LOADING MERIDIAN SECURITY SYSTEMS");
    readSettings();loadProgress();saveSettings();initUI();init3D();renderMenu();loadMenuArtwork();
    document.addEventListener("pointerdown",()=>{if(state==="menu"){ensureAudio();startMenuMusic();}},{passive:true});
    setTimeout(()=>{
      if(!sceneInitialized){
        if(!window.AFRAME)showBootError("A-Frame is blocked or unavailable in this browser.");
        else if(!sceneEl?.hasLoaded)showBootError("The A-Frame scene did not finish loading.");
        else showBootError("The scene loaded but its 3D world did not initialize.");
      }
    },10000);
  }

  window.addEventListener("DOMContentLoaded",boot,{once:true});
})();
