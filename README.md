# Project Cafe Assistant

현재 탭에서 선택한 네이버 카페 게시글을 바탕으로 댓글 초안을 만드는 개인용 브라우저 확장 프로그램을 설계합니다. 사용자는 후보를 검토하고 수정한 뒤 댓글 입력창에 삽입할 수 있습니다. 댓글 등록은 네이버 화면에서 사용자가 직접 수행합니다.

Windows 10/11의 Chrome과 Microsoft Edge를 대상으로 합니다. DEV-00는 요구사항과 설계 단계입니다. 설치 가능한 확장 프로그램과 실행 서비스는 DEV-01 이후에 제공할 예정입니다. API 비용 목표는 청구를 활성화하지 않은 Gemini Developer API 프로젝트에서 무료 한도 내로 운영하는 것입니다.

## DEV-00 문서

| 문서 | 내용 |
| --- | --- |
| [요구사항](docs/PROJECT-REQUIREMENTS.md) | 기능·품질 요구사항과 완료 조건 |
| [아키텍처](docs/ARCHITECTURE.md) | 구성 비교, 권장안, 라이선스 후보 |
| [기술 조사](docs/TECHNICAL-RESEARCH.md) | 공식 자료 및 조사 상태 |
| [Gemini 무료 플랜](docs/GEMINI-FREE-TIER.md) | 모델 평가, 비용·사용량·중단 조건 |
| [보안과 개인정보](docs/SECURITY-PRIVACY.md) | 데이터 흐름, 권한, 전송 차단, 공개 저장소 관리 |
| [문체 학습](docs/STYLE-LEARNING.md) | 로컬 프로필과 학습 데이터 관리 |
| [UI 명세](docs/UI-SPECIFICATION.md) | 화면 와이어프레임과 동작 |
| [개발 로드맵](docs/DEVELOPMENT-ROADMAP.md) | DEV-00~03 작업, 검증, 완료 조건 |
| [테스트 계획](docs/TEST-PLAN.md) | 합성 검증과 Windows 사용자 검증 |
| [DEV-00 완료 기록](docs/DEV-00-COMPLETION.md) | 현재 판정과 승인 항목 |

DEV-00 문서 검증에는 Git과 Python 3 표준 라이브러리만 사용합니다. 저장소 루트에서 `git diff --check`와 `git diff --cached --check`로 작업 중인 변경을 검사합니다. 실제 게시글, 브라우저 프로필, API 키, 개인 학습 데이터는 저장소 밖의 사용자 환경에 보관합니다. [MIT 라이선스](LICENSE)를 적용합니다.
