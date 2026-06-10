import * as THREE from 'three';

// ============================== КОНСТАНТЫ ==============================
const GRID = 31;            // размер лабиринта (нечётный)
const CELL = 4;             // метров на клетку
const WALL_H = 3.2;
const EYE = 1.7;
const BOTTLES_NEEDED = 8;

// ============================== ПРОЦЕДУРНЫЕ ТЕКСТУРЫ ==============================
function makeTexture(draw, w = 256, h = 256, repeat = 1) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(repeat, repeat);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function makeWallTex() {
  return makeTexture((g, w, h) => {
    g.fillStyle = '#b3a25c'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 260; i++) {
      g.fillStyle = `rgba(${60 + Math.random() * 40 | 0},${50 + Math.random() * 35 | 0},20,${Math.random() * 0.08})`;
      const r = 2 + Math.random() * 26;
      g.beginPath(); g.arc(Math.random() * w, Math.random() * h, r, 0, 7); g.fill();
    }
    g.fillStyle = 'rgba(0,0,0,0.07)';
    for (let x = 0; x < w; x += 32) g.fillRect(x, 0, 2, h);
    for (let i = 0; i < 14; i++) {
      const x = Math.random() * w;
      g.fillStyle = 'rgba(70,55,20,0.10)';
      g.fillRect(x, 0, 3 + Math.random() * 5, 30 + Math.random() * 90);
    }
  });
}

function makeCarpetTex() {
  return makeTexture((g, w, h) => {
    g.fillStyle = '#8a7b45'; g.fillRect(0, 0, w, h);
    const img = g.getImageData(0, 0, w, h);
    for (let i = 0; i < img.data.length; i += 4) {
      const n = (Math.random() - 0.5) * 34;
      img.data[i] += n; img.data[i + 1] += n; img.data[i + 2] += n * 0.6;
    }
    g.putImageData(img, 0, 0);
    for (let i = 0; i < 40; i++) {
      g.fillStyle = `rgba(40,33,12,${0.04 + Math.random() * 0.07})`;
      g.beginPath(); g.arc(Math.random() * w, Math.random() * h, 10 + Math.random() * 40, 0, 7); g.fill();
    }
  }, 256, 256, GRID);
}

function makeCeilTex() {
  return makeTexture((g, w, h) => {
    g.fillStyle = '#cfc6a0'; g.fillRect(0, 0, w, h);
    g.strokeStyle = 'rgba(60,55,30,0.5)'; g.lineWidth = 3;
    for (let x = 0; x <= w; x += 64) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke(); }
    for (let y = 0; y <= h; y += 64) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); }
    for (let i = 0; i < 120; i++) {
      g.fillStyle = `rgba(90,80,40,${Math.random() * 0.12})`;
      g.fillRect(Math.random() * w, Math.random() * h, 2, 2);
    }
  }, 256, 256, GRID * 2);
}

// ============================== ГЕНЕРАЦИЯ ЛАБИРИНТА ==============================
function generateMaze() {
  const m = Array.from({ length: GRID }, () => Array(GRID).fill(1));
  const stack = [[1, 1]]; m[1][1] = 0;
  const dirs = [[2, 0], [-2, 0], [0, 2], [0, -2]];
  while (stack.length) {
    const [x, y] = stack[stack.length - 1];
    const opts = dirs.map(([dx, dy]) => [x + dx, y + dy, dx, dy])
      .filter(([nx, ny]) => nx > 0 && ny > 0 && nx < GRID - 1 && ny < GRID - 1 && m[ny][nx] === 1);
    if (!opts.length) { stack.pop(); continue; }
    const [nx, ny, dx, dy] = opts[Math.random() * opts.length | 0];
    m[y + dy / 2][x + dx / 2] = 0; m[ny][nx] = 0;
    stack.push([nx, ny]);
  }
  for (let r = 0; r < 10; r++) {
    const rw = 3 + (Math.random() * 3 | 0) * 2, rh = 3 + (Math.random() * 3 | 0) * 2;
    const rx = 1 + (Math.random() * (GRID - rw - 2) | 0), ry = 1 + (Math.random() * (GRID - rh - 2) | 0);
    for (let y = ry; y < ry + rh; y++) for (let x = rx; x < rx + rw; x++) m[y][x] = 0;
  }
  for (let i = 0; i < 30; i++) {
    const x = 1 + (Math.random() * (GRID - 2) | 0), y = 1 + (Math.random() * (GRID - 2) | 0);
    if (m[y][x] === 1 && ((m[y][x - 1] === 0 && m[y][x + 1] === 0) || (m[y - 1][x] === 0 && m[y + 1][x] === 0))) m[y][x] = 0;
  }
  return m;
}

