import test from "node:test";
import assert from "node:assert/strict";
import { site } from "../server.mjs";
const project = {
  name: "Тест",
  contact: "demo@example.com",
  type: "project",
  task: "Приложение",
};
const join = {
  ...project,
  type: "join",
  role: "QA",
  motivation: "Проверка форм",
  portfolio: "https://example.com",
};
async function setup(t, send, token = "dummy", trustedProxy = "") {
  const server = site({ token, chat: "123", send, trustedProxy }).listen(0, "127.0.0.1");
  await new Promise((resolve) => server.once("listening", resolve));
  t.after(() => server.close());
  return (data, forwarded) =>
    fetch("http://127.0.0.1:" + server.address().port + "/api/apply", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(forwarded && { "X-Forwarded-For": forwarded }),
      },
      body: JSON.stringify(data),
    });
}
test("delivers both formats", async (t) => {
  const requests = [];
  const post = await setup(t, async (url, options) => {
    requests.push(JSON.parse(options.body));
    return Response.json({ ok: true });
  });
  for (const form of [project, join])
    assert.equal((await post(form)).status, 200);
  assert.match(requests[0].text, /Приложение/);
  assert.match(requests[1].text, /Проверка форм/);
  assert.equal(requests[1].chat_id, "123");
});
test("invalid inputs rejected before delivery", async (t) => {
  const post = await setup(t, () => {
    throw Error();
  });
  for (const bad of [
    { ...project, contact: "bad" },
    { ...join, role: " " },
    { ...join, portfolio: "javascript:bad" },
    { ...join, portfolio: "https://..." },
    { ...join, portfolio: "https://a.com:wrong" },
    { ...join, portfolio: "https://bad..domain.com/" },
    { ...project, task: "x".repeat(2201) },
  ])
    assert.equal((await post(bad)).status, 422);
  assert.equal((await post({ ...project, type: "constructor" })).status, 400);
});
test("portfolio links accept URLs with paths and parameters", async (t) => {
  const post = await setup(t, async () => Response.json({ ok: true }));
  for (const portfolio of ["https://github.com/MBL15?tab=repositories", "http://example.org/work"]) {
    assert.equal((await post({ ...join, portfolio })).status, 200);
  }
});
test("only the configured proxy can separate client limits", async (t) => {
  for (const proxy of ["", "127.0.0.1"]) {
    const post = await setup(t, async () => Response.json({ ok: true }), "dummy", proxy);
    for (let i = 0; i < 5; i++) {
      assert.equal((await post(project, "192.0.2.1")).status, 200);
    }
    assert.equal((await post(project, "192.0.2.2, 192.0.2.1")).status, 429);
    assert.equal((await post(project, "192.0.2.2")).status, proxy ? 200 : 429);
  }
});
test("compressed static responses support revalidation", async (t) => {
  const server = site().listen(0, "127.0.0.1");
  await new Promise(resolve => server.once("listening", resolve));
  t.after(() => server.close());
  const url = "http://127.0.0.1:" + server.address().port + "/style.css";
  const res = await fetch(url, {headers: {"Accept-Encoding":"gzip"}});
  assert.equal(res.headers.get("content-encoding"), "gzip");
  assert.match(await res.text(), /@font-face/);
  const cached = await fetch(url, {headers: {"If-None-Match": res.headers.get("etag")}});
  assert.equal(cached.status, 304);
});
test("missing Telegram config", async (t) =>
  assert.equal((await (await setup(t, null, ""))(project)).status, 503));
test("upstream failures, no details leaked, rate limit", async (t) => {
  const post = await setup(t, async () =>
    Response.json({ ok: false, error: "private" }),
  );
  for (let i = 0; i < 5; i++) {
    const r = await post(project);
    assert.equal(r.status, 502);
    assert.doesNotMatch(await r.text(), /private/);
  }
  assert.equal((await post(project)).status, 429);
});
