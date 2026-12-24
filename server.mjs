import { createServer } from "node:http";
import { readFile, stat } from "node:fs/promises";
import { isIP } from "node:net";
import { gzip } from "node:zlib";
import { promisify } from "node:util";
import { extname } from "node:path";
import { fileURLToPath } from "node:url";
import { forms, fields, problem } from "./public/validation.js";
const compress = promisify(gzip);
const types = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css",
  ".js": "text/javascript",
  ".webp": "image/webp",
  ".wav": "audio/wav",
  ".woff2": "font/woff2",
  ".svg": "image/svg+xml",
};
export function site({
  token = process.env.TELEGRAM_BOT_TOKEN,
  chat = process.env.TELEGRAM_CHAT_ID,
  trustedProxy = process.env.TRUSTED_PROXY_IP,
  send = fetch,
} = {}) {
  const hits = new Map();
  const compressed = new Map();
  async function apply(req, res) {
    const reply = (status, error) => {
      res.writeHead(status, {
        "Content-Type": "application/json",
        "Cache-Control": "no-store",
      });
      res.end(JSON.stringify({ ok: status === 200, error }));
    };
    if (
      req.method !== "POST" ||
      req.headers["content-type"]?.split(";")[0] !== "application/json" ||
      req.headers["sec-fetch-site"] === "cross-site"
    )
      return reply(400, "Запрос отклонён.");
    let data;
    try {
      let size = 0;
      const chunks = [];
      for await (const part of req) {
        size += part.length;
        if (size > 16384) return reply(413, "Слишком длинная заявка.");
        chunks.push(part);
      }
      data = JSON.parse(Buffer.concat(chunks).toString());
    } catch {
      return reply(400, "Проверьте данные.");
    }
    if (
      !data ||
      !Object.hasOwn(forms, data.type) ||
      typeof data.type !== "string" ||
      data.website
    )
      return reply(400, "Проверьте форму.");
    const keys = forms[data.type];
    for (const key of keys) {
      const error = problem(key, data[key]);
      if (error) return reply(422, fields[key] + " — " + error);
    }
    if (!token || !chat)
      return reply(
        503,
        "Приём заявок пока не настроен. Данные сохранены в форме.",
      );
    const peer = req.socket.remoteAddress;
    // Only the last address added by a single explicitly trusted proxy is authoritative.
    const forwarded = req.headers["x-forwarded-for"]?.split(",").at(-1).trim();
    const ip = trustedProxy && peer === trustedProxy && isIP(forwarded) ? forwarded : peer;
    const now = Date.now();
    for (const [k, h] of hits) if (h.until < now) hits.delete(k);
    if (!hits.has(ip)) hits.set(ip, { until: now + 60000, count: 0 });
    if (++hits.get(ip).count > 5)
      return reply(429, "Слишком много заявок. Повторите через минуту.");
    const text = [
      "SpaceZ · " +
        (data.type === "project" ? "Заказать проект" : "Вступить в команду"),
      ...keys.map((k) => fields[k] + " — " + data[k].trim()),
    ].join("\n\n");
    try {
      const result = await send(
        "https://api.telegram.org/bot" + token + "/sendMessage",
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            chat_id: chat,
            text,
            link_preview_options: { is_disabled: true },
          }),
          signal: AbortSignal.timeout(12000),
        },
      );
      if (result.ok && (await result.json()).ok === true) return reply(200);
    } catch {}
    return reply(502, "Не удалось подтвердить доставку. Попробуйте ещё раз.");
  }
  return createServer(async (req, res) => {
    res.setHeader(
      "Content-Security-Policy",
      "default-src 'self'; style-src 'self' 'unsafe-inline'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'",
    );
    res.setHeader("X-Content-Type-Options", "nosniff");
    const path = req.url.split("?")[0];
    if (path === "/api/apply") return apply(req, res);
    const file = path === "/" ? "/index.html" : path;
    const mime = types[extname(file)];
    if (mime && /^\/(?:art\/)?[\w-]+\.[a-z0-9]+$/.test(file)) {
      try {
        const url = new URL("./public" + file, import.meta.url);
        const info = await stat(url);
        const text = mime.startsWith("text/") || mime === "image/svg+xml";
        const zip = text && /(?:^|,)\s*gzip\s*(?:,|$)/i.test(req.headers["accept-encoding"] || "");
        const etag = `W/"${info.size}-${info.mtimeMs}"`;
        const headers = {
          "Content-Type": mime,
          ETag: etag,
          ...(text && { Vary: "Accept-Encoding" }),
          "Cache-Control": file.startsWith("/art/")
            ? "public,max-age=2592000"
            : "no-cache",
        };
        if (req.headers["if-none-match"] === etag) {
          res.writeHead(304, headers);
          return res.end();
        }
        let body;
        if (zip) {
          headers["Content-Encoding"] = "gzip";
          const cached = compressed.get(file);
          body = cached?.etag === etag ? cached.body : await compress(await readFile(url));
          compressed.set(file, { etag, body });
        } else {
          body = await readFile(url);
        }
        res.writeHead(200, headers);
        return res.end(body);
      } catch {}
    }
    res.writeHead(404);
    res.end("404");
  });
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const port = Number(process.env.PORT || 3000);
  site().listen(port, process.env.HOST || "127.0.0.1", () =>
    console.log("SpaceZ http://127.0.0.1:" + port),
  );
}
