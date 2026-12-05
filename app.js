document.addEventListener("DOMContentLoaded", () => {
  const container = document.getElementById("canvas-container") || document.getElementById("scene") || document.body;
  let canvas = document.querySelector("canvas");
  if (!canvas) {
    canvas = document.createElement("canvas");
    canvas.id = "gameCanvas";
    container.appendChild(canvas);
  }

  const ctx = canvas.getContext("2d");
  function resize() {
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
  }
  window.addEventListener("resize", resize);
  resize();

  const startBtn = document.getElementById("startBtn") || document.getElementById("action-btn") || document.querySelector("button");
  const restartBtn = document.getElementById("restartBtn");
  const hudEl = document.getElementById("hud");
  const menuEl = document.getElementById("menu");
  const gameoverEl = document.getElementById("gameover");
  const scoreEl = document.getElementById("score");
  const healthEl = document.getElementById("health");
  const bestEl = document.getElementById("best");
  const finalScoreEl = document.getElementById("finalScore");
  const finalBestEl = document.getElementById("finalBest");

  let audioCtx = null;
  function initAudio() {
    if (!audioCtx) {
      const AudioContextClass = window.AudioContext || window.webkitAudioContext;
      if (AudioContextClass) audioCtx = new AudioContextClass();
    }
  }

  function playTone(freq, duration, type = "sine", endFreq = null) {
    if (!audioCtx) return;
    try {
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, audioCtx.currentTime);
      if (endFreq) osc.frequency.exponentialRampToValueAtTime(endFreq, audioCtx.currentTime + duration);
      gain.gain.setValueAtTime(0.12, audioCtx.currentTime);
      gain.gain.linearRampToValueAtTime(0.001, audioCtx.currentTime + duration);
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start();
      osc.stop(audioCtx.currentTime + duration);
    } catch {}
  }

  let state = "menu";
  let score = 0;
  let bestScore = 0;
  let health = 100;
  let time = 0;
  let screenShake = 0;

  const player = {
    x: window.innerWidth / 2,
    y: window.innerHeight - 100,
    targetX: window.innerWidth / 2,
    targetY: window.innerHeight - 100,
    size: 26,
    speed: 7,
    sonarRadius: 0,
    sonarActive: false
  };

  const obstacles = [];
  const particles = [];
  const ambient = [];

  for (let i = 0; i < 45; i++) {
    ambient.push({
      x: Math.random() * window.innerWidth,
      y: Math.random() * window.innerHeight,
      r: Math.random() * 2.5 + 1,
      speed: Math.random() * 0.8 + 0.3,
      alpha: Math.random() * 0.6 + 0.2
    });
  }

  function triggerSonar() {
    initAudio();
    player.sonarRadius = 10;
    player.sonarActive = true;
    playTone(600, 0.2, "triangle", 300);
  }

  function start() {
    initAudio();
    state = "playing";
    score = 0;
    health = 100;
    obstacles.length = 0;
    particles.length = 0;
    player.x = canvas.width / 2;
    player.y = canvas.height - 120;
    player.targetX = player.x;
    player.targetY = player.y;

    if (menuEl) {
      menuEl.classList.add("hidden");
      menuEl.style.display = "none";
      menuEl.style.pointerEvents = "none";
    }
    if (gameoverEl) {
      gameoverEl.classList.add("hidden");
      gameoverEl.style.display = "none";
      gameoverEl.style.pointerEvents = "none";
    }
    if (hudEl) {
      hudEl.classList.remove("hidden");
      hudEl.style.display = "block";
    }
    playTone(440, 0.15, "sine", 880);
  }

  function gameOver() {
    state = "gameover";
    if (score > bestScore) bestScore = score;
    if (hudEl) {
      hudEl.classList.add("hidden");
      hudEl.style.display = "none";
    }
    if (gameoverEl) {
      gameoverEl.classList.remove("hidden");
      gameoverEl.style.display = "flex";
      gameoverEl.style.pointerEvents = "auto";
    }
    if (finalScoreEl) finalScoreEl.textContent = Math.floor(score);
    if (finalBestEl) finalBestEl.textContent = Math.floor(bestScore);
    playTone(220, 0.4, "sawtooth", 80);
  }

  if (startBtn) startBtn.addEventListener("click", start);
  if (restartBtn) restartBtn.addEventListener("click", start);

  window.addEventListener("keydown", (e) => {
    initAudio();
    if (e.key === "ArrowLeft" || e.key === "a" || e.key === "A") player.targetX = Math.max(40, player.targetX - 35);
    if (e.key === "ArrowRight" || e.key === "d" || e.key === "D") player.targetX = Math.min(canvas.width - 40, player.targetX + 35);
    if (e.key === "ArrowUp" || e.key === "w" || e.key === "W") player.targetY = Math.max(80, player.targetY - 35);
    if (e.key === "ArrowDown" || e.key === "s" || e.key === "S") player.targetY = Math.min(canvas.height - 50, player.targetY + 35);
    if (e.key === " ") {
      triggerSonar();
      e.preventDefault();
    }
  });

  window.addEventListener("mousemove", (e) => {
    if (state === "playing") {
      player.targetX = e.clientX;
      player.targetY = Math.max(80, Math.min(canvas.height - 40, e.clientY));
    }
  });

  window.addEventListener("touchstart", (e) => {
    initAudio();
    if (state === "playing" && e.touches[0]) {
      player.targetX = e.touches[0].clientX;
      player.targetY = Math.max(80, Math.min(canvas.height - 40, e.touches[0].clientY));
      triggerSonar();
    }
  }, { passive: true });

  window.addEventListener("touchmove", (e) => {
    if (state === "playing" && e.touches[0]) {
      player.targetX = e.touches[0].clientX;
      player.targetY = Math.max(80, Math.min(canvas.height - 40, e.touches[0].clientY));
    }
  }, { passive: true });

  function spawnObstacle() {
    const size = Math.random() * 18 + 22;
    obstacles.push({
      x: Math.random() * (canvas.width - 80) + 40,
      y: -40,
      size,
      speed: 2.5 + Math.random() * 3.5,
      type: Math.random() < 0.5 ? "creature" : "hazard",
      pulse: 0,
      tentacles: [0, 0.4, 0.8, 1.2, 1.6]
    });
  }

  function loop() {
    requestAnimationFrame(loop);
    time += 0.03;

    ctx.save();
    if (screenShake > 0) {
      ctx.translate((Math.random() - 0.5) * screenShake, (Math.random() - 0.5) * screenShake);
      screenShake = Math.max(0, screenShake - 1);
    }

    
    ctx.fillStyle = "#0b0f19";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    

    for (let a of ambient) {
      a.y -= a.speed;
      if (a.y < -10) {
        a.y = canvas.height + 10;
        a.x = Math.random() * canvas.width;
      }
      ctx.fillStyle = "#818cf8";
      ctx.globalAlpha = a.alpha;
      ctx.beginPath();
      ctx.arc(a.x + Math.sin(time + a.y * 0.02) * 8, a.y, a.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1.0;
    }

    if (state === "playing") {
      score += 0.25;
      if (scoreEl) scoreEl.textContent = Math.floor(score);
      if (healthEl) healthEl.textContent = health + "%";

      player.x += (player.targetX - player.x) * 0.15;
      player.y += (player.targetY - player.y) * 0.15;

      if (Math.random() < 0.25) {
        particles.push({
          x: player.x + (Math.random() - 0.5) * 12,
          y: player.y + 18,
          vx: (Math.random() - 0.5) * 1.5,
          vy: 1.5 + Math.random() * 2,
          r: Math.random() * 3 + 2,
          life: 25
        });
      }

      if (player.sonarActive) {
        player.sonarRadius += 9;
        ctx.strokeStyle = "#818cf8";
        ctx.lineWidth = 2.5;
        ctx.shadowColor = "#818cf8";
        ctx.shadowBlur = 12;
        ctx.beginPath();
        ctx.arc(player.x, player.y, player.sonarRadius, 0, Math.PI * 2);
        ctx.stroke();
        ctx.shadowBlur = 0;
        if (player.sonarRadius > canvas.width * 0.8) {
          player.sonarActive = false;
        }
      }

      if (Math.random() < 0.035) spawnObstacle();

      

      ctx.save();
      ctx.translate(player.x, player.y);

      
      ctx.fillStyle = "#38bdf8";
      ctx.shadowColor = "#38bdf8";
      ctx.shadowBlur = 14;
      ctx.beginPath();
      ctx.moveTo(0, -24);
      ctx.lineTo(20, 18);
      ctx.lineTo(0, 12);
      ctx.lineTo(-20, 18);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      ctx.arc(0, -2, 5, 0, Math.PI * 2);
      ctx.fill();
      

      ctx.restore();

      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.x += p.vx;
        p.y += p.vy;
        p.life--;
        ctx.fillStyle = "#818cf8";
        ctx.globalAlpha = p.life / 25;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1.0;
        if (p.life <= 0) particles.splice(i, 1);
      }

      for (let i = obstacles.length - 1; i >= 0; i--) {
        const obs = obstacles[i];
        obs.y += obs.speed;
        obs.pulse += 0.05;

        ctx.save();
        ctx.translate(obs.x, obs.y);
        ctx.fillStyle = "#f43f5e";
        ctx.shadowColor = "#f43f5e";
        ctx.shadowBlur = 12;

        
        ctx.beginPath();
        ctx.arc(0, 0, obs.size * 0.7, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = "#ffffff";
        ctx.lineWidth = 2;
        ctx.stroke();
        

        ctx.restore();

        const dist = Math.hypot(player.x - obs.x, player.y - obs.y);
        if (dist < player.size + obs.size * 0.6) {
          health -= 35;
          screenShake = 14;
          playTone(160, 0.2, "sawtooth");
          obstacles.splice(i, 1);
          if (health <= 0) {
            health = 0;
            gameOver();
          }
          continue;
        }

        if (obs.y > canvas.height + 40) {
          obstacles.splice(i, 1);
        }
      }
    }

    ctx.restore();
  }

  loop();
  console.log("M.A.R.C.U.S. Engine Online: " + title);
});