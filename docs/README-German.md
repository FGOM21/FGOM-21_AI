# FGOM21 AI

## Übersicht

FGOM21 AI ist ein quelloffener, browserbasierter Arbeitsbereich für Softwareentwicklung und interaktive Webanwendungserstellung. Die Plattform vereint KI-Chat, App-Erstellung, UI/UX-Tools, visuelle Recherche, Live-Medien, GitHub-Explorer und Sicherheitsprüfungen.

## Hauptfunktionen

- App-Builder mit Desktop-, Tablet- und Mobilvorschau.
- KI-Chat für Programmierung, Analyse, Recherche und Textarbeiten.
- UI/UX-Studio nach den Projektkonventionen.
- Sprache, Bildschirmfreigabe und Kamera je nach Konfiguration.
- Interaktiver 3D-GitHub-Explorer.
- Integrierter Editor mit VS-Code-Erlebnis.
- Sicherheitsprüfungen nach OWASP-orientierten Regeln.
- Lokale Privatsphäre und verschlüsselte Übertragungsschlüssel.
- Oberfläche in 12 Sprachen.

## Lokale Installation

```bash
git clone https://github.com/FGOM21/FGOM-21_AI.git
cd FGOM-21_AI
npm install
cp .env.example .env
npm run build
NODE_ENV=production node dist/server.cjs
```

Öffne `http://localhost:3001/`.

## Lizenz

Veröffentlicht unter der [MIT-Lizenz](../LICENSE).
