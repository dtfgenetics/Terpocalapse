export const TILE=64;
export const MAP=["################","#......#.......#","#..P...#..A....#","#......#.......#","#......D.......#","#..H...#...N...#","#......####....#","###.####..#....#","#......#..#....#","#..K...#..#..X.#","#......#..#....#","#......#..#....#","#..S...#..#....#","#......#.......#","#......#.......#","################"];
export const PLAYER_START={x:2.4*TILE,y:2.5*TILE,angle:0};
export const WEAPONS={shears:{id:"shears",name:"Trim Shears",slot:1,type:"melee",ammoType:null,damage:34,range:92,cooldown:360,spread:0,pellets:1,unlocked:true},phBlaster:{id:"phBlaster",name:"pH Blaster",slot:2,type:"hitscan",ammoType:"light",damage:28,range:520,cooldown:260,spread:.035,pellets:1,unlocked:false},neemCannon:{id:"neemCannon",name:"Neem Cannon",slot:3,type:"spread",ammoType:"heavy",damage:18,range:380,cooldown:760,spread:.18,pellets:7,unlocked:false}};
export const ENEMY_TYPES={
  spiderMite:{name:"Spider Mite Swarm",color:"#d94833",accent:"#ffb45c",maxHp:50,speed:58,radius:18,damage:9,attackRange:42,cooldown:620,score:100,ranged:false},
  mildewGhoul:{name:"Powdery Mildew Ghoul",color:"#dfe7df",accent:"#9affb5",maxHp:100,speed:34,radius:22,damage:16,attackRange:54,cooldown:980,score:220,ranged:false},
  nuteImp:{name:"Nute Burn Imp",color:"#ff8c2f",accent:"#fffb8c",maxHp:78,speed:28,radius:20,damage:13,attackRange:290,cooldown:1300,score:300,ranged:true,projectileSpeed:150},
  moldMother:{name:"Mold Mother",color:"#d8e4dc",accent:"#bf82ff",maxHp:460,speed:26,radius:28,damage:17,attackRange:360,cooldown:1450,score:1200,ranged:true,projectileSpeed:165,boss:true}
};
export const ENEMY_SPAWNS=[{type:"spiderMite",x:8.2*TILE,y:2.5*TILE},{type:"spiderMite",x:12.2*TILE,y:5.5*TILE},{type:"mildewGhoul",x:3.2*TILE,y:12.4*TILE},{type:"nuteImp",x:12.5*TILE,y:9.4*TILE}];
export const PICKUPS=[{id:"ph",type:"weapon",weapon:"phBlaster",label:"pH Blaster",x:3.2*TILE,y:2.4*TILE,color:"#66d9ff"},{id:"neem",type:"weapon",weapon:"neemCannon",label:"Neem Cannon",x:11.2*TILE,y:5.5*TILE,color:"#9cff6e"},{id:"health",type:"health",amount:35,label:"Cure Jar Health",x:3.2*TILE,y:5.4*TILE,color:"#ff5f7e"},{id:"armor",type:"armor",amount:35,label:"Kief Armor",x:11.2*TILE,y:2.4*TILE,color:"#ffc857"},{id:"ammoLight",type:"ammo",ammoType:"light",amount:32,label:"Light Ammo Box",x:8.4*TILE,y:13.5*TILE,color:"#70c7ff"},{id:"ammoHeavy",type:"ammo",ammoType:"heavy",amount:10,label:"Heavy Ammo Box",x:2.6*TILE,y:8.6*TILE,color:"#dca2ff"},{id:"greenKey",type:"key",key:"green",label:"Green Keycard",x:3.2*TILE,y:9.4*TILE,color:"#7cff5b"},{id:"special",type:"special",amount:45,label:"Grow Light Overdrive",x:3.2*TILE,y:12.5*TILE,color:"#ffffff"}];

