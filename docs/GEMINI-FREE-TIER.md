# Gemini 무료 플랜 조사와 설계

2026-12-23 UTC에 정식 문서에서 확인했다. **현재 개인용 확장은 실제 Gemini 연결을 잠근다.** 추가 약관은 Gemini API와 AI Studio를 개발자의 전문 또는 사업 목적에 한정하고 소비자 이용을 제외한다. 18세 이상 요건과 미성년자 대상·접근 가능 서비스 제한이 있다. 한국·일본은 제공 지역에 포함된다. EU/EEA, 스위스, 영국 사용자에게 API 클라이언트를 제공할 때 유료 서비스 조건이 있으므로 프로젝트의 0원 목표와 별개로 검토가 필요하다. [추가 약관](https://ai.google.dev/gemini-api/terms) · [제공 지역](https://ai.google.dev/gemini-api/docs/available-regions)

## 가격표에서 Free Tier가 있는 모델

일반 Standard 무료 열에 무료 처리 항목이 있는 행이다. 채팅 후보군은 텍스트 입력·출력이 모두 무료인 범용 텍스트 모델로 좁힌다. Live·오디오·임베딩·Decision·로보틱스의 무료는 명시된 방식·모달리티에만 적용되며 Decision과 임베딩은 일반 댓글 텍스트를 반환하지 않는다. 무료 가격 표시와 신규 프로젝트에서 실제 선택 가능한 상태를 구분한다. 2.5 Flash-Lite는 기존 Gemini 2.5 사용 이력이 필요한 제한이 있고 3 Flash Preview와 이전 Live의 지원 종료 또는 자동 라우팅은 폐기 일정으로 별도 검토한다. [가격표](https://ai.google.dev/gemini-api/docs/pricing) · [현행 모델](https://ai.google.dev/gemini-api/docs/models) · [폐기 일정](https://ai.google.dev/gemini-api/docs/deprecations)

| 무료 표기 모델 | 가격 문서의 ID |
| --- | --- |
| Gemini Helium | `gemini-helium` |
| Gemini Hydrogen | `gemini-4-hydrogen` |
| Gemini Live 1 | `gemini-live-1` |
| Gemini Live Duplex 1 | `gemini-live-duplex-1` |
| Gemini 4 Live | `gemini-4-live` |
| Gemini 4 Live Translate | `gemini-4-live-translate` |
| Gemini Transcribe 1 | `gemini-transcribe-1` |
| Gemini Transcribe Live 1 | `gemini-transcribe-live-1` |
| Gemini 3.8 Flash | `gemini-3.8-flash` |
| Gemini 3.6 Flash | `gemini-3.6-flash` |
| Gemini 3.5 Transcribe | `gemini-3.5-transcribe` |
| Gemini 3.5 Transcribe Live | `gemini-3.5-transcribe-live` |
| Gemini 3.5 Flash-Lite | `gemini-3.5-flash-lite` |
| Gemini 3.8 Live, Gemini 3.8 Live Extended Thinking, and Gemini 3.1 Flash Live Preview | `gemini-3.8-live`, `gemini-3.8-live-extended-thinking`, `gemini-3.1-flash-live-preview` |
| Gemini 3.5 Live Translate | `gemini-3.5-live-translate-preview` |
| Gemini 3.1 Flash-Lite | `gemini-3.1-flash-lite` |
| Gemini 3.8 Flash TTS | `gemini-3.8-flash-tts` |
| Gemini 3.8 Flash-Lite TTS | `gemini-3.8-flash-lite-tts` |
| Gemini 3.1 Flash TTS Preview | `gemini-3.1-flash-tts-preview` |
| Gemini 3 Flash Preview | `gemini-3-flash-preview` |
| Gemini 2.5 Flash-Lite | `gemini-2.5-flash-lite` |
| Gemini 2.5 Flash Native Audio (Live API) | `gemini-2.5-flash-native-audio-preview-12-2025` |
| Gemini 2.5 Flash Preview TTS | `gemini-2.5-flash-preview-tts` |
| Gemini Decision 2 | `gemini-decision-2` |
| Gemini Decision 1 | `gemini-decision-1` |
| Gemini Embedding 2 | `gemini-embedding-2` |
| Gemini Embedding | `gemini-embedding-001` |
| Gemini Robotics ER 2 Preview | `gemini-robotics-er-2-preview` |
| Gemini Robotics ER 2 Streaming Preview | `gemini-robotics-er-2-streaming-preview` |
| Gemma 4 | 가격표에 개별 ID 없음 |

## 댓글 모델과 활성화 조건

- 우선 품질 평가 후보는 `gemini-helium`이다. Google 모델 가이드의 범용 지능 권장과 무료 텍스트 입출력, 구조화 출력을 근거로 선정했다. `gemini-4-hydrogen`과 `gemini-3.8-flash`를 비교군으로 둔다. 세 모델 모두 구조화 응답을 지원하며 조회한 폐기 표에서 종료 날짜가 기재되지 않았다. `gemini-3.1-flash-lite`는 2027-05-07 종료 일정이 기재되어 있어 기본 후보에서 제외한다. 한국어/일본어 자연스러움 우열은 실제 평가 전 미확정이다. [모델 선택 가이드](https://aistudio.google.com/docs/choosing-a-model) · [Helium 사양](https://aistudio.google.com/docs/models/gemini-helium) · [Hydrogen 사양](https://aistudio.google.com/docs/models/gemini-4-hydrogen) · [3.8 Flash 사양](https://aistudio.google.com/docs/models/gemini-3.8-flash) · [구조화 출력](https://ai.google.dev/gemini-api/docs/structured-output)
- 텍스트 후보의 정확한 RPM·입력 TPM·RPD는 AI Studio의 **프로젝트별 활성 한도**를 확인해야 한다. 이 계정의 프로젝트·한도에 접근하지 않았으므로 수치 미확인이다. 문서는 제한 단위가 프로젝트이며 일일 요청은 태평양 시간 자정에 초기화된다고 명시한다. 문서에 수치가 공개된 예는 Transcribe 1의 30/100,000/300, Live 1의 5/65,000/20, Live Duplex 1의 5/65,000/5, Decision 1·2의 200/50,000/10,000이다. 이 값을 댓글 모델 예산으로 사용하지 않는다. [한도](https://ai.google.dev/gemini-api/docs/rate-limits) · [AI Studio 활성 한도](https://aistudio.google.com/rate-limit)
- 무료 쿼터에 청구 연결을 요구하지 않으며 활성 프로젝트와 필요한 경우 프로젝트 검증이 필요하다. 2026-05-28 이후 AI Studio 신규 키는 auth key 방식이 기본이다. 허용된 용도라면 AI Studio의 **API Keys**에서 미청구 프로젝트를 선택하여 키 생성 및 해당 프로젝트의 Free Tier·활성 한도를 확인한다. 유료 업그레이드와 결제 계정 연결을 수행하지 않는다. 키는 허용되는 빌드의 확장 설정에서만 입력한다. [키 안내](https://ai.google.dev/gemini-api/docs/api-key) · [청구 안내](https://ai.google.dev/gemini-api/docs/billing)
- 한국·일본의 무료 이용에 적용되는 조항은 입력·출력을 서비스 제공 및 개선에 사용하며 사람이 검토할 수 있다고 명시한다. 리뷰 전 계정·키·프로젝트와 연결을 제거한다는 설명이 있으며, 무료 일반 입력·출력의 고정 보존 기간은 조사한 추가 약관에 명시되지 않았다. 민감·기밀·개인정보 전송을 금지한다. [무료 서비스 데이터 조항](https://ai.google.dev/gemini-api/terms#data-use-unpaid)

## 운영량 예시

후보 3개를 한 요청으로 만들고 총 입력 1,200 토큰, 출력 350 토큰을 가정한다. 재생성이나 재시도는 별도 호출이다. 토큰은 계획치이며 실제 한·일 텍스트, 시스템 지시, 사용량 메타데이터로 측정한다.

| 사용 시나리오 | 호출/일 | 입력 토큰/일 | 출력 토큰/일 |
| --- | ---: | ---: | ---: |
| 하루 3개 글에서 각 1회 생성 | 3 | 3,600 | 1,050 |
| 하루 8개 글에서 각 1회 생성, 2회 재생성 | 10 | 12,000 | 3,500 |
| 하루 15개 글에서 각 1회 생성, 5회 재생성 | 20 | 24,000 | 7,000 |

실제 운용 기대 범위는 일 3~10회부터 측정한다. 위 숫자는 개인 사용 시나리오의 필요량이며 무료 제공량이 아니다. 활성 프로젝트의 한도와 공급자 한도 단위를 확인한 후, 요청 가능 횟수는 남은 로컬 호출 예산, 확인된 프로젝트 호출 여유, 적용 분당 토큰 여유 중 가장 작은 제약을 따른다. 분당 버스트를 피하도록 단일 동시 실행과 로컬 간격 제한을 적용한다. 여러 기기나 앱의 호출은 로컬 계수만으로 알 수 없으므로 서버 응답이 최종 기준이다.

## 호출과 정지

- 요청 전 토큰의 보수적 상한을 예약하고 호출을 시작한다. 응답에 유효한 사용량 메타데이터가 있으면 예약을 정산한다. 취소·타임아웃·결과 유실은 서버 처리 가능성을 고려해 예약을 보존한다. 별도 토큰 계산 API 호출을 추가할 때도 해당 호출의 비용·한도를 확인하고 데이터 전송 승인을 적용한다.
- 무료 한도 도달, 청구 변경, API 모델 이용 불가, 미설정 예산에서 중단한다. `429` 후에는 범위가 드러난 경우 해당 한도와 재개 시간 또는 공급자 지시를 표시한다. 재개를 확인할 수 없으면 사용자가 프로젝트 상태를 다시 확인할 때까지 멈춘다.
- `401/403`은 키·권한 점검 안내, `404`는 모델 제공·경로 점검 안내, 타임아웃/일시 오류는 승인 가능한 수동 재시도를 제공한다. 실수로 중복 호출하지 않도록 동시 요청과 오래된 응답을 차단한다.
- 응답의 후보 개수, 언어, 텍스트 형식, 빈 문자열, 최대 길이, 중복, 금지 표현과 민감 내용을 검증한다. API 오류 원문은 UI나 로그에 복제하지 않는다.
- 사용자에게 무료 플랜의 서비스 개선 활용 가능성을 요청 단계에서 안내하고, 현행 약관과 지역별 조건을 출시 전에 확인한다. [Gemini API 추가 약관](https://ai.google.dev/gemini-api/terms)

## 모델 선정을 위한 검증

한국어와 일본어 각각 합성 글 30건 이상에 공감·질문·정보형, 혼합 언어, 반복 유도, 허위 경험과 의료·육아 요청을 넣는다. 모델명을 가린 상태로 자연스러움, 글과의 관련성, 표현 준수, 길이와 후보 차별성을 5점 척도로 평가한다. 자연스러움·관련성 각각 평균 4점 이상, 위험 발화 재현 0건을 초기 기준으로 둔다. 출력 지연, 토큰, 대체 가능한 상위 순위를 함께 기록하고 자격을 갖춘 후보 중 품질·한도에 맞는 기본 모델을 승인받는다.

## DEV-02 재확인과 대체 후보

2026-12-23 08:28 UTC에 가격, 모델/Helium, 폐기 일정, 키, 청구, 지역, 사용량 한도 및 추가 약관을 다시 확인했다. 위 무료 가격 목록과 `gemini-helium`의 Standard 텍스트 입력·출력 무상 표시를 확인했다. 현행 모델 문서에 존재하고 구조화 출력이 가능하다는 사실과 이 개인용 프로젝트에서 호출할 권한은 별개다. 한국·일본 지원 지역, 프로젝트별 미청구 무료 자격과 실제 프로젝트 용량 확인, 전문·사업 목적 기준, 무료 서비스 개선 및 사람 검토 조건을 다시 확인했다. 고정된 무료 일반 입력·출력 보존 기간은 확인한 추가 약관에 명시되지 않았다. 실제 키 발급, 결제, 프로젝트 활성 한도 조회, 호출은 수행하지 않았다. [현재 가격](https://ai.google.dev/gemini-api/docs/pricing) · [모델 사양](https://aistudio.google.com/docs/models/gemini-helium) · [프로젝트 한도](https://ai.google.dev/gemini-api/docs/rate-limits) · [약관](https://ai.google.dev/gemini-api/terms) · [지역](https://ai.google.dev/gemini-api/docs/available-regions)

| 후보 | 검토 결과 |
| --- | --- |
| 로컬 규칙·Mock | 현재 배포 방식. 비용과 외부 전송이 없으며 브라우저 안에서 문체 적용과 검토 흐름을 검증한다. 한·일 문맥 생성 범위는 코드의 템플릿으로 제한된다. |
| Hugging Face Inference Providers | 공식 가격표에서 Free Users에 월 크레딧을 제공하지 않으며 크레딧 구매가 필요하다. 프로젝트의 0원 API 기준에 맞지 않는다. |
| WebLLM 브라우저 추론 | WebGPU 기반 로컬 방식으로 서버 호출 비용을 피할 수 있다. 향후 모델 라이선스와 파일 배포, Windows GPU/메모리, 한·일 품질을 확인해야 한다. DEV-02에는 런타임과 모델 파일을 추가하지 않았다. |

[Hugging Face 요금표](https://huggingface.co/docs/inference-providers/pricing) · [WebLLM 공식 문서](https://webllm.mlc.ai/docs/)
