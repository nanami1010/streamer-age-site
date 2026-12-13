import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { mkdtemp, readFile, readdir, rm, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { tmpdir } from "node:os";
import test from "node:test";

import {
  DESTINATION_ENV_NAME,
  GENERATED_CONFIG_PREFIX,
  astroGeneratedConfigPath,
  astroServerDirectory,
  createRestrictedConfig,
  createTemporaryConfig,
  getWranglerArguments,
  isValidDestination,
  parseJsonc,
  projectRoot,
  removeTemporaryConfig,
  validateAstroGeneratedConfig,
  wranglerCliPath
} from "../scripts/upload-staging.mjs";

const TEST_DESTINATION = "contact-test@example.invalid";
const scriptPath = join(projectRoot, "scripts", "upload-staging.mjs");
const GENERATED_BASE_CONFIG = {
  name: "streamer-age-site",
  main: "entry.mjs",
  assets: { directory: "../client", binding: "ASSETS" },
  kv_namespaces: [{ binding: "SESSION" }],
  images: { binding: "IMAGES" },
  send_email: [{ name: "CONTACT_EMAIL" }],
  ratelimits: [
    {
      name: "CONTACT_RATE_LIMITER",
      namespace_id: "test",
      simple: { limit: 3, period: 60 }
    }
  ],
  observability: { enabled: true }
};

async function createGeneratedConfigFixture() {
  const directory = await mkdtemp(join(tmpdir(), "streamer-age-wrangler-"));
  const sourceConfigPath = join(directory, "wrangler.json");
  await writeFile(
    sourceConfigPath,
    `${JSON.stringify(GENERATED_BASE_CONFIG, null, 2)}\n`,
    "utf8"
  );
  return { directory, sourceConfigPath };
}

test("CONTACT_EMAILだけに固定送信先を追加し、他のWrangler設定を維持する", async () => {
  const baseConfig = structuredClone(GENERATED_BASE_CONFIG);
  const restrictedConfig = createRestrictedConfig(baseConfig, TEST_DESTINATION);

  assert.equal(
    restrictedConfig.send_email.find(({ name }) => name === "CONTACT_EMAIL")
      .destination_address,
    TEST_DESTINATION
  );
  assert.equal(
    baseConfig.send_email.find(({ name }) => name === "CONTACT_EMAIL")
      .destination_address,
    undefined
  );

  const withoutRestriction = structuredClone(restrictedConfig);
  delete withoutRestriction.send_email.find(
    ({ name }) => name === "CONTACT_EMAIL"
  ).destination_address;
  assert.deepEqual(withoutRestriction, baseConfig);
});

test("Astro生成設定のエントリポイントと必要なBindingを検証する", () => {
  assert.doesNotThrow(() => validateAstroGeneratedConfig(GENERATED_BASE_CONFIG));

  const unresolvedEntry = {
    ...GENERATED_BASE_CONFIG,
    main: "@astrojs/cloudflare/entrypoints/server"
  };
  assert.throws(
    () => validateAstroGeneratedConfig(unresolvedEntry),
    /entry point is missing or unresolved/
  );

  const missingSession = structuredClone(GENERATED_BASE_CONFIG);
  missingSession.kv_namespaces = [];
  assert.throws(
    () => validateAstroGeneratedConfig(missingSession),
    /missing required bindings: SESSION/
  );
});

test("JSONCのコメントと末尾カンマを安全に解析する", () => {
  const config = parseJsonc(`{
    // line comment
    "name": "value,}",
    "nested": {
      "enabled": true, /* block comment */
    },
  }`);

  assert.deepEqual(config, {
    name: "value,}",
    nested: { enabled: true }
  });
});

test("未設定・不正な送信先ではアップロード前に停止する", () => {
  const missingEnvironment = { ...process.env };
  delete missingEnvironment[DESTINATION_ENV_NAME];
  const missing = spawnSync(process.execPath, [scriptPath, "--check"], {
    cwd: projectRoot,
    env: missingEnvironment,
    encoding: "utf8"
  });
  assert.notEqual(missing.status, 0);
  assert.match(missing.stderr, /is required; upload stopped/);

  for (const invalidDestination of [
    "not-an-email",
    "with space@example.invalid",
    "linebreak@example.invalid\r\nBcc:other@example.invalid",
    " leading@example.invalid"
  ]) {
    assert.equal(isValidDestination(invalidDestination), false);
  }
});

test("一時設定はAstro生成設定と同じディレクトリに作成して削除する", async () => {
  const fixture = await createGeneratedConfigFixture();
  const before = new Set(await readdir(fixture.directory));
  const temporaryPath = await createTemporaryConfig(TEST_DESTINATION, {
    sourceConfigPath: fixture.sourceConfigPath
  });
  try {
    assert.equal(dirname(temporaryPath), fixture.directory);
    assert.equal(existsSync(temporaryPath), true);
    const generated = parseJsonc(await readFile(temporaryPath, "utf8"));
    assert.equal(generated.main, "entry.mjs");
    assert.equal(generated.assets.directory, "../client");
    assert.equal(
      generated.send_email.find(({ name }) => name === "CONTACT_EMAIL")
        .destination_address,
      TEST_DESTINATION
    );
  } finally {
    await removeTemporaryConfig(temporaryPath);
    await rm(fixture.directory, { recursive: true, force: true });
  }
  assert.equal(existsSync(temporaryPath), false);
  assert.deepEqual(before, new Set(["wrangler.json"]));
});

test("本番用の一時設定はdist/server内でGit管理・公開アセットの対象外になる", () => {
  assert.equal(astroGeneratedConfigPath, join(astroServerDirectory, "wrangler.json"));
  assert.equal(astroServerDirectory, join(projectRoot, "dist", "server"));

  const ignoredPath = execFileSync(
    "git",
    [
      "check-ignore",
      "--no-index",
      join(astroServerDirectory, `${GENERATED_CONFIG_PREFIX}test.json`)
    ],
    { cwd: projectRoot, encoding: "utf8" }
  ).trim();
  assert.equal(ignoredPath.length > 0, true);
  assert.equal(
    astroServerDirectory.startsWith(join(projectRoot, "dist", "client")),
    false
  );
});

test("Wrangler引数はstaging向けVersion uploadだけを使用する", () => {
  const configPath = join(
    astroServerDirectory,
    ".wrangler.contact-binding.test.json"
  );
  const args = getWranglerArguments(configPath);

  assert.deepEqual(args.slice(0, 2), ["versions", "upload"]);
  assert.deepEqual(args.slice(2), [
    "--preview-alias",
    "staging",
    "--keep-vars",
    "--config",
    configPath
  ]);
  assert.equal(args.includes("deploy"), false);
  assert.equal(args.includes("versions deploy"), false);
  assert.equal(args.includes(TEST_DESTINATION), false);
  assert.equal(wranglerCliPath.includes(join("wrangler", "bin", "wrangler.js")), true);

  const dryRunArgs = getWranglerArguments(configPath, { dryRun: true });
  assert.deepEqual(dryRunArgs.slice(0, -1), args);
  assert.equal(dryRunArgs.at(-1), "--dry-run");
});
