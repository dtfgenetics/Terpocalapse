import{TILE,MAP,PLAYER_START,WEAPONS,ENEMY_TYPES,ENEMY_SPAWNS,PICKUPS,CAMPAIGN_LEVELS}from"./game-data.js";
const canvas=document.getElementById("game"),ctx=canvas.getContext("2d"),overlay=document.getElementById("overlay"),startButton=document.getElementById("startButton"),toast=document.getElementById("toast"),objectiveText=document.getElementById("objectiveText"),objectiveLevel=document.getElementById("objectiveLevel"),touchControls=document.getElementById("touchControls"),soundToggle=document.getElementById("soundToggle");
const pauseToggle=document.getElementById("pauseToggle"),statusOverlay=document.getElementById("statusOverlay"),statusEyebrow=document.getElementById("statusEyebrow"),statusTitle=document.getElementById("statusTitle"),statusSubtitle=document.getElementById("statusSubtitle"),statusStats=document.getElementById("statusStats"),statusHint=document.getElementById("statusHint"),resumeButton=document.getElementById("resumeButton"),nextLevelButton=document.getElementById("nextLevelButton"),retryLevelButton=document.getElementById("retryLevelButton"),restartButton=document.getElementById("restartButton"),effectsToggle=document.getElementById("effectsToggle"),labelsToggle=document.getElementById("labelsToggle");
const audioMixer=document.getElementById("audioMixer"),musicToggle=document.getElementById("musicToggle"),sfxToggle=document.getElementById("sfxToggle"),musicVolumeInput=document.getElementById("musicVolume"),sfxVolumeInput=document.getElementById("sfxVolume"),musicVolumeVal=document.getElementById("musicVolumeVal"),sfxVolumeVal=document.getElementById("sfxVolumeVal");
const missionChip=document.getElementById("missionChip"),missionCopy=document.getElementById("missionCopy"),briefKeyTitle=document.getElementById("briefKeyTitle"),briefKeyDesc=document.getElementById("briefKeyDesc"),levelSelect=document.getElementById("levelSelect");
const bossBar=document.getElementById("bossBar"),bossName=document.getElementById("bossName"),bossHpText=document.getElementById("bossHpText"),bossHpFill=document.getElementById("bossHpFill");
const FOV=Math.PI/3,MAX_VIEW=TILE*14,keysDown=new Set(),touchState=new Set();
const reducedMotionPref=typeof matchMedia==="function"&&Boolean(matchMedia("(prefers-reduced-motion:reduce)")?.matches);
const settings={soundOn:true,sfxOn:true,musicOn:true,sfxVolume:80,musicVolume:45,effectsOn:!reducedMotionPref,showLabels:true};
try{
  const saved=JSON.parse(localStorage.getItem("dtf-terpocalypse-audio")||"null");
  if(saved&&typeof saved==="object"){
    if(typeof saved.sfxOn==="boolean")settings.sfxOn=saved.sfxOn;
    if(typeof saved.musicOn==="boolean")settings.musicOn=saved.musicOn;
    if(Number.isFinite(saved.sfxVolume))settings.sfxVolume=Math.max(0,Math.min(100,saved.sfxVolume));
    if(Number.isFinite(saved.musicVolume))settings.musicVolume=Math.max(0,Math.min(100,saved.musicVolume));
  }
}catch{}

let levelIndex=0,activeLevel=CAMPAIGN_LEVELS[0],activeMap=MAP,MAP_H=MAP.length,MAP_W=MAP[0].length;
let width=1,height=1,projection=1,mode="menu",lastFrame=performance.now(),simTime=0,totalCampaignTime=0,menuTime=0,tickCount=0,toastTimer=0,fireFlashUntil=0,burstWaveUntil=0,doorOpen=false,doorProgress=0,soundOn=true,missionRecorded=false;
let hitmarkerUntil=0,hitmarkerKill=false,shakePower=0,weaponRecoil=0,weaponSwitchAnim=0,bobPhase=0,bobAmount=0,slashUntil=0,tracerLine=null,damageDirAngle=null,damageDirUntil=0,bestScore=0;
let zBuffer=new Float32Array(1),snapshotVersion=0,lastHazardTick=0,lowHpPulseAt=0,comboCount=0,comboUntil=0;
let shotsFired=0,shotsHit=0,secretsFound=0,secretsTotal=0,totalKills=0,levelKills=0;
const completedLevels=new Set(),explored=new Set(),particles=[],ambientMotes=[],props=[],hazards=[],projectiles=[],secretWalls=new Map();
let enemies=[],pickups=[],doorTile={x:7,y:4},exitTile={x:13,y:9};
try{bestScore=Number(localStorage.getItem("dtf-terpocalypse-best")||0)||0}catch{}

const player={x:PLAYER_START.x,y:PLAYER_START.y,angle:PLAYER_START.angle,radius:15,hp:100,maxHp:100,armor:0,maxArmor:100,special:55,score:0,keys:{green:false},ammo:{light:24,heavy:4},weapons:Object.fromEntries(Object.entries(WEAPONS).map(([id,w])=>[id,{...w}])),currentWeapon:"shears",lastShot:0,lastSpecial:0,damageFlash:0};
for(let i=0;i<26;i++)ambientMotes.push({x:((i*73)%100)/100,y:((i*41)%70)/100+0.12,s:1+(i%3)*0.65,v:0.012+(i%5)*0.004,p:i*0.8});

function findTile(m,ch,fallback){for(let y=0;y<m.length;y++)for(let x=0;x<m[y].length;x++)if(m[y][x]===ch)return{x,y};return fallback}
function loadLevel(idx,carryOver=false){
  levelIndex=Math.max(0,Math.min(CAMPAIGN_LEVELS.length-1,idx));
  activeLevel=CAMPAIGN_LEVELS[levelIndex];
  activeMap=activeLevel.map;MAP_H=activeMap.length;MAP_W=activeMap[0].length;
  doorTile=findTile(activeMap,"D",{x:7,y:4});
  exitTile=findTile(activeMap,"X",{x:13,y:9});
  doorOpen=false;doorProgress=0;simTime=0;missionRecorded=false;lastHazardTick=0;comboCount=0;comboUntil=0;
  shotsFired=0;shotsHit=0;secretsFound=0;levelKills=0;tracerLine=null;hitmarkerUntil=0;slashUntil=0;burstWaveUntil=0;
  explored.clear();particles.length=0;projectiles.length=0;props.length=0;hazards.length=0;secretWalls.clear();
  for(let y=0;y<MAP_H;y++)for(let x=0;x<MAP_W;x++)if(activeMap[y][x]==="W")secretWalls.set(`${x},${y}`,{x,y,open:false,progress:0});
  enemies=activeLevel.enemySpawns.map((s,i)=>{const t=ENEMY_TYPES[s.type];return{id:`enemy-${i}`,...s,...t,hp:t.maxHp,maxHp:t.maxHp,lastAttack:0,windupUntil:0,alerted:false,alertUntil:0,painUntil:0,dead:false,deathTime:0,state:"idle",strafeDir:i%2===0?1:-1,strafeTimer:0,phase:i*1.7,visible:false,summoned:false}});
  pickups=activeLevel.pickups.map((p,i)=>({...p,active:true,phase:i*0.9}));
  secretsTotal=secretWalls.size+pickups.filter(p=>p.secret&&secretWalls.size===0).length;
  for(const hz of activeLevel.hazards||[])hazards.push({...hz});
  for(const pr of activeLevel.props||[])props.push({...pr});
  props.push({kind:"beacon",x:(exitTile.x+0.5)*TILE,y:(exitTile.y+0.5)*TILE});

  player.x=activeLevel.playerStart.x;player.y=activeLevel.playerStart.y;player.angle=activeLevel.playerStart.angle;
  player.keys={green:false};player.lastShot=0;player.lastSpecial=0;player.damageFlash=0;
  if(carryOver){
    player.hp=Math.max(player.hp,80);player.armor=Math.max(player.armor,25);
    player.ammo.light=Math.max(player.ammo.light,28);player.ammo.heavy=Math.max(player.ammo.heavy,6);
    player.special=Math.max(player.special,55);
  }else{
    player.hp=100;player.armor=0;player.special=55;player.score=0;
    player.ammo={light:24,heavy:4};
    player.weapons=Object.fromEntries(Object.entries(WEAPONS).map(([id,w])=>[id,{...w}]));
    player.currentWeapon="shears";
    totalCampaignTime=0;totalKills=0;completedLevels.clear();
  }
  syncBriefingUI();markExplored(player.x,player.y);refreshObjective();syncBossBar();
}
function syncBriefingUI(){
  if(missionChip)missionChip.textContent=activeLevel.eyebrow;
  if(missionCopy)missionCopy.textContent=activeLevel.brief;
  if(briefKeyTitle)briefKeyTitle.textContent=`Find ${activeLevel.keyLabel.toLowerCase()} key`;
  if(briefKeyDesc)briefKeyDesc.textContent=`Recover the ${activeLevel.keyLabel.toLowerCase()} access card to unlock containment.`;
  if(startButton)startButton.textContent=`Enter ${activeLevel.name}`;
  if(objectiveLevel)objectiveLevel.textContent=`0${activeLevel.number}`;
  if(typeof levelSelect?.querySelectorAll==="function")levelSelect.querySelectorAll(".level-pill").forEach(btn=>{
    const on=Number(btn.dataset.level)===levelIndex;
    btn.classList.toggle("active",on);btn.setAttribute("aria-pressed",String(on));
  });
}

// Procedural 64x64 grow-room textures (offscreen canvases, zero external files)
const TEX_SIZE=64,TEXTURES={};
function canMakeOffscreen(){return typeof document!=="undefined"&&typeof document.createElement==="function"&&typeof ctx?.drawImage==="function"}
function makeTex(fn){if(!canMakeOffscreen())return null;const c=document.createElement("canvas");c.width=TEX_SIZE;c.height=TEX_SIZE;const g=c.getContext("2d");if(!g)return null;fn(g,TEX_SIZE);return c}
function hash2(x,y){return Math.abs(((x*374761393+y*668265263)^0x5bf03635)*1274126177)>>>0}
function initTextures(){
  if(!canMakeOffscreen()||TEXTURES.mylar)return;
  TEXTURES.mylar=makeTex((g,S)=>{
    const bg=g.createLinearGradient(0,0,0,S);bg.addColorStop(0,"#1c3224");bg.addColorStop(0.5,"#2a4a34");bg.addColorStop(1,"#15251a");
    g.fillStyle=bg;g.fillRect(0,0,S,S);
    g.strokeStyle="rgba(165,235,175,0.22)";g.lineWidth=1;
    for(let i=-S;i<S*2;i+=16){g.beginPath();g.moveTo(i,0);g.lineTo(i+S,S);g.stroke();g.beginPath();g.moveTo(i+S,0);g.lineTo(i,S);g.stroke()}
    for(let y=0;y<S;y+=16)for(let x=0;x<S;x+=16){const hi=((x+y)/16)%2===0;g.fillStyle=hi?"rgba(195,255,205,0.08)":"rgba(12,30,18,0.16)";g.beginPath();g.moveTo(x+8,y+1);g.lineTo(x+15,y+8);g.lineTo(x+8,y+15);g.lineTo(x+1,y+8);g.closePath();g.fill()}
    g.fillStyle="#3a4c40";g.fillRect(0,0,S,4);g.fillRect(0,S-6,S,6);
    g.fillStyle="rgba(215,245,220,0.34)";g.fillRect(0,0,4,S);g.fillRect(S-2,0,2,S);
    g.fillStyle="rgba(130,230,155,0.18)";g.fillRect(18,12,2,14);g.fillRect(42,24,2,18);
    g.fillStyle="rgba(120,255,102,0.16)";g.fillRect(6,4,S-12,2);
  });
  TEXTURES.concrete=makeTex((g,S)=>{
    g.fillStyle="#1f2922";g.fillRect(0,0,S,S);
    for(let row=0;row<4;row++){const y=row*16,off=(row%2)*16;for(let col=-1;col<3;col++){const x=col*32+off,v=26+(hash2(col+3,row+7)%12);g.fillStyle=`rgb(${v},${v+9},${v+4})`;g.fillRect(x+1,y+1,30,14);g.fillStyle="rgba(255,255,255,0.04)";g.fillRect(x+1,y+1,30,2);g.fillStyle="rgba(0,0,0,0.28)";g.fillRect(x+1,y+13,30,2)}}
    g.fillStyle="#111813";for(let y=0;y<S;y+=16)g.fillRect(0,y,S,1);
    for(let i=0;i<80;i++){const px=hash2(i,11)%S,py=hash2(i,23)%S;g.fillStyle=i%2?"rgba(120,255,102,0.05)":"rgba(0,0,0,0.22)";g.fillRect(px,py,2,2)}
    g.fillStyle="#141a15";g.fillRect(0,S-10,S,10);g.fillStyle="#8a6c22";
    for(let x=-8;x<S+8;x+=12){g.beginPath();g.moveTo(x,S-3);g.lineTo(x+6,S-3);g.lineTo(x+9,S-9);g.lineTo(x+3,S-9);g.closePath();g.fill()}
    g.fillStyle="rgba(185,220,185,0.12)";g.fillRect(10,S-18,12,8);g.fillRect(40,S-15,14,6);
  });
  TEXTURES.vent=makeTex((g,S)=>{
    g.fillStyle="#1e2d25";g.fillRect(0,0,S,S);g.fillStyle="#2e3f35";g.fillRect(2,2,S-4,S-4);g.fillStyle="#121b15";g.fillRect(8,10,S-16,30);
    for(let y=12;y<38;y+=4){g.fillStyle="#35483d";g.fillRect(10,y,S-20,2);g.fillStyle="#0b120e";g.fillRect(10,y+2,S-20,2)}
    g.fillStyle="#4b5f52";g.fillRect(4,0,4,S);g.fillRect(S-8,0,4,S);
    g.fillStyle="#c9962c";g.fillRect(18,46,28,10);g.fillStyle="#16140c";g.fillRect(20,48,24,6);g.fillStyle="#f6c65b";g.fillRect(22,50,6,2);g.fillRect(30,50,4,2);g.fillRect(36,50,6,2);
  });
  TEXTURES.growRack=makeTex((g,S)=>{
    g.fillStyle="#122118";g.fillRect(0,0,S,S);g.fillStyle="#2a3e31";g.fillRect(0,0,6,S);g.fillRect(S-6,0,6,S);g.fillRect(0,0,S,5);g.fillRect(0,S-6,S,6);
    for(const sy of [10,34]){const gl=g.createLinearGradient(0,sy,0,sy+18);gl.addColorStop(0,"rgba(120,255,102,0.52)");gl.addColorStop(0.28,"rgba(44,120,76,0.42)");gl.addColorStop(1,"rgba(9,20,13,0.92)");g.fillStyle=gl;g.fillRect(8,sy,S-16,18);g.fillStyle="#d4ffcb";g.fillRect(10,sy+1,S-20,2);g.fillStyle="#1a4727";for(let x=12;x<S-14;x+=10){g.beginPath();g.arc(x+4,sy+14,5,0,Math.PI*2);g.fill()}}
    g.fillStyle="#66d9ff";g.fillRect(S-11,2,3,2);
  });
  TEXTURES.secretWall=makeTex((g,S)=>{
    g.fillStyle="#223026";g.fillRect(0,0,S,S);g.fillStyle="#2e3e33";g.fillRect(3,3,S-6,S-6);
    g.strokeStyle="rgba(255,217,92,0.45)";g.lineWidth=2;g.strokeRect(5,5,S-10,S-10);
    g.strokeStyle="#0a100c";g.lineWidth=2;g.beginPath();g.moveTo(14,8);g.lineTo(26,24);g.lineTo(22,38);g.lineTo(38,56);g.stroke();
    g.fillStyle="rgba(255,217,92,0.7)";g.fillRect(28,28,8,8);g.fillStyle="#182014";g.fillRect(30,30,4,4);
  });
  function drawDoor(g,S,unlocked){
    g.fillStyle="#1a241e";g.fillRect(0,0,S,S);
    for(let y=8;y<S-8;y+=8){g.fillStyle=y%16===0?"#2b3d31":"#233228";g.fillRect(4,y,S-8,7);g.fillStyle="rgba(255,255,255,0.06)";g.fillRect(4,y,S-8,1)}
    g.fillStyle="#3f5246";g.fillRect(0,0,4,S);g.fillRect(S-4,0,4,S);g.fillStyle="#0b110d";g.fillRect(S/2-1,4,2,S-8);
    for(const by of [0,S-8]){g.fillStyle="#181c14";g.fillRect(4,by,S-8,8);g.fillStyle=unlocked?"#45cf60":"#d8a02e";for(let x=-8;x<S+8;x+=10){g.beginPath();g.moveTo(x,by+8);g.lineTo(x+5,by+8);g.lineTo(x+9,by);g.lineTo(x+4,by);g.closePath();g.fill()}}
    g.fillStyle="#0b140e";g.fillRect(14,22,S-28,20);g.strokeStyle=unlocked?"#78ff66":"#ffc85d";g.lineWidth=2;g.strokeRect(15,23,S-30,18);
    g.fillStyle=unlocked?"#78ff66":"#ff6248";g.fillRect(19,27,S-38,4);g.fillStyle=unlocked?"#78ff66":"#ff4d4d";g.fillRect(S-11,28,4,8);
  }
  TEXTURES.doorLocked=makeTex((g,S)=>drawDoor(g,S,false));
  TEXTURES.doorUnlocked=makeTex((g,S)=>drawDoor(g,S,true));
}

