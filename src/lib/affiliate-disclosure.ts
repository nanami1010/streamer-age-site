import { SITE_CONFIG } from "../../site.config.mjs";
import {
  DEVICE_AFFILIATE_LINKS,
  getDeviceAffiliateLinks,
  type DeviceAffiliateLinksByProduct
} from "../config/device-affiliate-links.ts";

interface AmazonProgram {
  id: "amazon";
  associateName: string;
}

// プログラム登録と商品リンクを同時に検証し、開示のない広告掲載を防ぐ。
export function getAmazonDisclosure(
  programs: readonly AmazonProgram[],
  links: DeviceAffiliateLinksByProduct
): string | null {
  const products = Object.keys(links);
  if (!programs.length && !products.length) return null;

  const program = programs[0];
  if (programs.length !== 1 || program?.id !== "amazon") {
    throw new Error("商品リンクと広告プログラムの設定を確認してください");
  }
  const name = program.associateName?.trim();
  if (!name || !products.length) {
    throw new Error("Amazonの開示には公開用の名称と商品リンクが必要です");
  }
  for (const productId of products) {
    if (!getDeviceAffiliateLinks(productId, links)?.amazon) {
      throw new Error(`Amazonの商品リンクが未設定です: ${productId}`);
    }
  }
  return `Amazonのアソシエイトとして、${name}は適格販売により収入を得ています。`;
}

const programs = SITE_CONFIG.services.affiliatePrograms;
const entries = Object.entries(DEVICE_AFFILIATE_LINKS);
const amazonLinks = Object.fromEntries(entries.filter(([, link]) => link?.amazon));
export const amazonDisclosure = getAmazonDisclosure(
  programs.filter((p): p is AmazonProgram => p.id === "amazon"),
  amazonLinks
);

export const hasRakutenLinks = entries.some(([, link]) => link?.rakuten);
if (hasRakutenLinks !== programs.some((p) => p.id === "rakuten")) {
  throw new Error("楽天の参加設定と商品リンクを確認してください");
}
for (const [productId] of entries) {
  if (!getDeviceAffiliateLinks(productId)) throw new Error("商品リンクが未設定です: " + productId);
}
