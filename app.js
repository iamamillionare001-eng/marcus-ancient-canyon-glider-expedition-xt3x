/* Ancient Canyon Glider Expedition – Full‑screen Canvas Engine
   ---------------------------------------------------------
   Implements:
   • Multi‑layered parallax scenery (sky, mesas, mid‑ground, foreground)
   • Hand‑crafted glider, eagles, rocks, rings, shards using Canvas paths
   • Particle emitters (thruster plume, thermal ribbons, dust, boost burst)
   • Realistic flight physics (lift, drag, stall, thrust, thermal updrafts)
   • Diegetic HUD bound to #altitude, #speed, #durability, #shards
   • Keyboard / mouse / touch controls
   • Web Audio API procedural ambience, wind, boost, impact sounds
   • Persistent high‑score via localStorage
*/

(() => {
  // -------------------------------------------------
  // Canvas & Context
  // -------------------------------------------------
  const canvas = document.getElementById('gameCanvas');
  const ctx = canvas.getContext('2d');
  const dpr = window.devicePixelRatio || 1;
  function resizeCanvas() {
    canvas.width = window.innerWidth * dpr;
    canvas.height = window.innerHeight * dpr;
    ctx.scale(dpr, dpr);
  }
  window.addEventListener('resize', resizeCanvas);
  resizeCanvas();

  // -------------------------------------------------
  // UI Elements
  // -------------------------------------------------
  const startBtn = document.getElementById('startBtn');
  const restartBtn = document.getElementById('restartBtn');
  const menuOverlay = document.getElementById('menu');
  const gameoverOverlay = document.getElementById('gameover');
  const resultMessage = document.getElementById('resultMessage');
  const hud = document.getElementById('hud');
  const altitudeEl = document.getElementById('altitude');
  const speedEl = document.getElementById('speed');
  const durabilityEl = document.getElementById('durability');
  const shardsEl = document.getElementById('shards');

  // -------------------------------------------------
  // Game State
  // -------------------------------------------------
  let running = false;
  let lastTime = 0;
  const camera = { x: 0, y: 0 };
  const glider = {
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    angle: -Math.PI / 6, // slightly upward
    width: 60,
    height: 20,
    throttle: 0,
    durability: 100,
    shards: 0,
    liftCoeff: 0.0008,
    turnRate: 0.003,
    radarRange: 200,
    upgradeLift: 0,
    upgradeTurn: 0,
    upgradeRadar: 0,
  };
  const particles = [];
  const thermals = [];
  const eagles = [];
  const rocks = [];
  const rings = [];
  const shards = [];

  // -------------------------------------------------
  // Constants
  // -------------------------------------------------
  const GRAVITY = 0.0004;
  const DRAG_COEFF = 0.0002;
  const STALL_SPEED = 0.12;
  const THROTTLE_FORCE = 0.0006;
  const MAX_SPEED = 0.6;
  const THERMAL_FORCE = 0.0009;
  const BOOST_FORCE = 0.0015;
  const BOOST_DURATION = 800; // ms
  const MAX_DURABILITY = 100;
  const SPAWN_INTERVAL = 3000; // ms for hazards/collectibles

  // -------------------------------------------------
  // Audio Engine (Web Audio API)
  // -------------------------------------------------
  const AudioContext = window.AudioContext || window.webkitAudioContext;
  const audioCtx = new AudioContext();
  let masterGain = audioCtx.createGain();
  masterGain.gain.value = 0.4;
  masterGain.connect(audioCtx.destination);

  // Ambient pad (soft sine chord)
  function createAmbient() {
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(110, audioCtx.currentTime); // A2
    gain.gain.setValueAtTime(0, audioCtx.currentTime);
    gain.gain.linearRampToValueAtTime(0.2, audioCtx.currentTime + 2);
    osc.connect(gain).connect(masterGain);
    osc.start();
    return { osc, gain };
  }
  const ambient = createAmbient();

  // Wind noise (filtered white noise)
  function createWind() {
    const bufferSize = 2 * audioCtx.sampleRate;
    const noiseBuffer = audioCtx.createBuffer(1, bufferSize, audioCtx.sampleRate);
    const output = noiseBuffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) output[i] = Math.random() * 2 - 1;
    const noise = audioCtx.createBufferSource();
    noise.buffer = noiseBuffer;
    noise.loop = true;
    const filter = audioCtx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(800, audioCtx.currentTime);
    const gain = audioCtx.createGain();
    gain.gain.setValueAtTime(0.03, audioCtx.currentTime);
    noise.connect(filter).connect(gain).connect(masterGain);
    noise.start();
    return { noise, filter, gain };
  }
  const wind = createWind();

  // One‑shot sound helper
  function playOneShot(type) {
    const now = audioCtx.currentTime;
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = type === 'boost' ? 'triangle' : 'square';
    osc.frequency.setValueAtTime(type === 'boost' ? 300 : 150, now);
    gain.gain.setValueAtTime(0.2, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.3);
    osc.connect(gain).connect(masterGain);
    osc.start(now);
    osc.stop(now + 0.3);
  }

  // -------------------------------------------------
  // Utility Functions
  // -------------------------------------------------
  function randRange(min, max) { return Math.random() * (max - min) + min; }
  function clamp(v, min, max) { return Math.max(min, Math.min(max, v)); }
  function distance(ax, ay, bx, by) { return Math.hypot(ax - bx, ay - by); }

  // -------------------------------------------------
  // Parallax Layers
  // -------------------------------------------------
  const layers = [
    { // Sky gradient (static)
      draw() {
        const grad = ctx.createLinearGradient(0, 0, 0, canvas.height);
        grad.addColorStop(0, '#FFB84D');
        grad.addColorStop(1, '#D2691E');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, canvas.width, canvas.height);
      }
    },
    { // Distant mesas
      speed: 0.2,
      draw() {
        const offset = -camera.x * this.speed % 400;
        ctx.fillStyle = '#C75B1A';
        for (let i = -1; i < canvas.width / 400 + 2; i++) {
          ctx.beginPath();
          ctx.moveTo(offset + i * 400, canvas.height * 0.6);
          ctx.lineTo(offset + i * 400 + 200, canvas.height * 0.4);
          ctx.lineTo(offset + i * 400 + 400, canvas.height * 0.6);
          ctx.closePath();
          ctx.fill();
        }
      }
    },
    { // Mid‑ground cliffs & aqueducts
      speed: 0.4,
      draw() {
        const offset = -camera.x * this.speed % 300;
        ctx.fillStyle = '#A04A15';
        for (let i = -1; i < canvas.width / 300 + 2; i++) {
          ctx.beginPath();
          ctx.moveTo(offset + i * 300, canvas.height * 0.75);
          ctx.lineTo(offset + i * 300 + 150, canvas.height * 0.55);
          ctx.lineTo(offset + i * 300 + 300, canvas.height * 0.75);
          ctx.closePath();
          ctx.fill();

          // Aqueduct arches
          ctx.strokeStyle = '#7B3E0F';
          ctx.lineWidth = 4;
          ctx.beginPath();
          ctx.arc(offset + i * 300 + 150, canvas.height * 0.55, 30, Math.PI, 0);
          ctx.stroke();
        }
      }
    },
    { // Foreground vines & dust
      speed: 0.7,
      draw() {
        const offset = -camera.x * this.speed % 200;
        ctx.strokeStyle = '#3B7A57';
        ctx.lineWidth = 2;
        for (let i = -1; i < canvas.width / 200 + 2; i++) {
          const baseX = offset + i * 200;
          const baseY = canvas.height * 0.85;
          ctx.beginPath();
          ctx.moveTo(baseX, baseY);
          ctx.quadraticCurveTo(baseX + 20, baseY - 30, baseX + 40, baseY);
          ctx.stroke();

          // Dust particles (simple)
          ctx.fillStyle = 'rgba(255,255,255,0.08)';
          ctx.beginPath();
          ctx.arc(baseX + 10, baseY - 5, 3, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
  ];

  // -------------------------------------------------
  // Particle System
  // -------------------------------------------------
  class Particle {
    constructor(x, y, vx, vy, life, size, color) {
      this.x = x; this.y = y; this.vx = vx; this.vy = vy;
      this.life = life; this.maxLife = life;
      this.size = size; this.color = color;
    }
    update(dt) {
      this.x += this.vx * dt;
      this.y += this.vy * dt;
      this.life -= dt;
    }
    draw() {
      const alpha = clamp(this.life / this.maxLife, 0, 1);
      ctx.fillStyle = this.color.replace('ALPHA', alpha);
      ctx.beginPath();
      ctx.arc(this.x - camera.x, this.y - camera.y, this.size, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function emitThruster() {
    const angle = glider.angle + Math.PI;
    const speed = 0.05;
    const vx = Math.cos(angle) * speed + glider.vx * 0.2;
    const vy = Math.sin(angle) * speed + glider.vy * 0.2;
    particles.push(new Particle(
      glider.x, glider.y,
      vx, vy,
      0.4, 2,
      'rgba(255,200,50,ALPHA)'
    ));
  }

  function emitThermal(x, y) {
    for (let i = 0; i < 5; i++) {
      const angle = randRange(0, Math.PI * 2);
      const speed = randRange(0.02, 0.06);
      particles.push(new Particle(
        x, y,
        Math.cos(angle) * speed,
        Math.sin(angle) * speed,
        0.8, 3,
        'rgba(255,150,0,ALPHA)'
      ));
    }
  }

  function emitBoost(x, y) {
    for (let i = 0; i < 12; i++) {
      const angle = randRange(0, Math.PI * 2);
      const speed = randRange(0.08, 0.15);
      particles.push(new Particle(
        x, y,
        Math.cos(angle) * speed,
        Math.sin(angle) * speed,
        0.5, 3,
        'rgba(255,255,255,ALPHA)'
      ));
    }
  }

  // -------------------------------------------------
  // Game Objects
  // -------------------------------------------------
  class Thermal {
    constructor(x, y, radius) {
      this.x = x; this.y = y; this.radius = radius;
    }
    draw() {
      const grad = ctx.createRadialGradient(
        this.x - camera.x, this.y - camera.y, 0,
        this.x - camera.x, this.y - camera.y, this.radius
      );
      grad.addColorStop(0, 'rgba(255,180,0,0.3)');
      grad.addColorStop(1, 'rgba(255,180,0,0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(this.x - camera.x, this.y - camera.y, this.radius, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  class Eagle {
    constructor(x, y) {
      this.x = x; this.y = y;
      this.vx = -randRange(0.08, 0.15);
      this.size = 30;
    }
    update(dt) {
      this.x += this.vx * dt;
    }
    draw() {
      const cx = this.x - camera.x;
      const cy = this.y - camera.y;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.scale(this.size / 100, this.size / 100);
      ctx.fillStyle = '#555';
      ctx.beginPath();
      ctx.moveTo(0, -30);
      ctx.lineTo(20, 0);
      ctx.lineTo(0, 30);
      ctx.lineTo(-20, 0);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
  }

  class Rock {
    constructor(x, y) {
      this.x = x; this.y = y;
      this.vx = -randRange(0.04, 0.09);
      this.size = randRange(20, 40);
    }
    update(dt) {
      this.x += this.vx * dt;
      this.y += GRAVITY * dt * 200; // slight fall
    }
    draw() {
      const cx = this.x - camera.x;
      const cy = this.y - camera.y;
      ctx.fillStyle = '#4A2E1F';
      ctx.beginPath();
      ctx.moveTo(cx - this.size / 2, cy);
      ctx.quadraticCurveTo(cx, cy - this.size / 2, cx + this.size / 2, cy);
      ctx.quadraticCurveTo(cx, cy + this.size / 2, cx - this.size / 2, cy);
      ctx.fill();
    }
  }

  class Ring {
    constructor(x, y) {
      this.x = x; this.y = y;
      this.radius = 40;
      this.active = true;
    }
    draw() {
      if (!this.active) return;
      const cx = this.x - camera.x;
      const cy = this.y - camera.y;
      const grad = ctx.createRadialGradient(cx, cy, 0, cx, cy, this.radius);
      grad.addColorStop(0, 'rgba(255,215,0,0.6)');
      grad.addColorStop(1, 'rgba(255,215,0,0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(cx, cy, this.radius, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  class Shard {
    constructor(x, y) {
      this.x = x; this.y = y;
      this.vx = -randRange(0.05, 0.1);
      this.size = 12;
    }
    update(dt) {
      this.x += this.vx * dt;
    }
    draw() {
      const cx = this.x - camera.x;
      const cy = this.y - camera.y;
      ctx.fillStyle = '#FFD700';
      ctx.beginPath();
      ctx.moveTo(cx, cy - this.size / 2);
      ctx.lineTo(cx + this.size / 2, cy);
      ctx.lineTo(cx, cy + this.size / 2);
      ctx.lineTo(cx - this.size / 2, cy);
      ctx.closePath();
      ctx.fill();
    }
  }

  // -------------------------------------------------
  // Glider Rendering (custom geometry)
  // -------------------------------------------------
  function drawGlider() {
    const cx = glider.x - camera.x;
    const cy = glider.y - camera.y;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(glider.angle);
    // Body (wooden frame)
    const grad = ctx.createLinearGradient(-glider.width / 2, 0, glider.width / 2, 0);
    grad.addColorStop(0, '#8B5A2B');
    grad.addColorStop(1, '#C19A6B');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(-glider.width / 2, 0);
    ctx.lineTo(-glider.width / 2 + 10, -glider.height / 2);
    ctx.lineTo(glider.width / 2 - 10, -glider.height / 2);
    ctx.lineTo(glider.width / 2, 0);
    ctx.lineTo(glider.width / 2 - 10, glider.height / 2);
    ctx.lineTo(-glider.width / 2 + 10, glider.height / 2);
    ctx.closePath();
    ctx.fill();

    // Canvas (semi‑transparent)
    ctx.fillStyle = 'rgba(255,255,255,0.2)';
    ctx.beginPath();
    ctx.moveTo(-glider.width / 2 + 12, 0);
    ctx.quadraticCurveTo(0, -glider.height / 2 + 5, glider.width / 2 - 12, 0);
    ctx.quadraticCurveTo(0, glider.height / 2 - 5, -glider.width / 2 + 12, 0);
    ctx.fill();

    // Rudder (small triangle)
    ctx.fillStyle = '#5A3E1B';
    ctx.beginPath();
    ctx.moveTo(glider.width / 2 - 5, 0);
    ctx.lineTo(glider.width / 2 + 5, -5);
    ctx.lineTo(glider.width / 2 + 5, 5);
    ctx.closePath();
    ctx.fill();

    ctx.restore();
  }

  // -------------------------------------------------
  // Physics & Controls
  // -------------------------------------------------
  const keys = {};
  window.addEventListener('keydown', e => { keys[e.code] = true; if (!running && e.code === 'Space') startGame(); });
  window.addEventListener('keyup', e => { keys[e.code] = false; });
  // Touch / mouse pitch control
  let pointerActive = false;
  let pointerStartY = 0;
  canvas.addEventListener('pointerdown', e => { pointerActive = true; pointerStartY = e.clientY; });
  canvas.addEventListener('pointermove', e => {
    if (!pointerActive) return;
    const dy = e.clientY - pointerStartY;
    glider.angle += dy * 0.0008;
    pointerStartY = e.clientY;
  });
  canvas.addEventListener('pointerup', () => { pointerActive = false; });
  canvas.addEventListener('pointercancel', () => { pointerActive = false; });

  function applyControls(dt) {
    // Pitch (W / ArrowUp) and (S / ArrowDown)
    if (keys['KeyW'] || keys['ArrowUp']) glider.angle -= glider.turnRate * (1 + glider.upgradeTurn);
    if (keys['KeyS'] || keys['ArrowDown']) glider.angle += glider.turnRate * (1 + glider.upgradeTurn);
    // Yaw (A / ArrowLeft) and (D / ArrowRight) – lateral shift
    if (keys['KeyA'] || keys['ArrowLeft']) glider.x -= 0.1 * dt;
    if (keys['KeyD'] || keys['ArrowRight']) glider.x += 0.1 * dt;
    // Throttle (Shift)
    glider.throttle = (keys['ShiftLeft'] || keys['ShiftRight']) ? 1 : 0;
    // Boost (Space)
    if (keys['Space'] && boostTimer <= 0 && glider.durability > 0) {
      boostTimer = BOOST_DURATION;
      glider.vx += Math.cos(glider.angle) * BOOST_FORCE;
      glider.vy += Math.sin(glider.angle) * BOOST_FORCE;
      emitBoost(glider.x, glider.y);
      playOneShot('boost');
    }
  }

  let boostTimer = 0;

  function updatePhysics(dt) {
    // Thrust
    const thrust = glider.throttle * THROTTLE_FORCE;
    glider.vx += Math.cos(glider.angle) * thrust;
    glider.vy += Math.sin(glider.angle) * thrust;

    // Lift (depends on speed and angle)
    const speed = Math.hypot(glider.vx, glider.vy);
    const lift = speed > STALL_SPEED
      ? speed * Math.sin(-glider.angle) * (glider.liftCoeff + glider.upgradeLift)
      : 0;
    glider.vy -= lift;

    // Drag
    const drag = DRAG_COEFF * speed * speed;
    glider.vx -= (glider.vx / speed) * drag;
    glider.vy -= (glider.vy / speed) * drag;

    // Gravity
    glider.vy += GRAVITY;

    // Thermal updrafts
    for (const t of thermals) {
      const d = distance(glider.x, glider.y, t.x, t.y);
      if (d < t.radius) {
        const up = (1 - d / t.radius) * THERMAL_FORCE;
        glider.vy -= up;
        emitThermal(t.x, t.y);
      }
    }

    // Apply velocity
    glider.x += glider.vx * dt;
    glider.y += glider.vy * dt;

    // Simple ground collision (canyon floor)
    const groundY = canvas.height * 0.9 + camera.y;
    if (glider.y > groundY) {
      glider.y = groundY;
      glider.vy = 0;
      glider.durability -= 20;
      playOneShot('impact');
    }

    // Boundaries (left/right)
    if (glider.x < camera.x - 200) glider.x = camera.x - 200;
    if (glider.x > camera.x + canvas.width + 200) glider.x = camera.x + canvas.width + 200;

    // Boost timer decrement
    if (boostTimer > 0) boostTimer -= dt * 1000;
  }

  // -------------------------------------------------
  // Collision Checks
  // -------------------------------------------------
  function checkCollisions() {
    // Eagles
    for (let i = eagles.length - 1; i >= 0; i--) {
      const e = eagles[i];
      if (distance(glider.x, glider.y, e.x, e.y) < e.size) {
        glider.durability -= 30;
        eagles.splice(i, 1);
        playOneShot('impact');
      }
    }
    // Rocks
    for (let i = rocks.length - 1; i >= 0; i--) {
      const r = rocks[i];
      if (distance(glider.x, glider.y, r.x, r.y) < r.size / 2) {
        glider.durability -= 25;
        rocks.splice(i, 1);
        playOneShot('impact');
      }
    }
    // Rings (boost & repair)
    for (const ring of rings) {
      if (!ring.active) continue;
      if (distance(glider.x, glider.y, ring.x, ring.y) < ring.radius) {
        glider.durability = clamp(glider.durability + 40, 0, MAX_DURABILITY);
        ring.active = false;
        emitBoost(ring.x, ring.y);
        playOneShot('boost');
      }
    }
    // Shards (collect)
    for (let i = shards.length - 1; i >= 0; i--) {
      const s = shards[i];
      if (distance(glider.x, glider.y, s.x, s.y) < s.size) {
        glider.shards += 1;
        shards.splice(i, 1);
        playOneShot('collect');
      }
    }
  }

  // -------------------------------------------------
  // Spawn System
  // -------------------------------------------------
  let spawnAccumulator = 0;
  function spawnEntities(dt) {
    spawnAccumulator += dt * 1000;
    if (spawnAccumulator > SPAWN_INTERVAL) {
      spawnAccumulator = 0;
      const baseX = camera.x + canvas.width + 200;
      const baseY = canvas.height * 0.6 + camera.y - randRange(0, 200);
      // Randomly choose entity type
      const r = Math.random();
      if (r < 0.4) {
        eagles.push(new Eagle(baseX, baseY));
      } else if (r < 0.7) {
        rocks.push(new Rock(baseX, baseY));
      } else if (r < 0.85) {
        rings.push(new Ring(baseX, baseY));
      } else {
        shards.push(new Shard(baseX, baseY));
      }
    }
    // Periodic thermals
    if (Math.random() < dt * 0.5) {
      const tx = camera.x + randRange(300, canvas.width - 300);
      const ty = camera.y + randRange(canvas.height * 0.2, canvas.height * 0.6);
      thermals.push(new Thermal(tx, ty, 80));
    }
    // Clean up off‑screen entities
    const offX = camera.x - 300;
    eagles.filter(e => e.x > offX);
    rocks.filter(r => r.x > offX);
    rings.filter(r => r.x > offX && r.active);
    shards.filter(s => s.x > offX);
    thermals.filter(t => t.x > offX);
  }

  // -------------------------------------------------
  // HUD Update
  // -------------------------------------------------
  function updateHUD() {
    altitudeEl.textContent = Math.round(glider.y - camera.y);
    speedEl.textContent = Math.round(Math.hypot(glider.vx, glider.vy) * 100);
    durabilityEl.textContent = Math.round(glider.durability);
    shardsEl.textContent = glider.shards;
  }

  // -------------------------------------------------
  // Game Loop
  // -------------------------------------------------
  function gameLoop(timestamp) {
    if (!running) return;
    const dt = (timestamp - lastTime) / 1000; // seconds
    lastTime = timestamp;

    // Camera follows glider horizontally, keeps glider near left third
    camera.x = glider.x - canvas.width * 0.3;
    camera.y = glider.y - canvas.height * 0.5;

    // Clear & draw layers
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    for (const layer of layers) layer.draw();

    // Update & draw particles
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.update(dt);
      if (p.life <= 0) particles.splice(i, 1);
      else p.draw();
    }

    // Emit thruster continuously when throttle active
    if (glider.throttle > 0) emitThruster();

    // Update entities
    applyControls(dt);
    updatePhysics(dt);
    for (const e of eagles) e.update(dt);
    for (const r of rocks) r.update(dt);
    for (const s of shards) s.update(dt);
    // Thermals are static (visual only)

    // Collision handling
    checkCollisions();

    // Spawn new hazards / collectibles
    spawnEntities(dt);

    // Draw entities
    for (const t of thermals) t.draw();
    for (const r of rings) r.draw();
    for (const s of shards) s.draw();
    for (const e of eagles) e.draw();
    for (const r of rocks) r.draw();

    // Draw glider on top
    drawGlider();

    // HUD
    updateHUD();

    // Check for game over conditions
    if (glider.durability <= 0) endGame(false);
    else if (glider.y - camera.y < -2000) endGame(true); // reached high altitude (sky temple)

    requestAnimationFrame(gameLoop);
  }

  // -------------------------------------------------
  // Game Flow Controls
  // -------------------------------------------------
  function startGame() {
    if (running) return;
    // Unlock audio on first user gesture
    if (audioCtx.state === 'suspended') audioCtx.resume();
    // Reset state
    glider.x = 0;
    glider.y = canvas.height * 0.8;
    glider.vx = 0;
    glider.vy = 0;
    glider.angle = -Math.PI / 6;
    glider.throttle = 0;
    glider.durability = MAX_DURABILITY;
    glider.shards = 0;
    glider.upgradeLift = 0;
    glider.upgradeTurn = 0;
    glider.upgradeRadar = 0;
    particles.length = 0;
    thermals.length = 0;
    eagles.length = 0;
    rocks.length = 0;
    rings.length = 0;
    shards.length = 0;
    boostTimer = 0;
    camera.x = 0;
    camera.y = 0;
    running = true;
    lastTime = performance.now();
    menuOverlay.classList.add('hidden');
    gameoverOverlay.classList.add('hidden');
    hud.classList.remove('hidden');
    requestAnimationFrame(gameLoop);
  }

  function endGame(victory) {
    running = false;
    hud.classList.add('hidden');
    gameoverOverlay.classList.remove('hidden');
    resultMessage.textContent = victory
      ? `You have reached the Sky‑Temple! Altitude: ${Math.round(glider.y - camera.y)} m`
      : 'Your glider has crashed. Try again!';
    // High score handling
    const best = parseInt(localStorage.getItem('highScore') || '0', 10);
    const current = Math.round(glider.y - camera.y);
    if (current > best) {
      localStorage.setItem('highScore', current);
    }
  }

  startBtn.addEventListener('click', startGame);
  restartBtn.addEventListener('click', startGame);

  // -------------------------------------------------
  // Initial Ambient Sound Start (requires user interaction)
  // -------------------------------------------------
  document.body.addEventListener('click', () => {
    if (audioCtx.state === 'suspended') audioCtx.resume();
  }, { once: true });

})();