# FGOM21 AI

## Visão geral

FGOM21 AI é um ambiente de trabalho de código aberto baseado em navegador para engenharia de software e criação web interativa. Reúne chat com IA, construção de aplicativos, ferramentas UI/UX, pesquisa visual, mídia ao vivo, exploração do GitHub e revisão de segurança.

## Recursos principais

- Criador de aplicativos com prévias para computador, tablet e celular.
- Chat com IA para programação, análise, pesquisa e escrita.
- Estúdio UI/UX seguindo as convenções de design do projeto.
- Voz, compartilhamento de tela e câmera conforme a configuração.
- Explorador GitHub interativo em 3D.
- Editor integrado com experiência semelhante ao VS Code.
- Verificações de segurança orientadas ao OWASP.
- Privacidade local e chaves de transferência criptografadas.
- Interface disponível em 12 idiomas.

## Configuração local

```bash
git clone https://github.com/FGOM21/FGOM-21_AI.git
cd FGOM-21_AI
npm install
cp .env.example .env
npm run build
NODE_ENV=production node dist/server.cjs
```

Abra `http://localhost:3001/`.

## Licença

Publicado sob a [Licença MIT](../LICENSE).
