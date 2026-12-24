(() => {
  const root = document.documentElement;
  const key = "spacez.access.v1";
  const options = ["adaptive-colors", "contrast", "readable", "still"];
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  let selected = new Set();
  try {
    selected = new Set(JSON.parse(localStorage.getItem(key) || "[]"));
  } catch {}

  function apply() {
    for (const name of options) {
      const active = selected.has(name) || (name === "still" && motion.matches);
      root.classList.toggle(name, active);
      const input = document.getElementById(name);
      if (input) input.checked = active;
    }
  }
  apply();
  document.addEventListener("DOMContentLoaded", () => {
    const still = document.getElementById("still");
    const panel = document.getElementById("settings");
    document.addEventListener("focusin", ({ target }) => {
      if (panel.matches(":popover-open") && !panel.contains(target) && target.id !== "access")
        panel.hidePopover();
    });
    const hint = document.getElementById("motion-hint");
    const initialHint = hint.textContent;
    function refresh(notify = true) {
      apply();
      still.disabled = motion.matches;
      hint.textContent = motion.matches ? "Включено в настройках устройства" : initialHint;
      if (notify) window.dispatchEvent(new Event("accesschange"));
    }
    function save() {
      try {
        localStorage.setItem(key, JSON.stringify([...selected]));
      } catch {}
      refresh();
    }
    for (const name of options) {
      document.getElementById(name).onchange = (event) => {
        if (event.target.checked) selected.add(name);
        else selected.delete(name);
        save();
      };
    }
    document.getElementById("reset-access").onclick = () => {
      selected.clear();
      save();
    };
    motion.addEventListener("change", () => refresh());
    refresh(false);
  });
})();
