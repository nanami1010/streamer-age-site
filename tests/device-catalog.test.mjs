import assert from "node:assert/strict";
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, sep } from "node:path";
import { pathToFileURL } from "node:url";
import { photos, preparePhoto } from "../scripts/prepare-device-photos.mjs";
import test from "node:test";
import {
  DEVICE_AFFILIATE_LINKS,
  getDeviceAffiliateLinks
} from "../src/config/device-affiliate-links.ts";
import {
  DEVICE_PRODUCTS,
  createDeviceIdentityKey,
  getDeviceProduct,
  getDeviceLabel,
  isValidJan,
  deviceMatchesProductDefinition
} from "../src/config/device-products.ts";
import {
  getDeviceSourceBadgeLabel,
  getDeviceSourceLabel
} from "../src/config/device-sources.ts";
import {
  formatDeviceDate,
  formatDeviceDateTime,
  getVisibleDeviceDateItems
} from "../src/utils/device-date.ts";
import { createDeviceCatalog } from "../src/lib/device-catalog.ts";
import { amazonDisclosure, getAmazonDisclosure } from "../src/lib/affiliate-disclosure.ts";

const streamers = readdirSync(new URL("../src/data/streamers/", import.meta.url))
  .filter((fileName) => fileName.endsWith(".json"))
  .map((fileName) =>
    JSON.parse(
      readFileSync(
        new URL(`../src/data/streamers/${fileName}`, import.meta.url),
        "utf8"
      )
    )
  );

test("105件の掲載記録を86製品にまとめる", () => {
  const catalog = createDeviceCatalog(streamers);

  assert.equal(catalog.length, 86);
  assert.equal(
    catalog.reduce((total, device) => total + device.usages.length, 0),
    105
  );
});

test("86製品のproductIdと製品情報が一意である", () => {
  assert.equal(DEVICE_PRODUCTS.length, 86);
  assert.equal(
    new Set(DEVICE_PRODUCTS.map((product) => product.productId)).size,
    86
  );
  assert.equal(
    new Set(DEVICE_PRODUCTS.map(createDeviceIdentityKey)).size,
    86
  );
});

test("JANは8桁・13桁のチェックデジットを確認し、先頭ゼロを保持する", () => {
  assert.ok(isValidJan("96385074"));
  assert.ok(isValidJan("0042406756860"));
  for (const invalid of ["96385075", "42406756860", "0042406756861", "496131010473X"]) {
    assert.equal(isValidJan(invalid), false);
  }
});

test("登録した型番とJANを照合し、楽天の店舗固有の商品番号も検証する", () => {
  for (const [id, model, jan, code] of [
    ["audio-technica-at2035", "AT2035", "4961310104733"],
    ["shure-sm7b", "SM7B", undefined, "r42406088879"],
    ["shure-sm7db", "SM7DB", "0042406756860"],
    ["benq-zowie-xl2566k", "XL2566K"],
    ["benq-zowie-xl2586x-plus", "XL2586X+", undefined, "6622057019"],
    ["sony-inzone-e9", "IER-G900"],
    ["sony-inzone-buds-wf-g700n", "WF-G700N/V", undefined, "wf-g700n-v"],
    ["sony-inzone-m10s-ii-sdm-27q102", "SDM-27Q102", undefined, "sdm-27q10s2"]
  ]) {
    const commerce = getDeviceProduct(id)?.commerceIdentifiers;
    assert.equal(commerce?.modelNumber, model);
    assert.equal(commerce?.jan, jan);
    assert.equal(commerce?.rakutenProductCode, code);
    assert.equal(Boolean(getDeviceAffiliateLinks(id)?.rakuten), Boolean(jan || code));
  }
  const monitor = getDeviceProduct("benq-zowie-xl2566x-plus");
  assert.equal(monitor.commerceIdentifiers.rakutenProductCode, "monitor-xl2566xplus");
  assert.equal(monitor.commerceIdentifiers.jan, undefined);
  assert.equal(getDeviceProduct("sony-inzone-m10s-sdm-27q10s")?.commerceIdentifiers, undefined);
});

test("105件すべてが製品台帳のproductIdと正しく紐づく", () => {
  const devices = streamers.flatMap((streamer) => streamer.devices ?? []);

  assert.equal(devices.length, 105);
  assert.equal(devices.every(deviceMatchesProductDefinition), true);
  assert.equal(new Set(devices.map((device) => device.productId)).size, 86);
});

