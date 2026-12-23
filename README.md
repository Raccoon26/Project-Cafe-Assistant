# Project Cafe Assistant

한국어·일본어 댓글 초안을 검토하고 편집하는 Chrome 및 Microsoft Edge용 Manifest V3 확장 프로그램입니다. Windows 10/11을 대상으로 합니다. 저장소는 MIT 라이선스를 사용합니다. [라이선스](LICENSE)

**DEV-02 · READY_WITH_LIMITATIONS**. 수동 입력, 로컬 Mock 생성·편집·복사와 함께 한국어·일본어 로컬 문체 학습, 수동 프로필과 가져오기·내보내기를 지원합니다. Gemini 실연결과 네이버 자동 읽기·삽입은 정책 및 무료 자격 확인이 필요해 배포에서 잠겨 있습니다. 등록은 사용자가 네이버 화면에서 직접 합니다. [기술 조사](docs/TECHNICAL-RESEARCH.md) · [DEV-02 결과](docs/DEV-02-COMPLETION.md)

## 설치

1. GitHub Actions의 `project-cafe-assistant-zips` 산출물에서 Chrome용 `project-cafe-assistant-chrome.zip` 또는 Edge용 `project-cafe-assistant-edge.zip`을 받습니다.
2. 선택한 ZIP을 풀고 `manifest.json`이 직접 들어 있는 폴더를 확인합니다.
3. Chrome은 `chrome://extensions`, Edge는 `edge://extensions`에서 개발자 모드를 켭니다. **압축해제된 확장 프로그램을 로드합니다**를 눌러 해당 폴더를 선택합니다.
4. 확장 아이콘을 열어 **예시 불러오기**로 시작합니다. 사용하는 브라우저 정책이 개발자 모드를 제한하는 경우 그 브라우저에서 설치 가능 여부를 확인합니다.

## 개발

Node.js 22.13 이상인 22.x 또는 Node.js 24 이상과 npm이 필요합니다. 패키징에는 Python 3, 브라우저 통합 테스트에는 Playwright Chromium 또는 호환 Chromium이 필요합니다.

```sh
npm ci
npm run typecheck
npm run lint
npm test
npm run verify
npx playwright install chromium
npm run test:browser
npm run package
```

`dist/`는 개발 테스트용, `build/unpacked/`는 배포 ZIP과 같은 압축 해제 폴더입니다. 기본 통합 테스트는 Playwright가 지정한 Chrome for Testing을 사용합니다. 관리 정책이나 자체 Chromium 빌드에 따라 명령행에서 테스트 확장을 로드할 수 있는 환경이 필요합니다. 원문·키·브라우저 프로필·개인 학습 데이터는 Git에 추가하지 않습니다.

## 문서

| 문서 | 내용 |
| --- | --- |
| [사용자 안내](docs/USER-GUIDE.md) | 설정, Mock, Gemini 키와 무료 자격 |
| [요구사항](docs/PROJECT-REQUIREMENTS.md) | 기능·품질 요구사항 |
| [아키텍처](docs/ARCHITECTURE.md) | 구성 비교 및 MIT 채택 |
| [기술 조사](docs/TECHNICAL-RESEARCH.md) | 공식 문서 및 네이버 정책 |
| [Gemini 무료 플랜](docs/GEMINI-FREE-TIER.md) | 모델, 비용, 약관과 사용량 |
| [보안과 개인정보](docs/SECURITY-PRIVACY.md) | 데이터와 권한 제한 |
| [문체 학습](docs/STYLE-LEARNING.md) | 향후 로컬 프로필·동의 설계 |
| [UI 명세](docs/UI-SPECIFICATION.md) | 화면과 상호작용 설계 |
| [개발 로드맵](docs/DEVELOPMENT-ROADMAP.md) | DEV-00~03 계획 |
| [테스트 계획](docs/TEST-PLAN.md) | 합성 검증 및 Windows 검증 |
| [DEV-00 결과](docs/DEV-00-COMPLETION.md) | PR #1 검토와 정책 조사 |
| [DEV-01 결과](docs/DEV-01-COMPLETION.md) | 빌드, 테스트와 미검증 항목 |
| [DEV-02 준비](docs/DEV-02-PREPARATION.md) | 구현 전에 확인할 인터페이스와 전제 |
| [문체 분석](docs/STYLE-ALGORITHM.md) | 한국어·일본어 분석과 생성 설정 |
| [학습 데이터 스키마](docs/LEARNING-SCHEMA.md) | 로컬 IndexedDB, 백업과 삭제 |
| [DEV-02 검증](docs/DEV-02-VALIDATION.md) | Mock 품질 및 보안 검증 |
| [DEV-02 성능](docs/DEV-02-PERFORMANCE.md) | 100·1,000·10,000건 실측 |
| [DEV-03 준비](docs/DEV-03-PREPARATION.md) | 실기기·정책·모델 검증 전제 |
