# HYPER DERBY

競馬予想シミュレーションゲーム（ゲーム内ポイントのみ・換金不可）。React + Vite（JavaScript）、Canvas 2D。

```
npm install
npm run dev      # 開発サーバー
npm run build    # dist/ に静的ファイルを出力
npm test         # Vitest（ロジックのテスト）
```

## 構成
- `src/core/`   UIに依存しない純粋ロジック（すべてシード付きで再現可能）
  - `generator` 馬・レース生成 / `popularity` NPC人気投票 / `odds` オッズ / `betting` 馬券展開・的中判定
  - `payout` 払戻 / `raceEngine` 着順決定（オッズに依存しない） / `commentary` 実況生成
- `src/render/` Canvas描画・再生制御（結果は読むだけで変更しない）
- `src/ui/`     画面 / `src/storage/` localStorage保存（書き出し・読み込み対応）

## 仕様メモ
- 払戻率は全券種80%、最低オッズ1.1倍。購入は100pt単位、上限なし。
- 購入ポイントは発走時に確定精算（再読み込みでやり直せない）。
- 履歴は直近200レース。リプレイは保存したシードから再現。
- ポイントが100pt未満でリセット可（成績は残る）。