test("同一型番だけをまとめ、異なる世代を分離する", () => {
  const catalog = createDeviceCatalog(streamers);
  const m10s = catalog.find(
    (device) => device.productName === "INZONE M10S（SDM-27Q10S）"
  );
  const m10sSecondGeneration = catalog.find(
    (device) => device.productName === "INZONE M10S II（SDM-27Q102）"
  );

  assert.deepEqual(
    m10s?.usages.map((usage) => usage.streamerName),
    ["1tappy", "Dep", "k4sen", "SHAKA", "ta1yo"]
  );
  assert.equal(m10s?.productId, "sony-inzone-m10s-sdm-27q10s");
  assert.equal(
    m10sSecondGeneration?.productId,
    "sony-inzone-m10s-ii-sdm-27q102"
  );
  assert.notEqual(m10s?.productId, m10sSecondGeneration?.productId);
  assert.equal(m10sSecondGeneration?.usages.length, 1);
  assert.equal(m10sSecondGeneration?.usages[0].streamerName, "k4sen");
});

test("型番や色・エディションの違う製品の購入リンクを流用しない", () => {
  const catalog = createDeviceCatalog(streamers);
  for (const [id, other] of [
    ["sony-inzone-buds", "sony-inzone-buds-wf-g700n"],
    ["razer-viper-v3-pro", "razer-viper-v3-pro-faker-edition"],
    ["shure-se846", "shure-se846-clear"],
    ["logicool-pro-x-superlight-2", "logicool-pro-x-superlight-2-white"]
  ]) {
    const item = catalog.find((device) => device.productId === id);
    assert.equal(item?.affiliateLinks, null, id);
    assert.ok(catalog.some((device) => device.productId === other), other);
  }
  const buds = catalog.find((device) => device.productId === "sony-inzone-buds");
  assert.equal(buds.identityStatus, "needs-review");
  assert.deepEqual(buds.usages.map((usage) => usage.streamerSlug).sort(), [
    "clutch-fi", "wokka", "yukio"
  ]);
});

test("QuietComfort 20の接続先別バリエーションを誤統合しない", () => {
  const catalog = createDeviceCatalog(streamers);
  const qc20 = catalog.find(
    (device) => device.productName === "QuietComfort 20（QC20）"
  );
  const qc20Apple = catalog.find(
    (device) => device.productName === "QuietComfort 20（Appleデバイス向け）"
  );

  assert.deepEqual(
    qc20?.usages.map((usage) => usage.streamerSlug),
    ["cpt", "francisco", "ras"]
  );
  assert.deepEqual(
    qc20Apple?.usages.map((usage) => usage.streamerSlug),
    ["spygea"]
  );
  assert.notEqual(qc20?.productId, qc20Apple?.productId);
});

test("同一製品のAT2035を2人の掲載記録としてまとめる", () => {
  const catalog = createDeviceCatalog(streamers);
  const at2035 = catalog.find(
    (device) => device.productName === "AT2035"
  );

  assert.deepEqual(
    at2035?.usages.map((usage) => usage.streamerSlug),
    ["shomaru7", "spygea"]
  );
});

test("配信者ごとの使用確認日・検証日・出典を保持する", () => {
  const catalog = createDeviceCatalog(streamers);
  const m10s = catalog.find(
    (device) => device.productName === "INZONE M10S（SDM-27Q10S）"
  );
  const shakaUsage = m10s?.usages.find(
    (usage) => usage.streamerSlug === "shaka"
  );

  assert.equal(shakaUsage?.usageConfirmedAt, "2025-11-27");
  assert.equal(shakaUsage?.sourceType, "directStatement");
  assert.equal(shakaUsage?.sourceUpdatedAt, undefined);
  assert.equal(shakaUsage?.lastVerifiedAt, "2026-11-12");
  assert.equal(
    shakaUsage?.sourceUrl,
    "https://www.youtube.com/watch?v=gS4lbJ347vM&t=718s"
  );
});

test("Nightbot由来93件はコマンド更新日時と使用確認日を分離する", () => {
  const catalog = createDeviceCatalog(streamers);
  const channelCommandUsages = catalog.flatMap((device) =>
    device.usages.filter((usage) => usage.sourceType === "channelCommand")
  );

  assert.equal(channelCommandUsages.length, 93);
  assert.equal(
    channelCommandUsages.every((usage) => usage.sourceUpdatedAt !== undefined),
    true
  );
  assert.equal(
    channelCommandUsages.every((usage) => usage.sourceCommand?.startsWith("!")),
    true
  );
  assert.equal(
    channelCommandUsages.every((usage) => usage.usageConfirmedAt === undefined),
    true
  );
  assert.equal(
    getDeviceSourceLabel("channelCommand"),
    "配信チャンネルの公開コマンド"
  );
  assert.equal(
    getDeviceSourceBadgeLabel("channelCommand"),
    "公開コマンド"
  );
  assert.equal(
    channelCommandUsages.every((usage) => /^\d{4}-\d{2}-\d{2}$/.test(usage.lastVerifiedAt)),
    true
  );
  assert.equal(
    catalog
      .find((device) => device.productId === "bose-quietcomfort-20-apple")
      ?.usages.find((usage) => usage.streamerSlug === "spygea")
      ?.lastVerifiedAt,
    "2026-11-12"
  );
});

