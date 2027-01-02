import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { pathToFileURL } from "node:url";

// 楽天アフィリエイトのリンク作成画面で選んだ写真だけをビルド用に取得する。
// 写真の差し替えは必ず目視で再確認し、商品リンクと併せて更新する。
export const photos = [
  {
    id: "audio-technica-at2035",
    url: "https://image.rakuten.co.jp/mikidj/cabinet/item_pa/49613101047335.jpg?_ex=240x240",
    hash: "e431a1b758e43dede21c9db7ca555710ca6c336ef5007da170ad63bd7f042eb0"
  },
  {
    id: "shure-sm7b",
    url: "https://thumbnail.image.rakuten.co.jp/@0_mall/shure-store/cabinet/wb79/42406088879.jpg?_ex=240x240",
    hash: "0b2784cee62116d2036420f795031fe243a74fcea4ab8093e8a0d159672c0f40"
  },
  {
    id: "shure-sm7db",
    url: "https://image.rakuten.co.jp/r-kojima/cabinet/n0000000911/0042406756860_3.jpg?_ex=240x240",
    hash: "d01501d03c18155c58813824b16d4d52acfb9c34e1429b557d2325a9f81386ed"
  },
  {
    id: "benq-zowie-xl2566x-plus",
    url: "https://thumbnail.image.rakuten.co.jp/@0_mall/benq-directshop/cabinet/monitor/xl2566xplus/imgrc0099581354.jpg?_ex=240x240",
    hash: "b950843115d55820a6a3112ee9028c810190574caaab876f2c0073d503da9a93"
  },
  {
    id: "benq-zowie-xl2586x-plus",
    url: "https://thumbnail.image.rakuten.co.jp/@0_mall/shoptsukumo/cabinet/pc20/0406622057017_1.jpg?_ex=240x240",
    hash: "85ab0f18b4fddd45f08ff8a92997d4c8a213ea9f4326873fcfb87d1fb0e63d3b"
  },
  {
    id: "logicool-pro-x2-superstrike",
    url: "https://thumbnail.image.rakuten.co.jp/@0_mall/logicool/cabinet/white/g-ppd-004wl-strk.jpg?_ex=240x240",
    hash: "1ff166982d2688767dbd6b3d2bce3a7bee824d95220739e71f2f4a6542b893cd"
  },
  {
    id: "sony-inzone-buds-wf-g700n",
    url: "https://thumbnail.image.rakuten.co.jp/@0_mall/akindo/cabinet/l51/wf-g700n-v.jpg?_ex=240x240",
    hash: "a7f5c38a9515b3ecd4c0a88ef8c626a88fb0c6e334388a526da6c442f901fac3"
  },
  {
    id: "sony-inzone-m10s-ii-sdm-27q102",
    url: "https://image.rakuten.co.jp/tanaka-denki/cabinet/sony/consumergoods/inzone-m10s-1.jpg?_ex=240x240",
    hash: "90a5a71bbefef311b2488b8b28766cd7628d2c7c1bf74cde084840e7d52e9d25"
  },
  {
    id: "apple-earpods-3-5mm",
    url: "https://thumbnail.image.rakuten.co.jp/@0_mall/087481ai/cabinet/nrmsimg5/2100000017102.jpg?_ex=240x240",
    hash: "37052d44dff1c1c7bc349fc023a35dfa254aadd5251702f4d099e9c55584d844"
  },
  {
    id: "razer-viper-v3-pro-faker-edition",
    url: "https://thumbnail.image.rakuten.co.jp/@0_mall/biccamera/cabinet/product/18251/00000015373406_a01.jpg?_ex=240x240",
    hash: "30399932811dcc2ad6fc2099dd9869511cbf424be9ef18973f84f99f3ebea583"
  },
  {
    id: "neumann-bcm-104",
    url: "https://thumbnail.image.rakuten.co.jp/@0_mall/shimamuragakki/cabinet/mt01136/mt0113615.jpg?_ex=240x240",
    hash: "2c030a59db0832a7c1d2c77fb3a49cc3b534b0019664465b622e1677408a457c"
  },
  {
    id: "magewell-pro-capture-dual-hdmi",
    url: "https://thumbnail.image.rakuten.co.jp/@0_mall/bc-direct-shop/cabinet/parts/magewell/imgrc0184106373.jpg?_ex=240x240",
    hash: "a7b5c0dfd2eb950363c1670c6b30c8f42ad7441ad98dfc245dbf067b36515df6"
  }
];

const directory = new URL("../src/assets/devices/", import.meta.url);
const digest = (bytes) => createHash("sha256").update(bytes).digest("hex");

export async function preparePhoto(photo, folder = directory, request = fetch) {
  const file = new URL(photo.id + ".webp", folder);
  try {
    if (digest(await readFile(file)) === photo.hash) return;
  } catch (error) {
    if (error.code !== "ENOENT") throw error;
  }
  const response = await request(photo.url, {
    headers: { Accept: "image/avif,image/webp,image/apng,image/svg+xml,image/*,*/*;q=0.8" },
    redirect: "error",
    signal: AbortSignal.timeout(30000)
  });
  if (!response.ok || response.headers.get("content-type")?.split(";")[0] !== "image/webp") {
    throw new Error("商品写真を取得できません: " + photo.id);
  }
  const bytes = new Uint8Array(await response.arrayBuffer());
  if (digest(bytes) !== photo.hash) {
    throw new Error("商品写真が確認済みの内容と異なります: " + photo.id);
  }
  await writeFile(file, bytes);
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  await mkdir(directory, { recursive: true });
  await Promise.all(photos.map((photo) => preparePhoto(photo)));
}