// Upgraded procedural Web Audio SFX + toggleable per-level ambient/music synthesizer
const AudioEngine={
  ctx:null,masterGain:null,sfxGain:null,musicGain:null,noiseBuf:null,musicTimer:null,step:0,musicPlaying:false,
  persist(){try{localStorage.setItem("dtf-terpocalypse-audio",JSON.stringify({sfxOn:settings.sfxOn,musicOn:settings.musicOn,sfxVolume:settings.sfxVolume,musicVolume:settings.musicVolume}))}catch{}},
  ensure(){
    if(typeof window==="undefined")return null;
    const AC=window.AudioContext||window.webkitAudioContext;if(!AC)return null;
    try{
      if(!this.ctx){
        this.ctx=new AC();
        this.masterGain=this.ctx.createGain();this.sfxGain=this.ctx.createGain();this.musicGain=this.ctx.createGain();
        this.sfxGain.connect(this.masterGain);this.musicGain.connect(this.masterGain);this.masterGain.connect(this.ctx.destination);
        const len=Math.floor(this.ctx.sampleRate*0.4);this.noiseBuf=this.ctx.createBuffer(1,len,this.ctx.sampleRate);
        const d=this.noiseBuf.getChannelData(0);for(let i=0;i<len;i++)d[i]=Math.random()*2-1;
        this.applyGains();
      }
      if(this.ctx.state==="suspended")this.ctx.resume().catch(()=>{});
      return this.ctx;
    }catch{return null}
  },
  applyGains(){
    if(!this.ctx||!this.masterGain)return;
    const now=this.ctx.currentTime;
    this.masterGain.gain.setTargetAtTime(soundOn?1:0,now,0.02);
    this.sfxGain.gain.setTargetAtTime(settings.sfxOn?(settings.sfxVolume/100)*0.9:0,now,0.02);
    this.musicGain.gain.setTargetAtTime(settings.musicOn?(settings.musicVolume/100)*0.22:0,now,0.04);
  },
  osc(freq,endFreq,dur,vol,type="square",bus="sfx",delay=0){
    if(!soundOn||(bus==="sfx"&&!settings.sfxOn)||(bus==="music"&&!settings.musicOn))return;
    const ac=this.ensure();if(!ac)return;
    try{
      const o=ac.createOscillator(),g=ac.createGain(),t=ac.currentTime+delay;
      o.type=type;o.frequency.setValueAtTime(Math.max(25,freq),t);
      if(endFreq&&endFreq!==freq)o.frequency.exponentialRampToValueAtTime(Math.max(25,endFreq),t+dur);
      g.gain.setValueAtTime(0.0001,t);g.gain.linearRampToValueAtTime(vol,t+0.008);g.gain.exponentialRampToValueAtTime(0.0001,t+dur);
      o.connect(g).connect(bus==="music"?this.musicGain:this.sfxGain);o.start(t);o.stop(t+dur+0.02);
    }catch{}
  },
  noise(dur,vol,filterFreq=1200,type="bandpass",delay=0){
    if(!soundOn||!settings.sfxOn)return;
    const ac=this.ensure();if(!ac||!this.noiseBuf)return;
    try{
      const src=ac.createBufferSource(),f=ac.createBiquadFilter(),g=ac.createGain(),t=ac.currentTime+delay;
      src.buffer=this.noiseBuf;f.type=type;f.frequency.setValueAtTime(filterFreq,t);
      g.gain.setValueAtTime(vol,t);g.gain.exponentialRampToValueAtTime(0.0001,t+dur);
      src.connect(f).connect(g).connect(this.sfxGain);src.start(t);src.stop(t+dur+0.02);
    }catch{}
  },
  sfx(name){
    if(!soundOn||!settings.sfxOn)return;
    switch(name){
      case"shears":this.noise(0.06,0.16,3200,"highpass");this.osc(780,320,0.05,0.09,"triangle");this.osc(920,410,0.04,0.06,"square", "sfx",0.03);break;
      case"ph":this.osc(640,190,0.11,0.16,"sawtooth");this.osc(1120,340,0.08,0.08,"square");this.noise(0.05,0.07,2100,"bandpass");break;
      case"neem":this.osc(165,42,0.22,0.28,"sawtooth");this.noise(0.24,0.28,900,"lowpass");this.osc(420,260,0.06,0.07,"triangle","sfx",0.14);break;
      case"dryFire":this.osc(240,120,0.04,0.07,"square");break;
      case"burst":this.osc(220,880,0.28,0.16,"sine");this.osc(440,1320,0.34,0.11,"triangle");this.noise(0.26,0.12,1800,"bandpass");break;
      case"hit":this.osc(920,520,0.035,0.06,"triangle");break;
      case"enemyKill":this.osc(220,55,0.2,0.18,"sawtooth");this.noise(0.14,0.14,680,"lowpass");this.osc(520,760,0.09,0.06,"sine","sfx",0.06);break;
      case"bossRoar":this.osc(120,44,0.52,0.26,"sawtooth");this.noise(0.45,0.18,420,"lowpass");break;
      case"miteAlert":this.osc(540,780,0.06,0.06,"square");this.osc(620,420,0.05,0.05,"square","sfx",0.05);break;
      case"ghoulAlert":this.osc(140,86,0.22,0.12,"sawtooth");break;
      case"impCharge":this.osc(260,640,0.18,0.08,"sine");break;
      case"pickup":this.osc(440,660,0.09,0.1,"sine");this.osc(660,880,0.11,0.08,"triangle","sfx",0.05);break;
      case"key":this.osc(523,523,0.08,0.12,"triangle");this.osc(659,659,0.08,0.12,"triangle","sfx",0.08);this.osc(784,1046,0.22,0.14,"sine","sfx",0.16);break;
      case"secret":this.osc(440,440,0.09,0.13,"sine");this.osc(554,554,0.09,0.13,"sine","sfx",0.09);this.osc(659,880,0.28,0.15,"triangle","sfx",0.18);break;
      case"doorOpen":this.noise(0.32,0.18,750,"bandpass");this.osc(110,165,0.28,0.14,"sawtooth");break;
      case"doorLocked":this.osc(150,110,0.09,0.12,"sawtooth");this.osc(125,92,0.11,0.12,"sawtooth","sfx",0.11);break;
      case"damage":this.osc(120,48,0.16,0.2,"sawtooth");this.noise(0.11,0.16,480,"lowpass");break;
      case"hazard":this.noise(0.14,0.1,2600,"highpass");this.osc(180,95,0.1,0.08,"sawtooth");break;
      case"lowHp":this.osc(64,48,0.12,0.11,"sine");this.osc(58,42,0.14,0.08,"sine","sfx",0.16);break;
      case"clear":this.osc(392,392,0.12,0.13,"triangle");this.osc(494,494,0.12,0.13,"triangle","sfx",0.11);this.osc(587,587,0.12,0.14,"triangle","sfx",0.22);this.osc(784,784,0.34,0.16,"sine","sfx",0.33);break;
      case"defeat":this.osc(220,165,0.28,0.14,"sawtooth");this.osc(146,72,0.48,0.16,"sawtooth","sfx",0.25);break;
    }
  },
  syncMusic(){
    const shouldPlay=mode==="running"&&soundOn&&settings.musicOn&&!(typeof document!=="undefined"&&document.hidden);
    if(!shouldPlay){this.stopMusic();return}
    this.applyGains();
    this.musicPlaying=true;
    if(this.musicTimer||typeof setInterval!=="function")return;
    const theme=activeLevel.theme,intervalMs=Math.max(180,Math.round(60000/(theme.musicBpm||116)/2));
    this.musicTimer=setInterval(()=>{
      if(mode!=="running"||!soundOn||!settings.musicOn||(typeof document!=="undefined"&&document.hidden)){this.stopMusic();return}
      const pat=theme.musicPattern||[0,0,7,0,3,0,5,3];
      const semi=pat[this.step%pat.length];
      const freq=(theme.musicRoot||55)*Math.pow(2,semi/12);
      this.osc(freq,freq*0.99,intervalMs/1000*0.86,0.22,"sawtooth","music");
      if(this.step%4===0)this.osc(freq*2,freq*2,intervalMs/1000*1.4,0.09,"triangle","music");
      if(this.step%2===1)this.osc(freq*4,freq*3.5,0.05,0.04,"square","music");
      this.step=(this.step+1)%64;
    },intervalMs);
  },
  stopMusic(){
    if(this.musicTimer&&typeof clearInterval==="function"){clearInterval(this.musicTimer);this.musicTimer=null}
    this.musicPlaying=false;
  }
};
function tone(freq=220,duration=.055,volume=.025,type="square"){AudioEngine.osc(freq,freq,duration,Math.min(0.2,volume*4),type,"sfx")}
function syncAudioUI(){
  if(soundToggle){soundToggle.textContent=`Sound ${soundOn?"On":"Off"}`;soundToggle.setAttribute("aria-pressed",String(soundOn))}
  if(musicToggle){musicToggle.textContent=`Music: ${settings.musicOn?"On":"Off"}`;musicToggle.setAttribute("aria-pressed",String(settings.musicOn))}
  if(sfxToggle){sfxToggle.textContent=`SFX: ${settings.sfxOn?"On":"Off"}`;sfxToggle.setAttribute("aria-pressed",String(settings.sfxOn))}
  if(musicVolumeInput)musicVolumeInput.value=String(settings.musicVolume);
  if(sfxVolumeInput)sfxVolumeInput.value=String(settings.sfxVolume);
  if(musicVolumeVal)musicVolumeVal.textContent=`${settings.musicVolume}%`;
  if(sfxVolumeVal)sfxVolumeVal.textContent=`${settings.sfxVolume}%`;
  AudioEngine.applyGains();AudioEngine.syncMusic();
}

function resize(){width=Math.max(320,innerWidth);height=Math.max(240,innerHeight);canvas.width=width;canvas.height=height;projection=width/2/Math.tan(FOV/2);zBuffer=new Float32Array(width+2)}
function showToast(m){toast.textContent=m;toast.classList.add("show");clearTimeout(toastTimer);toastTimer=setTimeout(()=>toast.classList.remove("show"),1650)}
function objective(){const alive=enemies.filter(e=>!e.dead).length;if(!player.keys.green)return`Find ${activeLevel.keyLabel} Key · ${alive} threats`;if(!doorOpen)return`Unlock containment · ${alive} threats`;return alive?`Clear remaining threats · ${alive} active`:"Reach extraction"}
function refreshObjective(){objectiveText.textContent=objective()}
function normalizeAngle(a){while(a<-Math.PI)a+=Math.PI*2;while(a>Math.PI)a-=Math.PI*2;return a}
function distance(a,b){return Math.hypot(a.x-b.x,a.y-b.y)}
function mapCharAt(tx,ty){if(ty<0||ty>=MAP_H||tx<0||tx>=MAP_W)return"#";return activeMap[ty][tx]}
function worldCharAt(x,y){return mapCharAt(Math.floor(x/TILE),Math.floor(y/TILE))}
function blocksMovement(x,y){
  const tx=Math.floor(x/TILE),ty=Math.floor(y/TILE),t=mapCharAt(tx,ty);
  if(t==="#")return true;
  if(t==="D"&&doorProgress<0.85)return true;
  if(t==="W"){const sw=secretWalls.get(`${tx},${ty}`);return !sw||sw.progress<0.85}
  return false;
}
function canStandAt(x,y,r=player.radius){return!(blocksMovement(x-r,y-r)||blocksMovement(x+r,y-r)||blocksMovement(x-r,y+r)||blocksMovement(x+r,y+r)||blocksMovement(x,y-r)||blocksMovement(x,y+r)||blocksMovement(x-r,y)||blocksMovement(x+r,y))}
function moveEntity(e,dx,dy,r=e.radius||14){const nx=e.x+dx,ny=e.y+dy;if(canStandAt(nx,e.y,r))e.x=nx;if(canStandAt(e.x,ny,r))e.y=ny}
function markExplored(x,y){const tx=Math.floor(x/TILE),ty=Math.floor(y/TILE);for(let dy=-2;dy<=2;dy++)for(let dx=-2;dx<=2;dx++){const cx=tx+dx,cy=ty+dy;if(cx>=0&&cy>=0&&cx<MAP_W&&cy<MAP_H&&dx*dx+dy*dy<=5)explored.add(`${cx},${cy}`)}}