test("本人発言・本人管理サイト由来12件は使用確認日だけを保持する", () => {
  const catalog = createDeviceCatalog(streamers);
  const usageConfirmedRecords = catalog.flatMap((device) =>
    device.usages.filter((usage) => usage.sourceType !== "channelCommand")
  );

  assert.equal(usageConfirmedRecords.length, 12);
  assert.equal(
    usageConfirmedRecords.every(
      (usage) =>
        usage.usageConfirmedAt !== undefined &&
        usage.sourceUpdatedAt === undefined
    ),
    true
  );
});

test("同一配信者・同一製品の掲載記録は重複しない", () => {
  const records = streamers.flatMap((streamer) =>
    (streamer.devices ?? []).map((device) =>
      `${streamer.slug}\u0000${device.productId}`
    )
  );

  assert.equal(new Set(records).size, records.length);
});

test("カード表面の日付種別とJST変換を区別する", () => {
  assert.equal(formatDeviceDate("2026-01-01"), "2026年1月1日");
  assert.equal(
    formatDeviceDateTime("2026-03-23T19:29:50.152Z"),
    "2026年3月24日"
  );
  assert.deepEqual(
    getVisibleDeviceDateItems({
      sourceType: "channelCommand",
      sourceUpdatedAt: "2026-03-23T19:29:50.152Z",
      lastVerifiedAt: "2026-11-10"
    }),
    [
      {
        kind: "sourceUpdatedAt",
        label: "公開コマンド更新日",
        dateTime: "2026-03-23T19:29:50.152Z",
        formattedDate: "2026年3月24日"
      }
    ]
  );
});

test("複数の日付と日付未登録時の出典確認日を正しく返す", () => {
  assert.deepEqual(
    getVisibleDeviceDateItems({
      sourceType: "officialMaterial",
      usageConfirmedAt: "2026-10-09",
      sourceUpdatedAt: "2026-10-10T16:00:00.000Z",
      lastVerifiedAt: "2026-11-10"
    }).map(({ kind, label, formattedDate }) => ({
      kind,
      label,
      formattedDate
    })),
    [
      {
        kind: "usageConfirmedAt",
        label: "使用確認日",
        formattedDate: "2026年10月9日"
      },
      {
        kind: "sourceUpdatedAt",
        label: "出典更新日",
        formattedDate: "2026年10月11日"
      }
    ]
  );
  assert.deepEqual(
    getVisibleDeviceDateItems({
      sourceType: "officialMaterial",
      lastVerifiedAt: "2026-11-10"
    }),
    [
      {
        kind: "lastVerifiedAt",
        label: "出典確認日",
        dateTime: "2026-11-10",
        formattedDate: "2026年11月10日"
      }
    ]
  );
});

test("新規公開コマンド記録は配信者ごとのコマンドと更新日時を保持する", () => {
  const catalog = createDeviceCatalog(streamers);
  const shakaController = catalog
    .find((device) => device.productId === "grapht-command-trigger-for-pc")
    ?.usages.find((usage) => usage.streamerSlug === "shaka");
  const rionMouse = catalog
    .find(
      (device) =>
        device.productId === "razer-viper-v3-pro-sentinels-edition"
    )
    ?.usages.find((usage) => usage.streamerSlug === "rion");

  assert.equal(shakaController?.sourceCommand, "!controller");
  assert.equal(
    shakaController?.sourceUpdatedAt,
    "2026-09-21T18:11:19.609Z"
  );
  assert.equal(shakaController?.usageConfirmedAt, undefined);
  assert.equal(rionMouse?.sourceCommand, "!mouse");
  assert.equal(rionMouse?.sourceUpdatedAt, "2025-12-22T06:20:50.507Z");
  assert.equal(
    DEVICE_PRODUCTS.find(
      (product) => product.productId === "grapht-command-trigger-for-pc"
    )?.identityStatus,
    "needs-review"
  );
  assert.match(shakaController?.verificationNote ?? "", /型番.*確定できません/);
});

