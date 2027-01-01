import { calculateAge, getTodayJST } from "../utils/age";

export function updateDisplayedAges(root: ParentNode = document, today = getTodayJST()) {
  root.querySelectorAll<HTMLElement>("[data-birth]").forEach((element) => {
    const age = calculateAge(element.dataset.birth ?? null, today);
    const label = age === null ? "未確認" : `${age}歳`;
    if (element.textContent !== label) element.textContent = label;
  });
}

export function watchDisplayedAges() {
  if (!document.querySelector("[data-birth], [data-generation-filter-root]")) return;

  let nextMidnight = 0;
  let timer: number | undefined;

  function refresh() {
    window.clearTimeout(timer);
    const today = getTodayJST();
    // 日本時間の翌日0時は、UTCでは同じ日付の15時。
    const next = Date.UTC(today.year, today.month - 1, today.day, 15);
    if (next !== nextMidnight) {
      nextMidnight = next;
      updateDisplayedAges(document, today);
      window.dispatchEvent(new Event("streamerage:ages-updated"));
    }
    timer = window.setTimeout(refresh, Math.max(1, next - Date.now()));
  }

  // バックグラウンドでタイマーが止まった場合や履歴からの復元にも対応する。
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) refresh();
  });
  window.addEventListener("pageshow", refresh);
  window.addEventListener("pagehide", () => window.clearTimeout(timer));
  refresh();
}
