import { test, expect } from "@playwright/test";
import { site } from "../server.mjs";
let server, url;
test.beforeAll(async () => {
  server = site({ token: "", chat: "" }).listen(0, "127.0.0.1");
  await new Promise((resolve) => server.once("listening", resolve));
  url = "http://127.0.0.1:" + server.address().port;
});
test.afterAll(() => server.close());
test("display preferences work by keyboard, persist and respect system motion", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto(url);
  await page.keyboard.press("Tab");
  await expect(page.locator(".skip")).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.locator("#content")).toBeFocused();
  const trigger = page.locator("#access");
  await trigger.focus();
  await page.keyboard.press("Enter");
  await page.keyboard.press("Tab");
  await expect(page.locator("#settings button").first()).toBeFocused();
  for (const id of ["adaptive-colors", "contrast", "readable", "still"]) {
    await page.keyboard.press("Tab");
    await expect(page.locator("#" + id)).toBeFocused();
    await page.keyboard.press("Space");
    await expect(page.locator("html")).toHaveClass(new RegExp(id));
  }
  await page.keyboard.press("Escape");
  await expect(trigger).toBeFocused();
  await page.reload();
  const glow = () => page.locator(".aurora").evaluate(el => getComputedStyle(el, "::before").animationName);
  await expect.poll(glow).toBe("none");
  await expect(page.locator("html")).toHaveCSS("scroll-behavior", "auto");
  await trigger.click();
  await expect(page.locator("#settings input:checked")).toHaveCount(4);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.locator("#reset-access").click();
  await expect(page.locator("#still")).toBeDisabled();
  await expect(page.locator("#settings input:checked")).toHaveCount(1);
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await expect(page.locator("#still")).not.toBeChecked();
  await expect.poll(glow).toBe("arc-light");
});
test("large text never shrinks the mobile intro or team labels", async ({ page }) => {
  await page.setViewportSize({ width: 740, height: 900 });
  await page.goto(url);
  const sizes = () => page.locator(".pitch p, .pitch .btn, .member > p, #team .line a")
    .evaluateAll(nodes => nodes.map(node => parseFloat(getComputedStyle(node).fontSize)));
  const before = await sizes();
  await page.locator("#access").click();
  await page.locator("#readable").check();
  const after = await sizes();
  expect(before).toHaveLength(8);
  after.forEach((size, i) => expect(size).toBeGreaterThan(before[i]));
});
test("combined display settings fit narrow screens and preserve form errors", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await page.goto(url);
  await page.locator("#access").click();
  for (const box of await page.locator("#settings input").all()) await box.check();
  await page.keyboard.press("Escape");
  await page.locator("#join button").click();
  await expect(page.locator("#joinname")).toBeFocused();
  await expect(page.locator("#joinnameError")).toHaveText("Заполните поле");
  for (const width of [320, 390, 740, 741, 960, 1366, 1920]) {
    await page.setViewportSize({ width, height: 800 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
    expect(await page.evaluate(() => document.querySelector(".pitch").getBoundingClientRect().bottom
      <= document.querySelector(".hero").getBoundingClientRect().bottom)).toBe(true);
  }
});
test("only the cap travels while a key is held", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto(url);
  await expect(page.locator(".typing")).toHaveCount(0);
  const key = page.locator(".key").first();
  const cap = key.locator(".keycap");
  const base = key.locator(".keybase");
  const resting = await cap.boundingBox();
  const fixed = await base.boundingBox();
  await page.keyboard.down("s");
  await expect.poll(async () => (await cap.boundingBox()).y)
    .toBeGreaterThan(resting.y + resting.height * 0.06);
  expect(await base.boundingBox()).toEqual(fixed);
  expect((await cap.boundingBox()).height).toBeCloseTo(resting.height);
  await page.keyboard.up("s");
  await expect.poll(() => cap.boundingBox()).toEqual(resting);
  await key.hover();
  await page.mouse.down();
  await page.mouse.move(0, 0);
  await expect.poll(async () => (await cap.boundingBox()).y)
    .toBeGreaterThan(resting.y + resting.height * 0.06);
  expect(await base.boundingBox()).toEqual(fixed);
  await page.mouse.up();
  await expect.poll(() => cap.boundingBox()).toEqual(resting);
});

