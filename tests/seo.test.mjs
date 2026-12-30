import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { SITE_CONFIG, shouldIncludeInSitemap } from "../site.config.mjs";
import { formatBirthday } from "../src/utils/birthday.ts";
import { getSchoolYear } from "../src/utils/generation.ts";
import {
  createRobotsTxt,
  getRobotsMetaContent,
  toAbsoluteUrl
} from "../src/utils/seo.ts";

assert.equal(SITE_CONFIG.name, "STREAMER AGE");
assert.equal(SITE_CONFIG.description, "配信者の年齢・世代・使用デバイス");
assert.equal(SITE_CONFIG.url, "https://streamerage.jp/");
assert.equal(SITE_CONFIG.indexingEnabled, true, "正式ドメインの検索掲載を有効にする");

assert.equal(
  toAbsoluteUrl(SITE_CONFIG.url, "/streamers/shaka/"),
  new URL("/streamers/shaka/", SITE_CONFIG.url).href
);

assert.equal(getRobotsMetaContent(false), "noindex, follow");
assert.equal(getRobotsMetaContent(true), "index, follow");
assert.equal(getRobotsMetaContent(true, true), "noindex, follow");

const prelaunchRobots = createRobotsTxt(SITE_CONFIG.url, false);
assert.match(prelaunchRobots, /Allow: \//);
assert.doesNotMatch(prelaunchRobots, /Disallow:/);
assert.ok(
  prelaunchRobots.includes(
    `Sitemap: ${new URL("/sitemap-index.xml", SITE_CONFIG.url).href}`
  )
);

const publicRobots = createRobotsTxt(SITE_CONFIG.url, true);
assert.match(publicRobots, /Allow: \//);
assert.doesNotMatch(publicRobots, /Disallow:/);
assert.equal(prelaunchRobots, publicRobots);

assert.equal(
  shouldIncludeInSitemap(`${SITE_CONFIG.url}streamers/shaka/`),
  true
);
assert.equal(
  shouldIncludeInSitemap(`${SITE_CONFIG.url}device-preview/`),
  false
);
assert.equal(
  shouldIncludeInSitemap(`${SITE_CONFIG.url}404/`),
  false
);
assert.equal(
  getRobotsMetaContent(
    true,
    !shouldIncludeInSitemap(`${SITE_CONFIG.url}device-preview/`)
  ),
  "noindex, follow"
);
assert.equal(
  shouldIncludeInSitemap(`${SITE_CONFIG.url}test/device-list/`),
  false
);
assert.equal(
  shouldIncludeInSitemap(`${SITE_CONFIG.url}__internal/`),
  false
);

const sitemap = readFileSync(
  new URL("../dist/client/sitemap-0.xml", import.meta.url),
  "utf8"
);
const sitemapIndex = readFileSync(
  new URL("../dist/client/sitemap-index.xml", import.meta.url),
  "utf8"
);
const robotsTxt = readFileSync(
  new URL("../dist/client/robots.txt", import.meta.url),
  "utf8"
);
const legacyOrigin = "https://streamer-age-site.sheryl1414.workers.dev";

assert.match(
  sitemapIndex,
  /<loc>https:\/\/streamerage\.jp\/sitemap-0\.xml<\/loc>/
);
assert.ok(!sitemapIndex.includes(legacyOrigin));
assert.ok(!sitemap.includes(legacyOrigin));
assert.ok(!robotsTxt.includes(legacyOrigin));
assert.ok(robotsTxt.includes("Sitemap: https://streamerage.jp/sitemap-index.xml"));
const sitemapUrls = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((match) => match[1]);
const expectedSitemapUrls = [];
const streamerDirectory = new URL("../src/data/streamers/", import.meta.url);
const profiles = readdirSync(streamerDirectory)
  .filter(name => name.endsWith(".json"))
  .map(name => JSON.parse(readFileSync(new URL(name, streamerDirectory), "utf8")));
for (const person of profiles) {
  const name = person.slug;
  const html = readFileSync(new URL(`../dist/client/streamers/${person.slug}/index.html`, import.meta.url), "utf8");
  const title = html.match(/<title>([^<]+)<\/title>/)?.[1] ?? "";
  const description = html.match(/<meta name="description" content="([^"]+)"/)?.[1] ?? "";
  const birthday = formatBirthday(person.birthDate, person.birthMonthDay);
  assert.doesNotMatch(title, /\d+歳/, name);
  assert.doesNotMatch(description, /\d+歳/, name);
  assert.equal(title.includes("使用デバイス"), Boolean(person.devices?.length), name);
  assert.equal(description.includes("使用デバイス"), Boolean(person.devices?.length), name);
  if (person.devices?.length) {
    const types = [...new Set(person.devices.map(device => device.type))];
    assert.ok(description.includes("使用デバイス" + person.devices.length + "件"), name);
    assert.ok(description.includes(types.slice(0, 3).join("、")), name);
    assert.ok(description.includes("出典付き"), name);
  }
  if (person.birthDate) {
    if (person.slug === "mondo") {
      const peers = profiles.filter(other =>
        other.slug !== person.slug && getSchoolYear(other.birthDate) === getSchoolYear(person.birthDate)
      );
      assert.equal(title, "Mondo（モンド）の年齢と誕生日｜同学年の配信者・使用デバイス | STREAMER AGE");
      assert.ok(description.startsWith(`${person.affiliation}所属のMondo（モンド）は${birthday}生まれ。`));
      assert.ok(description.includes(`同学年の配信者${peers.length}人`));
      for (const [field, value] of Object.entries({ title, description })) {
        assert.ok(html.includes(`property="og:${field}" content="${value}"`), name);
        assert.ok(html.includes(`name="twitter:${field}" content="${value}"`), name);
      }
    } else {
      assert.ok(title.includes("年齢・生年月日・同学年"), name);
    }
    assert.ok(description.includes(birthday + "生まれ"), name);
    assert.ok(description.includes(getSchoolYear(person.birthDate) + "年度生まれ"), name);
  } else {
    assert.ok(!title.includes("年齢") && !description.includes("年度生まれ"), name);
    assert.ok(description.includes("未確認"), name);
    if (person.birthMonthDay) assert.ok(description.includes(birthday), name);
  }
}

const generationYears = new Set(
  profiles.map(person => getSchoolYear(person.birthDate))
    .filter((year) => year !== null)
);
const generationPaths = [
  "/generations/",
  ...Array.from(generationYears, (year) => `/generations/${year}/`)
];

for (const path of generationPaths) {
  assert.ok(
    sitemap.includes(new URL(path, SITE_CONFIG.url).href),
    `${path}がサイトマップに含まれる`
  );
}

function collectPageAssets(directory) {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const entryPath = join(directory, entry.name);
    return entry.isDirectory()
      ? collectPageAssets(entryPath)
      : /\.(?:html|js|mjs|css)$/.test(entry.name)
        ? [entryPath]
        : [];
  });
}

