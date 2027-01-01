# FGOM21 AI

## Descripción

FGOM21 AI es un espacio de trabajo de código abierto para ingeniería de software y creación web directamente en el navegador. Combina chat con IA, generación de aplicaciones, herramientas UI/UX, investigación visual, herramientas en vivo, GitHub y revisión de seguridad.

## Funciones principales

- Creador de aplicaciones con vistas previas para escritorio, tablet y móvil.
- Chat con IA para programación, análisis, investigación y escritura.
- Estudio UI/UX con las convenciones visuales del proyecto.
- Voz, compartir pantalla y cámara según la configuración disponible.
- Explorador GitHub interactivo en 3D.
- Editor integrado con experiencia similar a VS Code.
- Revisiones de seguridad orientadas a OWASP.
- Privacidad local y claves de transferencia cifradas.
- Interfaz disponible en 12 idiomas.

## Instalación local

```bash
git clone https://github.com/FGOM21/FGOM-21_AI.git
cd FGOM-21_AI
npm install
cp .env.example .env
npm run build
NODE_ENV=production node dist/server.cjs
```

Abre `http://localhost:3001/`.

## Licencia

Publicado bajo la [Licencia MIT](../LICENSE).
