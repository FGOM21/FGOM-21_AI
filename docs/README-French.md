# FGOM21 AI

## Présentation

FGOM21 AI est un espace de travail open source dédié à l'ingénierie logicielle et à la création web dans le navigateur. Il réunit le chat IA, la génération d'applications, les outils UI/UX, la recherche, les outils temps réel, GitHub et les analyses de sécurité.

## Fonctionnalités principales

- Créateur d'applications avec aperçus ordinateur, tablette et mobile.
- Chat IA pour le code, l'analyse, la recherche et la rédaction.
- Studio UI/UX avec conventions de conception du projet.
- Voix, partage d'écran et caméra selon les configurations disponibles.
- Explorateur GitHub interactif en 3D.
- Éditeur intégré inspiré de VS Code.
- Vérifications de sécurité orientées OWASP.
- Confidentialité locale et clés de transfert chiffrées.
- Interface disponible en 12 langues.

## Installation locale

```bash
git clone https://github.com/FGOM21/FGOM-21_AI.git
cd FGOM-21_AI
npm install
cp .env.example .env
npm run build
NODE_ENV=production node dist/server.cjs
```

Ouvrez `http://localhost:3001/`.

## Licence

Publié sous la [Licence MIT](../LICENSE).
