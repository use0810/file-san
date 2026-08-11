# OpenAI / 互換 API

埋め込みとチャットに使います。 #config

## 必要な環境変数

`.env.local` に以下を設定してください。

```
OPENAI_API_KEY=sk-...
OPENAI_BASE_URL=          # 任意。互換エンドポイント用
OPENAI_CHAT_MODEL=gpt-4o-mini
OPENAI_EMBEDDING_MODEL=text-embedding-3-small
```

## 注意

API キーをリポジトリにコミットしないでください。
