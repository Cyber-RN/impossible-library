const alligator = document.getElementById("alligator");
const bayouStatus = document.getElementById("bayou-status");
const bayouSettingsButton =
  document.getElementById("bayou-settings-button");
const dragonfly = document.getElementById("dragonfly");
const bayouScene = document.getElementById("bayou-scene");
const lightning = document.querySelector(".lightning");
let stormEndTimer = null;
let lightningTimer = null;
const fireflyLayer = document.querySelector(".firefly-layer");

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
  { top: "18%", left: "39%" },
  { top: "36%", left: "25%" }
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
  currentDragonflyStop =
    (currentDragonflyStop + 1) % dragonflyStops.length;

  const nextStop = dragonflyStops[currentDragonflyStop];

  dragonfly.style.top = nextStop.top;
  dragonfly.style.left = nextStop.left;
}

setInterval(moveDragonfly, 7000);

dragonfly.addEventListener("click", () => {
  window.location.href = "index.html?companion=valravn&return=bayou";
});
alligator.addEventListener("click", () => {
  const walterAnswers = Math.random() < 0.65;

  if (walterAnswers) {
    window.location.href = "index.html?companion=lore&return=bayou";
    return;
  }

  alligator.classList.add("is-submerged");
  bayouStatus.textContent = "Nope";
  bayouStatus.classList.add("is-visible");

  setTimeout(() => {
    alligator.classList.remove("is-submerged");
    bayouStatus.classList.remove("is-visible");
  }, 3000);
});
bayouSettingsButton.addEventListener("click", () => {
  window.location.href = "index.html?panel=settings&return=bayou";
});