function castRay(angle,maxDistance=MAX_VIEW,origin=player){
  const dx=Math.cos(angle),dy=Math.sin(angle);
  let mapX=Math.floor(origin.x/TILE),mapY=Math.floor(origin.y/TILE);
  const deltaDistX=dx===0?1e9:Math.abs(TILE/dx),deltaDistY=dy===0?1e9:Math.abs(TILE/dy);
  const stepX=dx<0?-1:1,stepY=dy<0?-1:1;
  let sideDistX=dx<0?(origin.x-mapX*TILE)/Math.abs(dx):((mapX+1)*TILE-origin.x)/Math.abs(dx||1e-9);
  let sideDistY=dy<0?(origin.y-mapY*TILE)/Math.abs(dy):((mapY+1)*TILE-origin.y)/Math.abs(dy||1e-9);
  let side=0,dist=0,tile=".";
  for(let i=0;i<36;i++){
    if(sideDistX<sideDistY){dist=sideDistX;sideDistX+=deltaDistX;mapX+=stepX;side=0}
    else{dist=sideDistY;sideDistY+=deltaDistY;mapY+=stepY;side=1}
    if(dist>maxDistance)return{distance:maxDistance,tile:".",x:origin.x+dx*maxDistance,y:origin.y+dy*maxDistance,side,mapX,mapY,texX:0};
    tile=mapCharAt(mapX,mapY);
    const sw=tile==="W"?secretWalls.get(`${mapX},${mapY}`):null;
    const hitSolid=tile==="#"||(tile==="D"&&doorProgress<0.98)||(tile==="W"&&(!sw||sw.progress<0.98));
    if(hitSolid){
      const hx=origin.x+dx*dist,hy=origin.y+dy*dist;
      let texX=side===0?(hy%TILE)/TILE:(hx%TILE)/TILE;if(texX<0)texX+=1;
      if(tile==="D"){const shifted=texX+doorProgress;if(shifted>1)continue;texX=shifted}
      if(tile==="W"&&sw){const shifted=texX+sw.progress;if(shifted>1)continue;texX=shifted}
      if((side===0&&dx>0)||(side===1&&dy<0))texX=1-texX;
      return{distance:dist,tile,x:hx,y:hy,side,mapX,mapY,texX};
    }
  }
  return{distance:maxDistance,tile:".",x:origin.x+dx*maxDistance,y:origin.y+dy*maxDistance,side,mapX,mapY,texX:0};
}
function hasLineOfSight(a,b){const ang=Math.atan2(b.y-a.y,b.x-a.x),limit=Math.hypot(b.x-a.x,b.y-a.y);return castRay(ang,limit,a).distance>=limit-10}
function wallTextureFor(hit){
  if(hit.tile==="D")return player.keys.green||doorOpen?TEXTURES.doorUnlocked:TEXTURES.doorLocked;
  if(hit.tile==="W")return TEXTURES.secretWall;
  const h=hash2(hit.mapX,hit.mapY)%10,edge=hit.mapX===0||hit.mapY===0||hit.mapX===MAP_W-1||hit.mapY===MAP_H-1;
  if(hit.mapX===doorTile.x&&Math.abs(hit.mapY-doorTile.y)===1)return TEXTURES.vent;
  if(edge)return h<4?TEXTURES.mylar:(h<7?TEXTURES.concrete:TEXTURES.vent);
  return h<3?TEXTURES.growRack:(h<6?TEXTURES.mylar:(h<8?TEXTURES.concrete:TEXTURES.vent));
}
function spawnParticles(x,y,color,count=8,speed=85,life=0.45){
  if(!settings.effectsOn&&count>3)count=3;
  for(let i=0;i<count;i++){const a=Math.random()*Math.PI*2,sp=speed*(0.35+Math.random()*0.75);particles.push({x,y,z:(Math.random()-0.45)*0.45,vx:Math.cos(a)*sp,vy:Math.sin(a)*sp,vz:(Math.random()-0.3)*0.6,life,maxLife:life,color,size:2+Math.random()*2.8})}
}
function cameraPose(){
  if(mode==="menu"){const sway=Math.sin(menuTime*0.42)*0.34;return{x:activeLevel.playerStart.x+Math.sin(menuTime*0.26)*14,y:activeLevel.playerStart.y+Math.cos(menuTime*0.21)*10,angle:(activeLevel.playerStart.angle||0)+0.06+sway,bobY:0}}
  return{x:player.x,y:player.y,angle:player.angle,bobY:Math.sin(bobPhase*2)*bobAmount*4.5};
}

function drawWorld(cam){
  if(!ctx?.createLinearGradient||!ctx?.fillRect)return;
  const th=activeLevel.theme,horizon=height/2+cam.bobY;
  const ceil=ctx.createLinearGradient(0,0,0,Math.max(1,horizon));
  ceil.addColorStop(0,th.ceilTop);ceil.addColorStop(0.65,th.ceilMid);ceil.addColorStop(1,th.floorFar);
  ctx.fillStyle=ceil;ctx.fillRect(0,0,width,Math.max(0,horizon));
  const floorH=Math.max(1,height-horizon),floor=ctx.createLinearGradient(0,horizon,0,height);
  floor.addColorStop(0,th.floorNear);floor.addColorStop(0.24,th.floorFar);floor.addColorStop(0.68,th.floorMid);floor.addColorStop(1,th.floorNear);
  ctx.fillStyle=floor;ctx.fillRect(0,horizon,width,floorH);

  const cosA=Math.cos(cam.angle),sinA=Math.sin(cam.angle),planeX=-sinA*Math.tan(FOV/2),planeY=cosA*Math.tan(FOV/2),stripStep=width>1000?3:2;
  for(let row=1;row<=9;row++){
    const frac=Math.pow(row/9,2.1),sy=horizon+frac*floorH;
    ctx.fillStyle=row%2===0?`rgba(${th.ledGlow},0.048)`:"rgba(0,0,0,0.18)";
    ctx.fillRect(0,sy,width,Math.max(1,frac*2.2));
  }
  const pulse=settings.effectsOn?0.85+Math.sin(simTime*2.2)*0.12:0.9;
  for(let i=0;i<4;i++){
    const f=(i+0.55)/4.4,sy=horizon*(1-f*f*0.92),lw=Math.max(18,(1-f)*width*0.22),lh=Math.max(2,(1-f)*7);
    ctx.fillStyle=`rgba(${th.ledGlow},${(0.2*(1-f*0.6)*pulse).toFixed(3)})`;
    ctx.fillRect(width/2-lw*0.85,sy-lh*0.8,lw*1.7,lh*3.4);
    ctx.fillStyle=`rgba(${th.ledCore},${(0.65*(1-f*0.45)*pulse).toFixed(3)})`;
    ctx.fillRect(width/2-lw/2,sy,lw,Math.max(1.5,lh*0.6));
  }

  const useTex=Boolean(TEXTURES.mylar&&ctx.drawImage);
  if(ctx.imageSmoothingEnabled!==undefined)ctx.imageSmoothingEnabled=false;
  for(let x=0;x<width;x+=stripStep){
    const cameraX=2*x/width-1,rdx=cosA+planeX*cameraX,rdy=sinA+planeY*cameraX,rayAng=Math.atan2(rdy,rdx);
    const hit=castRay(rayAng,MAX_VIEW,cam),perp=Math.max(4,hit.distance*Math.cos(rayAng-cam.angle));
    for(let k=0;k<stripStep&&x+k<width;k++)zBuffer[x+k]=perp;
    if(hit.tile===".")continue;
    const wallH=Math.min(height*2.2,TILE*projection/perp),top=horizon-wallH/2;
    if(useTex){
      const tex=wallTextureFor(hit);
      if(tex){
        const sx=Math.max(0,Math.min(TEX_SIZE-1,Math.floor(hit.texX*TEX_SIZE)));
        ctx.drawImage(tex,sx,0,1,TEX_SIZE,x,top,stripStep+0.5,wallH);
        if(th.wallTint){ctx.fillStyle=th.wallTint;ctx.fillRect(x,top,stripStep+0.5,wallH)}
        const fog=Math.min(0.84,Math.pow(perp/MAX_VIEW,1.15)*0.86+(hit.side===1?0.22:0));
        if(fog>0.02){ctx.fillStyle=`rgba(${th.fogRgb},${fog.toFixed(3)})`;ctx.fillRect(x,top,stripStep+0.5,wallH)}
        if(hit.tile==="D"){
          ctx.fillStyle=player.keys.green||doorOpen?`rgba(120,255,102,${(0.24*pulse).toFixed(2)})`:`rgba(255,176,58,${(0.24*pulse).toFixed(2)})`;
          ctx.fillRect(x,top+wallH*0.37,stripStep+0.5,wallH*0.14);
        }else if(hit.tile==="W"){
          ctx.fillStyle=`rgba(255,217,92,${(0.18*pulse).toFixed(2)})`;
          ctx.fillRect(x,top+wallH*0.44,stripStep+0.5,wallH*0.1);
        }
        continue;
      }
    }
    const s=Math.max(0.18,1-perp/MAX_VIEW)*(hit.side===1?0.78:1);
    ctx.fillStyle=`rgb(${Math.floor(40*s)},${Math.floor(90*s)},${Math.floor(55*s)})`;ctx.fillRect(x,top,stripStep+0.5,wallH);
  }
}

function tinyLabel(text,x,y,color){
  if(!settings.showLabels||!ctx?.fillText)return;
  ctx.font="700 11px system-ui,-apple-system,sans-serif";ctx.textAlign="center";ctx.textBaseline="bottom";
  const w=ctx.measureText(text).width+12;
  ctx.fillStyle="rgba(4,10,6,.82)";ctx.strokeStyle="rgba(255,255,255,.16)";ctx.lineWidth=1;
  ctx.fillRect(x-w/2,y-17,w,17);ctx.strokeRect(x-w/2,y-17,w,17);
  ctx.fillStyle=color;ctx.fillText(text,x,y-3);
}

function drawPickupGraphic(p,sx,cy,size,bob){
  const y=cy+bob,u=size/32;
  ctx.fillStyle="rgba(0,0,0,0.42)";ctx.beginPath();ctx.ellipse(sx,cy+size*0.42,size*0.34,size*0.09,0,0,Math.PI*2);ctx.fill();
  const halo=ctx.createRadialGradient(sx,y,size*0.06,sx,y,size*0.56);
  halo.addColorStop(0,p.color+"55");halo.addColorStop(1,"rgba(0,0,0,0)");
  ctx.fillStyle=halo;ctx.beginPath();ctx.arc(sx,y,size*0.56,0,Math.PI*2);ctx.fill();
  ctx.save();ctx.translate(sx,y);ctx.lineWidth=Math.max(1.2,u*1.2);ctx.strokeStyle="#08110b";
  if(p.type==="key"){
    ctx.rotate(-0.18);ctx.fillStyle=p.color;ctx.fillRect(-13*u,-8*u,26*u,16*u);ctx.strokeRect(-13*u,-8*u,26*u,16*u);
    ctx.fillStyle="#0d1612";ctx.fillRect(-13*u,-2*u,26*u,4*u);ctx.fillStyle="#fff";ctx.fillRect(-10*u,-6*u,8*u,2.5*u);ctx.fillStyle="#ffc85d";ctx.fillRect(5*u,3.5*u,5*u,3*u);
  }else if(p.type==="seed"){
    // Golden Seed Pack secret relic
    ctx.fillStyle="#ffc857";ctx.beginPath();ctx.roundRect(-10*u,-11*u,20*u,22*u,4*u);ctx.fill();ctx.stroke();
    ctx.fillStyle="#78520d";ctx.fillRect(-7*u,-7*u,14*u,6*u);
    ctx.fillStyle="#fff6c2";ctx.beginPath();ctx.arc(0,5*u,4*u,0,Math.PI*2);ctx.fill();
  }else if(p.type==="health"){
    ctx.fillStyle="rgba(220,248,232,0.88)";ctx.fillRect(-8*u,-8*u,16*u,19*u);ctx.strokeRect(-8*u,-8*u,16*u,19*u);
    ctx.fillStyle="#ff5f7e";ctx.fillRect(-6.5*u,-1*u,13*u,10.5*u);ctx.fillStyle="#fff";ctx.fillRect(-1.8*u,1*u,3.6*u,7*u);ctx.fillRect(-3.6*u,2.8*u,7.2*u,3.4*u);
    ctx.fillStyle="#4b5e51";ctx.fillRect(-9*u,-12*u,18*u,4.5*u);ctx.strokeRect(-9*u,-12*u,18*u,4.5*u);
  }else if(p.type==="armor"){
    ctx.fillStyle="#ffc857";ctx.beginPath();ctx.moveTo(0,-12*u);ctx.lineTo(11*u,-6*u);ctx.lineTo(9*u,7*u);ctx.lineTo(0,12*u);ctx.lineTo(-9*u,7*u);ctx.lineTo(-11*u,-6*u);ctx.closePath();ctx.fill();ctx.stroke();
    ctx.fillStyle="#fff3bd";ctx.fillRect(-2*u,-6*u,4*u,12*u);ctx.fillStyle="#9b6f17";ctx.fillRect(-6*u,-2*u,12*u,4*u);
  }else if(p.type==="weapon"&&p.weapon==="phBlaster"){
    ctx.fillStyle="#243a44";ctx.fillRect(-12*u,-4*u,24*u,8*u);ctx.strokeRect(-12*u,-4*u,24*u,8*u);ctx.fillStyle="#66d9ff";ctx.fillRect(-6*u,-8*u,13*u,5*u);ctx.fillStyle="#162229";ctx.fillRect(-7*u,4*u,6*u,8*u);
  }else if(p.type==="weapon"&&p.weapon==="neemCannon"){
    ctx.fillStyle="#283c24";ctx.fillRect(-15*u,-5*u,30*u,9*u);ctx.strokeRect(-15*u,-5*u,30*u,9*u);ctx.fillStyle="#9cff6e";ctx.fillRect(-8*u,-11*u,15*u,6*u);ctx.fillStyle="#ffc85d";ctx.fillRect(9*u,-3*u,7*u,5*u);ctx.fillStyle="#1a2417";ctx.fillRect(-9*u,4*u,6*u,8*u);
  }else if(p.type==="ammo"){
    ctx.fillStyle=p.color;ctx.fillRect(-11*u,-8*u,22*u,16*u);ctx.strokeRect(-11*u,-8*u,22*u,16*u);ctx.fillStyle="#0d1812";ctx.fillRect(-9*u,-2*u,18*u,3*u);ctx.fillStyle="#fff";
    for(let i=-1;i<=1;i++)ctx.fillRect((i*6-1.5)*u,-6*u,3*u,12*u);
  }else{
    ctx.fillStyle="#eefaff";ctx.beginPath();ctx.arc(0,0,9*u,0,Math.PI*2);ctx.fill();ctx.stroke();
    ctx.strokeStyle="#bf82ff";ctx.lineWidth=Math.max(1.5,u*2);ctx.beginPath();ctx.arc(0,0,12*u,0,Math.PI*2);ctx.stroke();
  }
  ctx.restore();
}

