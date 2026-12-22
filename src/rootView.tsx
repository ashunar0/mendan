import { type RootView, serializePage } from "@hono/inertia";
import { renderToString } from "react-dom/server";
import { Link, ReactRefresh, Script, ViteClient } from "vite-ssr-components/react";

/** 最初に返す HTML。画面は client.tsx がブラウザで描く */
export const rootView: RootView = (page) =>
  `<!DOCTYPE html>${renderToString(
    <html lang="ja">
      <head>
        <meta charSet="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <title>日程調整</title>
        <ViteClient />
        <ReactRefresh />
        <Link href="/src/index.css" rel="stylesheet" />
        <Script src="/src/client.tsx" />
      </head>
      <body>
        <script
          data-page="app"
          type="application/json"
          dangerouslySetInnerHTML={{ __html: serializePage(page) }}
        />
        <div id="app" />
      </body>
    </html>,
  )}`;
