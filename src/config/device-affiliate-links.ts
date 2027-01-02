import {
  getDeviceProduct,
  getDeviceLabel,
  isDeviceProductId,
  type DeviceProductId
} from "./device-products.ts";

export type AmazonAffiliateLinkSource =
  | "associates-toolbar"
  | "mobile-getlink";

export interface AmazonAffiliateLinkConfig {
  url: string;
  issuedBy: AmazonAffiliateLinkSource;
}

export interface DeviceAffiliateLinkConfig {
  amazon?: AmazonAffiliateLinkConfig;
  rakuten?: string;
}

export interface ResolvedDeviceAffiliateLinks {
  amazon?: string;
  rakuten?: { html: string; label: string; note?: string };
}

export type DeviceAffiliateLinksByProduct = Readonly<
  Partial<Record<DeviceProductId, DeviceAffiliateLinkConfig>>
>;

// Amazonアソシエイト参加後、公式のリンク作成機能で発行したURLだけを登録する。
// 表示名ではなく、src/config/device-products.ts の安定したproductIdをキーにする。
// 楽天の「テキストのみ」発行コード。商品名を含む表示文だけを編集した。
export const DEVICE_AFFILIATE_LINKS: DeviceAffiliateLinksByProduct = Object.freeze({
  "apple-earpods-3-5mm": {
    amazon: {
      url: "https://www.amazon.co.jp/dp/B0D7GV4H51?th=1&linkCode=ll2&tag=streamerage-22&linkId=c0137cebd70f3ec4848b87fa14abf84e&ref_=as_li_ss_tl",
      issuedBy: "associates-toolbar"
    },
    rakuten: '<a href="https://hb.afl.rakuten.co.jp/ichiba/5b90b245.1d70267a.5b90b246.8ee80a36/?pc=https%3A%2F%2Fitem.rakuten.co.jp%2F087481ai%2F2100000017102%2F&link_type=text&ut=eyJwYWdlIjoiaXRlbSIsInR5cGUiOiJ0ZXh0Iiwic2l6ZSI6IjI0MHgyNDAiLCJuYW0iOjEsIm5hbXAiOiJyaWdodCIsImNvbSI6MSwiY29tcCI6ImRvd24iLCJwcmljZSI6MCwiYm9yIjoxLCJjb2wiOjEsImJidG4iOjEsInByb2QiOjAsImFtcCI6ZmFsc2V9" target="_blank" rel="nofollow sponsored noopener" style="word-wrap:break-word;">EarPods with 3.5mm Headphone Plugを楽天市場で見る</a>'
  },
  "audio-technica-at2035": {
    amazon: {
      url: "https://www.amazon.co.jp/dp/B092HZTM47?&linkCode=ll2&tag=streamerage-22&linkId=9cae594e2cf8cc958ed57d592c7cd74f&ref_=as_li_ss_tl",
      issuedBy: "associates-toolbar"
    },
    rakuten: '<a href="https://hb.afl.rakuten.co.jp/ichiba/5b6dd5f5.b08f4679.5b6dd5f6.8b90282d/?pc=https%3A%2F%2Fitem.rakuten.co.jp%2Fmikidj%2F4961310104733%2F&link_type=text&ut=eyJwYWdlIjoiaXRlbSIsInR5cGUiOiJ0ZXh0Iiwic2l6ZSI6IjI0MHgyNDAiLCJuYW0iOjEsIm5hbXAiOiJyaWdodCIsImNvbSI6MSwiY29tcCI6ImRvd24iLCJwcmljZSI6MSwiYm9yIjoxLCJjb2wiOjEsImJidG4iOjEsInByb2QiOjAsImFtcCI6ZmFsc2V9" target="_blank" rel="nofollow sponsored noopener" style="word-wrap:break-word;">AT2035を楽天市場で見る</a>'
  },
  "benq-zowie-xl2566k": {
    amazon: {
      url: "https://www.amazon.co.jp/dp/B0BJKGR3LQ?&linkCode=ll2&tag=streamerage-22&linkId=334bdc17224d802d4135ced136dc648b&ref_=as_li_ss_tl",
      issuedBy: "associates-toolbar"
    }
  },
  "benq-zowie-xl2566x-plus": {
    amazon: {
      url: "https://www.amazon.co.jp/dp/B0DJQG25DW?th=1&linkCode=ll2&tag=streamerage-22&linkId=1c9048feaf8ebf041164f18cfa016b30&ref_=as_li_ss_tl",
      issuedBy: "associates-toolbar"
    },
    rakuten: '<a href="https://hb.afl.rakuten.co.jp/ichiba/5b8408a3.d480770d.5b8408a4.e92addb2/?pc=https%3A%2F%2Fitem.rakuten.co.jp%2Fbenq-directshop%2Fmonitor-xl2566xplus%2F&link_type=text&ut=eyJwYWdlIjoiaXRlbSIsInR5cGUiOiJ0ZXh0Iiwic2l6ZSI6IjI0MHgyNDAiLCJuYW0iOjEsIm5hbXAiOiJyaWdodCIsImNvbSI6MSwiY29tcCI6ImRvd24iLCJwcmljZSI6MCwiYm9yIjoxLCJjb2wiOjEsImJidG4iOjEsInByb2QiOjAsImFtcCI6ZmFsc2V9" target="_blank" rel="nofollow sponsored noopener" style="word-wrap:break-word;">XL2566X+を楽天市場で見る</a>'
  },
  "benq-zowie-xl2586x-plus": {
    amazon: {
      url: "https://www.amazon.co.jp/dp/B0DW47NBFH?th=1&linkCode=ll2&tag=streamerage-22&linkId=f223a7233bb6bc5e47fda5575385879e&ref_=as_li_ss_tl",
      issuedBy: "associates-toolbar"
    },
    rakuten: '<a href="https://hb.afl.rakuten.co.jp/ichiba/5bcde6b2.a9c42b7a.5bcde6b3.ac9e8602/?pc=https%3A%2F%2Fitem.rakuten.co.jp%2Fshoptsukumo%2F6622057019%2F&link_type=text&ut=eyJwYWdlIjoiaXRlbSIsInR5cGUiOiJ0ZXh0Iiwic2l6ZSI6IjI0MHgyNDAiLCJuYW0iOjEsIm5hbXAiOiJyaWdodCIsImNvbSI6MSwiY29tcCI6ImRvd24iLCJwcmljZSI6MCwiYm9yIjoxLCJjb2wiOjEsImJidG4iOjEsInByb2QiOjAsImFtcCI6ZmFsc2V9" target="_blank" rel="nofollow sponsored noopener" style="word-wrap:break-word;">XL2586X+を楽天市場で見る</a>'
  },
  "logicool-pro-x2-superstrike": {
    amazon: {
      url: "https://www.amazon.co.jp/dp/B0GGWQ7HZ2?th=1&linkCode=ll2&tag=streamerage-22&linkId=f1a5f75f6df7780eb25cf48f311089d7&ref_=as_li_ss_tl",
      issuedBy: "associates-toolbar"
    },
    rakuten: '<a href="https://hb.afl.rakuten.co.jp/ichiba/5b8b8998.d4ccf450.5b8b8999.032f3625/?pc=https%3A%2F%2Fitem.rakuten.co.jp%2Flogicool%2Fg-ppd-004wl-strk%2F&link_type=text&ut=eyJwYWdlIjoiaXRlbSIsInR5cGUiOiJ0ZXh0Iiwic2l6ZSI6IjI0MHgyNDAiLCJuYW0iOjEsIm5hbXAiOiJyaWdodCIsImNvbSI6MSwiY29tcCI6ImRvd24iLCJwcmljZSI6MCwiYm9yIjoxLCJjb2wiOjEsImJidG4iOjEsInByb2QiOjAsImFtcCI6ZmFsc2V9" target="_blank" rel="nofollow sponsored noopener" style="word-wrap:break-word;">PRO X2 SUPERSTRIKEを楽天市場で見る</a>'
  },
  "neumann-bcm-104": {
    amazon: {
      url: "https://www.amazon.co.jp/dp/B004ZXNN66?&linkCode=ll2&tag=streamerage-22&linkId=9e4c452b6f782cfe437b2fa4057c2482&ref_=as_li_ss_tl",
      issuedBy: "associates-toolbar"
    },
    rakuten: '<a href="https://hb.afl.rakuten.co.jp/ichiba/5b9ca758.21840154.5b9ca759.c6494166/?pc=https%3A%2F%2Fitem.rakuten.co.jp%2Fshimamuragakki%2Fmt0113615%2F&link_type=text&ut=eyJwYWdlIjoiaXRlbSIsInR5cGUiOiJ0ZXh0Iiwic2l6ZSI6IjI0MHgyNDAiLCJuYW0iOjEsIm5hbXAiOiJyaWdodCIsImNvbSI6MSwiY29tcCI6ImRvd24iLCJwcmljZSI6MCwiYm9yIjoxLCJjb2wiOjEsImJidG4iOjEsInByb2QiOjAsImFtcCI6ZmFsc2V9" target="_blank" rel="nofollow sponsored noopener" style="word-wrap:break-word;">BCM 104を楽天市場で見る</a>'
  },
  "magewell-pro-capture-dual-hdmi": {
    amazon: {
      url: "https://www.amazon.co.jp/dp/B01E2N9TK2?&linkCode=ll2&tag=streamerage-22&linkId=481f50e4f96dde9a0185bd56294d80e7&ref_=as_li_ss_tl",
      issuedBy: "associates-toolbar"
    },
    rakuten: '<a href="https://hb.afl.rakuten.co.jp/ichiba/5b9ca756.c41bf602.5b9ca757.306f562f/?pc=https%3A%2F%2Fitem.rakuten.co.jp%2Fbc-direct-shop%2Fpro-capture-dual-hdmi%2F&link_type=text&ut=eyJwYWdlIjoiaXRlbSIsInR5cGUiOiJ0ZXh0Iiwic2l6ZSI6IjI0MHgyNDAiLCJuYW0iOjEsIm5hbXAiOiJyaWdodCIsImNvbSI6MSwiY29tcCI6ImRvd24iLCJwcmljZSI6MCwiYm9yIjoxLCJjb2wiOjEsImJidG4iOjEsInByb2QiOjAsImFtcCI6ZmFsc2V9" target="_blank" rel="nofollow sponsored noopener" style="word-wrap:break-word;">Pro Capture Dual HDMIを楽天市場で見る</a>'
  },
  "razer-viper-v3-pro-faker-edition": {
    rakuten: '<a href="https://hb.afl.rakuten.co.jp/ichiba/5b90b1b9.2ba078ea.5b90b1ba.16d404bf/?pc=https%3A%2F%2Fitem.rakuten.co.jp%2Fbiccamera%2F8886419334934%2F&link_type=text&ut=eyJwYWdlIjoiaXRlbSIsInR5cGUiOiJ0ZXh0Iiwic2l6ZSI6IjI0MHgyNDAiLCJuYW0iOjEsIm5hbXAiOiJyaWdodCIsImNvbSI6MSwiY29tcCI6ImRvd24iLCJwcmljZSI6MCwiYm9yIjoxLCJjb2wiOjEsImJidG4iOjEsInByb2QiOjAsImFtcCI6ZmFsc2V9" target="_blank" rel="nofollow sponsored noopener" style="word-wrap:break-word;">Viper V3 Pro Faker Editionを楽天市場で見る</a>'
  },
  "sony-inzone-buds-wf-g700n": {
    rakuten: '<a href="https://hb.afl.rakuten.co.jp/ichiba/5b8ccdb9.6e0d22d9.5b8ccdba.16ba1c64/?pc=https%3A%2F%2Fitem.rakuten.co.jp%2Fakindo%2Fwf-g700n-v%2F&link_type=text&ut=eyJwYWdlIjoiaXRlbSIsInR5cGUiOiJ0ZXh0Iiwic2l6ZSI6IjI0MHgyNDAiLCJuYW0iOjEsIm5hbXAiOiJyaWdodCIsImNvbSI6MSwiY29tcCI6ImRvd24iLCJwcmljZSI6MCwiYm9yIjoxLCJjb2wiOjEsImJidG4iOjEsInByb2QiOjAsImFtcCI6ZmFsc2V9" target="_blank" rel="nofollow sponsored noopener" style="word-wrap:break-word;">INZONE Buds Glass Purpleを楽天市場で見る</a>'
  },
  "sony-inzone-m10s-ii-sdm-27q102": {
    amazon: {
      url: "https://www.amazon.co.jp/dp/B0GW82217C?th=1&linkCode=ll2&tag=streamerage-22&linkId=34c1c383fc22252cab7f8bec0d12e7a7&ref_=as_li_ss_tl",
      issuedBy: "associates-toolbar"
    },
    rakuten: '<a href="https://hb.afl.rakuten.co.jp/ichiba/5b8cd042.5606fd24.5b8cd044.b2415386/?pc=https%3A%2F%2Fitem.rakuten.co.jp%2Ftanaka-denki%2Fsdm-27q10s2%2F&link_type=text&ut=eyJwYWdlIjoiaXRlbSIsInR5cGUiOiJ0ZXh0Iiwic2l6ZSI6IjI0MHgyNDAiLCJuYW0iOjEsIm5hbXAiOiJyaWdodCIsImNvbSI6MSwiY29tcCI6ImRvd24iLCJwcmljZSI6MCwiYm9yIjoxLCJjb2wiOjEsImJidG4iOjEsInByb2QiOjAsImFtcCI6ZmFsc2V9" target="_blank" rel="nofollow sponsored noopener" style="word-wrap:break-word;">INZONE M10S IIを楽天市場で見る</a>'
  },
  "shure-sm7b": {
    amazon: {
      url: "https://www.amazon.co.jp/dp/B0002E4Z8M?th=1&linkCode=ll2&tag=streamerage-22&linkId=2fbf938be272598586ce04fd75b57308&ref_=as_li_ss_tl",
      issuedBy: "associates-toolbar"
    },
    rakuten: '<a href="https://hb.afl.rakuten.co.jp/ichiba/5bb635ac.a3af7c69.5bb635ad.15d0aaa3/?pc=https%3A%2F%2Fitem.rakuten.co.jp%2Fshure-store%2Fr42406088879%2F&link_type=text&ut=eyJwYWdlIjoiaXRlbSIsInR5cGUiOiJ0ZXh0Iiwic2l6ZSI6IjI0MHgyNDAiLCJuYW0iOjEsIm5hbXAiOiJyaWdodCIsImNvbSI6MSwiY29tcCI6ImRvd24iLCJwcmljZSI6MCwiYm9yIjoxLCJjb2wiOjEsImJidG4iOjEsInByb2QiOjAsImFtcCI6ZmFsc2V9" target="_blank" rel="nofollow sponsored noopener" style="word-wrap:break-word;">SM7Bを楽天市場で見る</a>'
  },
  "shure-sm7db": {
    amazon: {
      url: "https://www.amazon.co.jp/dp/B0CCSVYWMH?th=1&linkCode=ll2&tag=streamerage-22&linkId=9b48dcacfa80a52890e3840bdb88ebfb&ref_=as_li_ss_tl",
      issuedBy: "associates-toolbar"
    },
    rakuten: '<a href="https://hb.afl.rakuten.co.jp/ichiba/5b6dd6aa.6067d79b.5b6dd6ab.b2da87e4/?pc=https%3A%2F%2Fitem.rakuten.co.jp%2Fr-kojima%2F0042406756860%2F&link_type=text&ut=eyJwYWdlIjoiaXRlbSIsInR5cGUiOiJ0ZXh0Iiwic2l6ZSI6IjI0MHgyNDAiLCJuYW0iOjEsIm5hbXAiOiJyaWdodCIsImNvbSI6MSwiY29tcCI6ImRvd24iLCJwcmljZSI6MCwiYm9yIjoxLCJjb2wiOjEsImJidG4iOjEsInByb2QiOjAsImFtcCI6ZmFsc2V9" target="_blank" rel="nofollow sponsored noopener" style="word-wrap:break-word;">SM7dBを楽天市場で見る</a>'
  }
});