function drawEnemyGraphic(e,sx,bottom,size,now){
  const u=size/48,deadFade=e.dead?Math.max(0,1-(now-e.deathTime)/550):1;if(deadFade<=0.02)return;
  const isPain=e.painUntil>now,isWindup=!e.dead&&e.windupUntil>now,animT=now*0.008+e.phase;
  const sway=(e.state==="chase"||e.state==="windup"?2.2:0.9)*Math.sin(animT*(e.state==="chase"?2.2:1))*u;
  ctx.save();ctx.globalAlpha=deadFade;ctx.translate(sx+sway,bottom);ctx.scale(1,e.dead?0.28+0.72*deadFade:(isWindup?1.08:1));
  ctx.fillStyle="rgba(0,0,0,0.48)";ctx.beginPath();ctx.ellipse(0,-2*u,18*u,5*u,0,0,Math.PI*2);ctx.fill();
  if(isWindup){const wg=ctx.createRadialGradient(0,-24*u,4*u,0,-24*u,30*u);wg.addColorStop(0,e.boss?"rgba(216,130,255,0.6)":"rgba(255,180,80,0.48)");wg.addColorStop(1,"rgba(0,0,0,0)");ctx.fillStyle=wg;ctx.beginPath();ctx.arc(0,-24*u,30*u,0,Math.PI*2);ctx.fill()}
  ctx.lineWidth=Math.max(1.4,1.6*u);ctx.strokeStyle="#0a100c";

  if(e.type==="moldMother"){
    // Original bioluminescent fungal boss queen
    ctx.fillStyle="rgba(191,130,255,0.22)";
    for(let i=0;i<9;i++){const a=animT*0.7+i*0.7;ctx.beginPath();ctx.arc(Math.cos(a)*26*u,-30*u+Math.sin(a*1.4)*18*u,4*u,0,Math.PI*2);ctx.fill()}
    ctx.fillStyle=isPain?"#fff":"#c9d6cf";
    ctx.beginPath();ctx.moveTo(-22*u,-2*u);ctx.lineTo(-19*u,-36*u);ctx.quadraticCurveTo(0,-62*u,19*u,-36*u);ctx.lineTo(22*u,-2*u);ctx.lineTo(12*u,-8*u);ctx.lineTo(0,-1*u);ctx.lineTo(-12*u,-8*u);ctx.closePath();ctx.fill();ctx.stroke();
    ctx.fillStyle=isPain?"#fff":"#6a2887";ctx.beginPath();ctx.ellipse(0,-42*u,25*u,12*u,0,Math.PI,0);ctx.fill();ctx.stroke();
    ctx.fillStyle="#ff689b";ctx.beginPath();ctx.arc(-11*u,-46*u,4*u,0,Math.PI*2);ctx.arc(2*u,-50*u,4.5*u,0,Math.PI*2);ctx.arc(13*u,-44*u,3.5*u,0,Math.PI*2);ctx.fill();
    ctx.fillStyle=isWindup?"#fff":"#78ff66";ctx.fillRect(-10*u,-33*u,6.5*u,5*u);ctx.fillRect(3.5*u,-33*u,6.5*u,5*u);
    ctx.fillStyle="#1f0a26";ctx.fillRect(-8*u,-22*u,16*u,6*u);ctx.fillStyle="#bf82ff";ctx.fillRect(-6*u,-21*u,12*u,2.5*u);
  }else if(e.type==="spiderMite"){
    const scuttle=Math.sin(animT*4.5)*3*u;
    ctx.strokeStyle=isPain?"#fff":"#4a1710";ctx.lineWidth=Math.max(2,2.4*u);
    for(const side of [-1,1])for(let i=0;i<4;i++){const ly=-16*u+i*5*u,k=(i%2===0?scuttle:-scuttle);ctx.beginPath();ctx.moveTo(side*7*u,ly);ctx.lineTo(side*16*u,ly-6*u+k);ctx.lineTo(side*21*u,-2*u+i*1.8*u-k*0.5);ctx.stroke()}
    ctx.strokeStyle="#0b0807";ctx.lineWidth=Math.max(1.4,1.4*u);
    ctx.fillStyle=isPain?"#fff":"#b93221";ctx.beginPath();ctx.ellipse(0,-17*u,12.5*u,10.5*u,0,0,Math.PI*2);ctx.fill();ctx.stroke();
    ctx.fillStyle=isPain?"#fff":"#e65a35";ctx.beginPath();ctx.ellipse(0,-21*u,8.5*u,6.5*u,0,0,Math.PI*2);ctx.fill();
    ctx.fillStyle=isWindup?"#fff":"#ffe45c";ctx.fillRect(-6*u,-22*u,3.8*u,3.2*u);ctx.fillRect(2.2*u,-22*u,3.8*u,3.2*u);
    ctx.fillStyle="#ffd8a8";ctx.fillRect(-4*u,-13*u,2.4*u,4*u);ctx.fillRect(1.6*u,-13*u,2.4*u,4*u);
  }else if(e.type==="mildewGhoul"){
    ctx.fillStyle="rgba(223,238,224,0.22)";
    for(let i=0;i<6;i++){const a=animT*0.6+i;ctx.beginPath();ctx.arc(Math.cos(a)*18*u,-24*u+Math.sin(a*1.3)*14*u,3.2*u,0,Math.PI*2);ctx.fill()}
    ctx.fillStyle=isPain?"#fff":"#d3ded4";ctx.beginPath();ctx.moveTo(-15*u,-2*u);ctx.lineTo(-14*u,-26*u);ctx.quadraticCurveTo(0,-48*u,14*u,-26*u);ctx.lineTo(15*u,-2*u);ctx.lineTo(9*u,-7*u);ctx.lineTo(3*u,-1*u);ctx.lineTo(-4*u,-7*u);ctx.lineTo(-10*u,-2*u);ctx.closePath();ctx.fill();ctx.stroke();
    ctx.fillStyle=isPain?"#fff":"#9ab8a0";ctx.beginPath();ctx.ellipse(0,-33*u,12*u,7*u,0,Math.PI,0);ctx.fill();
    ctx.fillStyle="#78ff9b";ctx.beginPath();ctx.arc(-5*u,-35*u,2.2*u,0,Math.PI*2);ctx.arc(6*u,-31*u,2.5*u,0,Math.PI*2);ctx.fill();
    ctx.fillStyle=isWindup?"#ff99ff":"#5a2278";ctx.fillRect(-7.5*u,-27*u,5*u,4*u);ctx.fillRect(2.5*u,-27*u,5*u,4*u);
    ctx.fillStyle="#a8ffbe";ctx.fillRect(-6*u,-26*u,2*u,2*u);ctx.fillRect(4*u,-26*u,2*u,2*u);ctx.fillStyle="#1a261d";ctx.fillRect(-5*u,-19*u,10*u,4.5*u);
  }else{
    ctx.fillStyle=isPain?"#fff":"#542d1a";ctx.fillRect(-13*u,-34*u,26*u,26*u);ctx.strokeRect(-13*u,-34*u,26*u,26*u);
    ctx.fillStyle=isPain?"#fff":"#753e22";ctx.beginPath();ctx.ellipse(0,-34*u,13*u,6*u,0,Math.PI,0);ctx.fill();ctx.stroke();
    ctx.fillStyle="#331c10";ctx.fillRect(-10*u,-8*u,7*u,8*u);ctx.fillRect(3*u,-8*u,7*u,8*u);
    ctx.fillStyle=isPain?"#fff":"#ff8c2f";ctx.fillRect(-9*u,-27*u,18*u,14*u);ctx.fillStyle=isWindup?"#fff":"#fffb8c";ctx.fillRect(-6*u,-23*u,12*u,5*u);
    ctx.fillStyle="#394c38";ctx.fillRect(11*u,-26*u,12*u,5*u);ctx.strokeRect(11*u,-26*u,12*u,5*u);
    ctx.fillStyle=isWindup?"#fffb8c":"#9cff6e";ctx.beginPath();ctx.arc(23*u,-23.5*u,(isWindup?6.2:3.2)*u,0,Math.PI*2);ctx.fill();
    ctx.fillStyle="#fffb8c";ctx.fillRect(-7*u,-33*u,4*u,3*u);ctx.fillRect(3*u,-33*u,4*u,3*u);
  }
  ctx.restore();
  if(!e.dead&&!e.boss){
    const bw=Math.max(28,size*0.76),bh=Math.max(4,size*0.085),hp=Math.max(0,e.hp/e.maxHp),barY=bottom-size-bh-4;
    if(hp<1||distance(player,e)<280){ctx.fillStyle="rgba(0,0,0,0.82)";ctx.fillRect(sx-bw/2-1,barY-1,bw+2,bh+2);ctx.fillStyle=hp>0.45?"#78ff66":(hp>0.2?"#ffc85d":"#ff5c5c");ctx.fillRect(sx-bw/2,barY,bw*hp,bh)}
    if(e.alertUntil>now){ctx.font="900 14px system-ui";ctx.textAlign="center";ctx.fillStyle="#ffc85d";ctx.fillText("!",sx,barY-5)}
    if(distance(player,e)<260&&settings.showLabels)tinyLabel(e.name,sx,barY-6,e.accent);
  }
}

function drawHazardPool(hz,sx,bottom,size,now){
  const u=size/42,pulse=0.72+Math.sin(now*0.008+hz.x*0.05)*0.22;
  ctx.save();ctx.translate(sx,bottom);
  const col=levelIndex===3?"205,96,255":(levelIndex===1?"96,216,255":"168,255,64");
  const rg=ctx.createRadialGradient(0,-2*u,4*u,0,-2*u,24*u);
  rg.addColorStop(0,`rgba(${col},${(0.75*pulse).toFixed(2)})`);rg.addColorStop(0.65,`rgba(${col},${(0.32*pulse).toFixed(2)})`);rg.addColorStop(1,`rgba(${col},0)`);
  ctx.fillStyle=rg;ctx.beginPath();ctx.ellipse(0,-2*u,24*u,7.5*u,0,0,Math.PI*2);ctx.fill();
  ctx.fillStyle=`rgba(255,255,220,${(0.5*pulse).toFixed(2)})`;
  ctx.beginPath();ctx.arc(Math.sin(now*0.004)*8*u,-6*u-Math.abs(Math.sin(now*0.007))*5*u,2.2*u,0,Math.PI*2);ctx.fill();
  ctx.restore();
}

function drawProp(prop,sx,bottom,size,now){
  const u=size/42;ctx.save();ctx.translate(sx,bottom);
  if(prop.kind==="beacon"){
    const pulse=settings.effectsOn?0.7+Math.sin(now*0.006)*0.25:0.85,ready=!enemies.some(e=>!e.dead)&&doorOpen;
    const col=ready?"120,255,102":"255,200,93",g=ctx.createLinearGradient(0,-size*2.2,0,0);
    g.addColorStop(0,`rgba(${col},0)`);g.addColorStop(0.7,`rgba(${col},${(0.18*pulse).toFixed(2)})`);g.addColorStop(1,`rgba(${col},${(0.45*pulse).toFixed(2)})`);
    ctx.fillStyle=g;ctx.fillRect(-16*u,-size*2.2,32*u,size*2.2);ctx.fillStyle=`rgba(${col},0.9)`;
    ctx.beginPath();ctx.ellipse(0,-2*u,18*u,5*u,0,0,Math.PI*2);ctx.fill();
    ctx.font="800 11px system-ui";ctx.textAlign="center";ctx.fillStyle=ready?"#78ff66":"#ffc85d";ctx.fillText("EXIT",0,-size*0.95);
  }else if(prop.kind==="tray"){
    ctx.fillStyle="rgba(0,0,0,0.38)";ctx.beginPath();ctx.ellipse(0,-1*u,17*u,4*u,0,0,Math.PI*2);ctx.fill();
    ctx.fillStyle="#2b3d30";ctx.fillRect(-13*u,-11*u,2*u,10*u);ctx.fillRect(11*u,-11*u,2*u,10*u);
    ctx.fillStyle="#354d3c";ctx.fillRect(-16*u,-15*u,32*u,5*u);ctx.fillStyle="#1f2e24";ctx.fillRect(-14*u,-14*u,28*u,3*u);
    for(const lx of [-9,0,9]){ctx.fillStyle="#45b855";ctx.beginPath();ctx.arc(lx*u,-18*u,4*u,0,Math.PI*2);ctx.fill();ctx.fillStyle="#78ff66";ctx.fillRect((lx-1)*u,-20*u,2*u,3*u)}
  }else{
    ctx.fillStyle="rgba(0,0,0,0.4)";ctx.beginPath();ctx.ellipse(0,-1*u,12*u,3.5*u,0,0,Math.PI*2);ctx.fill();
    ctx.fillStyle="#294032";ctx.fillRect(-10*u,-26*u,20*u,25*u);ctx.fillStyle="#3d5e49";ctx.fillRect(-10*u,-26*u,5*u,25*u);
    ctx.fillStyle="#15241b";ctx.fillRect(-11*u,-28*u,22*u,4*u);ctx.fillStyle="#66d9ff";ctx.fillRect(-6*u,-21*u,3*u,15*u);ctx.fillStyle="#ffc85d";ctx.fillRect(2*u,-22*u,5*u,4*u);
  }
  ctx.restore();
}

function weaponAnchor(){
  const mobile=touchMode(),hudH=mobile?88:74,w=player.weapons[player.currentWeapon];
  const scale=Math.max(0.62,Math.min(1.12,Math.min(width,height)/660));
  const swX=Math.cos(bobPhase)*bobAmount*10,swY=Math.abs(Math.sin(bobPhase))*bobAmount*8;
  const offsetX=(w.id==="shears"||(mobile&&(width<520||height<520)))?0:width*0.14;
  return{w,mobile,hudH,scale,cx:width/2+offsetX+swX+weaponRecoil*10,baseY:height-hudH-2+swY+weaponRecoil*26+weaponSwitchAnim*85};
}
function weaponBounds(){
  const {w,hudH,scale,cx,baseY}=weaponAnchor(),halfW=(w.id==="neemCannon"?88:68)*scale,topH=(w.id==="neemCannon"?178:174)*scale;
  return{left:cx-halfW-8,right:cx+halfW+8,top:baseY-topH-6,bottom:height,hudTop:height-hudH};
}
function labelHitsWeaponOrHud(text,x,y,wBox){
  if(mode==="menu"||y>wBox.hudTop-4||y<20)return true;
  const labelW=(ctx?.measureText?ctx.measureText(text).width:text.length*6.5)+12;
  return x+labelW/2>wBox.left&&x-labelW/2<wBox.right&&y>wBox.top&&y-17<wBox.bottom;
}

