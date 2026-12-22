import { bindings, defineConfig } from "cf/config";

export default defineConfig({
  worker: {
    name: "mendan",
    compatibilityDate: "2026-12-01",
    entrypoint: "./src/main.ts",
    env: {
      // id は仮の値。本番の D1 を作成したら、package.json の db:migrate とあわせて差し替える
      DB: bindings.d1({ name: "mendan", id: "00000000-0000-4000-8000-000000000000" }),
    },
  },
});