const AMAZON_ALLOWED_HOSTS = new Set([
  "amazon.co.jp",
  "www.amazon.co.jp",
  "amzn.asia",
  "amzn.to"
]);

function validateAmazonAffiliateLink(
  config: AmazonAffiliateLinkConfig,
  expectedAsin?: string
): string {
  if (config.issuedBy !== "associates-toolbar" && config.issuedBy !== "mobile-getlink") {
    throw new Error("Amazonの商品リンクの発行元を確認してください");
  }
  const parsed = new URL(config.url);

  if (parsed.protocol !== "https:") {
    throw new Error("Amazonの商品リンクはHTTPS URLで指定してください");
  }

  if (!AMAZON_ALLOWED_HOSTS.has(parsed.hostname) || parsed.port || parsed.username || parsed.password) {
    throw new Error("Amazonの商品リンクとして許可されていないホストまたは接続情報です");
  }

  if (parsed.hostname === "amazon.co.jp" || parsed.hostname === "www.amazon.co.jp") {
    const tags = parsed.searchParams.getAll("tag");
    if (tags.length !== 1 || !tags[0].trim()) {
      throw new Error("Amazon.co.jpの通常URLにはアソシエイトタグが1件必要です");
    }
    // 短縮URLは発行時に遷移先を別途確認する。発行URL自体は書き換えない。
    const asin = parsed.pathname.match(
      /^\/(?:[^/]+\/)?(?:dp|gp\/product|gp\/aw\/d)\/([a-z0-9]{10})(?:\/|$)/i
    )?.[1];
    if (!asin || (expectedAsin && asin.toUpperCase() !== expectedAsin)) {
      throw new Error("Amazonの商品URLからASINを確認できないか、製品台帳と一致しません");
    }
  } else if (!parsed.pathname.split("/").some(Boolean)) {
    throw new Error("Amazonの短縮URLに商品リンクの識別子がありません");
  }

  return config.url;
}

