import { getDeviceProduct } from "../config/device-products";
import "./ad-preview.css";

// ローカルでの配置確認専用。広告コードも商品URLも読み込まない。
const grid = document.querySelector("#streamer-list");
const content = document.querySelector(".profile-content, .generation-content");

if (grid || content) {
  const slot = document.createElement("aside");
  slot.id = "ad-preview";
  slot.setAttribute("aria-label", "広告枠のプレビュー");
  slot.innerHTML = `
    <span>広告</span>
    <strong>ディスプレイ広告のプレビュー</strong>
    <small>実際の広告は配信されません</small>
  `;

  if (grid) {
    // 1・2・3列のどの幅でも行を分断しない。検索件数には含めない。
    const position = 12;
    const placeSlot = () => {
      const cards = grid.querySelectorAll("[data-streamer-card]:not([hidden])");
      if (cards.length > position) cards[position - 1].after(slot);
      else slot.remove();
    };
    placeSlot();
    new MutationObserver(placeSlot).observe(grid, {
      subtree: true,
      attributeFilter: ["hidden"]
    });
  } else {
    content?.append(slot);
  }
}

for (const card of document.querySelectorAll<HTMLElement>("[data-device-product-id]")) {
  const product = getDeviceProduct(card.dataset.deviceProductId ?? "");
  if (
    product?.identityStatus !== "confirmed" ||
    !product.commerceIdentifiers?.asin ||
    card.querySelector(".purchase-links")
  ) continue;

  const preview = document.createElement("div");
  preview.className = "product-ad-preview";
  preview.innerHTML = `
    <small>広告プレビュー・購入不可</small>
    <button type="button" disabled>Amazonで見る（PR）</button>
  `;
  (card.querySelector(".device-body") ?? card).append(preview);
}

// 開発用URLから長い一覧の確認箇所へ直接移動できるようにする。
if (location.hash === "#ad-preview" || location.hash === "#product-ad-preview") {
  const selector = location.hash === "#ad-preview" ? "#ad-preview" : ".product-ad-preview";
  document.querySelector(selector)?.scrollIntoView({ block: "center" });
}
