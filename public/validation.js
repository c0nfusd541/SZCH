export const fields = {
  name: "Имя",
  contact: "Telegram или почта",
  task: "Расскажите о задаче",
  role: "Желаемая роль",
  portfolio: "Ссылка на портфолио или GitHub",
  motivation: "Почему хотите к нам?",
};
export const forms = {
  project: ["name", "contact", "task"],
  join: ["name", "contact", "role", "portfolio", "motivation"],
};
export const limits = {
  name: 80,
  contact: 200,
  role: 100,
  portfolio: 500,
  task: 2200,
  motivation: 1800,
};
export function problem(key, value) {
  const v = typeof value === "string" ? value.trim() : "";
  if (!v) return "Заполните поле";
  if (v.length > limits[key]) return "Максимум " + limits[key] + " символов";
  if (
    key === "contact" &&
    !/^(?:@[a-zA-Z][\w]{3,31}|(?:https?:\/\/)?t\.me\/[\w]{4,32}|[^@\s]+@[^@\s]+\.[^@\s]+)$/i.test(
      v,
    )
  )
    return "Укажите @username или адрес почты";
  if (key === "portfolio") {
    const error = "Укажите полный адрес с https:// или http://";
    if (!/^https?:\/\/[^/?#\s]+/i.test(v) || /[\s\\]/.test(v)) return error;
    try {
      const { hostname, username, password } = new URL(v);
      const labels = hostname.split(".");
      if (username || password || labels.length < 2 || hostname.length > 253 ||
          labels.some(label => !/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/i.test(label)))
        return error;
    } catch {
      return error;
    }
  }
  return "";
}