// 掲載を確認した店舗と品番の組合せだけを許可。発行HTMLは再構成しない。
const rakutenShops: Partial<Record<DeviceProductId, string>> = {
  "neumann-bcm-104": "shimamuragakki",
  "magewell-pro-capture-dual-hdmi": "bc-direct-shop",
  "apple-earpods-3-5mm": "087481ai",
  "razer-viper-v3-pro-faker-edition": "biccamera",
  "audio-technica-at2035": "mikidj",
  "benq-zowie-xl2566x-plus": "benq-directshop",
  "benq-zowie-xl2586x-plus": "shoptsukumo",
  "logicool-pro-x2-superstrike": "logicool",
  "sony-inzone-buds-wf-g700n": "akindo",
  "sony-inzone-m10s-ii-sdm-27q102": "tanaka-denki",
  "shure-sm7b": "shure-store",
  "shure-sm7db": "r-kojima"
};

export const amazonNotes: Readonly<Partial<Record<DeviceProductId, string>>> = {
  "benq-zowie-xl2566k": "生産終了モデルです。購入前に新品・中古の区分と保証条件をご確認ください。"
};

const rakutenNotes: Partial<Record<DeviceProductId, string>> = {
  "magewell-pro-capture-dual-hdmi": "楽天市場の販売店は「返品不可」と案内しています。購入前に対応機種と返品条件をご確認ください。",
  "neumann-bcm-104": "リンク先はマイク単品です。写真のマイクアームは付属しません。"
};

