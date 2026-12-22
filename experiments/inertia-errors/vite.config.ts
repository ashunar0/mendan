import devServer from '@hono/vite-dev-server'
import { defineConfig } from 'vite'

// INERTIA_PR2125=1 のときは、always() を足す PR（honojs/middleware#2125）のソースを使う
const alias = process.env.INERTIA_PR2125
  ? { '@hono/inertia': new URL('./vendor/inertia-pr2125.ts', import.meta.url).pathname }
  : undefined

export default defineConfig({
  resolve: { alias },
  // devServer が注入する /@vite/client だけで足りるので、React のプラグインは使わない
  plugins: [devServer({ entry: 'src/server.ts' })],
})