function drawSprites(cam){
  if(!ctx?.fillRect)return;
  const now=performance.now(),all=[],horizon=height/2+cam.bobY,wBox=weaponBounds();
  for(const hz of hazards)all.push({...hz,renderType:"hazard",dist:distance(cam,hz)});
  for(const pr of props)all.push({...pr,renderType:"prop",dist:distance(cam,pr)});
  for(const p of pickups)if(p.active)all.push({...p,renderType:"pickup",dist:distance(cam,p)});
  for(const e of enemies){e.visible=false;if(!e.dead||now-e.deathTime<550)all.push({...e,renderType:"enemy",dist:distance(cam,e),ref:e})}
  for(const p of projectiles)all.push({...p,renderType:"projectile",dist:distance(cam,p)});
  for(const pt of particles)all.push({...pt,renderType:"particle",dist:distance(cam,pt)});
  all.sort((a,b)=>b.dist-a.dist);
  for(const o of all){
    if(o.dist<8)continue;
    const diff=normalizeAngle(Math.atan2(o.y-cam.y,o.x-cam.x)-cam.angle);if(Math.abs(diff)>FOV*0.68)continue;
    const sx=width/2+Math.tan(diff)*projection,col=Math.floor(sx);if(col<0||col>=width)continue;
    const perp=Math.max(6,o.dist*Math.cos(diff));if(zBuffer[col]<perp-6)continue;
    if(o.ref&&!o.ref.dead)o.ref.visible=true;
    const base=TILE*projection/perp,scaleRef=Math.min(width*0.92,height*0.88);
    if(o.renderType==="hazard"){drawHazardPool(o,sx,horizon+base*0.48,Math.max(18,Math.min(scaleRef*0.65,base*0.85)),now)}
    else if(o.renderType==="pickup"){
      const size=Math.max(14,Math.min(scaleRef*0.24,118,base*0.36)),floorY=horizon+base*0.44,bob=settings.effectsOn?Math.sin(now*0.0045+(o.phase||0))*Math.min(6,size*0.09):0;
      drawPickupGraphic(o,sx,floorY-size*0.48,size,bob);
      const labelY=floorY-size*1.08+bob;
      if(o.dist<185&&!labelHitsWeaponOrHud(o.label,sx,labelY,wBox))tinyLabel(o.label,sx,labelY,o.color);
    }else if(o.renderType==="projectile"){
      const r=Math.max(4,Math.min(28,base*0.14)),py=horizon+base*0.02,g=ctx.createRadialGradient(sx,py,r*0.2,sx,py,r*2.1);
      g.addColorStop(0,"#fff");g.addColorStop(0.35,o.color||"#fffb8c");g.addColorStop(0.7,"rgba(255,140,40,0.45)");g.addColorStop(1,"rgba(0,0,0,0)");
      ctx.fillStyle=g;ctx.beginPath();ctx.arc(sx,py,r*2.1,0,Math.PI*2);ctx.fill();
    }else if(o.renderType==="particle"){
      const alpha=Math.max(0,o.life/o.maxLife),r=Math.max(1.5,o.size*(base/220));
      ctx.save();ctx.globalAlpha=alpha;ctx.fillStyle=o.color;ctx.fillRect(sx-r/2,horizon+o.z*base-r/2,r,r);ctx.restore();
    }else if(o.renderType==="prop"){drawProp(o,sx,horizon+base*0.46,Math.max(10,Math.min(scaleRef*0.62,base*0.6)),now)}
    else{drawEnemyGraphic(o,sx,horizon+base*0.48,Math.max(16,Math.min(scaleRef*(o.boss?0.92:0.78),base*(o.boss?1.22:0.92))),now)}
  }
}

function drawWeapon(){
  if(mode==="menu"||!ctx?.fillRect)return;
  const {w,cx,baseY,scale}=weaponAnchor(),now=performance.now(),flashing=now<fireFlashUntil;
  ctx.save();ctx.translate(cx,baseY);ctx.scale(scale,scale);ctx.lineWidth=3;ctx.strokeStyle="#07100a";
  if(w.id==="shears"){
    const snip=Math.max(0,Math.min(1,(slashUntil-now)/180)),spread=0.22-snip*0.24;
    ctx.save();ctx.translate(-11,-46);ctx.rotate(-spread);ctx.fillStyle="#cfd9d0";ctx.beginPath();ctx.moveTo(-6,0);ctx.lineTo(-10,-122);ctx.lineTo(12,-88);ctx.lineTo(10,0);ctx.closePath();ctx.fill();ctx.stroke();ctx.fillStyle="#f1fff1";ctx.fillRect(-5,-106,4,94);ctx.fillStyle="#246e36";ctx.beginPath();ctx.roundRect(-23,-4,24,42,10);ctx.fill();ctx.stroke();ctx.fillStyle="#78ff66";ctx.fillRect(-15,6,7,20);ctx.restore();
    ctx.save();ctx.translate(11,-46);ctx.rotate(spread);ctx.fillStyle="#b8c4b9";ctx.beginPath();ctx.moveTo(6,0);ctx.lineTo(10,-122);ctx.lineTo(-12,-88);ctx.lineTo(-10,0);ctx.closePath();ctx.fill();ctx.stroke();ctx.fillStyle="#e8f7e9";ctx.fillRect(2,-106,3,94);ctx.fillStyle="#246e36";ctx.beginPath();ctx.roundRect(-1,-4,24,42,10);ctx.fill();ctx.stroke();ctx.fillStyle="#78ff66";ctx.fillRect(8,6,7,20);ctx.restore();
    ctx.fillStyle="#ffc85d";ctx.beginPath();ctx.arc(0,-46,11,0,Math.PI*2);ctx.fill();ctx.stroke();ctx.fillStyle="#8a5f14";ctx.beginPath();ctx.arc(0,-46,4,0,Math.PI*2);ctx.fill();
  }else if(w.id==="phBlaster"){
    ctx.fillStyle="#152329";ctx.beginPath();ctx.moveTo(-18,0);ctx.lineTo(-8,-54);ctx.lineTo(28,-54);ctx.lineTo(20,0);ctx.closePath();ctx.fill();ctx.stroke();
    ctx.fillStyle="#27404a";ctx.beginPath();ctx.roundRect(-42,-112,96,62,10);ctx.fill();ctx.stroke();
    ctx.fillStyle="#3e616e";ctx.beginPath();ctx.moveTo(-34,-112);ctx.lineTo(-22,-130);ctx.lineTo(36,-130);ctx.lineTo(44,-112);ctx.closePath();ctx.fill();ctx.stroke();
    ctx.fillStyle="#0b1f29";ctx.beginPath();ctx.roundRect(-24,-96,56,22,5);ctx.fill();ctx.stroke();
    ctx.fillStyle=flashing?"#dff9ff":"#49cfff";ctx.beginPath();ctx.roundRect(-20,-92,48,14,3);ctx.fill();ctx.fillStyle="rgba(255,255,255,0.62)";ctx.fillRect(-15,-90,34,3);
    ctx.fillStyle="#78ff66";ctx.fillRect(-35,-92,5,5);ctx.fillStyle="#ffc85d";ctx.fillRect(-35,-82,5,5);
    ctx.fillStyle="#c9963b";ctx.beginPath();ctx.moveTo(-10,-130);ctx.lineTo(-4,-162);ctx.lineTo(18,-162);ctx.lineTo(24,-130);ctx.closePath();ctx.fill();ctx.stroke();
    ctx.fillStyle="#182a33";ctx.fillRect(-1,-162,16,5);ctx.fillStyle="#66e0ff";ctx.beginPath();ctx.arc(7,-164,6,0,Math.PI*2);ctx.fill();
    if(flashing){const fg=ctx.createRadialGradient(7,-166,6,7,-166,58);fg.addColorStop(0,"#fff");fg.addColorStop(0.35,"#66e0ff");fg.addColorStop(1,"rgba(66,190,255,0)");ctx.fillStyle=fg;ctx.beginPath();ctx.arc(7,-166,58,0,Math.PI*2);ctx.fill()}
  }else{
    ctx.fillStyle="#1a2617";ctx.beginPath();ctx.moveTo(-30,0);ctx.lineTo(-22,-46);ctx.lineTo(22,-46);ctx.lineTo(30,0);ctx.closePath();ctx.fill();ctx.stroke();
    ctx.fillStyle="#2e4229";ctx.beginPath();ctx.roundRect(-78,-108,156,66,14);ctx.fill();ctx.stroke();ctx.fillStyle="#45613d";ctx.fillRect(-68,-102,136,12);
    ctx.fillStyle="#0d210f";ctx.beginPath();ctx.roundRect(-54,-92,86,28,5);ctx.fill();ctx.stroke();ctx.fillStyle=flashing?"#eaffd4":"#85ff5c";ctx.beginPath();ctx.roundRect(-50,-88,78,20,3);ctx.fill();
    ctx.fillStyle="#d8a238";ctx.beginPath();ctx.arc(52,-76,15,0,Math.PI*2);ctx.fill();ctx.stroke();ctx.fillStyle="#141812";ctx.beginPath();ctx.arc(52,-76,10,0,Math.PI*2);ctx.fill();
    ctx.strokeStyle="#ff6248";ctx.lineWidth=2.5;ctx.beginPath();ctx.moveTo(52,-76);ctx.lineTo(58,-82);ctx.stroke();
    ctx.strokeStyle="#07100a";ctx.lineWidth=3;ctx.fillStyle="#a87f32";ctx.beginPath();ctx.moveTo(-24,-108);ctx.lineTo(-36,-156);ctx.lineTo(36,-156);ctx.lineTo(24,-108);ctx.closePath();ctx.fill();ctx.stroke();
    ctx.fillStyle="#1b2615";ctx.fillRect(-28,-154,56,8);
    if(flashing){const fg=ctx.createRadialGradient(0,-168,10,0,-168,86);fg.addColorStop(0,"#fffff0");fg.addColorStop(0.35,"#aaff68");fg.addColorStop(1,"rgba(120,255,90,0)");ctx.fillStyle=fg;ctx.beginPath();ctx.arc(0,-168,86,0,Math.PI*2);ctx.fill()}
  }
  ctx.restore();
  if(slashUntil>now){const t=1-(slashUntil-now)/180;ctx.save();ctx.strokeStyle=`rgba(198,255,180,${(1-t)*0.9})`;ctx.lineWidth=Math.max(2,8*(1-t));ctx.beginPath();ctx.arc(width/2,height/2,64+t*26,-Math.PI*0.78,-Math.PI*0.18);ctx.stroke();ctx.restore()}
  if(tracerLine&&tracerLine.until>now){const t=(tracerLine.until-now)/110;ctx.save();ctx.strokeStyle=`rgba(110,232,255,${t*0.85})`;ctx.lineWidth=2.5;ctx.beginPath();ctx.moveTo(cx,baseY-100*scale);ctx.lineTo(width/2+tracerLine.ox,height/2+tracerLine.oy);ctx.stroke();ctx.restore()}
  if(burstWaveUntil>now){const t=1-(burstWaveUntil-now)/420;ctx.save();ctx.strokeStyle=`rgba(191,130,255,${(1-t)*0.85})`;ctx.lineWidth=Math.max(2,18*(1-t));ctx.beginPath();ctx.arc(width/2,height/2,30+t*Math.max(width,height)*0.55,0,Math.PI*2);ctx.stroke();ctx.fillStyle=`rgba(120,255,102,${(1-t)*0.16})`;ctx.fillRect(0,0,width,height);ctx.restore()}
}