function validateRakutenLink(id: DeviceProductId, html: string) {
  const product = getDeviceProduct(id);
  const shop = rakutenShops[id];
  const identifiers = product?.commerceIdentifiers;
  const itemCode = identifiers?.rakutenProductCode ?? identifiers?.jan;
  // set:html に渡す前に、単一のテキストリンクの全属性・文言・遷移先を検証。
  const match = html.match(
    /^<a href="https:\/\/hb\.afl\.rakuten\.co\.jp\/ichiba\/[a-f0-9.]+\/\?pc=([a-zA-Z0-9%.\-]+)&link_type=text&ut=[a-zA-Z0-9_=-]+" target="_blank" rel="nofollow sponsored noopener" style="word-wrap:break-word;">([^<>&]+)<\/a>$/
  );
  if (!product || !shop || !itemCode || !match ||
    match[1] !== encodeURIComponent("https://item.rakuten.co.jp/" + shop + "/" + itemCode + "/") ||
    match[2] !== getDeviceLabel(id, product.productName).name + "を楽天市場で見る"
  ) {
    throw new Error("楽天の発行形式、商品名または販売先が一致しません: " + id);
  }
  return { html, label: match[2], note: rakutenNotes[id] };
}

export function getDeviceAffiliateLinks(
  productId: string,
  linksByProduct: DeviceAffiliateLinksByProduct = DEVICE_AFFILIATE_LINKS
): ResolvedDeviceAffiliateLinks | null {
  const product = getDeviceProduct(productId);
  if (!product || !isDeviceProductId(productId)) {
    throw new Error(`製品台帳に登録されていないproductIdです: ${productId}`);
  }

  const configured = linksByProduct[productId];
  if (!configured?.amazon && !configured?.rakuten) return null;

  if (product.identityStatus !== "confirmed") {
    throw new Error(
      `商品同一性の確認が完了していない製品には商品リンクを設定できません: ${productId}`
    );
  }

  const result: ResolvedDeviceAffiliateLinks = {};
  if (configured.amazon) {
    result.amazon = validateAmazonAffiliateLink(configured.amazon, product.commerceIdentifiers?.asin);
  }
  if (configured.rakuten) {
    result.rakuten = validateRakutenLink(productId, configured.rakuten);
  }
  return result;
}