test("Amazon商品リンクは表示名ではなくproductIdで解決する", () => {
  const productId = "sony-inzone-m10s-ii-sdm-27q102";
  const links = {
    [productId]: {
      amazon: {
        url: "https://www.amazon.co.jp/dp/B0GW82217C?tag=test-22",
        issuedBy: "associates-toolbar"
      }
    }
  };

  assert.deepEqual(getDeviceAffiliateLinks(productId, links), {
    amazon: links[productId].amazon.url
  });
  assert.equal(getDeviceAffiliateLinks("sony-inzone-m10s-sdm-27q10s", links), null);
});

test("Amazon商品リンクはHTTPS・許可ホスト・タグを検証する", () => {
  const productId = "razer-deathadder-v3-pro";
  const createLinks = (url) => ({
    [productId]: {
      amazon: { url, issuedBy: "associates-toolbar" }
    }
  });

  assert.throws(
    () => getDeviceAffiliateLinks(productId, createLinks("http://www.amazon.co.jp/dp/TEST?tag=test-22")),
    /HTTPS URL/
  );
  assert.throws(
    () => getDeviceAffiliateLinks(productId, createLinks("https://example.com/product?tag=test-22")),
    /許可されていないホスト/
  );
  assert.throws(
    () => getDeviceAffiliateLinks(productId, createLinks("https://www.amazon.co.jp/dp/TEST")),
    /アソシエイトタグ/
  );
  assert.deepEqual(
    getDeviceAffiliateLinks(
      productId,
      createLinks("https://amzn.asia/d/example")
    ),
    { amazon: "https://amzn.asia/d/example" }
  );
  for (const url of [
    "https://www.amazon.co.jp/s?tag=test-22",
    "https://www.amazon.co.jp/dp/TESTASIN01?tag=%20",
    "https://www.amazon.co.jp/dp/TESTASIN01?tag=test-22&tag=second-22",
    "https://www.amazon.co.jp:8443/dp/TESTASIN01?tag=test-22",
    "https://amzn.to/"
  ]) {
    assert.throws(() => getDeviceAffiliateLinks(productId, createLinks(url)), /Amazon/);
  }
});

test("Amazonの広告開示は公開名と有効な商品リンクが揃ったときに生成する", () => {
  const programs = [{ id: "amazon", associateName: "テストサイト" }];
  const links = {
    "steelseries-apex-pro-tkl-jp": {
      amazon: {
        url: "https://www.amazon.co.jp/dp/B0829F2MSQ?tag=test-22",
        issuedBy: "associates-toolbar"
      }
    }
  };
  assert.equal(getAmazonDisclosure([], {}), null);
  assert.equal(getAmazonDisclosure(programs, links),
    "Amazonのアソシエイトとして、テストサイトは適格販売により収入を得ています。");
  assert.throws(() => getAmazonDisclosure([], links), /広告プログラム/);
  assert.throws(() => getAmazonDisclosure(programs, {}), /商品リンク/);
  assert.throws(() => getAmazonDisclosure([{ id: "amazon", associateName: " " }], links), /公開用/);
  assert.throws(() => getAmazonDisclosure([...programs, ...programs], links), /広告プログラム/);
  assert.throws(() => getAmazonDisclosure(programs, { unknown: {} }), /製品台帳/);
  assert.throws(() => getAmazonDisclosure(programs, { "steelseries-apex-pro-tkl-jp": {} }), /未設定/);
  assert.throws(() => getAmazonDisclosure(programs, {
    "steelseries-apex-pro-tkl-jp": {
      amazon: { url: "https://amzn.to/example", issuedBy: "unknown" }
    }
  }), /発行元/);
});

test("台帳にASINがある場合は通常URLの製品番号を照合し、発行URLを保持する", () => {
  const id = "steelseries-apex-pro-tkl-jp";
  const resolve = (path) => {
    const url = "https://www.amazon.co.jp/" + path + "?tag=test-22";
    return getDeviceAffiliateLinks(id, {
      [id]: { amazon: { url, issuedBy: "associates-toolbar" } }
    })?.amazon;
  };
  for (const path of ["dp/B0829F2MSQ", "product-name/dp/B0829F2MSQ/ref=test", "gp/product/B0829F2MSQ"]) {
    assert.equal(resolve(path), "https://www.amazon.co.jp/" + path + "?tag=test-22");
  }
  assert.throws(() => resolve("dp/B000000000"), /ASIN/);
  assert.throws(() => resolve("dp/B0829F2MSQX"), /ASIN/);
  assert.throws(() => resolve("s"), /ASIN/);
});

