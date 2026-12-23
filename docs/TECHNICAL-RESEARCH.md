# 기술 조사

확인 시각의 기준 날짜는 2026-12-23 UTC다. 공식 공개 소스에서 확인한 범위와 공식 서비스 페이지에서 다시 확인해야 할 범위를 아래에 기록한다.

| 항목 | 확인 내용과 제약 | 출처 |
| --- | --- | --- |
| Gemini 모델 및 키 사용 | 2026-12-23 공식 Cookbook의 모델 열거와 Python SDK의 Developer API 키 설정 예제를 확인했다. 노트북에 수록된 응답은 예제 실행 결과이며 현재 사용자 프로젝트의 접근 자격은 따로 확인해야 한다. | [모델 노트북](https://github.com/google-gemini/cookbook/blob/3c8f9769f55612be1e42df947656412570511fb1/quickstarts/Models.ipynb) · [공식 SDK](https://github.com/googleapis/python-genai/blob/7ff8e2ccc0704e06560d608e47c26c01465c4f9a/README.md) |
| Gemini 가격·무료 제공·호출량 | 2026-12-23 가격·모델 문서와 AI Studio 사용량 페이지는 Cloud 프록시에서 차단됐다. 모델별 무료 가격과 분당·일일 호출량은 미확인이다. | [가격](https://ai.google.dev/gemini-api/docs/pricing) · [모델](https://ai.google.dev/gemini-api/docs/models) · [한도](https://ai.google.dev/gemini-api/docs/rate-limits) · [AI Studio 사용량](https://aistudio.google.com/usage) |
| Google 약관과 API 키 관리 | 2026-12-23 공식 문서 호스트 접근 차단. 최신 무료 데이터 처리·지역 예외, AI Studio의 키 유형·권한 제한·프로젝트 설정을 검증 대상으로 등록했다. | [추가 약관](https://ai.google.dev/gemini-api/terms) · [API 키](https://ai.google.dev/gemini-api/docs/api-key) |
| Chrome MV3와 삽입 | 2026-12-23 GoogleChrome의 공식 샘플에서 MV3·서비스 워커·`scripting` 선언을 확인했다. 공식 문서 보관 소스는 일시적 `activeTab`과 호스트 권한을 명시한다. 현재 문서 도메인은 차단됐다. | [공식 샘플](https://github.com/GoogleChrome/chrome-extensions-samples/tree/3827e62874a01562499421c457441dfaaf9b9edc/api-samples/scripting) · [공식 문서](https://developer.chrome.com/docs/extensions/develop/concepts/manifest-and-service-workers) · [Scripting 보관 소스](https://github.com/GoogleChrome/developer.chrome.com/blob/51dd7dd5d510ed85d86f5a91cb8fde50b62351c7/site/en/docs/extensions/reference/scripting/index.md) |
| Content scripts 및 프레임 | 2026-12-23 공식 보관 소스의 isolated world와 프레임별 매칭 설명을 확인했다. 프로그램 방식 표적은 프레임 집합과 권한 조건을 구분해 검증한다. 다른 출처 프레임과 특수 URL의 문서에 대한 실기기 접근 검증은 남아 있다. | [공식 문서](https://developer.chrome.com/docs/extensions/develop/concepts/content-scripts) · [문서 보관 소스](https://github.com/GoogleChrome/developer.chrome.com/blob/51dd7dd5d510ed85d86f5a91cb8fde50b62351c7/site/en/docs/extensions/mv3/content_scripts/index.md) |
| Chrome Storage | 2026-12-23 공식 샘플 및 보관 소스에서 확장 로컬 저장소를 확인했다. 신뢰 컨텍스트 제한, 용량과 Edge 버전 지원은 현행 문서 및 실기기로 검증한다. | [공식 문서](https://developer.chrome.com/docs/extensions/reference/api/storage) · [공식 샘플](https://github.com/GoogleChrome/chrome-extensions-samples/tree/3827e62874a01562499421c457441dfaaf9b9edc/api-samples/storage/stylizr) |
| Native Messaging | 2026-12-23 공식 샘플에서 권한을 확인하고 보관 문서에서 Host Manifest, 허용 출처, Windows 레지스트리 등록을 확인했다. Edge 문서 소스는 Edge ID 사용을 요구한다. | [공식 문서](https://developer.chrome.com/docs/extensions/develop/concepts/native-messaging) · [문서 보관 소스](https://github.com/GoogleChrome/developer.chrome.com/blob/51dd7dd5d510ed85d86f5a91cb8fde50b62351c7/site/en/docs/extensions/mv3/nativeMessaging/index.md) |
| Edge 호환성 | 2026-12-23 Microsoft 공식 문서 소스에서 지원 API 목록 대조와 사이드로드 테스트 안내를 확인했다. 실제 브라우저 버전별 결과는 미실행이다. | [공식 문서](https://learn.microsoft.com/en-us/microsoft-edge/extensions-chromium/developer-guide/port-chrome-extension) · [공식 문서 소스](https://github.com/MicrosoftDocs/edge-developer/blob/e5ec98f0659decf7ad6a14a53f47b303204ef074/microsoft-edge/extensions/developer-guide/port-chrome-extension.md) |
| 네이버 약관과 카페 정책 | 2026-12-23 네이버 공식 정책·고객센터·카페 홈 요청이 차단됐다. 허용 범위, 자동화·외부 API 전송, 개별 카페 규칙의 적용을 확정할 수 없다. 실제 DOM과 로그인 환경도 미확인이다. | [네이버 이용약관](https://policy.naver.com/rules/service.html) · [게시물 운영정책](https://policy.naver.com/rules/posting.html) · [카페 고객센터](https://help.naver.com/service/5622) · [카페](https://cafe.naver.com/) |

## 네이버 PC·모바일 조사 설계

| 조사 대상 | 확인 방법 | 합성 재현 |
| --- | --- | --- |
| PC 글 직접 진입과 카페 내부 이동 | 본인 계정에서 허용된 테스트 글을 열고 제목·본문 영역, 프레임 출처와 문서 이동 시점을 확인한다. | 상위 문서, 동일 출처 iframe, 교차 출처 iframe의 각 변형 |
| 모바일 웹 | Windows 브라우저의 개발자 도구 기기 모드와 허용된 모바일 웹 경로를 사용한다. 댓글 편집기 활성화 전후와 프레임 여부를 확인한다. | 모바일 경량 DOM, 지연 마운트 편집기 |
| 동적 변경·오염 | 다른 글 이동, 뒤로 가기, 지연 로딩, 광고·추천·댓글 영역과 겹친 텍스트를 확인한다. | 동일 URL에서 글 ID 변경, 프레임 교체, 여러 본문 후보 |
| 로그인·접근 제한 | 인증 상태는 사용자가 관리한다. 접근 제한을 만나면 해당 경로의 검증을 종료한다. | 권한 부족, 비공개, 로그인 상태 판별 실패, 수동 입력 |

프레임 이름, 선택자, 실제 페이지 URL 형식은 위 검사 전까지 가정으로 관리한다. 테스트 기록은 브라우저·버전, 구조 유형과 판정만 남기고 실제 글, 주소, 사용자 이름, 세션 및 화면 캡처를 저장소에 첨부하지 않는다.
