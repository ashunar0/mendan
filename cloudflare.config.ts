import { bindings, defineConfig } from "cf/config";

export default defineConfig({
  worker: {
    name: "mendan",
    compatibilityDate: "2026-12-01",
    entrypoint: "./src/main.ts",
    env: {
      // id は仮の値。本番の D1 を作成したら、package.json の db:migrate とあわせて差し替える
      DB: bindings.d1({ name: "mendan", id: "00000000-0000-4000-8000-000000000000" }),
      // メンター用の Cookie の署名の鍵。手元の値は .dev.vars に書く（見本は .dev.vars.example）
      COOKIE_SECRET: bindings.secret(),
      // 合言葉の試行回数の制限。namespace は、同じ Cloudflare アカウントの中で重複しない整数にする
      PASSPHRASE_RATE_LIMITER: bindings.rateLimit({
        namespace: "20261225",
        simple: { limit: 10, period: 60 },
      }),
    },
  },
});