test("商品同一性が未確認の製品にはAmazonリンクを設定できない", () => {
  const productId = "sony-inzone-m10s-sdm-27q10s";
  const links = {
    [productId]: {
      amazon: {
        url: "https://www.amazon.co.jp/dp/TESTASIN?tag=test-22",
        issuedBy: "associates-toolbar"
      }
    }
  };

  assert.throws(
    () => getDeviceAffiliateLinks(productId, links),
    /商品同一性の確認が完了していない製品/
  );
});

test("XL2566Kには専用のAmazonリンクだけを付け、XL2566X+との入れ違いを拒否する", () => {
  const id = "benq-zowie-xl2566k";
  const other = DEVICE_AFFILIATE_LINKS["benq-zowie-xl2566x-plus"];
  const monitor = createDeviceCatalog(streamers).find((device) => device.productId === id);
  assert.equal(monitor.affiliateLinks.rakuten, undefined);
  assert.equal(new URL(monitor.affiliateLinks.amazon).pathname, "/dp/B0BJKGR3LQ");
  assert.throws(() => getDeviceAffiliateLinks(id, { [id]: { amazon: other.amazon } }), /ASIN/);
  assert.throws(() => getDeviceAffiliateLinks(id, { [id]: { rakuten: other.rakuten } }), /楽天/);
});

test("SM7BとSM7dBの掲載者、楽天店舗、Amazon単品を取り違えない", () => {
  const catalog = createDeviceCatalog(streamers);
  for (const [id, slug, other] of [
    ["shure-sm7b", "mother3", "shure-sm7db"],
    ["shure-sm7db", "vodka", "shure-sm7b"]
  ]) {
    const mic = catalog.find((item) => item.productId === id);
    assert.deepEqual(mic.usages.map((usage) => usage.streamerSlug), [slug]);
    const wrong = DEVICE_AFFILIATE_LINKS[other];
    assert.throws(() => getDeviceAffiliateLinks(id, { [id]: { amazon: wrong.amazon } }), /ASIN/);
    assert.throws(() => getDeviceAffiliateLinks(id, { [id]: { rakuten: wrong.rakuten } }), /楽天/);
  }
});

test("makibaのXL2586X+にXL2566X+のショップやASINを流用できない", () => {
  const id = "benq-zowie-xl2586x-plus";
  const item = createDeviceCatalog(streamers).find(d => d.productId === id);
  assert.deepEqual(item.usages.map(u => u.streamerSlug), ["makiba"]);
  const previous = DEVICE_AFFILIATE_LINKS["benq-zowie-xl2566x-plus"];
  const { rakuten } = DEVICE_AFFILIATE_LINKS[id];
  assert.ok(rakuten.includes(encodeURIComponent("https://item.rakuten.co.jp/shoptsukumo/6622057019/")));
  assert.throws(() => getDeviceAffiliateLinks(id, { [id]: { amazon: previous.amazon } }), /ASIN/);
  for (const wrong of [previous.rakuten, rakuten.replace("shoptsukumo", "benq-directshop"),
    rakuten.replace("6622057019", "monitor-xl2566xplus")]) {
    assert.throws(() => getDeviceAffiliateLinks(id, { [id]: { rakuten: wrong } }), /楽天/);
  }
});

test("Amazonは対象11製品の単品ASINに限定し、広告開示と登録を揃える", () => {
  const ids = ["apple-earpods-3-5mm", "audio-technica-at2035", "benq-zowie-xl2566k", "benq-zowie-xl2566x-plus", "benq-zowie-xl2586x-plus", "logicool-pro-x2-superstrike", "magewell-pro-capture-dual-hdmi", "neumann-bcm-104", "shure-sm7b", "shure-sm7db", "sony-inzone-m10s-ii-sdm-27q102"];
  assert.deepEqual(Object.keys(DEVICE_AFFILIATE_LINKS).filter(id => DEVICE_AFFILIATE_LINKS[id].amazon).sort(), ids);
  assert.equal(amazonDisclosure, "Amazonのアソシエイトとして、STREAMER AGEは適格販売により収入を得ています。");
  for (const [index, id] of ids.entries()) {
    const asin = ["B0D7GV4H51", "B092HZTM47", "B0BJKGR3LQ", "B0DJQG25DW", "B0DW47NBFH", "B0GGWQ7HZ2", "B01E2N9TK2", "B004ZXNN66", "B0002E4Z8M", "B0CCSVYWMH", "B0GW82217C"][index];
    const issued = new URL(getDeviceAffiliateLinks(id).amazon);
    assert.equal(issued.origin, "https://www.amazon.co.jp");
    assert.equal(issued.pathname, "/dp/" + asin);
    assert.equal(getDeviceProduct(id).commerceIdentifiers.asin, asin);
    const other = DEVICE_AFFILIATE_LINKS[ids[(index + 1) % ids.length]].amazon;
    assert.throws(() => getDeviceAffiliateLinks(id, { [id]: { amazon: other } }), /ASIN/);
  }
});