test("keyboard sound loads once on demand and follows the switch", async ({ page }) => {
  const requests = [];
  page.on("request", r => {
    if (r.url().endsWith("/cream-yellow.wav")) requests.push(r.url());
  });
  await page.addInitScript(() => {
    window.notes = [];
    const start = AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start = function (...args) {
      window.notes.push([this.buffer.duration, ...args]);
      return start.apply(this, args);
    };
  });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto(url);
  const toggle = page.locator("#sound");
  const notes = () => page.evaluate(() => window.notes);
  expect(requests).toHaveLength(0);
  await toggle.click();
  await expect.poll(notes).toHaveLength(2);
  await page.keyboard.press("p");
  const events = await notes();
  expect(events).toHaveLength(4);
  expect(events[2][0]).toBeCloseTo(0.4);
  expect(events[2][2]).toBeCloseTo(0.1);
  expect(events[3][2]).toBeCloseTo(0.3);
  expect(events[3][1] - events[2][1]).toBeCloseTo(0.1);
  await toggle.click();
  await page.keyboard.press("s");
  expect(await notes()).toHaveLength(4);
  await toggle.click();
  await expect.poll(notes).toHaveLength(6);
  expect(requests).toHaveLength(1);
});
test("mobile menu closes when keyboard focus leaves it", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 680 });
  await page.goto(url);
  const menu = page.locator("#menu");
  await menu.click();
  await page.keyboard.press("Tab");
  await expect(page.locator("nav a").first()).toBeFocused();
  await page.keyboard.press("Shift+Tab");
  await expect(menu).toBeFocused();
  await page.locator("nav a").last().focus();
  await page.keyboard.press("Tab");
  await expect(page.locator(".pitch .btn")).toBeFocused();
  await expect(page.locator("nav")).toBeHidden();
  await menu.click();
  await page.keyboard.press("Escape");
  await expect(menu).toBeFocused();
  await expect(menu).toHaveAttribute("aria-expanded", "false");
});

test("case title stays put while the full screenshot loads", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 680 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto(url);
  let release;
  const pending = new Promise(resolve => { release = resolve; });
  await page.route("**/screen-vectr.webp", async route => {
    await pending;
    await route.continue();
  });
  await page.locator("article .summary button").first().click();
  const image = page.locator("dialog img");
  const title = page.locator("#dialogTitle");
  const before = await title.boundingBox();
  const reserved = await image.boundingBox();
  release();
  await image.evaluate(img => img.decode());
  expect(reserved.height).toBeGreaterThan(200);
  expect((await title.boundingBox()).y).toBeCloseTo(before.y);
});

test("a pending application can only be sent once", async ({ page }) => {
  await page.goto(url);
  let requests = 0;
  let release;
  const pending = new Promise(resolve => { release = resolve; });
  await page.route("**/api/apply", async route => {
    requests++;
    await pending;
    await route.fulfill({ json: { ok: true } });
  });
  const form = page.locator("#project");
  await form.locator("[name=name]").fill("Тест");
  await form.locator("[name=contact]").fill("test@example.org");
  await form.locator("textarea").fill("Проверка");
  await form.locator(".btn").click();
  await expect(form.locator(".btn")).toBeDisabled();
  await form.evaluate(el => el.requestSubmit());
  release();
  await expect(form.locator(".success")).toBeVisible();
  expect(requests).toBe(1);
});

test("hero light drifts, follows the pointer and respects reduced motion", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto(url);
  const light = page.locator(".aurora");
  const style = (prop) =>
    light.evaluate((el, name) => getComputedStyle(el, "::before")[name], prop);
  await expect.poll(() => style("animationName")).toBe("arc-light");
  const start = await style("transform");
  await expect.poll(() => style("transform")).not.toBe(start);
  const { x, y, width, height } = await light.boundingBox();
  const offset = async () => parseFloat(await style("translate"));
  await page.mouse.move(x + width * .85, y + height * .45);
  await expect.poll(offset).toBeGreaterThan(10);
  await page.mouse.move(0, 0);
  await expect.poll(offset).toBe(0);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect.poll(() => style("animationName")).toBe("none");
});