const clientDirectory = fileURLToPath(
  new URL("../dist/client/", import.meta.url)
);
const pageAssets = collectPageAssets(clientDirectory);
const htmlFiles = pageAssets.filter((file) => file.endsWith(".html"));
for (const file of pageAssets) {
  assert.doesNotMatch(
    readFileSync(file, "utf8"),
    /ad-preview|広告プレビュー|adsbygoogle|googlesyndication\.com/i,
    relative(clientDirectory, file)
  );
}

// Astroが生成するキャッシュ設定と、静的ファイル共通の設定を両方確認する。
const headers = readFileSync(join(clientDirectory, "_headers"), "utf8");
const commonHeaders = headers.split(/^\/\*\r?\n/m)[1]?.split(/^\//m)[0] ?? "";
assert.match(commonHeaders, /X-Content-Type-Options: nosniff/);
assert.match(commonHeaders, /X-Frame-Options: DENY/);
assert.match(commonHeaders, /Referrer-Policy: strict-origin-when-cross-origin/);
assert.match(commonHeaders, /Permissions-Policy: camera=\(\), microphone=\(\), geolocation=\(\)/);
const csp = commonHeaders.match(/Content-Security-Policy: (.+)/)?.[1] ?? "";
const directives = csp.split(";").map((item) => item.trim());
for (const directive of [
  "base-uri 'none'",
  "object-src 'none'",
  "frame-ancestors 'none'",
  "form-action 'self'",
  "frame-src https://challenges.cloudflare.com"
]) {
  assert.ok(directives.includes(directive), directive);
}
assert.match(headers, /^\/_astro\/\*\s+Cache-Control: .*immutable/m);

assert.ok(htmlFiles.length > 0, "生成済みHTMLが存在する");

for (const htmlFile of htmlFiles) {
  const html = readFileSync(htmlFile, "utf8");
  const fileLabel = relative(clientDirectory, htmlFile);
  const isNotFoundPage = fileLabel === "404.html";
  const canonicalMatches = [
    ...html.matchAll(/<link rel="canonical" href="([^"]+)">/g)
  ];
  const ogUrlMatches = [
    ...html.matchAll(/<meta property="og:url" content="([^"]+)">/g)
  ];
  const robotsMatches = [
    ...html.matchAll(/<meta name="robots" content="([^"]+)">/g)
  ];

  assert.match(html, /<title>[^<]+<\/title>/, `${fileLabel}: title`);
  assert.match(
    html,
    /<meta name="description" content="[^"]+">/,
    `${fileLabel}: description`
  );
  for (const property of [
    "site_name",
    "locale",
    "type",
    "title",
    "description",
    "url"
  ]) {
    assert.match(
      html,
      new RegExp(`<meta property="og:${property}" content="[^"]+">`),
      `${fileLabel}: og:${property}`
    );
  }

  assert.equal(canonicalMatches.length, 1, `${fileLabel}: canonicalは1件`);
  assert.equal(ogUrlMatches.length, 1, `${fileLabel}: og:urlは1件`);
  assert.equal(robotsMatches.length, 1, `${fileLabel}: robots metaは1件`);

  const canonicalUrl = canonicalMatches[0][1];
  const pagePath = isNotFoundPage
    ? "/404/"
    : "/" + fileLabel.replaceAll("\\", "/").replace(/index\.html$/, "");
  assert.equal(
    canonicalUrl,
    new URL(pagePath, SITE_CONFIG.url).href,
    `${fileLabel}: canonicalは生成したページの正式URL`
  );
  assert.equal(ogUrlMatches[0][1], canonicalUrl, `${fileLabel}: og:url`);
  const listed = !isNotFoundPage;
  assert.equal(shouldIncludeInSitemap(canonicalUrl), listed, `${fileLabel}: 404以外は掲載対象`);
  if (listed) expectedSitemapUrls.push(canonicalUrl);
  assert.equal(
    robotsMatches[0][1],
    SITE_CONFIG.indexingEnabled && listed ? "index, follow" : "noindex, follow",
    `${fileLabel}: 検索掲載設定とrobotsが一致する`
  );
  assert.ok(!html.includes(legacyOrigin), `${fileLabel}: 暫定ドメインを含まない`);

  for (const [, href] of html.matchAll(/<a\b[^>]*\bhref="([^"]+)"/g)) {
    const url = new URL(href, SITE_CONFIG.url);
    if (url.origin !== "https://streamerage.jp") continue;

    const path = decodeURIComponent(url.pathname).replace(/^\//, "");
    const targetPath = url.pathname.endsWith("/")
      ? join(clientDirectory, path, "index.html")
      : join(clientDirectory, path);

    assert.ok(
      existsSync(targetPath),
      `${fileLabel}: 内部リンク ${href} の生成先が存在する`
    );
  }
}

assert.deepEqual(
  sitemapUrls.sort(),
  expectedSitemapUrls.sort(),
  "サイトマップには対象ページの正規URLだけを過不足なく1回ずつ掲載する"
);
console.log("seo tests: passed");
