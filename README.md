# ファイルさん

ローカルストレージ（md / txt / csv / json / pdf / xlsx / docx）+ 根拠付き案内。

Windows / Mac どちらでも同じ手順で動きます（ブラウザアプリです）。

## 必要なもの

- [Node.js 20 以上](https://nodejs.org/)（LTS 推奨）
- OpenAI API キー（AI案内・意味検索用。閲覧・編集だけなら後でも可）

### Mac での Node 入れ方

1. [nodejs.org](https://nodejs.org/) から LTS を入れる  
   または Homebrew:

```bash
brew install node
```

2. 確認:

```bash
node -v
npm -v
```

## セットアップ（Windows / Mac 共通）

プロジェクトフォルダで:

```bash
npm install
cp .env.example .env.local
```

`.env.local` に API キーを書く:

```
OPENAI_API_KEY=sk-...
```

起動:

```bash
npm run dev
```

ブラウザで http://localhost:3000

止めるときはターミナルで `Ctrl + C`（Mac も同じ）。

## デスクトップアプリ（exe / dmg）

ブラウザではなく、Windows のインストーラ / ポータブル exe、Mac の dmg を作れます。

```bash
npm install

# Windows で exe を作る（この PC で実行）
npm run dist:win

# Mac で dmg を作る（必ず Mac 上で実行）
npm run dist:mac
```

成果物は `release/` に出ます。

- Windows: `ファイルさん Setup x.x.x.exe`（インストーラ）と portable exe
- Mac: `ファイルさん-x.x.x.dmg`

**注意:** dmg は macOS 上でしか作れません。Windows から Mac 用をクロスビルドはできません。

初回起動後、文書と API キーは次の場所です。

- Windows: `ドキュメント\ファイルさん\`
- Mac: `書類/ファイルさん/`

`storage/` がファイル本体、`.env.local` に `OPENAI_API_KEY` を書きます。

開発中にウィンドウで試す:

```bash
npm run electron:dev
```

## Windows のストレージを Mac で使う

このアプリはフォルダごと持ち運べます。

1. このプロジェクト一式を USB / iCloud / Git で Mac へコピー  
2. Mac 側で `npm install` → `npm run dev`  
3. 文書の実体は `vault/`、索引は `data/`（再インデックスで作り直せる）

`node_modules` と `.next` はコピー不要（OS が違うので、先方で入れ直す）。

## 対応形式

| 形式 | 表示 | 編集 | RAG |
|------|------|------|-----|
| `.md` | プレビュー | ○ | ○ |
| `.txt` | テキスト | ○ | ○ |
| `.csv` | 表UI | ○ | 行バッチで索引 |
| `.json` | テキスト | ○ | ○ |
| `.xlsx` | シートつき表UI | ○ | シート/行で索引 |
| `.pdf` | ビューア | 閲覧のみ | 抽出テキスト |
| `.docx` | HTMLプレビュー | 閲覧のみ | 抽出テキスト |

## 使い方

1. ストレージ（`vault/`）にファイルを置く、または UI から新規 / アップロード
2. Markdown は「書く」で `/引用` `/表` `/聞く` が使える
3. 「再インデックス」
4. AI 案内に質問 → 出典付き回答
5. 横断検索（文字一致 / 意味+文字）

## 構成

- `vault/` … ストレージ本体（ドキュメント）
- `data/` … ベクトル索引（gitignore）
- `src/lib/` … 抽出・チャンク・埋め込み・検索
