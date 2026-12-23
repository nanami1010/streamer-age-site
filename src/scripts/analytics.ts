const storageKey = "streamerage.analytics.v1";
type Choice = "granted" | "denied";

function preference(): Choice | null {
  try {
    const value = localStorage.getItem(storageKey);
    return value === "granted" || value === "denied" ? value : null;
  } catch {
    return "denied";
  }
}

function startTracking(id: string, canonical: string) {
  if (Reflect.get(window, "ga-disable-" + id) === true) return;
  const scope = window as Window & { dataLayer?: IArguments[] };
  const queue = scope.dataLayer ??= [];
  // The Google tag reads arguments objects from the queue.
  function gtag(..._args: unknown[]) {
    queue.push(arguments);
  }
  gtag("consent", "default", {
    analytics_storage: "granted",
    ad_storage: "denied",
    ad_user_data: "denied",
    ad_personalization: "denied"
  });
  // Apply before "js": initialization may otherwise send the raw URL before "config".
  const defaults = {
    send_page_view: false,
    page_location: canonical,
    page_referrer: "",
    cookie_domain: "none",
    allow_google_signals: false,
    allow_ad_personalization_signals: false
  };
  gtag("set", defaults);
  gtag("js", new Date());
  gtag("config", id, defaults);
  gtag("event", "page_view", { send_to: id, page_location: canonical, page_referrer: "" });
  const tag = document.createElement("script");
  tag.async = true;
  tag.referrerPolicy = "no-referrer";
  tag.src = "https://www.googletagmanager.com/gtag/js?id=" + id;
  document.head.append(tag);
}

function clearCookies(id: string) {
  for (const name of ["_ga", "_ga_" + id.slice(2)]) {
    document.cookie = name + "=; Max-Age=0; Path=/; Secure; SameSite=Lax";
  }
}

export function setupAnalytics(root: HTMLElement) {
  const id = root.dataset.measurementId;
  const canonical = document.querySelector<HTMLLinkElement>('link[rel="canonical"]')?.href;
  if (!id || !/^G-[A-Z0-9]+$/.test(id) || location.origin !== "https://streamerage.jp") return;
  if (!canonical || canonical !== location.origin + location.pathname) return;
  const allowPage = !["/contact/", "/404/"].includes(location.pathname)
    && document.querySelector<HTMLMetaElement>('meta[name="robots"]')?.content === "index, follow";
  const prompt = root.querySelector<HTMLElement>("#analytics-choice")!;
  const settings = root.querySelector<HTMLButtonElement>(".preferences")!;
  const status = root.querySelector<HTMLElement>('[role="status"]')!;
  let started = false;

  function show(open: boolean) {
    prompt.hidden = !open;
    settings.setAttribute("aria-expanded", String(open));
  }

  const apply = (choice: Choice | null) => {
    show(!choice && allowPage && location.pathname !== "/privacy/");
    if (choice === "granted" && allowPage && !started) {
      started = true;
      startTracking(id, canonical);
    } else if (choice !== "granted" && started) {
      Reflect.set(window, "ga-disable-" + id, true);
      clearCookies(id);
      location.reload();
    }
  };

  root.hidden = false;
  settings.addEventListener("click", () => {
    show(prompt.hidden);
    if (!prompt.hidden) prompt.querySelector("button")?.focus({ preventScroll: true });
  });
  prompt.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
      show(false);
      settings.focus();
    }
  });
  root.querySelectorAll<HTMLButtonElement>("[data-choice]").forEach((button) => {
    button.addEventListener("click", () => {
      const choice = button.dataset.choice === "granted" ? "granted" : "denied";
      try {
        localStorage.setItem(storageKey, choice);
      } catch {
        status.textContent = "設定を保存できないため、アクセス解析は無効です。";
        apply("denied");
        return;
      }
      status.textContent = choice === "granted" ? "アクセス解析を許可しました。" : "アクセス解析は無効です。";
      if (choice === "denied" && !started) clearCookies(id);
      apply(choice);
    });
  });
  window.addEventListener("storage", (event) => {
    if (event.key === storageKey || event.key === null) apply(preference());
  });
  window.addEventListener("pageshow", () => apply(preference()));
  apply(preference());
}
