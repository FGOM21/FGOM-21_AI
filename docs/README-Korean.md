# FGOM21 AI

## 개요

FGOM21 AI는 브라우저 기반의 오픈 소스 소프트웨어 엔지니어링 작업 공간입니다. AI 채팅, 앱 생성, UI/UX 도구, 시각적 리서치, 실시간 미디어, GitHub 탐색 및 보안 검사를 하나의 화면에 제공합니다.

## 주요 기능

- 데스크톱, 태블릿, 모바일 미리보기 지원 앱 빌더.
- 코딩, 분석, 리서치 및 문서 작성용 AI 채팅.
- 프로젝트 디자인 규칙을 따르는 UI/UX 스튜디오.
- 설정에 따른 음성, 화면 공유 및 카메라 기능.
- 인터랙티브 3D GitHub 탐색기.
- VS Code와 유사한 통합 편집기.
- OWASP 중심의 보안 검사.
- 로컬 개인정보 보호와 암호화된 전송 키.
- 12개 언어 인터페이스.

## 로컬 실행

```bash
git clone https://github.com/FGOM21/FGOM-21_AI.git
cd FGOM-21_AI
npm install
cp .env.example .env
npm run build
NODE_ENV=production node dist/server.cjs
```

브라우저에서 `http://localhost:3001/`을 엽니다.

## 라이선스

[MIT 라이선스](../LICENSE)로 배포됩니다.
