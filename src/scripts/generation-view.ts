// フラグメントだけで表示を切り替え、公開ページと正規URLは年度ごとに一つに保つ。
export function initGenerationView(
  birthHash: string,
  render: (birth: boolean) => void,
  alternateHash?: string
) {
  const group = document.querySelector<HTMLElement>("[data-generation-switch]");
  if (!group) return;

  const buttons = group.querySelectorAll<HTMLButtonElement>("button[data-mode]");
  let selectedBirthHash = birthHash;
  const update = () => {
    const birth = location.hash === birthHash || location.hash === alternateHash;
    if (birth) selectedBirthHash = location.hash;
    for (const button of buttons) {
      const active = (button.dataset.mode === "birth") === birth;
      button.setAttribute("aria-pressed", String(active));
    }
    render(birth);
  };

  for (const button of buttons) {
    button.addEventListener("click", () => {
      if (button.getAttribute("aria-pressed") === "true") return;
      const url = new URL(location.href);
      url.hash = button.dataset.mode === "birth" ? selectedBirthHash : "";
      history.pushState(null, "", url);
      update();
    });
  }
  window.addEventListener("popstate", update);
  update();
  group.hidden = false;
}
