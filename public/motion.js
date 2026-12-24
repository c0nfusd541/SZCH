const reduced = () => document.documentElement.classList.contains("still");
const hover = matchMedia("(hover:hover) and (pointer:fine)");
const ease = "cubic-bezier(.23,1,.32,1)";
export function move(el, frames, duration = 200, delay = 0) {
  if (!reduced())
    return el.animate(frames, {
      duration,
      delay,
      easing: ease,
      fill: "backwards",
    });
}
const one = (s) => document.querySelector(s),
  all = (s) => [...document.querySelectorAll(s)];
const word = "SpaceZ",
  brand = one("header .brand"),
  sound = one("#sound");

const hero = one(".hero");
const aurora = one(".aurora");
let lightFrame;
function centerLight() {
  cancelAnimationFrame(lightFrame);
  aurora.style.removeProperty("--light-offset");
}
hero.addEventListener("pointermove", (event) => {
  if (reduced() || !hover.matches || event.pointerType === "touch") return;
  cancelAnimationFrame(lightFrame);
  lightFrame = requestAnimationFrame(() => {
    const rect = hero.getBoundingClientRect();
    const x = (event.clientX - rect.left) / rect.width - 0.5;
    const y = (event.clientY - rect.top) / rect.height - 0.5;
    aurora.style.setProperty("--light-offset", `${x * 44}px ${y * 26}px`);
  });
});
hero.addEventListener("pointerleave", centerLight);
window.addEventListener("blur", centerLight);
hover.addEventListener("change", centerLight);

const boxes = [
  [693, 170, 177, 170],
  [869, 230, 168, 160],
  [1031, 301, 166, 160],
  [1180, 389, 171, 160],
  [1318, 488, 173, 162],
  [1448, 599, 181, 173],
];
// Bottom rim of each cap in source pixels, sampled at x = 20, 40, …, 120.
// Keep the split at the material boundary, never across the purple face.
const rims = [
  [119, 125, 131, 137, 144, 152],
  [109, 115, 121, 127, 135, 142],
  [112, 117, 121, 126, 131, 136],
  [110, 115, 120, 126, 131, 137],
  [111, 115, 120, 126, 133, 141],
  [117, 123, 128, 134, 140, 147],
];
const housings = [[33, 117], [32, 112], [32, 116], [34, 115], [34, 115], [35, 120]];
function splitKey(b, edge, [left, right], startX) {
  const cap = b.querySelector("img");
  const width = Number(cap.getAttribute("width"));
  const height = Number(cap.getAttribute("height"));
  const base = cap.cloneNode();
  cap.className = "keycap";
  base.className = "keybase";
  const point = (x, y) => `${100 * x / width}% ${100 * y / height}%`;
  const rim = edge.map((v, j) => point(startX + 20 * j, v));
  cap.style.clipPath = `polygon(0 0, 0 78%, ${rim.join(",")}, 84% 99%, 100% 99%, 100% 0)`;
  // Exclude the rim's antialiased pixels from the stationary housing on hover.
  const top = edge.map((v, j) => {
    const x = startX + 20 * j;
    const bounded = Math.min(right, Math.max(left, x));
    return point(bounded, v + 1.5 + (bounded - x) * 0.3);
  });
  base.style.clipPath = `polygon(${top.join(",")}, ${point(right, height)}, ${point(left, height)})`;
  b.style.setProperty("--housing-left", 100 * (left + 2) / width + "%");
  b.style.setProperty("--housing-right", 100 * (width - right + 2) / width + "%");
  b.append(base);
}

// Team illustrations have different rims, starting at x = 60 in the 304px artwork.
const teamKeys = [
  [[191, 197, 203, 209, 215, 221, 228, 234], [72, 188]],
  [[195, 200, 204, 209, 214, 219, 224, 229], [76, 193]],
  [[194, 199, 204, 209, 214, 219, 224, 229], [75, 189]],
  [[194, 199, 204, 209, 214, 219, 223, 228], [72, 187]],
];
export function setupTeamKey(button, icon, index) {
  splitKey(button.querySelector(".symbol"), ...teamKeys[icon], 60);
  const up = () => release(button);
  button.onpointerdown = (event) => {
    if (event.isPrimary && event.button === 0) push(button, index, true);
  };
  button.onpointerup = button.onpointercancel = button.onpointerleave = up;
  button.onkeydown = (event) => {
    if (!event.repeat && ["Enter", " "].includes(event.key)) push(button, index, true);
  };
  button.onkeyup = (event) => {
    if (["Enter", " "].includes(event.key)) up();
  };
  button.onblur = up;
}

