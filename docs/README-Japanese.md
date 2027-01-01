# FGOM21 AI

## 概要

FGOM21 AI は、ブラウザー上で動作するオープンソースのソフトウェア開発ワークスペースです。AIチャット、アプリ生成、UI/UX設計、ビジュアルリサーチ、ライブメディア、GitHub探索、セキュリティ監査を一つの画面に統合します。

## 主な機能

- デスクトップ、タブレット、モバイル表示に対応したアプリビルダー。
- コーディング、分析、調査、執筆向けのAIチャット。
- プロジェクトのデザイン規約に沿ったUI/UXスタジオ。
- 設定に応じた音声、画面共有、カメラ機能。
- インタラクティブな3D GitHubエクスプローラー。
- VS Codeに近い統合エディター。
- OWASPを意識したセキュリティチェック。
- ブラウザー内のローカルデータと暗号化転送キー。
- 12言語対応。

## ローカルセットアップ

```bash
git clone https://github.com/FGOM21/FGOM-21_AI.git
cd FGOM-21_AI
npm install
cp .env.example .env
npm run build
NODE_ENV=production node dist/server.cjs
```

ブラウザーで `http://localhost:3001/` を開きます。

## ライセンス

[MIT ライセンス](../LICENSE)で公開されています。