function drawAmbientMotes(){
  if(!settings.effectsOn||!ctx?.fillRect)return;
  ctx.save();ctx.fillStyle=activeLevel.theme.mote;ctx.globalAlpha=0.2;
  for(const m of ambientMotes)ctx.fillRect(((m.x+simTime*m.v*0.4)%1)*width,(m.y+Math.sin(simTime*0.8+m.p)*0.02)*height,m.s,m.s);
  ctx.restore();
}
function drawMinimap(){
  if(mode==="menu"||!ctx?.fillRect)return;
  const mobile=touchMode();if(mobile&&(width<520||height<520))return;
  const cell=mobile?5:7,mw=MAP_W*cell,mh=MAP_H*cell,mx=width-mw-14,my=mobile?104:64;
  ctx.save();ctx.fillStyle="rgba(3,9,5,0.74)";ctx.strokeStyle=`rgba(${activeLevel.theme.ledGlow},0.34)`;ctx.lineWidth=1;
  ctx.fillRect(mx-5,my-5,mw+10,mh+10);ctx.strokeRect(mx-5,my-5,mw+10,mh+10);
  for(let y=0;y<MAP_H;y++)for(let x=0;x<MAP_W;x++){
    if(!explored.has(`${x},${y}`))continue;
    const ch=activeMap[y][x];
    if(ch==="#")ctx.fillStyle="#2b4834";
    else if(ch==="D")ctx.fillStyle=doorOpen?"#78ff66":"#ffc85d";
    else if(ch==="W"){const sw=secretWalls.get(`${x},${y}`);ctx.fillStyle=sw?.open?"rgba(16,32,20,0.85)":"#806834"}
    else if(ch==="X")ctx.fillStyle="#ffc85d";
    else ctx.fillStyle="rgba(16,32,20,0.85)";
    ctx.fillRect(mx+x*cell,my+y*cell,cell,cell);
  }
  for(const p of pickups){if(!p.active||!explored.has(`${Math.floor(p.x/TILE)},${Math.floor(p.y/TILE)}`))continue;ctx.fillStyle=p.type==="key"?p.color:(p.type==="seed"?"#ffd95c":"rgba(255,255,255,0.5)");ctx.fillRect(mx+(p.x/TILE)*cell-1.5,my+(p.y/TILE)*cell-1.5,3,3)}
  for(const e of enemies){if(e.dead||(!e.visible&&!explored.has(`${Math.floor(e.x/TILE)},${Math.floor(e.y/TILE)}`)))continue;ctx.fillStyle=e.boss?"#ff689b":"#ff5c5c";ctx.fillRect(mx+(e.x/TILE)*cell-(e.boss?3:2),my+(e.y/TILE)*cell-(e.boss?3:2),e.boss?6:4,e.boss?6:4)}
  ctx.translate(mx+(player.x/TILE)*cell,my+(player.y/TILE)*cell);ctx.rotate(player.angle);ctx.fillStyle="#eaffea";ctx.beginPath();ctx.moveTo(4,0);ctx.lineTo(-3,-3);ctx.lineTo(-2,0);ctx.lineTo(-3,3);ctx.closePath();ctx.fill();ctx.restore();
}
function contextPrompt(){
  if(mode!=="running")return"";
  const fx=player.x+Math.cos(player.angle)*48,fy=player.y+Math.sin(player.angle)*48,tx=Math.floor(fx/TILE),ty=Math.floor(fy/TILE),tile=mapCharAt(tx,ty);
  if(tile==="D"&&!doorOpen)return player.keys.green?"[E] Unlock Containment":`${activeLevel.keyLabel} Keycard Required`;
  if(tile==="W"){const sw=secretWalls.get(`${tx},${ty}`);if(sw&&!sw.open)return"[E] Open Secret Panel"}
  if(tile==="X"||worldCharAt(player.x,player.y)==="X")return enemies.some(e=>!e.dead)?"Clear remaining threats to extract":"[E] Extract";
  return"";
}
function hudText(text,x,y,color,size=16){ctx.font=`800 ${size}px ui-monospace,SFMono-Regular,Menlo,monospace`;ctx.textAlign="left";ctx.fillStyle=color;ctx.fillText(text,x,y)}
function drawBar(x,y,w,h,ratio,fill,bg="rgba(255,255,255,0.1)"){ctx.fillStyle=bg;ctx.fillRect(x,y,w,h);ctx.fillStyle=fill;ctx.fillRect(x,y,w*Math.max(0,Math.min(1,ratio)),h)}
function drawHud(){
  if(mode==="menu"||!ctx?.fillRect)return;
  const w=player.weapons[player.currentWeapon],ammo=w.ammoType?player.ammo[w.ammoType]:"∞",mobile=touchMode(),h=mobile?88:74,now=performance.now(),top=height-h;
  ctx.fillStyle="rgba(4,10,6,0.9)";ctx.fillRect(0,top,width,h);ctx.fillStyle=`rgba(${activeLevel.theme.ledGlow},0.48)`;ctx.fillRect(0,top,width,1.5);
  const alive=enemies.filter(e=>!e.dead).length;
  if(width<650){
    const mobileKey=player.keys.green?"GREEN":"---";
    hudText(`HP ${Math.ceil(player.hp)}`,12,height-h+24,player.hp<30?"#ff5c5c":"#78ff66",14);drawBar(12,height-h+28,68,4,player.hp/100,player.hp<30?"#ff5c5c":"#78ff66");
    hudText(`ARM ${Math.ceil(player.armor)}`,92,height-h+24,"#ffc85d",14);drawBar(92,height-h+28,74,4,player.armor/100,"#ffc85d");
    hudText(`AMMO ${ammo}`,184,height-h+24,"#70c7ff",14);
    hudText(w.name,12,height-h+48,"#eefbee",13);
    hudText(`KEY ${mobileKey}`,135,height-h+48,player.keys.green?activeLevel.keyColor:"#8fa092",12);
    hudText(`BURST ${Math.floor(player.special)}%`,12,height-h+69,"#bf82ff",12);drawBar(12,height-h+74,98,4,player.special/100,player.special>=50?"#d6a3ff":"#7b53a6");
    hudText(`SCORE ${player.score}`,135,height-h+69,"#ffc85d",12);
  }else if(width<1020){
    const pad=16,wx=Math.round(width*0.20),kx=Math.round(width*0.58),tx=Math.round(width*0.73),scx=Math.round(width*0.86);
    hudText("HP",pad,top+22,"#9ab59e",10);hudText(`${Math.ceil(player.hp)}`,pad+20,top+23,player.hp<30?"#ff5c5c":"#78ff66",17);drawBar(pad,top+31,86,5,player.hp/100,player.hp<30?"#ff5c5c":"#78ff66");
    hudText("ARM",pad,top+54,"#9ab59e",10);hudText(`${Math.ceil(player.armor)}`,pad+26,top+55,"#ffc85d",14);drawBar(pad,top+62,86,4,player.armor/100,"#ffc85d");
    hudText(w.name.toUpperCase(),wx,top+24,"#f0fff0",13);hudText(`AMMO ${ammo}`,wx,top+46,"#70c7ff",14);hudText("BURST",wx,top+67,"#9ab59e",10);drawBar(wx+42,top+61,72,5,player.special/100,player.special>=50?"#c991ff":"#6a478f");hudText(`${Math.floor(player.special)}%`,wx+120,top+67,player.special>=50?"#e2bdff":"#a37ac9",11);
    hudText("KEY",kx,top+22,"#9ab59e",10);hudText(player.keys.green?activeLevel.keyLabel:"---",kx,top+46,player.keys.green?activeLevel.keyColor:"#8fa092",14);
    hudText("THREATS",tx,top+22,"#9ab59e",10);hudText(`${alive}/${enemies.length}`,tx,top+46,alive?"#ff8570":"#78ff66",15);
    hudText("SCORE",scx,top+22,"#9ab59e",10);hudText(`${player.score}`,scx,top+46,"#ffc85d",15);
  }else{
    const pad=Math.max(20,width*0.025),wx=Math.max(pad+272,width*0.28),ax=wx+166,sx=Math.max(ax+96,width*0.56),kx=sx+136,rx=width-pad-186;
    hudText("HP",pad,top+24,"#9ab59e",11);hudText(`${Math.ceil(player.hp)}`,pad+24,top+26,player.hp<30?"#ff5c5c":"#78ff66",20);drawBar(pad,top+36,118,6,player.hp/100,player.hp<30?"#ff5c5c":"#78ff66");
    hudText("ARM",pad+138,top+24,"#9ab59e",11);hudText(`${Math.ceil(player.armor)}`,pad+168,top+26,"#ffc85d",20);drawBar(pad+138,top+36,104,6,player.armor/100,"#ffc85d");
    const order=["shears","phBlaster","neemCannon"];
    for(let i=0;i<order.length;i++){const id=order[i],wp=player.weapons[id],act=player.currentWeapon===id,bx=wx+i*28,by=top+14;ctx.fillStyle=act?"rgba(120,255,102,0.22)":(wp.unlocked?"rgba(255,255,255,0.06)":"rgba(255,255,255,0.02)");ctx.strokeStyle=act?"#78ff66":(wp.unlocked?"rgba(255,255,255,0.22)":"rgba(255,255,255,0.08)");ctx.lineWidth=1;ctx.fillRect(bx,by,22,20);ctx.strokeRect(bx,by,22,20);hudText(`${i+1}`,bx+7,by+14,act?"#78ff66":(wp.unlocked?"#d5e8d7":"#5a6d5d"),12)}
    hudText(w.name.toUpperCase(),wx,top+55,"#f0fff0",14);hudText("AMMO",ax,top+24,"#9ab59e",11);hudText(`${ammo}`,ax,top+52,"#70c7ff",22);
    hudText("BURST",sx,top+24,"#9ab59e",11);hudText(`${Math.floor(player.special)}%`,sx+48,top+25,player.special>=50?"#e2bdff":"#a37ac9",15);drawBar(sx,top+34,116,6,player.special/100,player.special>=50?"#c991ff":"#6a478f");hudText(player.special>=50?"READY [Q]":"CHARGING",sx,top+57,player.special>=50?"#d6a3ff":"#7b8f7f",10);
    hudText("ACCESS",kx,top+24,"#9ab59e",11);ctx.fillStyle=player.keys.green?"rgba(255,255,255,0.08)":"rgba(255,255,255,0.04)";ctx.strokeStyle=player.keys.green?activeLevel.keyColor:"rgba(255,255,255,0.16)";ctx.fillRect(kx,top+32,82,22);ctx.strokeRect(kx,top+32,82,22);hudText(player.keys.green?activeLevel.keyLabel:"---",kx+14,top+47,player.keys.green?activeLevel.keyColor:"#7d8c7f",12);
    hudText("THREATS",rx,top+24,"#9ab59e",11);hudText(`${alive}/${enemies.length}`,rx,top+50,alive?"#ff8570":"#78ff66",19);hudText("SCORE",rx+94,top+24,"#9ab59e",11);hudText(`${player.score}`,rx+94,top+50,"#ffc85d",19);
  }
  const chx=width/2,chy=height/2,gap=5+weaponRecoil*6,len=6;
  ctx.strokeStyle="rgba(235,255,235,0.85)";ctx.lineWidth=1.8;ctx.beginPath();ctx.moveTo(chx-gap-len,chy);ctx.lineTo(chx-gap,chy);ctx.moveTo(chx+gap,chy);ctx.lineTo(chx+gap+len,chy);ctx.moveTo(chx,chy-gap-len);ctx.lineTo(chx,chy-gap);ctx.moveTo(chx,chy+gap);ctx.lineTo(chx,chy+gap+len);ctx.stroke();
  if(hitmarkerUntil>now){ctx.strokeStyle=hitmarkerKill?"#ffc85d":"#78ff66";ctx.lineWidth=2.4;ctx.beginPath();ctx.moveTo(chx-11,chy-11);ctx.lineTo(chx-4,chy-4);ctx.moveTo(chx+11,chy-11);ctx.lineTo(chx+4,chy-4);ctx.moveTo(chx-11,chy+11);ctx.lineTo(chx-4,chy+4);ctx.moveTo(chx+11,chy+11);ctx.lineTo(chx+4,chy+4);ctx.stroke()}
  const prompt=contextPrompt();if(prompt){ctx.font="700 12px system-ui,-apple-system,sans-serif";ctx.textAlign="center";const pw=ctx.measureText(prompt).width+18;ctx.fillStyle="rgba(4,10,6,0.84)";ctx.strokeStyle="rgba(255,200,93,0.45)";ctx.lineWidth=1;ctx.fillRect(chx-pw/2,chy+28,pw,22);ctx.strokeRect(chx-pw/2,chy+28,pw,22);ctx.fillStyle="#fff2c2";ctx.fillText(prompt,chx,chy+43)}
  if(player.damageFlash>now&&settings.effectsOn){const a=Math.min(0.28,(player.damageFlash-now)/130*0.26),vg=ctx.createRadialGradient(chx,chy,Math.min(width,height)*0.22,chx,chy,Math.max(width,height)*0.65);vg.addColorStop(0,"rgba(255,0,0,0)");vg.addColorStop(1,`rgba(255,36,36,${a.toFixed(3)})`);ctx.fillStyle=vg;ctx.fillRect(0,0,width,height)}
  if(damageDirUntil>now&&damageDirAngle!==null&&settings.effectsOn){const rel=normalizeAngle(damageDirAngle-player.angle);ctx.save();ctx.strokeStyle=`rgba(255,82,82,${Math.min(0.9,(damageDirUntil-now)/420)})`;ctx.lineWidth=5;ctx.beginPath();ctx.arc(chx,chy,44,rel-0.42-Math.PI/2,rel+0.42-Math.PI/2);ctx.stroke();ctx.restore()}
}

function syncBossBar(){
  if(!bossBar)return;
  const boss=enemies.find(e=>e.boss&&!e.dead);
  const show=Boolean(boss&&mode==="running"&&(boss.alerted||boss.visible||doorOpen));
  bossBar.hidden=!show;
  if(show&&boss){
    if(bossName)bossName.textContent=boss.name.toUpperCase();
    if(bossHpText)bossHpText.textContent=`${Math.max(0,Math.ceil(boss.hp))} / ${boss.maxHp}`;
    if(bossHpFill)bossHpFill.style.width=`${Math.max(0,Math.min(100,(boss.hp/boss.maxHp)*100))}%`;
  }
}
function formatTime(sec){const s=Math.max(0,Math.floor(sec));return`${Math.floor(s/60)}:${String(s%60).padStart(2,"0")}`}
function accuracyPct(){return shotsFired>0?Math.round((shotsHit/shotsFired)*100):100}

function syncStatusOverlay(){
  if(!statusOverlay)return;
  if(mode==="menu"||mode==="running"){statusOverlay.hidden=true;return}
  statusOverlay.hidden=false;
  const card=statusOverlay.querySelector?.(".status-card");
  if(card?.classList){card.classList.toggle("danger",mode==="dead");card.classList.toggle("victory",mode==="win"||mode==="intermission")}
  const alive=enemies.filter(e=>!e.dead).length,cleared=enemies.length-alive;
  const parMet=simTime<=activeLevel.parSeconds;
  if(audioMixer)audioMixer.hidden=mode!=="paused";
  if(resumeButton)resumeButton.hidden=mode!=="paused";
  if(nextLevelButton)nextLevelButton.hidden=mode!=="intermission";
  if(retryLevelButton)retryLevelButton.hidden=!(mode==="paused"||mode==="dead");
  if(restartButton){restartButton.textContent=mode==="win"?"Play Again":"Restart Run"}

  if(mode==="paused"){
    if(statusEyebrow)statusEyebrow.textContent=activeLevel.eyebrow;
    if(statusTitle)statusTitle.textContent="PAUSED";
    if(statusSubtitle)statusSubtitle.textContent="Adjust audio, FX, or resume your run";
    if(statusHint)statusHint.textContent="Press Esc, click canvas, or tap FIRE to resume";
    if(statusStats)statusStats.hidden=true;
  }else if(mode==="intermission"){
    if(statusEyebrow)statusEyebrow.textContent=`SECTOR 0${activeLevel.number} SECURED`;
    if(statusTitle)statusTitle.textContent=`${activeLevel.name.toUpperCase()} CLEAR`;
    const next=CAMPAIGN_LEVELS[levelIndex+1];
    if(statusSubtitle)statusSubtitle.textContent=next?`Next: Level 0${next.number} · ${next.name}`:"Ready for extraction";
    if(statusHint)statusHint.textContent="Press Enter or click Next Level to continue";
    if(statusStats){
      statusStats.hidden=false;
      statusStats.innerHTML=`<div><b>${player.score}</b><span>Score</span></div><div><b>${cleared}/${enemies.length}</b><span>Cleared</span></div><div><b>${accuracyPct()}%</b><span>Accuracy</span></div><div><b>${secretsFound}/${Math.max(1,secretsTotal)}</b><span>Secrets</span></div><div><b>${formatTime(simTime)}</b><span>Time${parMet?" ★":""}</span></div><div><b>${formatTime(activeLevel.parSeconds)}</b><span>Par</span></div>`;
    }
  }else if(mode==="dead"){
    if(statusEyebrow)statusEyebrow.textContent="MISSION FAILED";
    if(statusTitle)statusTitle.textContent="OVERRUN";
    if(statusSubtitle)statusSubtitle.textContent=`${activeLevel.name} swallowed you whole`;
    if(statusHint)statusHint.textContent="Retry this sector or press Enter to restart run";
    if(statusStats){
      statusStats.hidden=false;
      statusStats.innerHTML=`<div><b>${player.score}</b><span>Score</span></div><div><b>${cleared}/${enemies.length}</b><span>Cleared</span></div><div><b>${bestScore}</b><span>Best</span></div>`;
    }
  }else if(mode==="win"){
    if(statusEyebrow)statusEyebrow.textContent="EPISODE 1 COMPLETE";
    if(statusTitle)statusTitle.textContent="FACILITY SECURED";
    if(statusSubtitle)statusSubtitle.textContent=`Mold Mother defeated · Total Score ${player.score}`;
    if(statusHint)statusHint.textContent="Press Enter or tap FIRE to play again";
    if(statusStats){
      statusStats.hidden=false;
      statusStats.innerHTML=`<div><b>${player.score}</b><span>Score</span></div><div><b>${bestScore}</b><span>Best</span></div><div><b>${totalKills}</b><span>Cleared</span></div><div><b>${accuracyPct()}%</b><span>Accuracy</span></div><div><b>${secretsFound}/${Math.max(1,secretsTotal)}</b><span>Secrets</span></div><div><b>${formatTime(totalCampaignTime)}</b><span>Total Time</span></div>`;
    }
  }
}

