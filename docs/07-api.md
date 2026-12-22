# API 設計

画面は Inertia で描く（`03-stack.md`）ので、ここに並ぶのは JSON の API ではなく、「画面を返すルート」と「フォームの送信を受けるルート」の2種類。

## 前提と方針

- **パスはリンクの文字列で組み立てる。** メンター用は `/m/:mentorToken`、受講生用は `/s/:studentToken`。日程調整の ID は URL に出さない。リンクの文字列が、そのまま開ける権限を表すため（`04-structure.md` の認証と認可）
- **フォームの送信が成功したら、画面のルートにリダイレクトする。** 送信の結果を画面に直接返さず、リダイレクト先の画面のルートで描き直す。再読み込みで二重に送信されないようにするため。`PUT` からのリダイレクトは `@hono/inertia` が 303 に直す
- **空き枠の保存は `PUT` にする。** そのメンター名の空き枠をまるごと置き換える操作で（`06-database.md` の空き枠の保存）、何度送っても結果が同じになるため
- **一覧のページ分けはしない。** 1つの日程調整の空き枠と回答は、多くても数十件のため
- **日時は UNIX 時間のミリ秒で受け渡す。** 日本時間への変換は画面で行う（`02-domain.md` の値の扱い）

## 認可ミドルウェア

| 名前 | 通す条件 | 落ちたとき |
|---|---|---|
| `mentorSchedule` | `:mentorToken` の日程調整があり、その日程調整の Cookie が正しい | 日程調整がなければ 404 の画面。Cookie がなければ、`GET` は S-10 を描き、それ以外は 403 |
| `studentSchedule` | `:studentToken` の日程調整がある | 404 の画面 |

Cookie は日程調整ごとに発行する。署名つき、`HttpOnly`、`Secure`、`SameSite=Lax`、`Path` はその日程調整のメンター用のパスに限る。

## エラー契約

| 場面 | 返し方 |
|---|---|
| リンクの文字列に当たる日程調整がない | 404 の画面 |
| 入力が正しくない、合言葉が違う、選択した日時が候補日時でなくなった | 送信元の画面を、`errors`（項目名 → 文言）つきで描き直す |
| Cookie がないのに、メンター用の更新を送った | 403 |

### 入力エラーの画面の描き直し

送信を受けたハンドラーが `c.render` で送信元の画面を描き直し、第3引数の `url` に**送信元の画面の URL** を必ず指定する。

```ts
return c.render('Student', { ...props, errors }, { url: `/s/${studentToken}` })
```

- `url` を省くと `Referer` の URL が使われる。`Referer` が届かないとアドレスバーが送信先の URL（`/s/:studentToken/responses` など）に変わり、再読み込みで 404 になる
- API-05 では `?mentor=` も含めて指定する
- 入力途中の値は `useForm` が保つので、サーバーから送り返さない。再読み込みすると、エラーも入力途中の値も消える
- 画面には `useForm` の `errors` を表示する。props の `errors` は、別の画面から戻ったときに、入力値が消えたあとも残るため
- `errors` を Cookie に入れて送信元にリダイレクトする方法は採らない。URL と入力値の動きは同じで、リクエストが1回増え、Cookie の受け渡しも要るため

`errors` を `always()` で包めば、`only` で一部だけ受け取るときにも必ず届く。ただし `always()` は `@hono/inertia` 0.8.1 にはまだない（honojs/middleware#2125）。リリースされるまでは包まずに渡し、`only` を使うときは `errors` も含める。含めないと、送信のエラーが表示されない。

検証の手順と結果は `experiments/inertia-errors/README.md` にある。

## エンドポイント一覧

**ID の規約**: `API-xx` は再採番も再利用もしない。追加は末尾 +1、廃止は「（廃止）」。

### 日程調整の作成

| ID | メソッド | パス | 必要な権限 | 説明 |
|---|---|---|---|---|
| API-01 | GET | `/` | なし | S-01 を描く |
| API-02 | POST | `/schedules` | なし | 日程調整を作り、Cookie を発行して `/m/:mentorToken` にリダイレクトする |

### メンター

| ID | メソッド | パス | 必要な権限 | 説明 |
|---|---|---|---|---|
| API-03 | GET | `/m/:mentorToken` | `mentorSchedule` | S-11 を描く。`?mentor=` があれば、そのメンター名の空き枠も渡す |
| API-04 | POST | `/m/:mentorToken/passphrase` | 日程調整があること | 合言葉が合えば Cookie を発行して `/m/:mentorToken` にリダイレクトする |
| API-05 | PUT | `/m/:mentorToken/availabilities` | `mentorSchedule` | あるメンター名の空き枠をまるごと置き換え、`/m/:mentorToken?mentor=` にリダイレクトする（INV-01、INV-05） |

- API-03 が S-11 に渡すもの：日程調整のタイトルと間隔、メンター名の一覧、選択中のメンター名の空き枠、回答（送信日時の新しい順）と、希望日時ごとの空いているメンター（`02-domain.md` の希望日時ごとの空いているメンター）
- API-04 は Cookie を確かめない（S-10 から呼ぶため）

### 受講生

| ID | メソッド | パス | 必要な権限 | 説明 |
|---|---|---|---|---|
| API-06 | GET | `/s/:studentToken` | `studentSchedule` | S-20 を描く。候補日時を渡す |
| API-07 | POST | `/s/:studentToken/responses` | `studentSchedule` | 回答を保存し、`/s/:studentToken/responses/:responseId` にリダイレクトする（INV-02、INV-04、INV-06、INV-07） |
| API-08 | GET | `/s/:studentToken/responses/:responseId` | `studentSchedule` | S-21 を描く。送った希望日時を渡す |

- API-06 が S-20 に渡すのは候補日時だけ。メンター名は渡さない（`01-requirements.md` D-03）
- API-08 は、回答がその日程調整のものでなければ 404 の画面

## 回答の送信の内部フロー

1. `studentSchedule` で日程調整を引く
2. 入力（受講生名、第1〜第3希望の開始日時）を zod で確かめる。第1希望がない、同じ日時が重複している、第2希望なしで第3希望だけが入っている、のどれかなら `errors` つきで S-20 を描き直す（INV-02、INV-06、INV-07）
3. 空き枠から、現在時刻を基準に候補日時を求める
4. 希望日時のどれかが候補日時になければ、`errors` つきで S-20 を描き直す（INV-04）
5. 回答と希望日時を1つのトランザクションで保存する（`06-database.md` の回答の送信）
6. API-08 のパスにリダイレクトする

## 型の共有

画面に渡す props の型は、`@hono/inertia` の Vite プラグインが生成する `pages.gen.ts` の `PageProps` を使う。フォームの入力のスキーマ（zod）は `domains/schedule/rules.ts` に置き、サーバーの入力チェックで使う。画面側で同じ型を定義し直さない。

## まだ決めていないこと

- 合言葉の総当たりへの対策（試行回数の制限）をするか
