# データベース設計

## 前提

- DB は Cloudflare D1（SQLite）、drizzle で扱う（`03-stack.md`）
- テーブル名とカラム名は英語の snake_case、テーブル名は複数形
- 主キーは、日程調整・空き枠・回答はランダムな文字列（UUID）。希望日時は回答と順位の複合主キー
- 論理削除はしない。日程調整を消すと、属するものはすべて消える

### 型マッピング

| ドメインの型 | この DB での表現 | 備考 |
|---|---|---|
| 日時 | `INTEGER`（UNIX 時間のミリ秒） | 比較と並べ替えを数値で行う。日本時間への変換は表示のときだけ行う（`02-domain.md` の値の扱い） |
| 間隔 | `INTEGER`（分。30 か 60） | |
| 順位 | `INTEGER`（1〜3） | |
| リンクの文字列 | `TEXT`（128 ビットの乱数を base64url にしたもの） | |
| 合言葉 | `TEXT`（PBKDF2 のハッシュとソルトをまとめた文字列） | 平文は保存しない（`04-structure.md` の認証と認可） |

## ER 図

```mermaid
erDiagram
    schedules ||--o{ availabilities : "空き枠"
    schedules ||--o{ responses : "回答"
    responses ||--|{ preferences : "希望日時"
```

## テーブル定義

### schedules（日程調整）

```sql
CREATE TABLE schedules (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  interval_minutes INTEGER NOT NULL CHECK (interval_minutes IN (30, 60)),
  passphrase_hash TEXT NOT NULL,
  mentor_token TEXT NOT NULL UNIQUE,
  student_token TEXT NOT NULL UNIQUE,
  created_at INTEGER NOT NULL
);
```

- `mentor_token` と `student_token` の UNIQUE は、リンクから日程調整を引くためのインデックスを兼ねる

### availabilities（空き枠）

```sql
CREATE TABLE availabilities (
  id TEXT PRIMARY KEY,
  schedule_id TEXT NOT NULL REFERENCES schedules(id) ON DELETE CASCADE,
  mentor_name TEXT NOT NULL,
  starts_at INTEGER NOT NULL,
  ends_at INTEGER NOT NULL,
  CHECK (starts_at < ends_at)
);
CREATE INDEX availabilities_schedule_mentor ON availabilities (schedule_id, mentor_name);
```

- インデックスは、日程調整の空き枠の一覧（候補日時の導出、回答の確認）と、メンター名ごとの空き枠の一覧（空き枠の登録）のため
- `ON DELETE CASCADE`：空き枠は日程調整に属し、単独では意味がない（`02-domain.md` のエンティティ間の関係）
- CHECK は INV-01

### responses（回答）

```sql
CREATE TABLE responses (
  id TEXT PRIMARY KEY,
  schedule_id TEXT NOT NULL REFERENCES schedules(id) ON DELETE CASCADE,
  student_name TEXT NOT NULL,
  submitted_at INTEGER NOT NULL
);
CREATE INDEX responses_schedule_submitted ON responses (schedule_id, submitted_at);
```

- インデックスは、回答を送信日時の新しい順に並べるため
- `ON DELETE CASCADE`：空き枠と同じ理由

### preferences（希望日時）

```sql
CREATE TABLE preferences (
  response_id TEXT NOT NULL REFERENCES responses(id) ON DELETE CASCADE,
  rank INTEGER NOT NULL CHECK (rank IN (1, 2, 3)),
  starts_at INTEGER NOT NULL,
  PRIMARY KEY (response_id, rank)
);
```

- 主キー `(response_id, rank)` は INV-03
- `starts_at` は空き枠を参照せず、送った時点の値で持つ（`02-domain.md` の希望日時）。空き枠があとで消されても残る

## 不変条件と実装場所の対応