function applyDamage(amount,sourceAngle=null,isHazard=false){
  const block=Math.min(player.armor,amount*(isHazard?0.35:0.55));player.armor-=block;player.hp-=amount-block;
  player.damageFlash=performance.now()+150;
  if(settings.effectsOn)shakePower=Math.max(shakePower,isHazard?2.4:4.5);
  if(sourceAngle!==null){damageDirAngle=sourceAngle;damageDirUntil=performance.now()+420}
  AudioEngine.sfx(isHazard?"hazard":"damage");
  if(player.hp<=0){
    player.hp=0;mode="dead";AudioEngine.stopMusic();AudioEngine.sfx("defeat");
    showToast(`Overrun in ${activeLevel.name}`);syncBossBar();syncStatusOverlay();updateSnapshot();
  }
}
function damageEnemy(e,amount){
  if(!e||e.dead)return;
  const now=performance.now();
  e.hp-=amount;e.painUntil=now+120;e.alerted=true;
  spawnParticles(e.x,e.y,e.accent||"#78ff66",e.hp<=0?16:6,e.hp<=0?125:70,0.42);
  hitmarkerUntil=now+120;hitmarkerKill=e.hp<=0;
  if(e.hp>0)AudioEngine.sfx("hit");
  // Mold Mother Phase 2: summon 2 Spider Mite flanking reinforcements once at 50% HP
  if(e.boss&&!e.summoned&&e.hp>0&&e.hp<=e.maxHp*0.5){
    e.summoned=true;AudioEngine.sfx("bossRoar");showToast("Mold Mother calls Spider Mites!");
    for(const ox of [-52,52]){
      const sx=e.x+ox,sy=e.y+44;
      if(canStandAt(sx,sy,18)){
        const mt=ENEMY_TYPES.spiderMite;
        enemies.push({id:`summon-${enemies.length}`,type:"spiderMite",x:sx,y:sy,...mt,hp:mt.maxHp,maxHp:mt.maxHp,lastAttack:0,windupUntil:0,alerted:true,alertUntil:now+700,painUntil:0,dead:false,deathTime:0,state:"chase",strafeDir:ox>0?1:-1,strafeTimer:0,phase:Math.random()*3,visible:true});
      }
    }
    refreshObjective();
  }
  if(e.hp<=0){
    e.dead=true;e.deathTime=now;e.state="dead";levelKills++;totalKills++;
    if(now<comboUntil)comboCount++;else comboCount=1;comboUntil=now+4000;
    const bonus=comboCount>=2?(comboCount-1)*50:0;
    player.score+=e.score+bonus;player.special=Math.min(100,player.special+(e.boss?35:14));
    AudioEngine.sfx(e.boss?"clear":"enemyKill");
    showToast(comboCount>=2?`${e.name} cleared · ${comboCount}x COMBO +${bonus}`:`${e.name} cleared`);
    refreshObjective();
  }
  syncBossBar();
}
function findEnemyHit(angle,range){
  let best=null,bestDist=Infinity;
  for(const e of enemies){
    if(e.dead)continue;
    const dx=e.x-player.x,dy=e.y-player.y,dist=Math.hypot(dx,dy);if(dist>range)continue;
    const diff=Math.abs(normalizeAngle(Math.atan2(dy,dx)-angle)),win=Math.atan2(e.radius+9,Math.max(12,dist));
    if(diff<=win&&dist<bestDist&&hasLineOfSight(player,e)){best=e;bestDist=dist}
  }
  return best;
}
function shoot(){
  if(mode==="dead"||mode==="win"){location.reload();return}
  if(mode==="intermission"){advanceNextLevel();return}
  if(mode!=="running")return;
  const now=performance.now(),w=player.weapons[player.currentWeapon];
  if(now-player.lastShot<w.cooldown)return;
  if(w.ammoType&&player.ammo[w.ammoType]<=0){player.lastShot=now;showToast("No ammo · switch weapon [1-3]");AudioEngine.sfx("dryFire");return}
  player.lastShot=now;shotsFired+=1;fireFlashUntil=now+(w.id==="neemCannon"?120:85);
  weaponRecoil=Math.min(1,weaponRecoil+(w.id==="neemCannon"?0.95:(w.id==="phBlaster"?0.55:0.4)));
  if(settings.effectsOn&&w.id==="neemCannon")shakePower=Math.max(shakePower,3.6);
  if(w.id==="shears")slashUntil=now+180;
  if(w.ammoType)player.ammo[w.ammoType]-=1;
  AudioEngine.sfx(w.id==="neemCannon"?"neem":(w.id==="phBlaster"?"ph":"shears"));
  for(const e of enemies)if(!e.dead&&distance(player,e)<TILE*7&&hasLineOfSight(player,e)&&!e.alerted){e.alerted=true;e.alertUntil=now+650;AudioEngine.sfx(e.boss?"bossRoar":(e.type==="spiderMite"?"miteAlert":"ghoulAlert"))}
  let hit=false;
  for(let i=0;i<w.pellets;i++){
    const off=w.pellets===1?0:(Math.random()-0.5)*w.spread,aim=player.angle+off+(Math.random()-0.5)*w.spread*0.22,e=findEnemyHit(aim,w.range);
    if(e){hit=true;damageEnemy(e,w.damage)}
    else if(w.type!=="melee"&&i===0){const wh=castRay(aim,w.range,player);if(wh.tile!=="."&&wh.distance<w.range)spawnParticles(wh.x-Math.cos(aim)*4,wh.y-Math.sin(aim)*4,w.id==="neemCannon"?"#9cff6e":"#9ce8ff",4,65,0.28)}
  }
  if(hit)shotsHit+=1;
  if(w.id==="phBlaster")tracerLine={ox:(Math.random()-0.5)*10,oy:(Math.random()-0.5)*8,until:now+110};
  if(!hit&&w.type==="melee")showToast("Too far");
}
function special(){
  if(mode!=="running")return;
  const now=performance.now();if(now-player.lastSpecial<900)return;
  if(player.special<50){showToast("Trichome Burst not charged");return}
  player.lastSpecial=now;player.special-=50;burstWaveUntil=now+420;
  if(settings.effectsOn)shakePower=Math.max(shakePower,5.5);
  let hits=0;for(const e of enemies)if(!e.dead&&distance(player,e)<205&&hasLineOfSight(player,e)){damageEnemy(e,70);hits++}
  fireFlashUntil=now+200;AudioEngine.sfx("burst");
  showToast(hits?`Trichome Burst hit ${hits}`:"Trichome Burst fired");
}
function interact(){
  if(mode!=="running")return;
  const fx=player.x+Math.cos(player.angle)*50,fy=player.y+Math.sin(player.angle)*50,tx=Math.floor(fx/TILE),ty=Math.floor(fy/TILE),tile=mapCharAt(tx,ty);
  if(tile==="D"){
    if(player.keys.green){doorOpen=true;AudioEngine.sfx("doorOpen");showToast("Containment unlocked");refreshObjective();syncBossBar()}
    else{AudioEngine.sfx("doorLocked");showToast(`${activeLevel.keyLabel} keycard required`)}
  }else if(tile==="W"){
    const sw=secretWalls.get(`${tx},${ty}`);
    if(sw&&!sw.open){sw.open=true;secretsFound+=1;player.score+=150;AudioEngine.sfx("secret");showToast("Secret panel opened! +150");spawnParticles((tx+0.5)*TILE,(ty+0.5)*TILE,"#ffd95c",14,80,0.5);updateSnapshot()}
  }else if(tile==="X"||worldCharAt(player.x,player.y)==="X"){
    if(enemies.some(e=>!e.dead)){showToast("Clear the remaining threats first");return}
    finishMission();
  }else showToast("Nothing to use here");
}
function recordBest(){
  if(player.score>bestScore)bestScore=player.score;
  try{const best=Number(localStorage.getItem("dtf-terpocalypse-best")||0);if(player.score>best)localStorage.setItem("dtf-terpocalypse-best",String(player.score))}catch{}
}
function finishMission(){
  if(missionRecorded)return;missionRecorded=true;
  completedLevels.add(activeLevel.id);totalCampaignTime+=simTime;
  if(simTime<=activeLevel.parSeconds)player.score+=200;
  recordBest();AudioEngine.stopMusic();AudioEngine.sfx("clear");
  if(levelIndex<CAMPAIGN_LEVELS.length-1){mode="intermission";showToast(`${activeLevel.name} cleared!`)}
  else{mode="win";showToast("Episode 1 complete — facility secured!")}
  syncBossBar();syncStatusOverlay();updateSnapshot();
}
function advanceNextLevel(){
  if(levelIndex>=CAMPAIGN_LEVELS.length-1)return;
  loadLevel(levelIndex+1,true);mode="running";
  touchControls.hidden=!touchMode();if(pauseToggle)pauseToggle.hidden=false;
  syncStatusOverlay();syncAudioUI();updateSnapshot();
  showToast(`Entered ${activeLevel.name}`);requestAimLock();
}
function restartCurrentLevel(){
  loadLevel(levelIndex,false);mode="running";overlay.classList.add("hidden");
  touchControls.hidden=!touchMode();if(pauseToggle)pauseToggle.hidden=false;
  syncStatusOverlay();syncAudioUI();updateSnapshot();
  showToast(`Restarted ${activeLevel.name}`);requestAimLock();
}
function collect(){
  for(const p of pickups){
    if(!p.active||distance(player,p)>30)continue;
    p.active=false;
    if(p.type==="weapon"){player.weapons[p.weapon].unlocked=true;player.currentWeapon=p.weapon;weaponSwitchAnim=0.9}
    if(p.type==="health")player.hp=Math.min(100,player.hp+p.amount);
    if(p.type==="armor")player.armor=Math.min(100,player.armor+p.amount);
    if(p.type==="ammo")player.ammo[p.ammoType]+=p.amount;
    if(p.type==="key")player.keys[p.key]=true;
    if(p.type==="special")player.special=Math.min(100,player.special+p.amount);
    if(p.type==="seed"){player.score+=p.amount;if(secretWalls.size===0)secretsFound+=1}
    spawnParticles(p.x,p.y,p.color,p.type==="seed"?14:7,p.type==="seed"?85:55,0.4);
    AudioEngine.sfx(p.type==="key"?"key":(p.type==="seed"?"secret":"pickup"));
    showToast(p.type==="seed"?`Secret ${p.label}! +${p.amount}`:`Picked up ${p.label}`);refreshObjective();
  }
}
function held(name,code){return touchState.has(name)||keysDown.has(code)}
function updatePlayer(dt){
  let mx=0,my=0;
  const speed=(keysDown.has("ShiftLeft")||keysDown.has("ShiftRight")?195:140)*dt,fx=Math.cos(player.angle),fy=Math.sin(player.angle),rx=Math.cos(player.angle+Math.PI/2),ry=Math.sin(player.angle+Math.PI/2);
  if(held("forward","KeyW")||keysDown.has("ArrowUp")){mx+=fx*speed;my+=fy*speed}
  if(held("back","KeyS")||keysDown.has("ArrowDown")){mx-=fx*speed;my-=fy*speed}
  if(held("left","KeyA")){mx-=rx*speed;my-=ry*speed}
  if(held("right","KeyD")){mx+=rx*speed;my+=ry*speed}
  if(keysDown.has("ArrowLeft")||touchState.has("turnLeft"))player.angle-=2.35*dt;
  if(keysDown.has("ArrowRight")||touchState.has("turnRight"))player.angle+=2.35*dt;
  if(Math.hypot(mx,my)>0.01){bobPhase+=dt*9.5;bobAmount=Math.min(1,bobAmount+dt*6)}else bobAmount=Math.max(0,bobAmount-dt*7);
  moveEntity(player,mx,my,player.radius);markExplored(player.x,player.y);
  if(keysDown.has("Space"))shoot();
  collect();
  // Environmental caustic/mist hazard check
  const now=performance.now();
  if(now-lastHazardTick>680){
    for(const hz of hazards){
      if(distance(player,hz)<hz.radius){lastHazardTick=now;applyDamage(hz.damage,null,true);showToast(`HAZARD: ${hz.label}`);break}
    }
  }
  if(player.hp>0&&player.hp<=30&&now-lowHpPulseAt>1400){lowHpPulseAt=now;AudioEngine.sfx("lowHp")}
  if(worldCharAt(player.x,player.y)==="X"&&!enemies.some(e=>!e.dead))finishMission();
}
function separateEnemy(e,all,dt){
  for(const other of all){if(other===e||other.dead)continue;const dx=e.x-other.x,dy=e.y-other.y,d=Math.hypot(dx,dy),minD=e.radius+other.radius+6;if(d>0.1&&d<minD){const push=((minD-d)/minD)*64*dt;moveEntity(e,(dx/d)*push,(dy/d)*push,e.radius)}}
  const pdx=e.x-player.x,pdy=e.y-player.y,pd=Math.hypot(pdx,pdy),pMin=e.radius+player.radius+4;if(pd>0.1&&pd<pMin){const push=((pMin-pd)/pMin)*90*dt;moveEntity(e,(pdx/pd)*push,(pdy/pd)*push,e.radius)}
}
function updateEnemies(dt){
  const now=performance.now();
  for(const e of enemies){
    if(e.dead){e.state="dead";continue}
    const dist=distance(e,player),los=hasLineOfSight(e,player),ang=Math.atan2(player.y-e.y,player.x-e.x);
    if(los&&dist<TILE*6.8&&!e.alerted){e.alerted=true;e.alertUntil=now+650;AudioEngine.sfx(e.boss?"bossRoar":(e.type==="spiderMite"?"miteAlert":"ghoulAlert"));syncBossBar()}
    if(e.painUntil>now){e.state="pain";separateEnemy(e,enemies,dt);continue}
    if(e.windupUntil>0){
      e.state="windup";
      if(now>=e.windupUntil){
        e.windupUntil=0;e.lastAttack=now;e.state="attack";
        if(e.boss){
          // Triple bioluminescent spore burst!
          for(const spread of [-0.22,0,0.22]){
            projectiles.push({x:e.x+Math.cos(ang)*22,y:e.y+Math.sin(ang)*22,angle:ang+spread,speed:e.projectileSpeed,damage:e.damage,radius:9,color:"#d894ff",owner:e.id});
          }
          spawnParticles(e.x+Math.cos(ang)*20,e.y+Math.sin(ang)*20,"#d894ff",8,80,0.34);
          AudioEngine.sfx("bossRoar");
        }else if(e.ranged){
          projectiles.push({x:e.x+Math.cos(ang)*14,y:e.y+Math.sin(ang)*14,angle:ang,speed:e.projectileSpeed,damage:e.damage,radius:7,color:"#fffb8c",owner:e.id});
          spawnParticles(e.x+Math.cos(ang)*14,e.y+Math.sin(ang)*14,"#ffc85d",5,60,0.28);AudioEngine.sfx("impCharge");
        }else if(dist<e.attackRange+16&&los){applyDamage(e.damage,Math.atan2(e.y-player.y,e.x-player.x));showToast(`${e.name} hit you`)}
      }
      separateEnemy(e,enemies,dt);continue;
    }
    if(!e.alerted&&!los){e.state="idle";continue}
    if(e.ranged&&los&&dist<e.attackRange){
      e.strafeTimer-=dt;if(e.strafeTimer<=0){e.strafeDir*=-1;e.strafeTimer=1.2+Math.random()*0.9}
      const sa=ang+Math.PI/2*e.strafeDir;moveEntity(e,Math.cos(sa)*e.speed*0.65*dt,Math.sin(sa)*e.speed*0.65*dt,e.radius);e.state="chase";
      if(now-e.lastAttack>e.cooldown){e.windupUntil=now+(e.boss?500:360);AudioEngine.sfx("impCharge")}
    }else if(dist>e.attackRange*0.78&&(los||e.alerted)){
      const weave=e.type==="spiderMite"?Math.sin(now*0.01+e.phase)*0.36:0;
      moveEntity(e,Math.cos(ang+weave)*e.speed*dt,Math.sin(ang+weave)*e.speed*dt,e.radius);e.state="chase";
    }
    if(!e.ranged&&dist<e.attackRange&&los&&now-e.lastAttack>e.cooldown){e.windupUntil=now+(e.type==="spiderMite"?190:320);e.state="windup"}
    separateEnemy(e,enemies,dt);
  }
}
function updateProjectiles(dt){
  for(let i=projectiles.length-1;i>=0;i--){
    const p=projectiles[i];p.x+=Math.cos(p.angle)*p.speed*dt;p.y+=Math.sin(p.angle)*p.speed*dt;
    if(blocksMovement(p.x,p.y)){spawnParticles(p.x,p.y,p.color||"#ffc85d",5,60,0.28);projectiles.splice(i,1);continue}
    if(distance(player,p)<player.radius+p.radius){applyDamage(p.damage,Math.atan2(p.y-player.y,p.x-player.x));projectiles.splice(i,1)}
  }
}
function updateParticles(dt){
  for(let i=particles.length-1;i>=0;i--){const pt=particles[i];pt.life-=dt;if(pt.life<=0){particles.splice(i,1);continue}pt.x+=pt.vx*dt;pt.y+=pt.vy*dt;pt.z+=pt.vz*dt;pt.vz+=1.2*dt}
}
function update(dt){
  if(mode==="menu"){menuTime+=dt;return}
  if(mode!=="running")return;
  simTime+=dt;tickCount+=1;
  if(doorOpen&&doorProgress<1)doorProgress=Math.min(1,doorProgress+dt*1.9);
  for(const sw of secretWalls.values())if(sw.open&&sw.progress<1)sw.progress=Math.min(1,sw.progress+dt*2.2);
  weaponRecoil=Math.max(0,weaponRecoil-dt*4.5);weaponSwitchAnim=Math.max(0,weaponSwitchAnim-dt*5.5);shakePower=Math.max(0,shakePower-dt*18);
  updatePlayer(dt);updateEnemies(dt);updateProjectiles(dt);updateParticles(dt);
  player.special=Math.min(100,player.special+dt*1.6);
  if(tickCount%6===0)updateSnapshot();
}

