const reduce = matchMedia("(prefers-reduced-motion: reduce)");
const hover = matchMedia("(hover:hover) and (pointer:fine)");
const ease = "cubic-bezier(.23,1,.32,1)";
export function move(el, frames, duration = 200, delay = 0) {
  if (!reduce.matches)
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
const boxes = [
  [693, 170, 177],
  [869, 230, 168],
  [1031, 301, 166],
  [1180, 389, 171],
  [1318, 488, 173],
  [1448, 599, 181],
];
// Cap edge y coordinates in percent. The stem stays planted during the press.
const edges = [
  [59, 87],
  [61, 89],
  [65, 88],
  [65, 88],
  [66, 89],
  [67, 91],
];
const keys = boxes.map(([x, y, width], i) => {
  const b = document.createElement("button");
  b.className = "key";
  b.setAttribute("aria-label", "Клавиша " + word[i]);
  Object.assign(b.style, {
    left: x / 16.72 + "%",
    top: (y - 87) / 8.54 + "%",
    width: width / 16.72 + "%",
  });
  b.innerHTML = '<img draggable="false" src="/art/key' + i + '.webp" alt="">';
  const stem = b.firstChild.cloneNode();
  stem.className = "stem";
  b.append(stem);
  b.style.setProperty("--l", edges[i][0] + "%");
  b.style.setProperty("--r", edges[i][1] + "%");
  b.onclick = () => manual(i);
  b.onpointermove = (e) => {
    if (!hover.matches) return;
    const rect = b.getBoundingClientRect();
    b.style.setProperty(
      "--turn",
      ((e.clientX - rect.left) / rect.width - 0.5) * 9 + "deg",
    );
  };
  b.onpointerleave = () => b.style.removeProperty("--turn");
  one("#keys").append(b);
  return b;
});
let audio;
sound.onclick = () => {
  const on = sound.ariaPressed !== "true";
  sound.ariaPressed = String(on);
  if (on) {
    audio ??= new AudioContext();
    audio.resume();
    tick(0);
  }
};
function tick(i) {
  if (!audio || sound.ariaPressed !== "true") return;
  const buffer = audio.createBuffer(
    1,
    Math.floor(audio.sampleRate * 0.048),
    audio.sampleRate,
  );
  const d = buffer.getChannelData(0);
  for (let j = 0; j < d.length; j++) {
    const t = j / audio.sampleRate;
    d[j] =
      (0.24 * Math.sin((3950 + 130 * i) * t) + 0.11 * (Math.random() - 0.5)) *
      Math.exp(-115 * t);
  }
  const src = audio.createBufferSource();
  src.buffer = buffer;
  src.connect(audio.destination);
  src.start();
}
const timers = new WeakMap();
function push(b, i) {
  b.firstChild.getAnimations().forEach((a) => a.cancel());
  clearTimeout(timers.get(b));
  b.classList.add("pressed");
  tick(i);
  timers.set(
    b,
    setTimeout(() => {
      b.classList.remove("pressed");
      b.firstChild.getAnimations().forEach((a) => a.cancel());
      move(
        b.firstChild,
        [
          { transform: "translateY(6%)" },
          { transform: "translateY(-2%)", offset: 0.6 },
          { transform: "none" },
        ],
        250,
      );
    }, 100),
  );
}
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
function manual(i) {
  if (sequence.length) finish();
  push(keys[i], i);
  history = (history + word[i]).slice(-6);
  if (history === word) {
    history = "";
    setTimeout(() => wave(true), 160);
  }
}
function type() {
  finish();
  if (reduce.matches) return;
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
if (scrollY === 0 && (!location.hash || location.hash === "#top")) type();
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
  if (i >= 0 && e.code.startsWith("Key")) manual(i);
});
const parts = all(".switch img"),
  steps = all("li"),
  process = one(".process");
let scheduled = false,
  last = -1;
function scroll() {
  scheduled = false;
  const y = scrollY,
    stage = process.getBoundingClientRect();
  const small = innerWidth <= 740;
  const active = ["projects", "process", "team", "contact"]
    .filter(
      (id) => one("#" + id).getBoundingClientRect().top < innerHeight * 0.45,
    )
    .pop();
  one("header").classList.toggle("scrolled", y > 25);
  all('nav a[href^="#"]').forEach((a) =>
    a.hash === "#" + active
      ? a.setAttribute("aria-current", "location")
      : a.removeAttribute("aria-current"),
  );
  if (
    (stage.bottom < 0 || stage.top > innerHeight) &&
    last >= 0 &&
    last === (stage.bottom < 0 ? 1 : 0) &&
    !reduce.matches
  )
    return;
  if (reduce.matches) {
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
  const h = one(".switch").offsetHeight;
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
      one(".switch"),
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
reduce.onchange = () => {
  finish();
  schedule();
};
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
            child.querySelector("img"),
            [
              { transform: "translateY(-15%)", opacity: 0 },
              { transform: "translateY(2%)", opacity: 1, offset: 0.7 },
              { transform: "none" },
            ],
            360,
            i * 65,
          );
      });
    }),
  { threshold: 0.09 },
);
all("#projects,#team").forEach((section) => observer.observe(section));
