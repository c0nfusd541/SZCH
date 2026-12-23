import { projects, members, social, example } from "./content.js";
import { fields, forms, limits, problem } from "./validation.js";
import { move } from "./motion.js";
const $ = (s) => document.querySelector(s),
  dialog = $("dialog"),
  detail = $("#detail"),
  nav = $("nav"),
  menu = $("#menu");
function toggle(open) {
  nav.classList.toggle("open", open);
  menu.ariaExpanded = String(open);
  menu.textContent = open ? "Закрыть" : "Меню";
}
menu.onclick = () => toggle(!nav.classList.contains("open"));
document.addEventListener("click", (e) => {
  if (e.target !== menu && nav.classList.contains("open")) toggle(false);
});
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && nav.classList.contains("open")) {
    toggle(false);
    menu.focus();
  }
});
let source;
function show(title, content, preview = "", trigger) {
  dialog.getAnimations().forEach((a) => a.cancel());
  source = trigger;
  detail.innerHTML =
    preview +
    '<div class="copy"><h2 id="dialogTitle">' +
    title +
    "</h2>" +
    content +
    "</div>";
  if (!dialog.open) dialog.showModal();
  dialog.scrollTop = 0;
  const from = trigger?.getBoundingClientRect();
  const box = dialog.getBoundingClientRect();
  if (from) {
    const target = detail.querySelector(".demo").getBoundingClientRect();
    const transform =
      "translate(" +
      (from.left -
        box.left -
        ((target.left - box.left) * from.width) / target.width) +
      "px," +
      (from.top - target.top) +
      "px) scale(" +
      from.width / target.width +
      ")";
    dialog.style.transformOrigin = "top left";
    dialog.dataset.return = transform;
    move(
      dialog,
      [
        {
          transform,
          clipPath:
            "inset(0 0 " + Math.max(0, box.height - target.height) + "px)",
        },
        { transform: "none", clipPath: "inset(0)" },
      ],
      370,
    );
    return;
  }
  dialog.style.transformOrigin = "center";
  move(
    dialog,
    [
      { opacity: 0, transform: "scale(.97)" },
      { opacity: 1, transform: "none" },
    ],
    200,
  );
}
async function close() {
  if (dialog.dataset.closing) return;
  dialog.dataset.closing = "yes";
  const anim = move(
    dialog,
    [
      { transform: "none", opacity: 1 },
      { transform: source ? dialog.dataset.return : "scale(.97)", opacity: 0 },
    ],
    180,
  );
  await anim?.finished.catch(() => {});
  dialog.close();
  delete dialog.dataset.closing;
}
$(".close").onclick = close;
dialog.oncancel = (e) => {
  e.preventDefault();
  close();
};
dialog.onclick = (e) => {
  if (e.target === dialog) close();
};
function external(a, url) {
  if (url) {
    a.href = url;
    a.target = "_blank";
    a.rel = "noopener noreferrer";
  } else {
    a.tabIndex = 0;
    a.setAttribute("role", "button");
    a.onkeydown = (e) => {
      if (["Enter", " "].includes(e.key)) {
        e.preventDefault();
        a.click();
      }
    };
    a.onclick = () => {
      show(
        a.textContent,
        '<p>Ссылка пока не опубликована. Связаться с командой можно через форму.</p><a href="#contact" class="btn">К заявкам</a>',
      );
      detail.querySelector("a").onclick = () => dialog.close();
    };
  }
}
document
  .querySelectorAll("[data-social]")
  .forEach((a) => external(a, social[a.dataset.social]));
$("#samples").hidden = !example;
const route =
  '<path pathLength="1" d="M215 352 C235 326 221 321 249 310 S275 310 295 300 S349 309 357 287 S385 284 369 255 C363 242 378 230 400 230 S447 245 445 215 S512 205 533 181" fill="none" stroke="#4b267b" stroke-width="7" stroke-linecap="round"/>';
const chair =
  '<path d="M254 175 C253 101 275 109 311 112 C379 118 345 180 394 178 C435 176 449 175 444 207 C439 249 433 249 397 254 L308 259 C250 262 270 211 254 175Z"/>';