function deepFreeze(obj){if(!obj||typeof obj!=="object"||Object.isFrozen(obj))return obj;Object.freeze(obj);for(const k of Object.keys(obj))deepFreeze(obj[k]);return obj}
function buildSnapshot(){
  const alive=enemies.filter(e=>!e.dead).length,boss=enemies.find(e=>e.boss);
  const lifecycle=mode==="menu"?"menu":(mode==="running"?"playing":(mode==="paused"?"paused":(mode==="intermission"?"intermission":(mode==="win"?"victory":"defeat"))));
  return deepFreeze({
    schemaVersion:2,
    gameId:"terpocalypse",
    levelId:activeLevel.id,
    readOnly:true,
    lifecycle,
    tick:tickCount,
    elapsedSeconds:Number(simTime.toFixed(2)),
    level:{
      index:levelIndex,number:activeLevel.number,total:CAMPAIGN_LEVELS.length,
      id:activeLevel.id,name:activeLevel.name,keyLabel:activeLevel.keyLabel,parSeconds:activeLevel.parSeconds
    },
    campaign:{
      completedLevels:[...completedLevels],totalTimeSeconds:Number(totalCampaignTime.toFixed(2)),totalKills
    },
    player:{
      x:Number(player.x.toFixed(1)),y:Number(player.y.toFixed(1)),
      tileX:Math.floor(player.x/TILE),tileY:Math.floor(player.y/TILE),
      angle:Number(player.angle.toFixed(3)),
      hp:Math.ceil(player.hp),maxHp:player.maxHp,armor:Math.ceil(player.armor),maxArmor:player.maxArmor,
      special:Math.floor(player.special),score:player.score,bestScore,
      weapon:player.currentWeapon,ammo:{light:player.ammo.light,heavy:player.ammo.heavy},
      unlockedWeapons:Object.keys(player.weapons).filter(id=>player.weapons[id].unlocked),
      keys:{green:Boolean(player.keys.green)}
    },
    door:{open:doorOpen,progress:Number(doorProgress.toFixed(2)),x:doorTile.x,y:doorTile.y},
    objective:{text:objective(),threatsRemaining:alive,threatsTotal:enemies.length,keyCollected:Boolean(player.keys.green),doorUnlocked:doorOpen,extractionReady:doorOpen&&alive===0},
    stats:{shotsFired,shotsHit,accuracyPct:accuracyPct(),kills:levelKills,hiddenFound:secretsFound,hiddenTotal:secretsTotal,comboCount},
    boss:boss?{name:boss.name,hp:Math.max(0,Math.ceil(boss.hp)),maxHp:boss.maxHp,dead:boss.dead,summoned:Boolean(boss.summoned)}:null,
    hazardsCount:hazards.length,
    enemies:enemies.map(e=>({id:e.id,type:e.type,name:e.name,state:e.state,hp:Math.max(0,Math.ceil(e.hp)),maxHp:e.maxHp,dead:e.dead,boss:Boolean(e.boss),x:Number(e.x.toFixed(1)),y:Number(e.y.toFixed(1)),distance:Number(distance(player,e).toFixed(1)),visible:Boolean(e.visible)})),
    pickups:pickups.map(p=>({id:p.id,type:p.type,label:p.label,active:p.active,bonus:Boolean(p.secret),x:Number(p.x.toFixed(1)),y:Number(p.y.toFixed(1))})),
    projectilesActive:projectiles.length,
    audio:{masterOn:soundOn,sfxOn:settings.sfxOn,musicOn:settings.musicOn,sfxVolume:settings.sfxVolume,musicVolume:settings.musicVolume,musicPlaying:AudioEngine.musicPlaying},
    settings:{soundOn,sfxOn:settings.sfxOn,musicOn:settings.musicOn,effectsOn:settings.effectsOn,showLabels:settings.showLabels}
  });
}
function updateSnapshot(){snapshotVersion+=1;try{const snap=buildSnapshot();if(typeof window!=="undefined")window.__DTF_TERPOCALYPSE_STATE__=snap}catch{}}
if(typeof window!=="undefined"){try{window.getTerpocalypseStateSnapshot=buildSnapshot}catch{}}

function render(){
  initTextures();const cam=cameraPose();
  if(ctx?.save&&shakePower>0.08&&settings.effectsOn){ctx.save();ctx.translate((Math.random()-0.5)*shakePower*2,(Math.random()-0.5)*shakePower*1.6);drawWorld(cam);drawAmbientMotes();drawSprites(cam);drawWeapon();ctx.restore()}
  else{drawWorld(cam);drawAmbientMotes();drawSprites(cam);drawWeapon()}
  drawMinimap();drawHud();
}
function loop(now){const dt=Math.min(0.05,Math.max(0,(now-lastFrame)/1000));lastFrame=now;update(dt);render();requestAnimationFrame(loop)}
function touchMode(){return matchMedia("(pointer:coarse)").matches||innerWidth<760}
function aimFallback(){if(mode==="running")showToast("Mouse aim unavailable · use Left / Right arrow keys")}
function requestAimLock(){
  if(touchMode()||document.pointerLockElement===canvas)return;
  if(typeof canvas.requestPointerLock!=="function"){aimFallback();return}
  try{const result=canvas.requestPointerLock();if(result&&typeof result.catch==="function")result.catch(aimFallback)}catch{aimFallback()}
}
function pauseGame(){
  if(mode!=="running")return;
  mode="paused";keysDown.clear();touchState.clear();
  document.querySelectorAll("[data-hold].active").forEach(button=>button.classList.remove("active"));
  if(document.pointerLockElement===canvas&&typeof document.exitPointerLock==="function"){try{document.exitPointerLock()}catch{}}
  AudioEngine.stopMusic();syncBossBar();syncStatusOverlay();updateSnapshot();
}
function resumeGame(){
  if(mode!=="paused"||document.hidden)return;
  mode="running";syncStatusOverlay();syncBossBar();AudioEngine.syncMusic();updateSnapshot();requestAimLock();
}
let aimWasLocked=false;
document.addEventListener("pointerlockchange",()=>{const locked=document.pointerLockElement===canvas;if(aimWasLocked&&!locked)pauseGame();aimWasLocked=locked});
document.addEventListener("pointerlockerror",aimFallback);
document.addEventListener("visibilitychange",()=>{if(document.hidden)AudioEngine.stopMusic();else AudioEngine.syncMusic()});
function startGame(){
  if(mode!=="menu")return;
  AudioEngine.ensure();mode="running";overlay.classList.add("hidden");touchControls.hidden=!touchMode();
  if(pauseToggle)pauseToggle.hidden=false;
  markExplored(player.x,player.y);refreshObjective();syncStatusOverlay();syncBossBar();AudioEngine.syncMusic();updateSnapshot();
  AudioEngine.sfx("doorOpen");showToast(`Secure ${activeLevel.name}`);requestAimLock();
}
function cycleWeapon(){
  const order=["shears","phBlaster","neemCannon"],start=order.indexOf(player.currentWeapon);
  for(let i=1;i<=order.length;i++){const id=order[(start+i)%order.length];if(player.weapons[id].unlocked){player.currentWeapon=id;weaponSwitchAnim=0.8;showToast(player.weapons[id].name);updateSnapshot();return}}
}
addEventListener("terpocalypse:pause",pauseGame);
addEventListener("resize",resize);
addEventListener("keydown",e=>{keysDown.add(e.code);if(e.repeat)return;if(e.code==="Digit1"){player.currentWeapon="shears";weaponSwitchAnim=0.7}if(e.code==="Digit2"&&player.weapons.phBlaster.unlocked){player.currentWeapon="phBlaster";weaponSwitchAnim=0.7}if(e.code==="Digit3"&&player.weapons.neemCannon.unlocked){player.currentWeapon="neemCannon";weaponSwitchAnim=0.7}if(e.code==="KeyE")interact();if(e.code==="KeyQ")special();if(e.code==="Enter"){if(mode==="intermission")advanceNextLevel();else if(mode==="dead"||mode==="win")location.reload()}if(e.code==="Escape"){if(mode==="running")pauseGame();else if(mode==="paused"&&!document.hidden){mode="running";syncStatusOverlay();AudioEngine.syncMusic();updateSnapshot()}}});
addEventListener("keyup",e=>keysDown.delete(e.code));
canvas.addEventListener("mousedown",e=>{if(e.button!==0||document.hidden||mode==="menu")return;if(mode==="paused"){mode="running";syncStatusOverlay();AudioEngine.syncMusic();updateSnapshot();requestAimLock();return}if(mode==="intermission"){advanceNextLevel();return}if(mode==="dead"||mode==="win"){location.reload();return}if(mode==="running"){shoot();requestAimLock()}});
document.addEventListener("mousemove",e=>{if(document.pointerLockElement===canvas&&mode==="running")player.angle+=e.movementX*0.0024});
startButton.addEventListener("click",startGame);
if(typeof levelSelect?.querySelectorAll==="function")levelSelect.querySelectorAll(".level-pill").forEach(btn=>btn.addEventListener("click",()=>{if(mode!=="menu")return;loadLevel(Number(btn.dataset.level)||0,false);updateSnapshot()}));
soundToggle.addEventListener("click",()=>{soundOn=!soundOn;settings.soundOn=soundOn;syncAudioUI();if(soundOn)AudioEngine.sfx("hit");updateSnapshot()});
if(musicToggle)musicToggle.addEventListener("click",()=>{settings.musicOn=!settings.musicOn;AudioEngine.persist();syncAudioUI();updateSnapshot()});
if(sfxToggle)sfxToggle.addEventListener("click",()=>{settings.sfxOn=!settings.sfxOn;AudioEngine.persist();syncAudioUI();if(settings.sfxOn)AudioEngine.sfx("hit");updateSnapshot()});
if(musicVolumeInput)musicVolumeInput.addEventListener("input",()=>{settings.musicVolume=Number(musicVolumeInput.value)||0;AudioEngine.persist();syncAudioUI();updateSnapshot()});
if(sfxVolumeInput)sfxVolumeInput.addEventListener("input",()=>{settings.sfxVolume=Number(sfxVolumeInput.value)||0;AudioEngine.persist();syncAudioUI();updateSnapshot()});
if(pauseToggle)pauseToggle.addEventListener("click",()=>{if(mode==="running")pauseGame();else if(mode==="paused")resumeGame()});
if(resumeButton)resumeButton.addEventListener("click",resumeGame);
if(nextLevelButton)nextLevelButton.addEventListener("click",advanceNextLevel);
if(retryLevelButton)retryLevelButton.addEventListener("click",restartCurrentLevel);
if(restartButton)restartButton.addEventListener("click",()=>location.reload());
if(effectsToggle)effectsToggle.addEventListener("click",()=>{settings.effectsOn=!settings.effectsOn;effectsToggle.textContent=`FX & Shake: ${settings.effectsOn?"On":"Off"}`;effectsToggle.setAttribute("aria-pressed",String(settings.effectsOn));updateSnapshot()});
if(labelsToggle)labelsToggle.addEventListener("click",()=>{settings.showLabels=!settings.showLabels;labelsToggle.textContent=`Item Labels: ${settings.showLabels?"On":"Off"}`;labelsToggle.setAttribute("aria-pressed",String(settings.showLabels));updateSnapshot()});
document.querySelectorAll("[data-hold]").forEach(b=>{const name=b.dataset.hold,start=e=>{e.preventDefault();touchState.add(name);b.classList.add("active")},stop=e=>{e.preventDefault();touchState.delete(name);b.classList.remove("active")};b.addEventListener("pointerdown",start);b.addEventListener("pointerup",stop);b.addEventListener("pointercancel",stop);b.addEventListener("pointerleave",stop)});
document.getElementById("touchFire").addEventListener("pointerdown",e=>{e.preventDefault();if(document.hidden)return;if(mode==="paused"){mode="running";syncStatusOverlay();AudioEngine.syncMusic();updateSnapshot();return}shoot()});
document.getElementById("touchUse").addEventListener("pointerdown",e=>{e.preventDefault();interact()});
document.getElementById("touchBurst").addEventListener("pointerdown",e=>{e.preventDefault();special()});
document.getElementById("touchWeapon").addEventListener("pointerdown",e=>{e.preventDefault();cycleWeapon()});

loadLevel(0,false);syncAudioUI();resize();syncStatusOverlay();updateSnapshot();requestAnimationFrame(loop);
