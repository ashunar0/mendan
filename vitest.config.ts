import { cloudflareTest, readD1Migrations } from "@cloudflare/vitest-plugin";
import { defineConfig } from "vitest/config";

// 本番に適用するものと同じマイグレーションを、テスト用の D1 に適用する
const migrations = await readD1Migrations("./migrations");

export default defineConfig({
  plugins: [
    cloudflareTest({
      config: true,
      miniflare: { bindings: { TEST_MIGRATIONS: migrations, COOKIE_SECRET: "test-secret" } },
    }),
  ],
  test: {
    include: ["src/**/*.test.ts"],
    setupFiles: ["./test/apply-migrations.ts"],
  },
});