const keys = boxes.map(([x, y, width, height], i) => {
  const b = document.createElement("button");
  b.className = "key";
  b.setAttribute("aria-label", "Клавиша " + word[i]);
  Object.assign(b.style, {
    left: x / 16.72 + "%",
    top: (y - 87) / 8.54 + "%",
    width: width / 16.72 + "%",
  });
  b.innerHTML = `<img draggable="false" width="${width}" height="${height}" src="/art/key${i}.webp" alt="">`;
  splitKey(b, rims[i], housings[i], 20);
  b.onpointerdown = (e) => {
    if (e.button !== 0 || !e.isPrimary) return;
    b.setPointerCapture(e.pointerId);
    manual(i, true);
  };
  b.onpointerup = b.onpointercancel = b.onlostpointercapture = () => release(b);
  b.onclick = (e) => {
    if (e.detail === 0) manual(i);
  };
  b.onpointermove = (e) => {
    if (!hover.matches) return;
    const rect = b.getBoundingClientRect();
    b.style.setProperty(
      "--turn",
      ((e.clientX - rect.left) / rect.width - 0.5) * 4 + "deg",
    );
  };
  b.onpointerleave = () => b.style.removeProperty("--turn");
  one("#keys").append(b);
  return b;
});
// Two downstrokes followed by their matching quiet returns, 100 ms per slot.
const pressMs = 100;
let audio, keyVolume, samples, loading;
let soundVersion = 0;
const playing = new Set();
sound.onclick = async () => {
  const version = ++soundVersion;
  const enabled = sound.ariaPressed !== "true";
  sound.ariaPressed = String(enabled);
  if (!enabled) {
    for (const source of playing) source.stop();
    return;
  }
  try {
    if (!audio) {
      audio = new AudioContext({ latencyHint: "interactive" });
      keyVolume = audio.createGain();
      keyVolume.gain.value = 0.5;
      keyVolume.connect(audio.destination);
    }
    const resumed = audio.resume();
    loading ??= fetch("/art/cream-yellow.wav").then(async (response) => {
      if (!response.ok) throw new Error("Missing keyboard sounds");
      return audio.decodeAudioData(await response.arrayBuffer());
    });
    const [, buffer] = await Promise.all([resumed, loading]);
    if (version !== soundVersion) return;
    samples = buffer;
    clickKey(0)?.();
  } catch {
    if (version !== soundVersion) return;
    loading = undefined;
    sound.ariaPressed = "false";
  }
};
function clickKey(i) {
  if (!samples || sound.ariaPressed !== "true") return;
  const now = audio.currentTime;
  const variant = i % 2;
  const rate = 0.93 + (i % 3) * 0.02 + Math.random() * 0.025;
  function play(slot, delay, speed) {
    const src = audio.createBufferSource();
    src.buffer = samples;
    src.playbackRate.value = speed;
    src.connect(keyVolume);
    playing.add(src);
    src.onended = () => playing.delete(src);
    src.start(now + delay, slot * 0.1, 0.1);
  }
  play(variant, 0, rate);
  return () => {
    if (sound.ariaPressed === "true")
      play(variant + 2, Math.max(pressMs / 1000, audio.currentTime - now), rate);
  };
}
const presses = new Map();
function release(b) {
  const press = presses.get(b);
  if (!press || press.released) return;
  press.released = true;
  press.returnSound?.();
  press.timer = setTimeout(() => {
    b.classList.remove("pressed");
    presses.delete(b);
  }, Math.max(0, press.end - performance.now()));
}
function push(b, i, hold = false) {
  clearTimeout(presses.get(b)?.timer);
  b.classList.add("pressed");
  presses.set(b, { end: performance.now() + pressMs, returnSound: clickKey(i) });
  if (!hold) release(b);
}
window.addEventListener("blur", () => {
  for (const button of presses.keys()) release(button);
});
function wave(flip = false) {
  keys.forEach((key, i) =>
    move(
      key,
      [
        { transform: "none" },
        { transform: "translateY(-12%) rotateY(" + (flip ? 180 : 0) + "deg)" },
        { transform: "rotateY(" + (flip ? 360 : 0) + "deg)" },
      ],
      flip ? 500 : 280,
      i * 60,
    ),
  );
}
let history = "",
  sequence = [];
