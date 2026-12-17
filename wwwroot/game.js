(() => {
  //Настройки
  const MAX_MISTAKES = 3;
  const FOOD_SIZE = 72;          
  const USAGI_WIDTH = 108;       
  const SPAWN_INTERVAL_MS = 650; 
  const FALL_SPEED_MIN = 2.2;
  const FALL_SPEED_MAX = 4.2;

  const GOOD_FOODS = [
    { name: "pizza",     src: "images/pizza.png" },
    { name: "pudding",   src: "images/pudding.png" },
    { name: "spaghetti", src: "images/spaghetti.png" },
    { name: "roll",      src: "images/roll.png" },
    { name: "cookie",    src: "images/cookie.png" },
  ];

  const BAD_FOODS = [
    { name: "tomato",   src: "images/tomato.png" },
    { name: "cucumber", src: "images/cucumber.png" },
    { name: "onion",    src: "images/onion.png" },
    { name: "lettuce",  src: "images/lettuce.png" },
  ];

  //DOM
  const gameArea  = document.getElementById("gameArea");
  const usagi     = document.getElementById("usagi");
  const overlay   = document.getElementById("overlay");
  const startBtn  = document.getElementById("startBtn");
  const scoreEl   = document.getElementById("score");
  const veggiesEl = document.getElementById("veggies");

  //Состояние
  let running = false;
  let score = 0;
  let mistakes = 0;
  let usagiX = 0;
  let items = [];
  let spawnTimer = null;
  let rafId = null;
  let lastTime = 0;

  //Управление
  const keys = { left: false, right: false };

  document.addEventListener("keydown", (e) => {
    if (e.key === "ArrowLeft"  || e.key === "a" || e.key === "A") keys.left = true;
    if (e.key === "ArrowRight" || e.key === "d" || e.key === "D") keys.right = true;
  });
  document.addEventListener("keyup", (e) => {
    if (e.key === "ArrowLeft"  || e.key === "a" || e.key === "A") keys.left = false;
    if (e.key === "ArrowRight" || e.key === "d" || e.key === "D") keys.right = false;
  });

  function moveUsagiToClientX(clientX) {
    if (!running) return;
    const rect = gameArea.getBoundingClientRect();
    setUsagiX(clientX - rect.left);
  }
  gameArea.addEventListener("mousemove", (e) => moveUsagiToClientX(e.clientX));
  gameArea.addEventListener("touchmove", (e) => {
    if (e.touches[0]) moveUsagiToClientX(e.touches[0].clientX);
  }, { passive: true });

  function setUsagiX(x) {
    const half = USAGI_WIDTH / 2;
    usagiX = Math.max(half, Math.min(gameArea.clientWidth - half, x));
    usagi.style.left = `${usagiX}px`;
  }

  //Игровой цикл 
  function startGame() {
    running = true;
    score = 0;
    mistakes = 0;
    items.forEach((it) => it.el.remove());
    items = [];
    scoreEl.textContent = "0";
    veggiesEl.textContent = "0";
    overlay.classList.add("hidden");

    usagiX = gameArea.clientWidth / 2;
    setUsagiX(usagiX);

    if (spawnTimer) clearInterval(spawnTimer);
    spawnTimer = setInterval(spawnItem, SPAWN_INTERVAL_MS);

    lastTime = performance.now();
    cancelAnimationFrame(rafId);
    rafId = requestAnimationFrame(loop);
  }

  function stopGame(reason) {
    running = false;
    clearInterval(spawnTimer);
    spawnTimer = null;
    cancelAnimationFrame(rafId);

    overlay.classList.remove("hidden");
    overlay.innerHTML = `
      <h1>${reason === "win" ? "Игра окончена!" : "Усаги объелся овощей! 🥦"}</h1>
      <p>Ваш счёт: <b>${score}</b></p>
      <button id="startBtn" class="btn">Играть снова</button>
    `;
    document.getElementById("startBtn").addEventListener("click", startGame);
  }

  function spawnItem() {
    if (!running) return;

    const isBad = Math.random() < 0.35;
    const pool = isBad ? BAD_FOODS : GOOD_FOODS;
    const data = pool[Math.floor(Math.random() * pool.length)];

    const el = document.createElement("img");
    el.src = data.src;
    el.alt = data.name;
    el.className = "food " + (isBad ? "bad" : "good");
    el.style.width = `${FOOD_SIZE}px`;
    el.style.height = `${FOOD_SIZE}px`;

    const maxX = gameArea.clientWidth - FOOD_SIZE;
    const x = Math.random() * maxX;
    const y = -FOOD_SIZE;
    el.style.left = `${x}px`;
    el.style.top = `${y}px`;

    gameArea.appendChild(el);

    items.push({
      el,
      x,
      y,
      isBad,
      speed: FALL_SPEED_MIN + Math.random() * (FALL_SPEED_MAX - FALL_SPEED_MIN),
    });
  }

  function loop(now) {
    if (!running) return;
    const dt = Math.min(32, now - lastTime) / 16.67;
    lastTime = now;

    const moveSpeed = 9 * dt;
    if (keys.left)  setUsagiX(usagiX - moveSpeed);
    if (keys.right) setUsagiX(usagiX + moveSpeed);

    const usagiRect = {
      left:   usagiX - USAGI_WIDTH / 2 + 12,
      right:  usagiX + USAGI_WIDTH / 2 - 12,
      top:    gameArea.clientHeight - USAGI_WIDTH - 6,
      bottom: gameArea.clientHeight,
    };

    for (let i = items.length - 1; i >= 0; i--) {
      const it = items[i];
      it.y += it.speed * dt;
      it.el.style.top = `${it.y}px`;

      const itemRect = {
        left: it.x,
        right: it.x + FOOD_SIZE,
        top: it.y,
        bottom: it.y + FOOD_SIZE,
      };

      const hit =
        itemRect.right  > usagiRect.left &&
        itemRect.left   < usagiRect.right &&
        itemRect.bottom > usagiRect.top &&
        itemRect.top    < usagiRect.bottom;

      if (hit) {
        handleCatch(it);
        it.el.remove();
        items.splice(i, 1);
        continue;
      }

      if (it.y > gameArea.clientHeight) {
        it.el.remove();
        items.splice(i, 1);
      }
    }

    rafId = requestAnimationFrame(loop);
  }

  function handleCatch(item) {
    if (item.isBad) {
      mistakes++;
      veggiesEl.textContent = mistakes;
      showPopup("−1 овощ", item.x, item.y, "bad");
      if (mistakes >= MAX_MISTAKES) stopGame("lose");
    } else {
      score++;
      scoreEl.textContent = score;
      showPopup("+1", item.x, item.y, "good");
    }
  }

  function showPopup(text, x, y, kind) {
    const p = document.createElement("div");
    p.className = `popup ${kind}`;
    p.textContent = text;
    p.style.left = `${x}px`;
    p.style.top  = `${y}px`;
    gameArea.appendChild(p);
    setTimeout(() => p.remove(), 600);
  }

  //Старт
  startBtn.addEventListener("click", startGame);

  window.addEventListener("resize", () => {
    if (!running) setUsagiX(gameArea.clientWidth / 2);
  });
  setUsagiX(gameArea.clientWidth / 2);
})();