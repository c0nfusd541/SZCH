import { projects, members, social } from "./content.js";
import { fields, forms, limits, problem } from "./validation.js";
import { move, setupTeamKey } from "./motion.js";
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
document.addEventListener("focusin", (e) => {
  if (nav.classList.contains("open") && e.target !== menu && !nav.contains(e.target))
    toggle(false);
});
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
function show(title, content, preview = "", trigger, populate) {
  dialog.getAnimations().forEach((a) => a.cancel());
  source = trigger;
  detail.innerHTML =
    preview +
    '<div class="copy"><h2 id="dialogTitle"></h2>' +
    content +
    "</div>";
  $("#dialogTitle").textContent = title;
  populate?.(detail);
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
  if (url && /^https?:\/\//i.test(url)) {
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
function visual(p, full = false) {
  const src = "/art/screen-" + p.image;
  const dimensions = `width="${p.width}" height="${p.height}"`;
  if (full) return `<div class="demo"><img src="${src}.webp" ${dimensions} alt=""></div>`;
  const loading = p === projects[0] ? 'fetchpriority="high"' : 'loading="lazy"';
  const phone = p.mobile
    ? `<span class="device phone"><img width="546" height="1137" alt="" loading="lazy"
        srcset="${src}-mobile-160.webp 160w, ${src}-mobile-320.webp 320w, ${src}-mobile.webp 546w"
        sizes="(max-width: 740px) 18vw, min(9vw, 170px)" src="${src}-mobile-160.webp"></span>`
    : "";
  return `<span class="mockup ${p.image}">
    <span class="device display"><img alt="" ${dimensions} ${loading}
      srcset="${src}-384.webp 384w, ${src}-640.webp 640w, ${src}-960.webp 960w, ${src}.webp ${p.width}w"
      sizes="(max-width: 740px) 74vw, min(37vw, 710px)" src="${src}-640.webp"></span>
    ${phone}
  </span>`;
}
function projectLinks(p, container) {
  if (p.url) {
    const site = document.createElement("a");
    site.className = "link";
    site.textContent = "Сайт проекта";
    external(site, p.url);
    container.append(site);
  }
  if (p.repo) {
    const repo = document.createElement("a");
    repo.className = "link";
    repo.textContent = "GitHub";
    repo.setAttribute("aria-label", p.title + " на GitHub");
    external(repo, p.repo);
    container.append(repo);
  }
}
projects.forEach((p) => {
  const article = document.createElement("article");
  article.innerHTML = `
    <button class="cover">${visual(p)}</button>
    <div class="summary">
      <h3></h3>
      <p></p>
      <div class="actions"><button class="link">О кейсе</button></div>
    </div>`;
  const [cover, more] = article.querySelectorAll("button");
  article.querySelector("h3").textContent = p.title;
  article.querySelector("p").textContent = p.summary;
  for (const button of [cover, more]) button.setAttribute("aria-label", "О кейсе " + p.title);
  projectLinks(p, article.querySelector(".actions"));
  cover.onclick = more.onclick = () => {
    show(
      p.title,
      `<p><strong>Задача.</strong> </p>
       <p><strong>Решение.</strong> </p>
       <p class="stack"><strong>Стек.</strong> </p>
       <div class="actions"></div>`,
      visual(p, true),
      cover,
      (panel) => {
        panel.querySelector("img").alt = "Интерфейс проекта " + p.title;
        const [task, solution, stack] = panel.querySelectorAll("p");
        task.append(p.task);
        solution.append(p.solution);
        stack.append(p.stack);
        projectLinks(p, panel.querySelector(".actions"));
      },
    );
  };
  $("#portfolio").append(article);
});
const team = $("#members");
function showMember(button) {
  const opening = button.ariaExpanded !== "true";
  for (const role of team.querySelectorAll(".role")) {
    const expanded = opening && role === button;
    role.ariaExpanded = String(expanded);
    document.getElementById(role.getAttribute("aria-controls")).inert = !expanded;
  }
}
members.forEach((m, i) => {
  const item = document.createElement("div");
  item.className = "member";
  item.innerHTML = `
    <button class="role" aria-controls="bio${i}" aria-expanded="false">
      <span class="symbol" aria-hidden="true">
        <img src="/art/role${m.icon}.webp" alt="" width="304" height="312" loading="lazy">
      </span>
    </button>
    <p lang="en"></p>
    <div inert class="bio" id="bio${i}">
      <div>
        <p></p>
        <a class="link" href="#contact">Связаться с командой</a>
      </div>
    </div>`;
  item.querySelector("[lang]").textContent = m.role;
  item.querySelector(".bio p").textContent = m.bio;
  if (m.url) {
    const link = item.querySelector("a");
    link.textContent = m.contact;
    external(link, m.url);
  }
  const button = item.querySelector("button");
  setupTeamKey(button, m.icon, i);
  button.append(m.name);
  button.onclick = () => showMember(button);
  team.append(item);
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
              '" required aria-labelledby="' +
              id +
              'Label" aria-describedby="' +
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
            '<span id="' + id + 'Label">' +
            fields[k] +
            '</span><small id="' +
            id +
            'Error" aria-live="polite"></small></label>'
          );
        })
        .join("") +
      (type === "project"
        ? '<img class="enter" src="/art/enter.webp" width="170" height="191" loading="lazy" alt="">'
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
          const message = input.parentElement.lastElementChild;
          if (message.textContent !== err) message.textContent = err;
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
      status.textContent = "Отправляем заявку…";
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