test("SE846に商品リンクを付けない", () => {
  const se846 = DEVICE_PRODUCTS.find(
    (product) => product.productId === "shure-se846-clear"
  );
  const shomaru7Se846 = streamers
    .find((streamer) => streamer.slug === "shomaru7")
    ?.devices?.find((device) => device.productId === "shure-se846-clear");

  assert.equal(se846?.identityStatus, "needs-review");
  assert.equal(se846?.commerceIdentifiers, undefined);
  assert.equal(getDeviceAffiliateLinks("shure-se846-clear"), null);
  assert.equal(
    shomaru7Se846?.sourceUrl,
    "https://nightbot.tv/t/shomaru7/commands"
  );
  assert.equal(shomaru7Se846?.sourceCommand, "!earphone");
  assert.equal(shomaru7Se846?.usageConfirmedAt, undefined);
  assert.equal(shomaru7Se846?.lastVerifiedAt, "2026-11-13");
  assert.match(shomaru7Se846?.verificationNote ?? "", /SE535.*要確認/);
});

test("楽天は確認した製品、店舗、商品番号と発行形式の組み合わせだけを受け付ける", () => {
  const id = "audio-technica-at2035";
  const html = DEVICE_AFFILIATE_LINKS[id].rakuten;
  const other = DEVICE_AFFILIATE_LINKS["shure-sm7db"].rakuten;
  assert.deepEqual(Object.keys(DEVICE_AFFILIATE_LINKS).filter(id => DEVICE_AFFILIATE_LINKS[id].rakuten).sort(), ["apple-earpods-3-5mm", id, "benq-zowie-xl2566x-plus", "benq-zowie-xl2586x-plus", "logicool-pro-x2-superstrike", "magewell-pro-capture-dual-hdmi", "neumann-bcm-104", "razer-viper-v3-pro-faker-edition", "shure-sm7b", "shure-sm7db", "sony-inzone-buds-wf-g700n", "sony-inzone-m10s-ii-sdm-27q102"]);
  assert.equal(getDeviceAffiliateLinks(id).rakuten.label, "AT2035を楽天市場で見る");
  const monitorId = "benq-zowie-xl2566x-plus";
  const monitor = DEVICE_AFFILIATE_LINKS[monitorId].rakuten;
  assert.throws(() => getDeviceAffiliateLinks(monitorId, {
    [monitorId]: { rakuten: monitor.replace("monitor-xl2566xplus", "monitor-xl2566k") }
  }), /楽天/);
  const mouseId = "logicool-pro-x2-superstrike";
  const mouse = DEVICE_AFFILIATE_LINKS[mouseId].rakuten;
  assert.equal(getDeviceProduct(mouseId).commerceIdentifiers.modelNumber, "G-PPD-004WL-STRK");
  assert.throws(() => getDeviceAffiliateLinks(mouseId, {
    [mouseId]: { rakuten: mouse.replace("g-ppd-004wl-strk", "g-ppd-004wl-strkda") }
  }), /楽天/);
  for (const rakuten of [
    html.replace("mikidj", "different"),
    html.replace("4961310104733", "0042406756860"),
    html.replace("https:", "http:"),
    html.replace('target="', 'title="extra" target="'),
    html.replace("sponsored ", ""),
    html.replace("AT2035", "在庫あり AT2035"),
    html + "<span></span>",
    other.replace("SM7dB", "AT2035")
  ]) {
    assert.throws(() => getDeviceAffiliateLinks(id, { [id]: { rakuten } }), /楽天/);
  }
});

test("商品名の末尾から完全一致の型番だけを分け、色と世代を残す", () => {
  assert.deepEqual(getDeviceLabel("sony-inzone-buds-wf-g700n", "INZONE Buds Glass Purple（WF-G700N/V）"),
    { name: "INZONE Buds Glass Purple", suffix: "（WF-G700N/V）" });
  assert.equal(getDeviceLabel("sony-inzone-m10s-ii-sdm-27q102", "INZONE M10S II（SDM-27Q102）").name, "INZONE M10S II");
  assert.equal(getDeviceLabel("sony-inzone-m10s-ii-sdm-27q102", "INZONE M10S（SDM-27Q10S）").suffix, "");
  assert.equal(getDeviceLabel("bose-quietcomfort-20-apple", "QuietComfort 20（Appleデバイス向け）").suffix, "");
});