for (const width of [390, 1366]) {
  test("navigation, cases, roles and forms " + width, async ({ page }) => {
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.setViewportSize({ width, height: 820 });
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto(url);
    await expect(page.locator("header .brand")).toHaveText("SpaceZ");
    expect(await page.evaluate(() => document.body.scrollWidth)).toBe(width);
    if (width < 740) await page.locator("#menu").click();
    await page.locator('nav a[href="#projects"]').click();
    await expect(page.locator("#projects h2")).toBeInViewport();
    const cases = [
      ["Vectr", null],
      ["ФСП", "pisunchik-3"],
      ["Рокетка", "Roketka"],
      ["СпортВместе", "pisun-2"],
      ["SpaceEdu", "OrenIT_SpaceZ"],
    ];
    await expect(page.locator("article h3")).toHaveText(cases.map(([title]) => title));
    await expect(page.locator("article").last().locator(".summary p")).toContainText("SpaceEdu");
    for (const [i, [title, repo]] of cases.entries()) {
      const article = page.locator("article").nth(i);
      await article.scrollIntoViewIfNeeded();
      const screens = article.locator(".device img");
      await expect(screens).toHaveCount([0, 3, 4].includes(i) ? 2 : 1);
      await expect.poll(() => screens.evaluateAll(images =>
        images.every(img => img.complete && img.naturalWidth > 0),
      )).toBe(true);
      await article.locator(".cover").click();
      await expect(page.locator("#dialogTitle")).toHaveText(title);
      await expect.poll(() => page.locator("dialog img").evaluate(img => img.naturalWidth)).toBeGreaterThan(0);
      for (const scope of [article, page.locator("dialog")]) {
        if (repo) {
          await expect(scope.getByText("GitHub")).toHaveAttribute("href", "https://github.com/MBL15/" + repo);
        } else {
          await expect(scope.getByText("GitHub")).toHaveCount(0);
          await expect(scope.getByText("Сайт проекта")).toHaveAttribute("href", "https://proj-vectr.ru/");
        }
      }
      await page.keyboard.press("Escape");
      await expect(page.locator("dialog")).not.toBeVisible();
    }
    await expect(page.locator(".role")).toHaveText([
      "Матвей",
      "Егор",
      "Иван",
      "Мария",
      "Вадим",
    ]);
    await expect(page.locator(".member > p")).toHaveText([
      "Team Lead",
      "Backend",
      "Design",
      "ML Engineer / Frontend",
      "Backend",
    ]);
    await page.locator(".role").first().click();
    await expect(page.locator("#bio0")).toBeVisible();
    await expect(page.getByText("@Calisto_MBL")).toHaveAttribute("href", "https://t.me/Calisto_MBL");
    await expect(page.locator("footer [data-social=Telegram]")).toHaveAttribute("href", "https://t.me/sz_orenteam");
    for (const type of ["project", "join"]) {
      const f = page.locator("#" + type);
      await f.locator(".btn").click();
      await expect(f.locator("[name=name]")).toBeFocused();
      await f.locator("[name=name]").fill("Проверка");
      await f.locator("[name=contact]").fill("wrong");
      await f.locator(".btn").click();
      await expect(f.locator("[name=contact]")).toBeFocused();
      await f.locator("[name=contact]").fill("@test_user");
      if (type === "project") await f.locator("textarea").fill("Демо");
      else {
        await f.locator("[name=role]").fill("QA");
        await f.locator("[name=portfolio]").fill("https://example.org/");
        await f.locator("textarea").fill("Хочу участвовать");
      }
      await f.locator(".btn").click();
      await expect(f.locator(".status")).toContainText("не настроен");
      await expect(f.locator("[name=name]")).toHaveValue("Проверка");
      await page.route(
        "**/api/apply",
        (route) => route.fulfill({ json: { ok: true } }),
        { times: 1 },
      );
      await f.locator(".btn").click();
      await expect(f.locator(".success")).toBeVisible();
      await f.locator(".success button").click();
    }
    await page.locator("#home").click();
    expect(errors).toEqual([]);
  });
}
test("team descriptions move forms continuously in both directions", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto(url);
  for (const width of [390, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    const positions = await page.locator("#bio3").evaluate(async (bio) => {
      const key = document.querySelector('[aria-controls="bio3"]');
      const contact = document.querySelector("#contact");
      const top = () => contact.getBoundingClientRect().top;
      const samples = [top()];
      for (let i = 0; i < 2; i++) {
        key.click();
        const slide = bio.getAnimations().find(
          (a) => a.transitionProperty === "grid-template-rows",
        );
        slide.pause();
        slide.currentTime = slide.effect.getTiming().duration / 2;
        samples.push(top());
        bio.getAnimations().forEach((a) => a.finish());
        samples.push(top());
      }
      return samples;
    });
    const [start, opening, open, closing, end] = positions;
    for (const mid of [opening, closing]) {
      expect(mid).toBeGreaterThan(start);
      expect(mid).toBeLessThan(open);
    }
    expect(end).toBeCloseTo(start);
    await expect(page.locator("#bio3")).toHaveAttribute("inert", "");
  }
});

