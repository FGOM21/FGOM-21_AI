# FGOM21 AI

## Overview

FGOM21 AI is an open-source, 100% free, browser-first AI workspace for software engineering and interactive web creation. It provides chat, app generation, UI/UX tools, visual research, live media, GitHub exploration, and security review in one interface.

## Key Features

- **App Builder:** Generate applications and preview them across desktop, tablet, and mobile layouts.
- **AI Chat:** Use coding, analysis, research, and writing workflows in a persistent browser workspace.
- **UI/UX Studio:** Explore and build interface concepts with project-level design guidance.
- **Live Tools:** Use voice, screen sharing, and camera workflows where supported.
- **GitHub Explorer:** Browse repositories and inspect project structure in an interactive 3D view.
- **VS Code Environment:** Work with an embedded editor and development tools.
- **Security Scanner:** Run OWASP-oriented checks against application code.
- **Local Privacy:** Keep browser data local and use encrypted transfer keys instead of an account.
- **12 Languages:** Switch between Arabic, English, Japanese, German, French, Spanish, Hindi, Chinese, Korean, Turkish, Russian, and Portuguese.

## Technology

- React 19 and TypeScript
- Vite
- Node.js and Express
- Tailwind CSS
- Monaco Editor
- 3D Force Graph
- Docker

## Local Setup

```bash
git clone https://github.com/FGOM21/FGOM-21_AI.git
cd FGOM-21_AI
npm install
cp .env.example .env
npm run build
NODE_ENV=production node dist/server.cjs
```

Open `http://localhost:3001/`.

## Configuration

Review `.env.example` for available environment settings. API keys can be configured locally through the user interface or through supported environment variables.

## Project Files

- `README.md` - project entry point
- `DESIGN.md` - visual and component conventions
- `src/` - React application
- `server/` - backend modules
- `server.ts` - server entry point
- `public/` - static assets

## License

Released under the [MIT License](../LICENSE).
