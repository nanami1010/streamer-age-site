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

export const amazonDisclosure = getAmazonDisclosure(
  SITE_CONFIG.services.affiliatePrograms,
  DEVICE_AFFILIATE_LINKS
);