test("switching teammates overlaps reveals without moving forms in the same row", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto(url);
  for (const width of [390, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    const roles = page.locator(".role");
    await roles.nth(3).click();
    await expect(page.locator("#bio3")).toHaveCSS("clip-path", "inset(0px)");
    const result = await page.locator("#members").evaluate((team) => {
      const top = () => document.querySelector("#contact").getBoundingClientRect().top;
      const transitions = () => team.getAnimations({ subtree: true })
        .filter((a) => a.effect.target.matches(".bio"));
      transitions().forEach((a) => a.finish());
      const before = top();
      team.querySelectorAll(".role")[4].click();
      const effects = transitions();
      for (const a of effects) {
        a.pause();
        a.currentTime = 100;
      }
      const mid = top();
      const opacity = [3, 4].map((i) => Number(getComputedStyle(document.querySelector("#bio" + i)).opacity));
      effects.forEach((a) => a.finish());
      return { before, mid, after: top(), opacity };
    });
    expect(result.mid).toBeCloseTo(result.before);
    expect(result.after).toBeCloseTo(result.before);
    for (const value of result.opacity) {
      expect(value).toBeGreaterThan(0);
      expect(value).toBeLessThan(1);
    }
    await expect(page.locator("#bio3")).toBeHidden();
    await expect(page.locator(".role[aria-expanded=true]")).toHaveText("Вадим");
    await roles.last().click();
    await expect(page.locator(".bio:visible")).toHaveCount(0);
  }
});

test("team keys settle after rapid hover and repeated presses", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto(url);
  const roles = page.locator(".role");
  await roles.first().scrollIntoViewIfNeeded();
  const images = roles.locator(".keycap");
  const bases = roles.locator(".keybase");
  const basePositions = () => bases.evaluateAll(items =>
    items.map(img => img.getBoundingClientRect().top),
  );
  const offsets = () => images.evaluateAll((items) =>
    items.map((img) => Math.round(1000 * new DOMMatrix(getComputedStyle(img).transform).m42 / img.offsetHeight) || 0),
  );
  for (const role of await roles.all()) await role.hover();
  await expect.poll(offsets).toEqual([0, 0, 0, 0, -15]);
  // Wait for the staggered section entrance before comparing screen coordinates.
  await roles.evaluateAll(buttons => Promise.all(buttons.flatMap(button =>
    button.querySelector(".symbol").getAnimations()
      .filter(animation => animation instanceof Animation && !(animation instanceof CSSAnimation))
      .map(animation => animation.finished),
  )));
  const fixed = await basePositions();
  await page.mouse.down();
  await expect.poll(offsets).toEqual([0, 0, 0, 0, 70]);
  expect(await basePositions()).toEqual(fixed);
  await page.mouse.up();
  await expect(roles.last()).toHaveAttribute("aria-expanded", "true");
  await roles.last().click();
  await expect(roles.last()).toHaveAttribute("aria-expanded", "false");
  await page.mouse.move(0, 0);
  await expect.poll(offsets).toEqual([0, 0, 0, 0, 0]);
  await roles.first().focus();
  await page.keyboard.down("Space");
  await expect.poll(offsets).toEqual([70, 0, 0, 0, 0]);
  expect(await basePositions()).toEqual(fixed);
  await page.keyboard.up("Space");
  await expect(roles.first()).toHaveAttribute("aria-expanded", "true");
  await expect.poll(offsets).toEqual([0, 0, 0, 0, 0]);
});

test("animated logo, keyboard and reverse scroll", async ({ page }) => {
  await page.goto(url);
  await expect(page.locator(".typing")).toBeVisible();
  await expect(page.locator(".typing")).toHaveCount(0);
  await page.keyboard.press("s");
  await expect(page.locator(".pressed")).toHaveCount(1);
  await page.locator("#team").scrollIntoViewIfNeeded();
  await expect
    .poll(() =>
      page
        .locator(".switch img")
        .first()
        .evaluate((el) => el.style.transform),
    )
    .not.toBe("translateY(0px)");
  await page.evaluate(() => scrollTo({ top: 0, behavior: "instant" }));
  await expect
    .poll(() =>
      page
        .locator(".switch img")
        .first()
        .evaluate((el) => el.style.transform),
    )
    .toBe("translateY(0px)");
});
