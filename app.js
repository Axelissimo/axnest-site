/* Enhance the static pages without changing the language of the requested URL. */
(() => {
  "use strict";

  function savePreference(code) {
    try {
      localStorage.setItem("axnest-lang", code);
    } catch {
      /* Navigation also works without storage. */
    }
  }

  function preferredLanguage(choices) {
    try {
      const saved = localStorage.getItem("axnest-lang");
      if (choices.has(saved)) return saved;
    } catch {
      /* The browser language is still available. */
    }
    for (const tag of navigator.languages || [navigator.language]) {
      const normalized = tag.toLowerCase().replaceAll("_", "-");
      if (normalized === "no-no-ny" || normalized === "no-nyn") continue;
      const base = normalized.split("-")[0];
      const code = base === "no" ? "nb" : base;
      if (choices.has(code)) return code;
    }
    return "en";
  }

  function destination(href) {
    const here = new URL(location.href);
    const next = new URL(href, here);
    if (next.protocol !== "file:" && next.pathname.endsWith("/index.html")) {
      next.pathname = next.pathname.slice(0, -"index.html".length);
    }
    for (const [key, value] of here.searchParams) {
      if (key !== "lang") next.searchParams.append(key, value);
    }
    next.hash = here.hash;
    return next;
  }

  function enhancePage() {
    const picker = document.querySelector("[data-locale-picker]");
    if (!picker) return;
    // Disk-based previews need the physical filename. On a web server, link to
    // the canonical directory for every English home, guide and use case.
    const isWeb = location.protocol === "http:" || location.protocol === "https:";
    if (isWeb) {
      document.querySelectorAll('a[href$="/index.html"]').forEach((link) => {
        const here = new URL(link.href);
        if (here.origin === location.origin) {
          link.setAttribute("href", link.getAttribute("href").slice(0, -"index.html".length));
        }
      });
    }
    const choices = new Map(
      Array.from(picker.querySelectorAll("a[data-locale]"), (a) => [a.dataset.locale, a]),
    );
    const current = document.documentElement.lang;
    const requested = new URL(location.href).searchParams.get("lang");
    if (requested !== null) {
      const target = choices.get(requested) || choices.get(current);
      if (target) {
        if (choices.has(requested)) savePreference(requested);
        location.replace(destination(target.href).href);
        return;
      }
    }
    if (isWeb && location.pathname.endsWith("/index.html")) {
      const currentUrl = new URL(location.href);
      currentUrl.pathname = currentUrl.pathname.slice(0, -"index.html".length);
      history.replaceState(history.state, "", currentUrl);
    }
    const slot = document.querySelector("[data-language-suggestion]");
    if (!slot) return;
    const preferred = preferredLanguage(choices);
    const target = choices.get(preferred);
    slot.replaceChildren();
    if (!target || preferred === current) return;
    const suggestion = document.createElement("a");
    suggestion.href = target.href;
    suggestion.lang = preferred;
    suggestion.hreflang = preferred;
    suggestion.dataset.locale = preferred;
    suggestion.textContent = target.textContent.trim();
    slot.appendChild(suggestion);
  }

  document.addEventListener("click", (event) => {
    if (!(event.target instanceof Element)) return;
    const picker = document.querySelector("[data-locale-picker]");
    if (picker?.open && !picker.contains(event.target)) picker.open = false;
    const link = event.target.closest("a[data-locale]");
    if (!link || event.defaultPrevented) return;
    savePreference(link.dataset.locale);
    if (
      event.button === 0 &&
      !event.ctrlKey &&
      !event.shiftKey &&
      !event.altKey &&
      !event.metaKey
    ) {
      const target = destination(link.href);
      if (target.href !== link.href) {
        event.preventDefault();
        location.assign(target.href);
      }
    }
  });

  document.addEventListener("keydown", (event) => {
    if (event.key !== "Escape") return;
    const picker = document.querySelector("[data-locale-picker][open]");
    if (!picker) return;
    picker.open = false;
    picker.querySelector("summary").focus();
  });
  document.addEventListener("focusin", (event) => {
    const picker = document.querySelector("[data-locale-picker][open]");
    if (picker && !picker.contains(event.target)) picker.open = false;
  });

  document.addEventListener("axnest:page-ready", enhancePage);
  if (document.querySelector("[data-static-page]") || document.documentElement.dataset.siteReady) {
    enhancePage();
  }
  window.addEventListener("pageshow", (event) => {
    if (event.persisted) enhancePage();
  });
  const sync = () => {
    document.documentElement.dataset.suspended = String(document.hidden);
  };
  document.addEventListener("visibilitychange", sync);
  sync();
})();