test("初代M10Sや色違いのイヤホンへ誘導しない", () => {
  const buds = "sony-inzone-buds-wf-g700n";
  const monitor = "sony-inzone-m10s-ii-sdm-27q102";
  assert.equal(getDeviceAffiliateLinks("sony-inzone-m10s-sdm-27q10s"), null);
  assert.equal(getDeviceAffiliateLinks(buds).amazon, undefined);
  for (const [id, code, wrong] of [[buds, "wf-g700n-v", "wf-g700n-b"], [monitor, "sdm-27q10s2", "sdm-27q10s"]]) {
    const issued = DEVICE_AFFILIATE_LINKS[id].rakuten;
    assert.throws(() => getDeviceAffiliateLinks(id, { [id]: { rakuten: issued.replace(code, wrong) } }), /楽天/);
  }
});

test("EarPodsは3.5mm版、ViperはFaker Editionの販売先だけに限定する", () => {
  const pods = "apple-earpods-3-5mm";
  const faker = "razer-viper-v3-pro-faker-edition";
  assert.equal(getDeviceProduct(pods).commerceIdentifiers.modelNumber, "MWU53FE/A");
  assert.equal(getDeviceProduct(faker).commerceIdentifiers.modelNumber, "RZ01-05120500-R3M1");
  assert.equal(getDeviceAffiliateLinks(faker).amazon, undefined);
  const amazon = DEVICE_AFFILIATE_LINKS[pods].amazon;
  assert.throws(() => getDeviceAffiliateLinks(pods, {
    [pods]: { amazon: { ...amazon, url: amazon.url.replace("B0D7GV4H51", "B0DCJGJ1K8") } }
  }), /ASIN/);
  for (const [id, shop, code] of [[pods, "087481ai", "2100000017102"], [faker, "biccamera", "8886419334934"]]) {
    const html = DEVICE_AFFILIATE_LINKS[id].rakuten;
    assert.ok(decodeURIComponent(html).includes("https://item.rakuten.co.jp/" + shop + "/" + code + "/"));
    assert.throws(() => getDeviceAffiliateLinks(id, { [id]: { rakuten: html.replace(code, "other") } }), /楽天/);
  }
});

test("BCM 104の黒色版やPro Capture Dual HDMIの4K版に誘導しない", () => {
  const mic = "neumann-bcm-104";
  const card = "magewell-pro-capture-dual-hdmi";
  const amazon = DEVICE_AFFILIATE_LINKS[mic].amazon;
  assert.equal(getDeviceProduct(mic).commerceIdentifiers.modelNumber, "008483");
  assert.equal(getDeviceProduct(card).commerceIdentifiers.modelNumber, "11080");
  assert.throws(() => getDeviceAffiliateLinks(mic, {
    [mic]: { amazon: { ...amazon, url: amazon.url.replace("B004ZXNN66", "B0D6S257BF") } }
  }), /ASIN/);
  for (const [id, path] of [[mic, "shimamuragakki/mt0113615"], [card, "bc-direct-shop/pro-capture-dual-hdmi"]]) {
    const html = DEVICE_AFFILIATE_LINKS[id].rakuten;
    assert.ok(decodeURIComponent(html).includes("https://item.rakuten.co.jp/" + path + "/"));
    assert.throws(() => getDeviceAffiliateLinks(id, {
      [id]: { rakuten: html.replace(encodeURIComponent(path), encodeURIComponent(path + "-4k-plus-lt")) }
    }), /楽天/);
  }
});