const cellToWorld = (cx, cy) => new THREE.Vector3((cx - GRID / 2 + 0.5) * CELL, 0, (cy - GRID / 2 + 0.5) * CELL);
const worldToCell = (p) => [Math.floor(p.x / CELL + GRID / 2), Math.floor(p.z / CELL + GRID / 2)];

// ============================== ЗВУК (WebAudio, всё синтезировано) ==============================
class SoundSystem {
  constructor() { this.ctx = null; }
  init() {
    if (this.ctx) return;
    const C = window.AudioContext || window.webkitAudioContext;
    this.ctx = new C();
    this.master = this.ctx.createGain(); this.master.gain.value = 0.7;
    this.master.connect(this.ctx.destination);
    const hum = this.ctx.createOscillator(); hum.type = 'sawtooth'; hum.frequency.value = 120;
    const humF = this.ctx.createBiquadFilter(); humF.type = 'lowpass'; humF.frequency.value = 300;
    this.humGain = this.ctx.createGain(); this.humGain.gain.value = 0.025;
    hum.connect(humF).connect(this.humGain).connect(this.master); hum.start();
    const rum = this.ctx.createOscillator(); rum.type = 'sine'; rum.frequency.value = 38;
    const rumG = this.ctx.createGain(); rumG.gain.value = 0.05;
    rum.connect(rumG).connect(this.master); rum.start();
  }
  blip(freq, dur, type = 'sine', vol = 0.2) {
    if (!this.ctx) return;
    const o = this.ctx.createOscillator(), g = this.ctx.createGain();
    o.type = type; o.frequency.value = freq;
    g.gain.setValueAtTime(vol, this.ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + dur);
    o.connect(g).connect(this.master); o.start(); o.stop(this.ctx.currentTime + dur);
  }
  footstep() {
    if (!this.ctx) return;
    const dur = 0.09, buf = this.ctx.createBuffer(1, this.ctx.sampleRate * dur, this.ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length);
    const s = this.ctx.createBufferSource(); s.buffer = buf;
    const f = this.ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 350 + Math.random() * 150;
    const g = this.ctx.createGain(); g.gain.value = 0.16;
    s.connect(f).connect(g).connect(this.master); s.start();
  }
  pickup() { this.blip(660, .15, 'sine', .25); setTimeout(() => this.blip(990, .25, 'sine', .2), 90); }
  door() { this.blip(180, .8, 'triangle', .3); }
  scare(intensity) {
    if (!this.ctx) return;
    if (!this._growl) {
      const o = this.ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = 55;
      const f = this.ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 180;
      const g = this.ctx.createGain(); g.gain.value = 0;
      o.connect(f).connect(g).connect(this.master); o.start();
      this._growl = g;
    }
    this._growl.gain.setTargetAtTime(intensity * 0.3, this.ctx.currentTime, 0.15);
  }
  death() {
    this.scare(0);
    this.blip(70, 1.6, 'sawtooth', .5); this.blip(95, 1.6, 'square', .3);
  }
  dispose() { if (this.ctx) { this.ctx.close(); this.ctx = null; this._growl = null; } }
}

