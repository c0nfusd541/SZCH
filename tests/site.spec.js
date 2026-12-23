import { test, expect } from "@playwright/test";
import { site } from "../server.mjs";
let server, url;
test.beforeAll(async () => {
  server = site({ token: "", chat: "" }).listen(0, "127.0.0.1");
  await new Promise((resolve) => server.once("listening", resolve));
  url = "http://127.0.0.1:" + server.address().port;
});
test.afterAll(() => server.close());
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
    for (const article of await page.locator("article").all()) {
      await article.locator(".cover").click();
      await page.locator("dialog .btn").click();
      const choice = page.locator(".choice button").last();
      await choice.click();
      await expect(choice).toHaveAttribute("aria-pressed", "true");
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
