# 入力エラーの画面を描き直すときの URL の検証

`docs/07-api.md` のエラー契約を決めるための検証用アプリ。本体のコードからは使わない。

## 実行方法

```bash
pnpm install --ignore-workspace
pnpm dev                                          # http://localhost:5387
playwright-cli open http://localhost:5387/s/override
playwright-cli --raw run-code --filename=check.js # 全シナリオを実行し、結果を出力する
```

`always()` は `@hono/inertia` 0.8.1 に入っていない。`always()` を足す PR（honojs/middleware#2125、コミット 874187a1）のソースで動かすには、`pnpm fetch:pr2125` を実行してから `pnpm dev:always` で起動する（`gh` が必要）。

## 比較した方法

URL の `:token` で切り替える（`src/server.ts`）。

| token | エラーのときの返し方 |
|---|---|
| `override` | `c.render` の第3引数で、画面の URL を指定して描き直す |
| `default` | URL を指定せずに描き直す（`Referer` の URL が使われる） |
| `redirect` | `errors` を Cookie に入れて、画面の URL にリダイレクトする |

`override-noref` と `default-noref` は、`Referrer-Policy: no-referrer` を付けて `Referer` が送られないようにしたもの。

## 結果

2026-12-22、Chromium、`@hono/inertia` 0.8.1、`@inertiajs/react` 3.12.0、`hono` 5.0.3 で確認。

| 確認項目 | `override`（`Referer` の有無は影響なし） | `default`（`Referer` あり） | `default`（`Referer` なし） | `redirect` |
|---|---|---|---|---|
| エラー表示後の URL | 送信元のまま | 送信元のまま | 送信先に変わる | 送信元のまま |
| 履歴の件数 | 増えない | 増えない | 1件増える | 増えない |
| 再読み込み | エラーが消えた画面 | エラーが消えた画面 | 404 | エラーが消えた画面 |
| 入力途中の値 | 残る | 残る | 残る | 残る |
| 送り直して成功 | エラーが消える | エラーが消える | エラーが消える | エラーが消える |
| 合言葉の画面（送信先の URL が違う） | `/m/:token` のまま | `/m/:token` のまま | `/m/:token/passphrase` に変わる | `/m/:token` のまま |
| `PUT` のエラー（`?mentor=A` つき） | クエリも含めて保つ | クエリも含めて保つ | `/m/:token/availabilities` に変わる | クエリも含めて保つ |
| エラー1回のリクエスト | 1回 | 1回 | 1回 | 2回 |

どの方法でも同じだったこと:

- `PUT` の成功時のリダイレクトは、`c.redirect` の 302 が 303 に直る
- 再読み込みすると、入力途中の値は消える
- 別の画面に移ってから戻ると、page の props の `errors` は残るが、入力値と `useForm` の `errors` は消える。`useForm` にキーを渡すと、どちらも残る（`default` で確認）

`only` を付けて一部だけ受け取るとき:

| 操作 | 0.8.1 | 0.8.1 で `only` に `errors` を含める | PR #2125 の `always()` |
|---|---|---|---|
| 送信してエラー | `errors` が届かず、エラーが表示されない | 届く | 届く |
| エラー表示後に再取得 | props に古い `errors` が残る | props の `errors` が空になる | props の `errors` が空になる |

再取得で props の `errors` が空になっても、`useForm` の `errors` は次の送信が成功するまで残る。