// ============================== ДВИЖОК ==============================
export function initGame(mount) {
  const snd = new SoundSystem();

  const wallTex = makeWallTex();
  const carpetTex = makeCarpetTex();
  const ceilTex = makeCeilTex();

  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  mount.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(0x32290d, 0.052);
  scene.background = new THREE.Color(0x1a1505);

  const camera = new THREE.PerspectiveCamera(72, window.innerWidth / window.innerHeight, 0.1, 120);

  const wallMat = new THREE.MeshLambertMaterial({ map: wallTex });
  const floorMat = new THREE.MeshLambertMaterial({ map: carpetTex });
  const ceilMat = new THREE.MeshLambertMaterial({ map: ceilTex });
  const lampMat = new THREE.MeshBasicMaterial({ color: 0xfff7cc });
  const lampOffMat = new THREE.MeshBasicMaterial({ color: 0x4a452e });

  let maze, bottles = [], lamps = [], exitDoor, entity, collected = 0, gameState = 'menu';
  let worldGroup = null, ambient, hemi, panic = false;

  const flashlight = new THREE.SpotLight(0xfff2cc, 0, 24, Math.PI / 6.5, 0.45, 1.5);
  camera.add(flashlight, flashlight.target);
  flashlight.position.set(0.15, -0.2, 0);
  flashlight.target.position.set(0, 0, -5);
  scene.add(camera);
  let flashOn = false;

  // BFS-патфайндинг по сетке
  function findPath(sx, sy, gx, gy) {
    if (sx === gx && sy === gy) return [];
    const prev = new Map(); const key = (x, y) => x + y * GRID;
    const q = [[sx, sy]]; prev.set(key(sx, sy), null);
    while (q.length) {
      const [x, y] = q.shift();
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = x + dx, ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= GRID || ny >= GRID || maze[ny][nx] === 1 || prev.has(key(nx, ny))) continue;
        prev.set(key(nx, ny), [x, y]);
        if (nx === gx && ny === gy) {
          const path = [[nx, ny]];
          let cur = [x, y];
          while (cur) { path.push(cur); cur = prev.get(key(cur[0], cur[1])); }
          return path.reverse().slice(1);
        }
        q.push([nx, ny]);
      }
    }
    return [];
  }

  function buildWorld() {
    if (worldGroup) scene.remove(worldGroup);
    worldGroup = new THREE.Group(); scene.add(worldGroup);
    bottles = []; lamps = []; collected = 0;
    maze = generateMaze();

    const SIZE = GRID * CELL;
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(SIZE, SIZE), floorMat);
    floor.rotation.x = -Math.PI / 2; worldGroup.add(floor);
    const ceil = new THREE.Mesh(new THREE.PlaneGeometry(SIZE, SIZE), ceilMat);
    ceil.rotation.x = Math.PI / 2; ceil.position.y = WALL_H; worldGroup.add(ceil);

    const wallCells = [];
    for (let y = 0; y < GRID; y++) for (let x = 0; x < GRID; x++) if (maze[y][x] === 1) wallCells.push([x, y]);
    const wallGeo = new THREE.BoxGeometry(CELL, WALL_H, CELL);
    const walls = new THREE.InstancedMesh(wallGeo, wallMat, wallCells.length);
    const M = new THREE.Matrix4();
    wallCells.forEach(([x, y], i) => {
      const p = cellToWorld(x, y);
      M.makeTranslation(p.x, WALL_H / 2, p.z);
      walls.setMatrixAt(i, M);
    });
    worldGroup.add(walls);

    const free = [];
    for (let y = 1; y < GRID - 1; y++) for (let x = 1; x < GRID - 1; x++) if (maze[y][x] === 0) free.push([x, y]);

    // лампы
    const lampGeo = new THREE.BoxGeometry(1.6, 0.08, 0.7);
    let li = 0;
    for (const [x, y] of free) {
      if ((x + y) % 4 !== 0) continue;
      const p = cellToWorld(x, y);
      const flickers = Math.random() < 0.22;
      const panel = new THREE.Mesh(lampGeo, lampMat);
      panel.position.set(p.x, WALL_H - 0.05, p.z);
      worldGroup.add(panel);
      let light = null;
      if (li % 3 === 0) {
        light = new THREE.PointLight(0xffeeaa, 14, 16, 1.8);
        light.position.set(p.x, WALL_H - 0.4, p.z);
        worldGroup.add(light);
      }
      lamps.push({ panel, light, flickers, t: Math.random() * 10, baseI: light ? light.intensity : 0 });
      li++;
    }
    ambient = new THREE.AmbientLight(0xb3a05a, 0.55);
    hemi = new THREE.HemisphereLight(0xd8cf9c, 0x4a3d18, 0.5);
    worldGroup.add(ambient, hemi);
    panic = false;
    scene.fog.density = 0.052; scene.fog.color.set(0x32290d);

    // декор: колонны в открытых зонах и лужи
    const pillarGeo = new THREE.BoxGeometry(0.8, WALL_H, 0.8);
    const puddleGeo = new THREE.CircleGeometry(0.9, 16);
    const puddleMat = new THREE.MeshPhongMaterial({ color: 0x1c1708, shininess: 90, specular: 0x888866, transparent: true, opacity: 0.85 });
    for (let y = 2; y < GRID - 2; y++) for (let x = 2; x < GRID - 2; x++) {
      if (maze[y][x] !== 0) continue;
      let open = true;
      for (let dy = -1; dy <= 1 && open; dy++) for (let dx = -1; dx <= 1; dx++) if (maze[y + dy][x + dx] === 1) { open = false; break; }
      const p = cellToWorld(x, y);
      if (open && Math.random() < 0.18) {
        const pil = new THREE.Mesh(pillarGeo, wallMat);
        pil.position.set(p.x, WALL_H / 2, p.z);
        worldGroup.add(pil);
        maze[y][x] = 2; // 2 = колонна: проходима для патфайндинга, но коллизия есть
      } else if (Math.random() < 0.05) {
        const pud = new THREE.Mesh(puddleGeo, puddleMat);
        pud.rotation.x = -Math.PI / 2; pud.position.set(p.x, 0.012, p.z);
        pud.scale.setScalar(0.5 + Math.random());
        worldGroup.add(pud);
      }
    }

    // бутылки миндальной воды (не на клетках с колоннами)
    const shuffled = free.filter(([x, y]) => maze[y][x] === 0).sort(() => Math.random() - 0.5);
    const bottleGeo = new THREE.CylinderGeometry(0.09, 0.11, 0.42, 10);
    const bottleMat = new THREE.MeshLambertMaterial({ color: 0x9fd8e8, emissive: 0x2a6f80 });
    const capGeo = new THREE.CylinderGeometry(0.05, 0.05, 0.08, 8);
    const capMat = new THREE.MeshLambertMaterial({ color: 0xeeeeee });
    for (let i = 0; i < BOTTLES_NEEDED; i++) {
      const [x, y] = shuffled[i * 7 % shuffled.length];
      const p = cellToWorld(x, y);
      const grp = new THREE.Group();
      const b = new THREE.Mesh(bottleGeo, bottleMat);
      const cap = new THREE.Mesh(capGeo, capMat); cap.position.y = 0.25;
      const glow = new THREE.PointLight(0x66ccee, 3, 5, 2); glow.position.y = 0.5;
      grp.add(b, cap, glow);
      grp.position.set(p.x, 0.21, p.z);
      worldGroup.add(grp);
      bottles.push({ mesh: grp, taken: false });
    }

    // дверь выхода
    const far = shuffled.filter(([x, y]) => x + y > GRID * 1.3);
    const [ex, ey] = far[Math.random() * far.length | 0] || shuffled[shuffled.length - 1];
    const ep = cellToWorld(ex, ey);
    exitDoor = new THREE.Group();
    const frame = new THREE.Mesh(new THREE.BoxGeometry(1.4, 2.6, 0.25), new THREE.MeshLambertMaterial({ color: 0x2a2118 }));
    frame.position.y = 1.3;
    const sign = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.3, 0.05), new THREE.MeshBasicMaterial({ color: 0x113311 }));
    sign.position.set(0, 2.85, 0);
    const signGlow = new THREE.PointLight(0x33ff55, 2, 6, 2); signGlow.position.set(0, 2.85, 0.5);
    exitDoor.add(frame, sign, signGlow);
    exitDoor.position.copy(ep);
    exitDoor.userData.sign = sign; exitDoor.userData.glow = signGlow;
    worldGroup.add(exitDoor);

    // сущность
    entity = new THREE.Group();
    const eMat = new THREE.MeshLambertMaterial({ color: 0x0a0a0a, emissive: 0x050505 });
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.3, 2.1, 8), eMat); body.position.y = 1.25;
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 8), eMat); head.position.y = 2.45;
    const eyeMat = new THREE.MeshBasicMaterial({ color: 0xff2200 });
    const e1 = new THREE.Mesh(new THREE.SphereGeometry(0.035, 6, 6), eyeMat); e1.position.set(-0.08, 2.5, 0.18);
    const e2 = e1.clone(); e2.position.x = 0.08;
    entity.add(body, head, e1, e2);
    entity.position.copy(cellToWorld(GRID - 2, GRID - 2));
    entity.userData = { state: 'wander', target: null, speed: 0, cooldown: 8, path: [], repath: 0 };
    worldGroup.add(entity);
  }

  // ============================== ИГРОК ==============================
  const player = { pos: new THREE.Vector3(), yaw: 0, pitch: 0, stamina: 1, bob: 0 };
  const keys = {};

  function collide(pos, r = 0.45) {
    const [cx, cy] = worldToCell(pos);
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      const x = cx + dx, y = cy + dy;
      if (x < 0 || y < 0 || x >= GRID || y >= GRID || maze[y][x] === 0) continue;
      const half = maze[y][x] === 2 ? 0.4 : CELL / 2;
      const c = cellToWorld(x, y);
      const nearX = Math.max(c.x - half, Math.min(pos.x, c.x + half));
      const nearZ = Math.max(c.z - half, Math.min(pos.z, c.z + half));
      const px = pos.x - nearX, pz = pos.z - nearZ;
      const d2 = px * px + pz * pz;
      if (d2 < r * r && d2 > 1e-9) {
        const d = Math.sqrt(d2);
        pos.x += px / d * (r - d); pos.z += pz / d * (r - d);
      }
    }
  }

  function lineOfSight(a, b) {
    const dir = b.clone().sub(a); const dist = dir.length(); dir.normalize();
    for (let t = 0.5; t < dist; t += 0.8) {
      const p = a.clone().addScaledVector(dir, t);
      const [cx, cy] = worldToCell(p);
      if (cx < 0 || cy < 0 || cx >= GRID || cy >= GRID || maze[cy][cx] === 1) return false;
    }
    return true;
  }

  // ============================== UI ==============================
  const $ = (id) => document.getElementById(id);
  let toastTimer = 0;
  function toast(msg) {
    const el = $('toast'); if (!el) return;
    el.textContent = msg; el.style.opacity = 1;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { el.style.opacity = 0; }, 2600);
  }
  function updateObjective() {
    $('objective').textContent = collected < BOTTLES_NEEDED
      ? `МИНДАЛЬНАЯ ВОДА: ${collected} / ${BOTTLES_NEEDED}`
      : 'ВЫХОД ОТКРЫТ — НАЙДИ ЗЕЛЁНУЮ ДВЕРЬ';
  }

  let startTime = 0;
  function startGame() {
    snd.init();
    buildWorld();
    const start = cellToWorld(1, 1);
    player.pos.set(start.x, EYE, start.z);
    player.yaw = Math.PI / 4; player.pitch = 0; player.stamina = 1;
    flashOn = false; flashlight.intensity = 0;
    gameState = 'play'; startTime = performance.now();
    $('menu').classList.add('hidden'); $('dead').classList.add('hidden'); $('win').classList.add('hidden');
    $('hud').classList.remove('hidden');
    updateObjective();
    renderer.domElement.requestPointerLock();
  }
  function endGame(won) {
    gameState = won ? 'win' : 'dead';
    document.exitPointerLock();
    $('hud').classList.add('hidden');
    const mins = ((performance.now() - startTime) / 60000).toFixed(1);
    if (won) {
      snd.door();
      $('win-text').innerHTML = `Дверь захлопнулась за спиной. Снова солнце, снова шум улицы.<br>Но гудение ламп ты теперь слышишь везде…<br><br>Время в Закулисье: <b>${mins} мин</b> · Собрано бутылок: <b>${collected}/${BOTTLES_NEEDED}</b>`;
      $('win').classList.remove('hidden');
    } else {
      snd.death();
      $('dead-text').innerHTML = `Последнее, что ты видел — два красных глаза в темноте коридора.<br><br>Продержался: <b>${mins} мин</b> · Собрано бутылок: <b>${collected}/${BOTTLES_NEEDED}</b>`;
      $('dead').classList.remove('hidden');
    }
  }

  // ============================== СУЩНОСТЬ (AI) ==============================
  function randomFreeCell() {
    while (true) {
      const x = 1 + (Math.random() * (GRID - 2) | 0), y = 1 + (Math.random() * (GRID - 2) | 0);
      if (maze[y][x] === 0) return cellToWorld(x, y);
    }
  }
  function updateEntity(dt) {
    const u = entity.userData;
    const toPlayer = player.pos.clone().setY(0).sub(entity.position.clone().setY(0));
    const dist = toPlayer.length();
    const sees = dist < 22 && lineOfSight(entity.position.clone().setY(1.5), player.pos);

    u.cooldown -= dt;
    if (sees && u.cooldown <= 0) u.state = 'chase';
    if (u.state === 'chase' && (!sees && dist > 14)) { u.state = 'wander'; u.target = null; u.cooldown = 5; }

    if (u.state === 'chase') {
      u.speed = panic ? 5.6 : 4.4;
      u.target = player.pos.clone();
    } else {
      u.speed = panic ? 2.6 : 1.6;
      if (!u.target || entity.position.distanceTo(u.target) < 1.5) { u.target = randomFreeCell(); u.path = []; }
    }
    u.repath -= dt;
    if (u.target && (u.repath <= 0 || !u.path.length)) {
      u.repath = 0.5;
      const [sx, sy] = worldToCell(entity.position);
      const [gx, gy] = worldToCell(u.target);
      u.path = findPath(sx, sy, gx, gy).map(([x, y]) => cellToWorld(x, y));
      if (u.state === 'chase') u.path.push(player.pos.clone().setY(0));
    }
    while (u.path.length && entity.position.distanceTo(u.path[0].clone().setY(0)) < 0.6) u.path.shift();
    const wp = u.path[0] || (u.state === 'chase' && dist < CELL ? u.target : null);
    if (wp) {
      const dir = wp.clone().setY(0).sub(entity.position.clone().setY(0));
      if (dir.lengthSq() > 0.01) {
        dir.normalize();
        const next = entity.position.clone().addScaledVector(dir, u.speed * dt);
        collide(next, 0.4);
        next.y = 0;
        entity.position.copy(next);
        entity.lookAt(entity.position.clone().add(dir));
      }
    }
    const danger = Math.max(0, 1 - dist / 18);
    $('danger').style.opacity = u.state === 'chase' ? Math.min(1, danger + 0.3) : danger * 0.5;
    snd.scare(u.state === 'chase' ? Math.min(1, danger + 0.2) : danger * 0.3);

    if (dist < 0.9) endGame(false);
  }

  // ============================== СОБЫТИЯ ==============================
  const onKeyDown = (e) => {
    keys[e.code] = true;
    if (e.code === 'KeyF' && gameState === 'play') {
      flashOn = !flashOn;
      flashlight.intensity = flashOn ? 60 : 0;
      snd.blip(flashOn ? 1200 : 700, 0.05, 'square', 0.1);
    }
  };
  const onKeyUp = (e) => { keys[e.code] = false; };
  const onMouseMove = (e) => {
    if (gameState !== 'play' || document.pointerLockElement !== renderer.domElement) return;
    player.yaw -= e.movementX * 0.0022;
    player.pitch = Math.max(-1.45, Math.min(1.45, player.pitch - e.movementY * 0.0022));
  };
  const onResize = () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  };
  const onCanvasClick = () => {
    if (gameState === 'play' && document.pointerLockElement !== renderer.domElement) {
      renderer.domElement.requestPointerLock();
    }
  };
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  document.addEventListener('mousemove', onMouseMove);
  window.addEventListener('resize', onResize);
  renderer.domElement.addEventListener('click', onCanvasClick);

  // ============================== ЦИКЛ ==============================
  let prev = performance.now(), stepAcc = 0, raf = 0;
  const tmpDir = new THREE.Vector3();

  function tick(now) {
    raf = requestAnimationFrame(tick);
    const dt = Math.min(0.05, (now - prev) / 1000); prev = now;
    const t = now / 1000;

    for (const L of lamps) {
      if (!L.flickers) continue;
      L.t += dt;
      const on = Math.sin(L.t * 13) + Math.sin(L.t * 31 + 2) > -0.8 || Math.random() > 0.02;
      L.panel.material = on ? lampMat : lampOffMat;
      if (L.light) L.light.intensity = on ? L.baseI : 0.5;
    }

    if (gameState === 'play') {
      const fwd = (keys.KeyW ? 1 : 0) - (keys.KeyS ? 1 : 0);
      const strafe = (keys.KeyD ? 1 : 0) - (keys.KeyA ? 1 : 0);
      const wantRun = keys.ShiftLeft || keys.ShiftRight;
      const moving = fwd !== 0 || strafe !== 0;
      const running = wantRun && moving && player.stamina > 0.02;
      const speed = running ? 7.2 : 3.6;
      player.stamina = Math.max(0, Math.min(1, player.stamina + (running ? -0.28 : 0.14) * dt));
      $('stamina').style.width = (player.stamina * 100) + '%';

      tmpDir.set(
        Math.sin(player.yaw) * -fwd + Math.cos(player.yaw) * strafe,
        0,
        Math.cos(player.yaw) * -fwd - Math.sin(player.yaw) * strafe
      );
      if (moving) {
        tmpDir.normalize();
        player.pos.addScaledVector(tmpDir, speed * dt);
        collide(player.pos);
        player.bob += dt * (running ? 13 : 8);
        stepAcc += dt * (running ? 2.4 : 1.5);
        if (stepAcc > 1) { stepAcc = 0; snd.footstep(); }
      }
      player.pos.y = EYE + Math.sin(player.bob) * 0.045 * (moving ? 1 : 0);

      camera.position.copy(player.pos);
      camera.rotation.set(0, 0, 0);
      camera.rotateY(player.yaw);
      camera.rotateX(player.pitch);

      for (const b of bottles) {
        if (b.taken) continue;
        b.mesh.rotation.y = t;
        b.mesh.position.y = 0.21 + Math.sin(t * 2 + b.mesh.position.x) * 0.06;
        const d = b.mesh.position.distanceTo(player.pos);
        if (d < 1.6 && keys.KeyE) {
          b.taken = true; b.mesh.visible = false; collected++;
          snd.pickup(); updateObjective();
          toast(collected < BOTTLES_NEEDED ? 'МИНДАЛЬНАЯ ВОДА… ЕЩЁ ХОЛОДНАЯ' : 'ЩЕЛЧОК ЗАМКА ГДЕ-ТО ВДАЛЕКЕ');
          if (collected >= BOTTLES_NEEDED) {
            exitDoor.userData.sign.material.color.set(0x33ff55);
            exitDoor.userData.glow.intensity = 6;
            snd.door();
            // ФАЗА ПАНИКИ
            panic = true;
            ambient.intensity = 0.18; hemi.intensity = 0.15;
            scene.fog.density = 0.085; scene.fog.color.set(0x100c03);
            for (const L of lamps) { L.flickers = Math.random() < 0.7; if (L.light) { L.baseI *= 0.45; L.light.intensity = L.baseI; } }
            entity.userData.cooldown = 0;
            toast('СВЕТ ГАСНЕТ. БЕГИ К ДВЕРИ.');
          }
        } else if (d < 1.6) {
          toast('НАЖМИ E — ПОДОБРАТЬ');
        }
      }

      exitDoor.userData.glow.intensity = (collected >= BOTTLES_NEEDED ? 5 : 1.5) + Math.sin(t * 4) * 0.8;
      const dDoor = exitDoor.position.distanceTo(player.pos);
      if (dDoor < 1.8) {
        if (collected >= BOTTLES_NEEDED) { if (keys.KeyE) endGame(true); else toast('НАЖМИ E — ОТКРЫТЬ ДВЕРЬ'); }
        else toast('ЗАПЕРТО. НУЖНА ВСЯ МИНДАЛЬНАЯ ВОДА');
      }

      updateEntity(dt);
    } else if (maze) {
      const p = cellToWorld(1, 1);
      camera.position.set(p.x, EYE, p.z);
      camera.rotation.set(0, t * 0.08, 0);
    }

    renderer.render(scene, camera);
  }

  buildWorld();
  raf = requestAnimationFrame(tick);

  return {
    start: startGame,
    dispose() {
      cancelAnimationFrame(raf);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      document.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('resize', onResize);
      renderer.domElement.removeEventListener('click', onCanvasClick);
      clearTimeout(toastTimer);
      snd.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode) renderer.domElement.parentNode.removeChild(renderer.domElement);
    },
  };
}
