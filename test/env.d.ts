declare global {
  namespace Cloudflare {
    interface Env {
      /** vitest.config.ts が渡すマイグレーション */
      TEST_MIGRATIONS: import("cloudflare:test").D1Migration[];
    }
  }
}

export {};