export const CAMPAIGN_LEVELS=[
  {
    id:"level_01_the_veg_lab",
    number:1,
    shortName:"Veg Lab",
    name:"The Veg Lab",
    eyebrow:"LEVEL 01 · THE VEG LAB",
    brief:"Recover the Green Keycard, unlock containment, clear the infestation, and reach extraction.",
    keyLabel:"GREEN",
    keyColor:"#7cff5b",
    parSeconds:55,
    map:MAP,
    playerStart:{x:PLAYER_START.x,y:PLAYER_START.y,angle:PLAYER_START.angle},
    enemySpawns:ENEMY_SPAWNS,
    pickups:[...PICKUPS,{id:"seed1",type:"seed",amount:250,secret:true,label:"Golden Seed Pack",x:13.8*TILE,y:13.8*TILE,color:"#ffd95c"}],
    hazards:[],
    props:[
      {kind:"tray",x:1.55*TILE,y:1.55*TILE},
      {kind:"tank",x:6.3*TILE,y:1.55*TILE},
      {kind:"tray",x:1.55*TILE,y:5.55*TILE},
      {kind:"tank",x:9.4*TILE,y:1.55*TILE},
      {kind:"tray",x:14.3*TILE,y:1.6*TILE},
      {kind:"tray",x:1.55*TILE,y:11.6*TILE},
      {kind:"tank",x:6.3*TILE,y:14.3*TILE}
    ],
    theme:{
      ceilTop:"#030704",ceilMid:"#0a160f",
      floorNear:"#0a110c",floorMid:"#15221a",floorFar:"#1e3125",
      ledGlow:"128,255,112",ledCore:"225,255,220",mote:"160,255,148",
      fogRgb:"4,10,6",wallTint:"rgba(120,255,102,0.03)",
      musicBpm:112,musicRoot:55,musicPattern:[0,0,7,0,3,0,5,3]
    }
  },
  {
    id:"level_02_clone_room_panic",
    number:2,
    shortName:"Clone Room",
    name:"Clone Room Panic",
    eyebrow:"LEVEL 02 · CLONE ROOM PANIC",
    brief:"The misting racks are running wild. Grab the Purple Keycard, watch for a cracked wall stash, and clear the propagation bays.",
    keyLabel:"PURPLE",
    keyColor:"#c58cff",
    parSeconds:70,
    map:[
      "################",
      "#......#.......#",
      "#..P...#.......#",
      "#......#..####.#",
      "###..#.#..#..#.#",
      "#....#.#..#..#.#",
      "#.#....#..#..#.#",
      "#.#....D..#..#.#",
      "#.#..#.#..#....#",
      "#...##.#..#..X.#",
      "#..K...#..####.#",
      "#......#.......#",
      "###W####.......#",
      "#......#.......#",
      "#......#.......#",
      "################"
    ],
    playerStart:{x:2.5*TILE,y:2.5*TILE,angle:0},
    enemySpawns:[
      {type:"spiderMite",x:4.4*TILE,y:5.5*TILE},
      {type:"spiderMite",x:3.5*TILE,y:8.4*TILE},
      {type:"mildewGhoul",x:4.4*TILE,y:10.5*TILE},
      {type:"spiderMite",x:10.5*TILE,y:1.8*TILE},
      {type:"nuteImp",x:12.4*TILE,y:12.4*TILE},
      {type:"mildewGhoul",x:12.2*TILE,y:6.5*TILE}
    ],
    pickups:[
      {id:"ph2",type:"weapon",weapon:"phBlaster",label:"pH Blaster",x:4.3*TILE,y:2.5*TILE,color:"#66d9ff"},
      {id:"neem2",type:"weapon",weapon:"neemCannon",label:"Neem Cannon",x:9.4*TILE,y:7.5*TILE,color:"#9cff6e"},
      {id:"health2a",type:"health",amount:35,label:"Cure Jar Health",x:1.5*TILE,y:5.5*TILE,color:"#ff5f7e"},
      {id:"health2b",type:"health",amount:35,label:"Cure Jar Health",x:11.2*TILE,y:13.5*TILE,color:"#ff5f7e"},
      {id:"armor2",type:"armor",amount:40,label:"Kief Armor",x:1.8*TILE,y:13.6*TILE,color:"#ffc857"},
      {id:"ammoL2",type:"ammo",ammoType:"light",amount:36,label:"Light Ammo Box",x:5.5*TILE,y:10.8*TILE,color:"#70c7ff"},
      {id:"ammoH2",type:"ammo",ammoType:"heavy",amount:12,label:"Heavy Ammo Box",x:4.8*TILE,y:13.6*TILE,color:"#dca2ff"},
      {id:"purpleKey",type:"key",key:"green",label:"Purple Keycard",x:3.5*TILE,y:10.5*TILE,color:"#c58cff"},
      {id:"special2",type:"special",amount:50,label:"Grow Light Overdrive",x:13.5*TILE,y:2.2*TILE,color:"#ffffff"},
      {id:"seed2",type:"seed",amount:350,secret:true,label:"Golden Seed Pack",x:3.5*TILE,y:13.8*TILE,color:"#ffd95c"}
    ],
    hazards:[
      {x:10.5*TILE,y:11.5*TILE,radius:28,damage:7,label:"Overheated Mist Vent"},
      {x:12.2*TILE,y:5.2*TILE,radius:26,damage:7,label:"Overheated Mist Vent"}
    ],
    props:[
      {kind:"tray",x:1.6*TILE,y:1.6*TILE},
      {kind:"tray",x:6.3*TILE,y:1.6*TILE},
      {kind:"tray",x:8.6*TILE,y:1.6*TILE},
      {kind:"tank",x:14.3*TILE,y:1.6*TILE},
      {kind:"tray",x:8.6*TILE,y:14.2*TILE},
      {kind:"tank",x:14.2*TILE,y:14.2*TILE}
    ],
    theme:{
      ceilTop:"#04070e",ceilMid:"#0a1624",
      floorNear:"#091016",floorMid:"#14222c",floorFar:"#1d3140",
      ledGlow:"112,216,255",ledCore:"222,248,255",mote:"168,215,255",
      fogRgb:"5,10,16",wallTint:"rgba(110,210,255,0.06)",
      musicBpm:120,musicRoot:61.74,musicPattern:[0,3,7,3,5,7,10,7]
    }
  },
  {
    id:"level_03_nutrient_reservoir",
    number:3,
    shortName:"Reservoir",
    name:"Nutrient Reservoir",
    eyebrow:"LEVEL 03 · NUTRIENT RESERVOIR",
    brief:"Boiling caustic tanks flank every catwalk. Watch your footing on acid spills, recover the Gold Keycard, and clear the reservoir wing.",
    keyLabel:"GOLD",
    keyColor:"#ffc85d",
    parSeconds:85,
    map:[
      "################",
      "#...#...#......#",
      "##W##...#..##..#",
      "#...#...#..##..#",
      "#...#...D......#",
      "#...#...#..##..#",
      "#.......#..##..#",
      "#..###..#......#",
      "#..#.#..#..##..#",
      "#..#.#..#..##.X#",
      "#..K.#..#......#",
      "#.##.#..#..##..#",
      "#.......#..##..#",
      "#.P.#...#......#",
      "#...#...#......#",
      "################"
    ],
    playerStart:{x:2.5*TILE,y:13.5*TILE,angle:-0.35},
    enemySpawns:[
      {type:"spiderMite",x:6.4*TILE,y:12.5*TILE},
      {type:"mildewGhoul",x:6.4*TILE,y:6.5*TILE},
      {type:"nuteImp",x:5.5*TILE,y:3.5*TILE},
      {type:"nuteImp",x:10.2*TILE,y:7.5*TILE},
      {type:"mildewGhoul",x:13.5*TILE,y:12.5*TILE},
      {type:"nuteImp",x:13.6*TILE,y:2.5*TILE},
      {type:"spiderMite",x:10.5*TILE,y:13.5*TILE}
    ],
    pickups:[
      {id:"ph3",type:"weapon",weapon:"phBlaster",label:"pH Blaster",x:1.5*TILE,y:12.5*TILE,color:"#66d9ff"},
      {id:"neem3",type:"weapon",weapon:"neemCannon",label:"Neem Cannon",x:6.4*TILE,y:9.5*TILE,color:"#9cff6e"},
      {id:"health3a",type:"health",amount:40,label:"Cure Jar Health",x:1.6*TILE,y:6.5*TILE,color:"#ff5f7e"},
      {id:"health3b",type:"health",amount:40,label:"Cure Jar Health",x:9.6*TILE,y:10.5*TILE,color:"#ff5f7e"},
      {id:"armor3",type:"armor",amount:45,label:"Kief Armor",x:1.5*TILE,y:1.5*TILE,color:"#ffc857"},
      {id:"ammoL3",type:"ammo",ammoType:"light",amount:40,label:"Light Ammo Box",x:6.5*TILE,y:1.6*TILE,color:"#70c7ff"},
      {id:"ammoH3",type:"ammo",ammoType:"heavy",amount:14,label:"Heavy Ammo Box",x:13.5*TILE,y:10.5*TILE,color:"#dca2ff"},
      {id:"goldKey",type:"key",key:"green",label:"Gold Keycard",x:3.5*TILE,y:10.5*TILE,color:"#ffc85d"},
      {id:"special3",type:"special",amount:55,label:"Grow Light Overdrive",x:3.3*TILE,y:1.5*TILE,color:"#ffffff"},
      {id:"seed3",type:"seed",amount:450,secret:true,label:"Golden Seed Pack",x:2.5*TILE,y:1.4*TILE,color:"#ffd95c"}
    ],
    hazards:[
      {x:6.5*TILE,y:10.5*TILE,radius:28,damage:9,label:"Caustic Nutrient Spill"},
      {x:10.2*TILE,y:4.5*TILE,radius:30,damage:9,label:"Caustic Nutrient Spill"},
      {x:13.5*TILE,y:7.5*TILE,radius:28,damage:9,label:"Caustic Nutrient Spill"}
    ],
    props:[
      {kind:"tank",x:1.6*TILE,y:14.2*TILE},
      {kind:"tank",x:7.3*TILE,y:14.2*TILE},
      {kind:"tank",x:7.3*TILE,y:1.6*TILE},
      {kind:"tank",x:9.6*TILE,y:1.6*TILE},
      {kind:"tank",x:14.2*TILE,y:1.6*TILE},
      {kind:"tank",x:14.2*TILE,y:14.2*TILE}
    ],
    theme:{
      ceilTop:"#0c0702",ceilMid:"#1f1409",
      floorNear:"#120b06",floorMid:"#24180d",floorFar:"#332111",
      ledGlow:"255,196,82",ledCore:"255,244,204",mote:"255,204,112",
      fogRgb:"16,10,5",wallTint:"rgba(255,180,60,0.07)",
      musicBpm:126,musicRoot:65.41,musicPattern:[0,0,10,7,0,0,6,3]
    }
  },
  {
    id:"level_04_mold_mothers_den",
    number:4,
    shortName:"Den (Boss)",
    name:"Mold Mother's Den",
    eyebrow:"LEVEL 04 · BOSS FINALE",
    brief:"The source of the outbreak waits behind containment. Gear up, grab the Override Keycard, and topple the Mold Mother.",
    keyLabel:"OVRD",
    keyColor:"#ff689b",
    parSeconds:105,
    map:[
      "################",
      "#.....#........#",
      "#..P..#..#..#..#",
      "#.....#........#",
      "#.##..#........#",
      "#.....#..#..#..#",
      "#.....#........#",
      "#.....D......X.#",
      "#.....#........#",
      "#..K..#..#..#..#",
      "#.....#........#",
      "###W###..#..#..#",
      "#.....#........#",
      "#.....#..#..#..#",
      "#.....#........#",
      "################"
    ],
    playerStart:{x:2.5*TILE,y:2.5*TILE,angle:0},
    enemySpawns:[
      {type:"spiderMite",x:4.5*TILE,y:5.5*TILE},
      {type:"mildewGhoul",x:1.8*TILE,y:9.5*TILE},
      {type:"nuteImp",x:8.5*TILE,y:2.5*TILE},
      {type:"nuteImp",x:8.5*TILE,y:12.5*TILE},
      {type:"moldMother",x:11.6*TILE,y:7.5*TILE}
    ],
    pickups:[
      {id:"ph4",type:"weapon",weapon:"phBlaster",label:"pH Blaster",x:3.4*TILE,y:2.5*TILE,color:"#66d9ff"},
      {id:"neem4",type:"weapon",weapon:"neemCannon",label:"Neem Cannon",x:4.4*TILE,y:7.5*TILE,color:"#9cff6e"},
      {id:"health4a",type:"health",amount:45,label:"Cure Jar Health",x:1.5*TILE,y:6.5*TILE,color:"#ff5f7e"},
      {id:"health4b",type:"health",amount:45,label:"Cure Jar Health",x:10.5*TILE,y:1.6*TILE,color:"#ff5f7e"},
      {id:"health4c",type:"health",amount:45,label:"Cure Jar Health",x:10.5*TILE,y:13.8*TILE,color:"#ff5f7e"},
      {id:"armor4",type:"armor",amount:50,label:"Kief Armor",x:4.8*TILE,y:2.4*TILE,color:"#ffc857"},
      {id:"ammoL4a",type:"ammo",ammoType:"light",amount:44,label:"Light Ammo Box",x:1.6*TILE,y:13.5*TILE,color:"#70c7ff"},
      {id:"ammoH4a",type:"ammo",ammoType:"heavy",amount:16,label:"Heavy Ammo Box",x:4.8*TILE,y:13.5*TILE,color:"#dca2ff"},
      {id:"ammoH4b",type:"ammo",ammoType:"heavy",amount:12,label:"Heavy Ammo Box",x:13.8*TILE,y:3.5*TILE,color:"#dca2ff"},
      {id:"overrideKey",type:"key",key:"green",label:"Override Keycard",x:3.5*TILE,y:9.5*TILE,color:"#ff689b"},
      {id:"special4",type:"special",amount:65,label:"Grow Light Overdrive",x:3.2*TILE,y:13.6*TILE,color:"#ffffff"},
      {id:"seed4",type:"seed",amount:600,secret:true,label:"Golden Seed Pack",x:3.2*TILE,y:12.6*TILE,color:"#ffd95c"}
    ],
    hazards:[
      {x:10.5*TILE,y:7.5*TILE,radius:30,damage:8,label:"Bioluminescent Spore Pool"},
      {x:12.6*TILE,y:4.2*TILE,radius:26,damage:8,label:"Bioluminescent Spore Pool"},
      {x:12.6*TILE,y:10.8*TILE,radius:26,damage:8,label:"Bioluminescent Spore Pool"}
    ],
    props:[
      {kind:"tank",x:1.5*TILE,y:1.5*TILE},
      {kind:"tray",x:5.3*TILE,y:1.5*TILE},
      {kind:"tank",x:7.5*TILE,y:1.5*TILE},
      {kind:"tank",x:14.2*TILE,y:1.5*TILE},
      {kind:"tank",x:7.5*TILE,y:14.2*TILE},
      {kind:"tank",x:14.2*TILE,y:14.2*TILE}
    ],
    theme:{
      ceilTop:"#0d040c",ceilMid:"#210b1c",
      floorNear:"#110610",floorMid:"#241022",floorFar:"#341632",
      ledGlow:"255,104,155",ledCore:"255,220,236",mote:"216,138,255",
      fogRgb:"16,6,14",wallTint:"rgba(210,80,180,0.08)",
      musicBpm:134,musicRoot:49.0,musicPattern:[0,1,0,6,0,3,1,7]
    }
  }
];