function visual(p) {
  return (
    '<div class="demo"><img src="/art/' +
    p.image +
    '.webp" alt="' +
    p.title +
    '">' +
    (p.image === "route"
      ? '<svg viewBox="0 0 754 495">' +
        route +
        '<circle r="15" cx="215" cy="352" fill="white" stroke="#633396" stroke-width="7"/></svg>'
      : p.image === "chair"
        ? '<svg viewBox="0 0 755 495" fill="transparent">' + chair + "</svg>"
        : "") +
    "</div>"
  );
}
function demo(p, trigger) {
  if (p.url) {
    window.open(p.url, "_blank", "noopener");
    return;
  }
  show(
    p.title,
    "<p>" +
      p.demo +
      '</p><div class="choice">' +
      p.options.map((x) => "<button>" + x + "</button>").join("") +
      "</div>",
    visual(p),
    trigger,
  );
  const buttons = detail.querySelectorAll(".choice button");
  buttons.forEach(
    (button, i) =>
      (button.onclick = () => {
        buttons.forEach((b) => (b.ariaPressed = String(b === button)));
        if (p.image === "route") {
          const circle = detail.querySelector("circle"),
            path = detail.querySelector("path");
          const pt = path.getPointAtLength((path.getTotalLength() * i) / 2);
          circle.setAttribute("cx", pt.x);
          circle.setAttribute("cy", pt.y);
          move(circle, [{ opacity: 0.2 }, { opacity: 1 }]);
        } else
          detail.querySelector("svg").style.fill = [
            "transparent",
            "#8b45c5a8",
            "#9f624db5",
          ][i];
      }),
  );
  buttons[0].click();
}
projects.forEach((p) => {
  const article = document.createElement("article");
  article.innerHTML =
    '<button class="cover" aria-label="О кейсе ' +
    p.title +
    '">' +
    visual(p) +
    '</button><div class="summary"><h3>' +
    p.title +
    "</h3><p>Задача — " +
    p.task[0].toLowerCase() +
    p.task.slice(1) +
    "</p><p>Решение — " +
    p.solution[0].toLowerCase() +
    p.solution.slice(1) +
    "</p><p>" +
    p.stack +
    '</p><div class="actions"><button class="link">О кейсе</button><button class="link">Демо</button></div></div>';
  const [cover, more, tryIt] = article.querySelectorAll("button");
  cover.onclick = more.onclick = () => {
    show(
      p.title,
      "<p>" +
        p.description +
        "</p><p>" +
        p.stack +
        '</p><button class="btn">Демо</button>',
      visual(p),
      cover,
    );
    detail.querySelector(".btn").onclick = () => demo(p, cover);
  };
  tryIt.onclick = () => demo(p, cover);
  $("#portfolio").append(article);
});
const symbols = [
  '<path d="M175 54 Q191 19 215 41 T239 30"/>',
  '<path d="M147 73 L114 92 L135 120"/><path d="M181 82 L202 112 L169 129"/>',
  '<ellipse cx="160" cy="79" rx="34" ry="13" transform="rotate(14 160 79)"/><path d="M121 95 Q142 123 185 115"/><path d="M115 117 Q133 142 179 137"/>',
  '<path d="M117 96 L137 120 L199 87"/>',
];
members.forEach((m, i) => {
  const item = document.createElement("div");
  item.className = "member";
  item.dataset.icon = m.icon;
  item.innerHTML = `
    <button class="role" aria-controls="bio${i}" aria-expanded="false">
      <span class="symbol" aria-hidden="true">
        <img src="/art/role${m.icon}.webp" alt="" width="304" height="312">
        <svg viewBox="0 0 304 312">${symbols[m.icon]}</svg>
      </span>
      ${m.name}
    </button>
    <p lang="en">${m.role}</p>
    <div hidden class="bio" id="bio${i}">
      <p>${m.bio}</p>
      ${m.url ? '<a class="link">' + m.contact + "</a>" : '<a class="link" href="#contact">Связаться с командой</a>'}
    </div>`;
  if (m.url) external(item.querySelector("a"), m.url);
  const b = item.querySelector("button"),
    bio = item.lastElementChild;
  b.onpointerenter = (e) => {
    if (e.pointerType === "mouse")
      move(
        b.querySelector("img"),
        [
          { transform: "translateY(-5px)" },
          { transform: "translateY(2%)" },
          { transform: "translateY(-5px)" },
        ],
        250,
      );
  };
  b.onclick = () => {
    bio.hidden = !bio.hidden;
    b.ariaExpanded = String(!bio.hidden);
    if (!bio.hidden)
      move(bio, [
        { opacity: 0, transform: "translateY(-6px)" },
        { opacity: 1, transform: "none" },
      ]);
  };
  $("#members").append(item);
});
for (const [type, keys] of Object.entries(forms)) {
  const form = $("#" + type);
  const start = form.innerHTML;
  function build() {
    form.className = "";
    form.innerHTML =
      start +
      keys
        .map((k) => {
          const id = type + k,
            attr =
              ' id="' +
              id +
              '" name="' +
              k +
              '" maxlength="' +
              limits[k] +
              '" required aria-describedby="' +
              id +
              'Error"';
          return (
            '<label class="field">' +
            (["task", "motivation"].includes(k)
              ? "<textarea " + attr + ' rows="3"></textarea>'
              : "<input " +
                attr +
                ' autocomplete="' +
                (k === "name" ? "name" : "off") +
                '">') +
            "<span>" +
            fields[k] +
            '</span><small id="' +
            id +
            'Error"></small></label>'
          );
        })
        .join("") +
      (type === "project"
        ? '<img class="enter" src="/art/enter.webp" alt="">'
        : "") +
      '<button class="btn">Отправить заявку</button><div class="status" role="status"></div>';
    const inputs = keys.map((k) => form.elements[k]);
    function update(all = false) {
      let first;
      for (const input of inputs) {
        const err = problem(input.name, input.value);
        input.parentElement.classList.toggle("filled", !!input.value);
        if (err) first ??= input;
        if (all || input.dataset.touched) {
          input.setAttribute("aria-invalid", String(!!err));
          input.parentElement.lastElementChild.textContent = err;
        }
      }
      form.classList.toggle("ready", !first);
      return first;
    }
    inputs.forEach((input) => {
      input.oninput = () => update();
      input.onblur = () => {
        input.dataset.touched = "1";
        update();
      };
    });
    update();
    form.onsubmit = async (e) => {
      e.preventDefault();
      const btn = form.querySelector("button"),
        status = form.querySelector(".status");
      if (btn.disabled) return;
      inputs.forEach((input) => (input.dataset.touched = "1"));
      const bad = update(true);
      if (bad) {
        bad.focus();
        return;
      }
      const body = JSON.stringify({
        type,
        ...Object.fromEntries(new FormData(form)),
      });
      btn.disabled = true;
      form.classList.add("busy");
      inputs.forEach((input) => (input.readOnly = true));
      status.textContent = "";
      try {
        const res = await fetch("/api/apply", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body,
          signal: AbortSignal.timeout(16000),
        });
        const result = await res.json();
        if (!res.ok || !result.ok) {
          status.textContent = result.error || "Не удалось отправить заявку.";
          return;
        }
        if (form.querySelector(".enter")) {
          const flip = move(
            form.querySelector(".enter"),
            [{ transform: "rotateY(0)" }, { transform: "rotateY(-90deg)" }],
            160,
          );
          await flip?.finished.catch(() => {});
        }
        form.innerHTML =
          start +
          '<div class="success" tabindex="-1" role="status"><img alt="" src="/art/role3.webp"><h3>Заявка отправлена!</h3><p>Спасибо за интерес к SpaceZ. Мы свяжемся с вами.</p><button type="button" class="link">Новая заявка</button></div>';
        form.querySelector(".success").focus({ preventScroll: true });
        move(
          form.querySelector("img"),
          [{ transform: "rotateY(90deg)" }, { transform: "none" }],
          250,
        );
        form.querySelector("button").onclick = () => {
          build();
          form.elements.name.focus();
        };
      } catch {
        status.textContent =
          "Не удалось подтвердить доставку. Проверьте соединение и повторите.";
      } finally {
        btn.disabled = false;
        form.classList.remove("busy");
        inputs.forEach((input) => (input.readOnly = false));
      }
    };
  }
  build();
}
