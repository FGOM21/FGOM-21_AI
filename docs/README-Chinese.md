# FGOM21 AI

## 项目介绍

FGOM21 AI 是一个开源、基于浏览器的软件工程工作区，可用于 AI 聊天、应用构建、UI/UX 设计、可视化研究、实时媒体、GitHub 探索和安全审计。

## 核心功能

- 应用构建器，支持桌面、平板和移动端实时预览。
- 用于编程、分析、研究和写作的 AI 聊天。
- 按项目设计规范工作的 UI/UX 工作室。
- 根据配置使用语音、屏幕共享和摄像头。
- 可交互的 3D GitHub 仓库浏览器。
- 类似 VS Code 的内置编辑环境。
- 面向 OWASP 的安全检查。
- 本地隐私保护和加密传输密钥。
- 支持 12 种界面语言。

## 本地运行

```bash
git clone https://github.com/FGOM21/FGOM-21_AI.git
cd FGOM-21_AI
npm install
cp .env.example .env
npm run build
NODE_ENV=production node dist/server.cjs
```

在浏览器中打开 `http://localhost:3001/`。

## 许可证

基于 [MIT 许可证](../LICENSE) 发布。