| ID | 内容 | 守る場所 |
|---|---|---|
| INV-01 | 空き枠の開始日時は、終了日時より前 | DB CHECK（`availabilities`）とアプリ（空き枠の保存。入力チェック） |
| INV-02 | 回答は第1希望の希望日時を必ず持つ | アプリ（回答の送信。入力に第1希望がなければ受け付けない） |
| INV-03 | 1つの回答の中で、希望日時の順位は重複しない | スキーマの形（`preferences` の主キー）。回答の送信では、順位を配列の位置で決めるので重複しない |
| INV-04 | 希望日時の開始日時は、回答を送った時点の候補日時のどれかである | アプリ（回答の送信。空き枠から候補日時を求めて確かめる） |
| INV-05 | 空き枠の開始日時と終了日時は、毎時 0分か30分 | アプリ（空き枠の保存。入力チェック） |
| INV-06 | 1つの回答の中で、希望日時の開始日時は重複しない | アプリ（回答の送信。入力チェック） |
| INV-07 | 第3希望の希望日時を持つ回答は、第2希望の希望日時も持つ | アプリ（回答の送信。順位を配列の位置で決めるので、入力の形で守られる） |
| INV-08 | 空き枠は、日本時間の1日の 8:00〜24:00 に収まる | アプリ（空き枠の保存。入力チェック） |

INV-04 は、確かめてから保存するまでの間に空き枠が消されると破れうる。希望日時は日時の値で持ち、空いているメンターが0人になっても表示できるので（`02-domain.md` の希望日時ごとの空いているメンター）、更新の SQL の条件には含めない。

## 状態を変える操作のトランザクション境界

### 日程調整の作成

1. `schedules` に1行追加する

### 空き枠の保存

あるメンター名の空き枠を、画面で選択した内容にまるごと置き換える。連続して選択されたセルは、1つの空き枠にまとめてから保存する。

1. `availabilities` から、その日程調整とメンター名の行を削除する
2. 選択された時間帯を `availabilities` に追加する。D1 は1つの SQL に渡せる値が100個までなので、20行ずつに分ける

1 と 2 は D1 の batch で1つのトランザクションにする。途中で失敗して、空き枠が消えたままにならないようにするため。

### 回答の送信

1. 入力の希望日時が1〜3件で、同じ日時が重複していないかを確かめる（INV-02、INV-06）
2. その日程調整の `availabilities` を取得して候補日時を求め、希望日時がすべて含まれるかを確かめる（トランザクションの外。INV-04）
3. `responses` に1行、`preferences` に1〜3行を追加する

3 は D1 の batch で1つのトランザクションにする。希望日時のない回答が残らないようにするため。

## 主要クエリ

### 日程調整を引く — S-10、S-11、S-20

```sql
SELECT * FROM schedules WHERE mentor_token = ?;   -- S-10、S-11
SELECT * FROM schedules WHERE student_token = ?;  -- S-20
```

### 候補日時のもとになる空き枠 — S-20

```sql
SELECT mentor_name, starts_at, ends_at FROM availabilities WHERE schedule_id = ?;
```

候補日時の計算はアプリで行う（`02-domain.md` の候補日時）。

### メンター名の一覧と、自分の空き枠 — S-11 の「空き枠」のタブ

```sql
SELECT DISTINCT mentor_name FROM availabilities WHERE schedule_id = ? ORDER BY mentor_name;
SELECT starts_at, ends_at FROM availabilities WHERE schedule_id = ? AND mentor_name = ? ORDER BY starts_at;
```

### 回答と希望日時 — S-11 の「回答」のタブ

```sql
SELECT r.id, r.student_name, r.submitted_at, p.rank, p.starts_at
FROM responses r JOIN preferences p ON p.response_id = r.id
WHERE r.schedule_id = ?
ORDER BY r.submitted_at DESC, p.rank;
```

希望日時ごとの空いているメンターは、上の空き枠の一覧とあわせてアプリで求める（`02-domain.md` の希望日時ごとの空いているメンター）。

## まだ決めていないこと

- 日程調整をいつ、誰が消すか（`02-domain.md` から持ち越し）
