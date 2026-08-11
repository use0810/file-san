# プロジェクトメモ

サンプルの横断ドキュメントです。 #project #sample

## 目的

Notion では弱かった「質問して根拠付きで辿る」体験を、Markdown + RAG で実現する。

## 関連

- オンボーディングは [[getting-started]] を参照
- API キーは `.env.local` に設定する

## 決定事項

- ストレージはローカルファイル（中身は開いた標準形式）
- AI は OpenAI 互換 API
- ベクトル索引は `data/index.json`

## 生きた引用

精算ルール:

![[notes/expense-policy.txt]]
