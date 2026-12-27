export const SITE_CONFIG = Object.freeze({
  name: "STREAMER AGE",
  description: "配信者の年齢・世代・使用デバイス",
  url: "https://streamerage.jp/",
  indexingEnabled: true,
  contactEmail: null,
  services: Object.freeze({
    analytics: Object.freeze({ measurementId: "G-13RGW3E7L7" }),
    displayAdvertising: null,
    affiliatePrograms: [
      { id: "rakuten" },
      { id: "amazon", associateName: "STREAMER AGE" }
    ]
  }),
  sitemapExcludedPathPrefixes: [
    "/404/",
    "/device-preview/",
    "/preview/",
    "/test/",
    "/tests/",
    "/__"
  ]
});

export function shouldIncludeInSitemap(pageUrl) {
  const { pathname } = new URL(pageUrl);
  const normalizedPath = pathname.endsWith("/") ? pathname : `${pathname}/`;

  return !SITE_CONFIG.sitemapExcludedPathPrefixes.some((prefix) =>
    normalizedPath.startsWith(prefix)
  );
}