function finish() {
  sequence.forEach(clearTimeout);
  sequence = [];
  brand.classList.remove("typing");
  brand.textContent = word;
}
function manual(i, hold = false) {
  if (sequence.length) finish();
  push(keys[i], i, hold);
  history = (history + word[i]).slice(-6);
  if (history === word) {
    history = "";
    setTimeout(() => wave(true), 160);
  }
}
function type() {
  finish();
  if (reduced()) return;
  brand.textContent = "";
  brand.classList.add("typing");
  [300, 450, 570, 710, 830, 1050].forEach((time, i) => {
    sequence.push(
      setTimeout(() => push(keys[i], i), time),
      setTimeout(() => (brand.textContent = word.slice(0, i + 1)), time + 80),
    );
  });
  sequence.push(setTimeout(finish, 1500));
}
if (!location.hash || location.hash === "#top") type();
brand.onclick = type;
one("#home").onclick = () => {
  const check = () => {
    if (scrollY < 8) {
      wave();
      removeEventListener("scroll", check);
    }
  };
  addEventListener("scroll", check);
  setTimeout(() => removeEventListener("scroll", check), 2200);
};
addEventListener("keydown", (e) => {
  if (
    e.repeat ||
    e.ctrlKey ||
    e.metaKey ||
    e.altKey ||
    e.target.closest("input,textarea,select,[contenteditable],dialog") ||
    one(".hero").getBoundingClientRect().bottom < 80
  )
    return;
  const i = word
    .toLowerCase()
    .indexOf(e.code?.replace("Key", "").toLowerCase());
  if (i >= 0 && e.code.startsWith("Key")) manual(i, true);
});
addEventListener("keyup", (e) => {
  if (!e.code.startsWith("Key")) return;
  const i = word.toLowerCase().indexOf(e.code.slice(3).toLowerCase());
  if (i >= 0) release(keys[i]);
});
const parts = all(".switch img"),
  steps = all("li"),
  process = one(".process"),
  mechanism = one(".switch"),
  header = one("header"),
  sections = all("#projects, #process, #team, #contact"),
  navLinks = all('nav a[href^="#"]');
let scheduled = false,
  last = -1,
  currentSection;
function scroll() {
  scheduled = false;
  const y = scrollY,
    stage = process.getBoundingClientRect(),
    h = mechanism.offsetHeight;
  const small = innerWidth <= 740;
  const active = sections.findLast(
    (section) => section.getBoundingClientRect().top < innerHeight * 0.45,
  )?.id;
  header.classList.toggle("scrolled", y > 25);
  if (currentSection !== active) {
    currentSection = active;
    navLinks.forEach((a) =>
      a.hash === "#" + active
        ? a.setAttribute("aria-current", "location")
        : a.removeAttribute("aria-current"),
    );
  }
  if (
    (stage.bottom < 0 || stage.top > innerHeight) &&
    last >= 0 &&
    last === (stage.bottom < 0 ? 1 : 0) &&
    !reduced()
  )
    return;
  if (reduced()) {
    parts.forEach((img) => {
      img.style.transform = "";
      img.style.opacity = "";
    });
    steps.forEach((s) => {
      s.classList.remove("future");
      s.style.removeProperty("--progress");
    });
    return;
  }
  const clamp = (v) => Math.min(1, Math.max(0, v));
  const progress = clamp(
    (innerHeight * 0.55 - stage.top) /
      (small ? stage.height * 0.33 : stage.height * 0.78),
  );
  const step = Math.min(3, Math.floor(progress * 4));
  steps.forEach((s, i) => {
    s.classList.toggle("future", i > step);
    s.style.setProperty("--progress", clamp(progress * 4 - i));
  });
  [0.31, 0.23, 0.115, 0].forEach((offset, i) => {
    const t = clamp(progress * 4 - (3 - i));
    parts[i].style.transform = "translateY(" + h * offset * t + "px)";
    if (i === 2) parts[i].style.opacity = 1 - 0.85 * clamp(progress * 4 - 2);
  });
  if (progress === 1 && last < 1 && last >= 0)
    move(
      mechanism,
      [
        { transform: "none" },
        { transform: "translateY(2%)" },
        { transform: "none" },
      ],
      250,
    );
  last = progress;
}
function schedule() {
  if (!scheduled) {
    scheduled = true;
    requestAnimationFrame(scroll);
  }
}
addEventListener("scroll", schedule, { passive: true });
addEventListener("resize", schedule);
addEventListener("accesschange", () => {
  if (reduced()) {
    centerLight();
    finish();
    document.getAnimations().forEach(animation => animation.cancel());
  }
  last = -1;
  schedule();
});
schedule();
const observer = new IntersectionObserver(
  (entries) =>
    entries.forEach(({ isIntersecting, target }) => {
      if (!isIntersecting) return;
      observer.unobserve(target);
      move(
        target.querySelector("h2"),
        [
          { opacity: 0, transform: "translateY(20px)" },
          { opacity: 1, transform: "none" },
        ],
        280,
      );
      target.querySelectorAll("article,.role").forEach((child, i) => {
        if (child.matches("article")) {
          move(
            child.querySelector(".cover"),
            [{ clipPath: "inset(100% 0 0)" }, { clipPath: "inset(0)" }],
            420,
            60 * i,
          );
          move(
            child.querySelector(".summary"),
            [{ opacity: 0 }, { opacity: 1 }],
            250,
            150 + i * 60,
          );
        } else
          move(
            child.querySelector(".symbol"),
            [
              { transform: "translateY(-6px)", opacity: 0 },
              { transform: "none", opacity: 1 },
            ],
            200,
            i * 40,
          );
      });
    }),
  { threshold: 0.09 },
);
all("#projects,#team").forEach((section) => observer.observe(section));
