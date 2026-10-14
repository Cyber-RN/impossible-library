const alligator = document.getElementById("alligator");
const bayouStatus = document.getElementById("bayou-status");
const bayouSettingsButton =
  document.getElementById("bayou-settings-button");
const dragonfly = document.getElementById("dragonfly");
const ashHotspot = document.getElementById("ash-hotspot");
const ashNotice = document.getElementById("ash-notice");
const bayouScene = document.getElementById("bayou-scene");
const lightning = document.querySelector(".lightning");
const rainLayer = document.querySelector(".rain");
const rainImpactLayer = document.querySelector(".rain-impacts");
let stormEndTimer = null;
let lightningTimer = null;
const fireflyLayer = document.querySelector(".firefly-layer");

function createRaindrops(count = 88) {
  for (let i = 0; i < count; i += 1) {
    const drop = document.createElement("span");

    drop.className = "raindrop";
    drop.style.left = `${Math.random() * 100}%`;
    drop.style.setProperty("--drop-length", `${18 + Math.random() * 34}px`);
    drop.style.setProperty("--drop-opacity", `${0.12 + Math.random() * 0.2}`);
    drop.style.setProperty("--drop-speed", `${0.75 + Math.random() * 0.85}s`);
    drop.style.setProperty("--drop-delay", `${Math.random() * -2}s`);

    rainLayer.appendChild(drop);
  }
}

createRaindrops();

function createRainImpacts(count = 48) {
  for (let i = 0; i < count; i += 1) {
    const impact = document.createElement("span");
    const depth = Math.pow(Math.random(), 1.6);

    impact.className = "rain-impact";
    impact.style.left = `${4 + Math.random() * 92}%`;
    impact.style.top = `${4 + depth * 92}%`;
    impact.style.setProperty(
      "--impact-width",
      `${1.05 + depth * 1.95}rem`
    );
    impact.style.setProperty(
      "--impact-opacity",
      `${0.26 + depth * 0.16}`
    );
    impact.style.setProperty(
      "--impact-speed",
      `${1.15 + Math.random() * 1.5}s`
    );
    impact.style.setProperty(
      "--impact-delay",
      `${Math.random() * -4}s`
    );

    rainImpactLayer.appendChild(impact);
  }
}

createRainImpacts();

function setBayouTime() {
  const currentHour = new Date().getHours();
  let timeOfDay;

  if (currentHour >= 5 && currentHour < 10) {
    timeOfDay = "morning";
  } else if (currentHour >= 10 && currentHour < 17) {
    timeOfDay = "midday";
  } else if (currentHour >= 17 && currentHour < 21) {
    timeOfDay = "dusk";
  } else {
    timeOfDay = "night";
  }

  bayouScene.dataset.time = timeOfDay;
}

setBayouTime();
const dragonflyStops = [
  { top: "31%", left: "64%" },
  { top: "22%", left: "78%" },
  { top: "43%", left: "55%" },
  { top: "18%", left: "46%" },
  { top: "36%", left: "73%" }
];

function createFireflies(count = 10) {
  for (let i = 0; i < count; i += 1) {
    const firefly = document.createElement("span");
    const clusterStart = Math.random() < 0.45 ? 34 : 66;

    firefly.className = "firefly";
    firefly.style.left =
      `${clusterStart + Math.random() * 22}%`;

    firefly.style.top =
      `${20 + Math.random() * 58}%`;

    firefly.style.setProperty(
      "--blink-duration",
      `${5 + Math.random() * 7}s`
    );

    firefly.style.setProperty(
      "--blink-delay",
      `${Math.random() * -12}s`
    );

    firefly.style.setProperty(
      "--drift-x",
      `${-8 + Math.random() * 16}px`
    );

    firefly.style.setProperty(
      "--drift-y",
      `${-6 + Math.random() * 12}px`
    );

    fireflyLayer.appendChild(firefly);
  }
}

createFireflies();
function flashLightning() {
  lightning.classList.remove("is-flashing");

  void lightning.offsetWidth;

  lightning.classList.add("is-flashing");
}
function stopStorm() {
  clearTimeout(lightningTimer);
  clearTimeout(stormEndTimer);

  lightningTimer = null;
  stormEndTimer = null;

  bayouScene.dataset.weather = "clear";
}

function scheduleNextLightning() {
  const delay = 5000 + Math.random() * 9000;

  lightningTimer = setTimeout(() => {
    flashLightning();
    scheduleNextLightning();
  }, delay);
}

function startStorm(durationMs = 30000) {
  stopStorm();

  bayouScene.dataset.weather = "rain";
  scheduleNextLightning();

  stormEndTimer = setTimeout(stopStorm, durationMs);
}

let currentDragonflyStop = 0;
function moveDragonfly() {
  const currentStop = dragonflyStops[currentDragonflyStop];

  currentDragonflyStop =
    (currentDragonflyStop + 1) % dragonflyStops.length;

  const nextStop = dragonflyStops[currentDragonflyStop];
  const deltaX = parseFloat(nextStop.left) - parseFloat(currentStop.left);
  const deltaY = parseFloat(nextStop.top) - parseFloat(currentStop.top);
  const travelAngle = Math.atan2(deltaY, deltaX) * (180 / Math.PI);

  dragonfly.style.setProperty(
    "--flight-angle",
    `${travelAngle + 145}deg`
  );

  dragonfly.style.top = nextStop.top;
  dragonfly.style.left = nextStop.left;
  dragonfly.classList.add("is-flying");

  setTimeout(() => {
    dragonfly.classList.remove("is-flying");
  }, 2600);
}

function scheduleDragonflyMove() {
  const pause = 6500 + Math.random() * 8500;

  setTimeout(() => {
    moveDragonfly();
    scheduleDragonflyMove();
  }, pause);
}

scheduleDragonflyMove();

dragonfly.addEventListener("click", () => {
  window.location.href = "index.html?companion=valravn&return=bayou";
});

ashHotspot.addEventListener("click", () => {
  ashNotice.textContent = "Patience ma petite fleur.";
  ashNotice.classList.add("is-visible");

  setTimeout(() => {
    ashNotice.classList.remove("is-visible");
  }, 3000);
});

alligator.addEventListener("click", () => {
  const walterAnswers = Math.random() < 0.65;

  if (walterAnswers) {
    window.location.href = "index.html?companion=lore&return=bayou";
    return;
  }

  alligator.classList.add("is-submerged");
  bayouStatus.classList.add("walter-status");
  bayouStatus.textContent = "Va te faire foutre";
  bayouStatus.classList.add("is-visible");

  setTimeout(() => {
    alligator.classList.remove("is-submerged");
    bayouStatus.classList.remove("is-visible");
    bayouStatus.classList.remove("walter-status");
  }, 3000);
});
bayouSettingsButton.addEventListener("click", () => {
  window.location.href = "index.html?panel=settings&return=bayou";
});