test("全HTMLで楽天12製品・Amazon11製品の発行リンクと掲載先を照合する", () => {
  const root = new URL("../dist/client/", import.meta.url);
  const at = DEVICE_AFFILIATE_LINKS["audio-technica-at2035"].rakuten;
  const sm7b = DEVICE_AFFILIATE_LINKS["shure-sm7b"].rakuten;
  const sm = DEVICE_AFFILIATE_LINKS["shure-sm7db"].rakuten;
  const monitor = DEVICE_AFFILIATE_LINKS["benq-zowie-xl2566x-plus"].rakuten;
  const xl2586 = DEVICE_AFFILIATE_LINKS["benq-zowie-xl2586x-plus"].rakuten;
  const mouse = DEVICE_AFFILIATE_LINKS["logicool-pro-x2-superstrike"].rakuten;
  const buds = DEVICE_AFFILIATE_LINKS["sony-inzone-buds-wf-g700n"].rakuten;
  const sony = DEVICE_AFFILIATE_LINKS["sony-inzone-m10s-ii-sdm-27q102"].rakuten;
  const earPods = DEVICE_AFFILIATE_LINKS["apple-earpods-3-5mm"].rakuten;
  const faker = DEVICE_AFFILIATE_LINKS["razer-viper-v3-pro-faker-edition"].rakuten;
  const mic = DEVICE_AFFILIATE_LINKS["neumann-bcm-104"].rakuten;
  const card = DEVICE_AFFILIATE_LINKS["magewell-pro-capture-dual-hdmi"].rakuten;
  const pages = new Map([
    ["devices/index.html", [at, sm, sm7b, monitor, xl2586, mouse, buds, sony, earPods, faker, mic, card]],
    ["streamers/k4sen/index.html", [buds, sony, faker, mic]],
    ["streamers/shaka/index.html", [card]],
    ["streamers/1tappy/index.html", [earPods]],
    ["streamers/ta1yo/index.html", [mouse]],
    ["streamers/laz/index.html", [monitor]],
    ["streamers/makiba/index.html", [xl2586]],
    ["streamers/shomaru7/index.html", [at]],
    ["streamers/spygea/index.html", [at]],
    ["streamers/mother3/index.html", [sm7b]],
    ["streamers/vodka/index.html", [sm]]
  ]);
  const xl2566kPages = new Set([
    "devices/index.html",
    "streamers/clutch-fi/index.html",
    "streamers/gon/index.html",
    "streamers/mother3/index.html",
    "streamers/tttcheekyttt/index.html"
  ]);
  for (const file of readdirSync(root, { recursive: true })) {
    if (!file.endsWith(".html")) continue;
    const key = file.replaceAll("\\", "/");
    const content = readFileSync(new URL(key, root), "utf8");
    const expected = pages.get(key) ?? [];
    assert.equal(content.match(/href="https:\/\/hb\.afl\.rakuten\.co\.jp\//g)?.length ?? 0, expected.length, key);
    for (const tag of expected) assert.ok(content.includes(tag), key);
    const amazon = Object.values(DEVICE_AFFILIATE_LINKS)
      .filter(link => link.amazon && expected.includes(link.rakuten))
      .map(link => link.amazon.url);
    if (xl2566kPages.delete(key)) {
      amazon.push(DEVICE_AFFILIATE_LINKS["benq-zowie-xl2566k"].amazon.url);
      assert.ok(content.includes("新品・中古の区分と保証条件"), key);
    } else {
      assert.ok(!content.includes("新品・中古の区分と保証条件"), key);
    }
    const anchors = content.match(/<a [^>]*href="https:\/\/www\.amazon\.co\.jp\/dp\/[^"]+"[^>]*>/g) ?? [];
    assert.equal(anchors.length, amazon.length, key);
    for (const url of amazon) {
      assert.ok(anchors.some(tag => tag.includes(url.replaceAll("&", "&amp;")) &&
        tag.includes('rel="sponsored nofollow noopener"')), key);
    }
    if (amazon.length || ["index.html", "disclosure/index.html"].includes(key)) {
      assert.ok(content.includes(amazonDisclosure), key);
    }
    if (key.startsWith("streamers/") && !amazon.length) assert.ok(!content.includes(amazonDisclosure), key);
    pages.delete(key);
  }
  assert.equal(pages.size, 0);
  assert.equal(xl2566kPages.size, 0);
});

test("楽天の商品写真は確認済みのWebPだけを再利用し、差し替えや別形式を拒否する", async (t) => {
  const folder = pathToFileURL(mkdtempSync(join(tmpdir(), "streamerage-photo-")) + sep);
  t.after(() => rmSync(folder, { recursive: true, force: true }));
  const webp = { headers: { "content-type": "image/webp" } };
  assert.deepEqual(photos.map((photo) => photo.id).sort(), Object.keys(DEVICE_AFFILIATE_LINKS).filter(id => DEVICE_AFFILIATE_LINKS[id].rakuten).sort());
  for (const photo of photos) {
    const file = new URL(photo.id + ".webp", folder);
    const bytes = readFileSync(new URL("../src/assets/devices/" + photo.id + ".webp", import.meta.url));
    await assert.rejects(preparePhoto(photo, folder, async () => new Response("invalid", webp)), /確認済み/);
    await assert.rejects(preparePhoto(photo, folder, async () => new Response("error")), /取得/);
    assert.equal(existsSync(file), false);
    await preparePhoto(photo, folder, async (url, options) => {
      assert.ok(["https://image.rakuten.co.jp", "https://thumbnail.image.rakuten.co.jp"].includes(new URL(url).origin));
      assert.equal(options.redirect, "error");
      return new Response(bytes, webp);
    });
    assert.ok(readFileSync(file).equals(bytes));
    await preparePhoto(photo, folder, () => assert.fail("確認済みの写真を再取得しています"));
  }
});
