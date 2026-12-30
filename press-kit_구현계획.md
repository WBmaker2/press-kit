# 📰 PressKit (`press-kit`) — 학교 특색활동 → 교육청 보도자료·홈페이지 포토뉴스·우수사례 원고 변환기 구현 계획서

> [!NOTE]
> **프로젝트 개요**: Google AI Studio 무료 API 키(BYOK)와 **`gemini-3.5-flash-lite`** 모델의 **행사 계획서(PDF/`.hwpx`) + 현장 사진 멀티모달 이해 + `Code Execution`(Zoom & Inspect 초상권·명찰 노출 사전 점검) + `Structured Outputs`**를 결합하여, 교내 특색 교육활동이나 행사를 마친 뒤 ① **교육청·언론사 표준 보도자료(`.hwpx`)**, ② **학교 홈페이지 포토뉴스(웹접근성 `alt` 대체 텍스트 포함)**, ③ **학부모 알림장·SNS 홍보 문구** 3종을 초상권·개인정보 안전 점검과 함께 동시 생성하는 **Vite + React + TypeScript 기반 학교 홍보 업무 웹앱**입니다.
>
> * **영어 프로젝트명**: `PressKit`
> * **권장 프로젝트 폴더명**: `press-kit`

> [!CAUTION]
> **행사 사진 초상권·개인정보(명찰·명렬표·차량번호) 사전 보호 가드**
> * 학교 행사 사진을 홈페이지·보도자료에 게시할 때 학생 얼굴 클로즈업(초상권 동의 미확인), 교복 명찰·이름표, 교실 뒤 학급 명렬표, 주차장 차량 번호판이 노출되어 민원·감사 지적을 받는 사례가 빈번합니다.
> * 본 앱은 **Step 1 사진 점검 단계**에서 **`code_execution` Zoom & Inspect**로 노출 위험 영역 좌표를 탐지해 경고하고, 브라우저 내장 **로컬 Canvas 원클릭 블러/모자이크 편집기**로 가림 처리한 안전한 사진만 최종 보도자료·포토뉴스에 사용하도록 설계합니다.

---

## 1. 기획 목표 및 홍보·소식지 업무 해결 가치

* **대상 사용자**: 교내 홍보 담당 교사, 연구·교무·특색사업(생태·AI·마을교육·독서·과학) 담당 교사
* **해결하는 현장 Pain Point**:
  1. **보도자료 기사체 작성 부담**: 행사 계획서의 행정 개조식(`~하고자 함`)을 교육청·지역 언론사 표준 보도자료 문체(임팩트 있는 제목·부제, 육하원칙 리드문, 현장감 있는 교장/학생 소감 인용, 사진 캡션)로 매번 다시 써야 하는 부담.
  2. **3개 채널 중복 작성 피로**: 똑같은 행사 하나로 ① 교육청 보도자료(`.hwpx`), ② 학교 홈페이지 포토뉴스, ③ 학부모 하이클래스/e알리미 안내 문구를 각각 다른 톤과 분량으로 3번 써야 하는 비효율.
  3. **웹접근성 대체 텍스트(`alt`) 및 초상권 점검 누락**: 공공기관(학교) 홈페이지 필수 사항인 이미지 대체 텍스트(`alt`) 작성과 사진 속 배경 개인정보 점검을 한 워크플로우로 통합.

---

## 2. 시스템 아키텍처 및 기술 스택 (Vite + React + TypeScript)

```mermaid
flowchart TD
    subgraph Client["🖥️ press-kit (Vite + React + TypeScript BYOK SPA)"]
        Input["📥 행사 자료 & 현장 사진 업로드<br/>행사 계획서(PDF/HWPX/메모) · 현장 사진 1~6장 · 인용 소감 키워드"]
        HwpxIn["🧩 로컬 HWPX 계획서 추출기 (JSZip)"]
        BlurEd["🛡️ 로컬 Canvas 모자이크·블러 편집기<br/>AI가 탐지한 얼굴/명찰/명렬표 좌표에 원클릭 블러 적용 & 안전 사진 Export"]
        Dash["📰 3-Tab 멀티채널 홍보 스튜디오<br/>교육청 보도자료 · 홈페이지 포토뉴스(alt 포함) · 학부모 알림장/SNS"]
        Export["📦 출력 엔진<br/>교육청 표준 보도자료 .hwpx · 모자이크 완료 사진+캡션 ZIP · HTML/텍스트 복사"]
        DB[("💾 IndexedDB & localStorage<br/>API 키 · 학교 홍보 기본 프로필(학교명·슬로건·담당부서) · 최근 보도자료")]
    end

    subgraph Gemini["⚡ Gemini 3.5 Flash-Lite 2단계 안전점검 & 3채널 변환 파이프라인"]
        S1["Stage 1: 사진 초상권·개인정보 노출 점검 & 장면 묘사<br/>tools: code_execution (Zoom & Inspect) · thinking: minimal · JSON<br/>명찰·명렬표·번호판 위험 좌표(정규화 bbox) · 객관적 장면 설명 · 웹접근성 alt"]
        S2["Stage 2: 3채널 홍보 원고 동시 생성<br/>response_format: JSON Schema · thinking: medium<br/>① 교육청 보도자료(제목/부제/리드/본문/인용/캡션) ② 포토뉴스 ③ 알림장"]
    end

    Input -->|"HWPX 계획서"| HwpxIn --> S2
    Input -->|"현장 사진(1600px)"| S1 -->|"위험 bbox 경고 + alt"| BlurEd
    BlurEd -->|"안전 처리 사진 설명"| S2
    Input -->|"PDF/메모"| S2
    S2 --> Dash --> Export
    BlurEd --> Export
```

### 핵심 기술 스택

| 영역 | 기술 / 라이브러리 | 선정 이유 |
| :--- | :--- | :--- |
| **프레임워크 / 빌드** | **Vite 6 + React 19 + TypeScript** | Canvas 모자이크 편집기 + 3채널 실시간 비교 편집 UI, GitHub Pages 배포 |
| **스타일링** | **Tailwind CSS v4** + `lucide-react` | 신문/보도자료 레이아웃 프리뷰, 초상권 안전 신호등 배지, A4 인쇄 |
| **Gemini API 연동** | **`@google/genai` (최신 Interactions API)** | `gemini-3.5-flash-lite` `code_execution`(Zoom & Inspect), 멀티모달 PDF/이미지, JSON Schema |
| **이미지 / 양방향 `.hwpx`** | **HTML5 Canvas(모자이크/블러)** + **`jszip`** + **Zod** + **`idb`** | 사진 로컬 모자이크 처리, 계획서 `.hwpx` 읽기(입력) + 교육청 표준 보도자료 `.hwpx` 생성(출력) |
| **테스트** | **Vitest** + **Playwright** | Canvas 모자이크 픽셀 변환, 본문 연락처 PII 경고, 보도자료 `.hwpx` ZIP/XML 유효성 검증 |

---

## 3. `gemini-3.5-flash-lite` 2단계 안전점검 & 3채널 변환 파이프라인

> [!IMPORTANT]
> **사실 기반 기사화 & 초상권 보호 원칙**
> * **허위 인터뷰·수치 창작 금지:** 교사가 입력한 참여 인원·행사 일시·실제 학생/교사 소감 키워드만 기사체로 다듬으며, 입력하지 않은 참가자 수나 허구 인터뷰를 절대 지어내지 않도록 스키마와 프롬프트에 명시합니다(미입력 인터뷰 자리는 `[학교장/참여 학생 소감 입력란]`으로 비워둠).
> * **구형 파라미터 제거:** `temperature`, `top_p`, `top_k`를 제거하고 `generation_config.thinking_level`만 단계별로 제어합니다.

### 3.1. 단계별 API 호출 시퀀스

```mermaid
sequenceDiagram
    autonumber
    actor PR as 홍보·행사 담당 교사
    participant App as press-kit 앱
    participant S1 as Stage 1: 사진 안전점검 & alt<br/>(code_execution Zoom + minimal)
    participant S2 as Stage 2: 3채널 원고 동시 생성<br/>(medium + JSON)

    PR->>App: 행사 계획서(PDF/HWPX/메모) + 현장 사진 1~6장 업로드
    App->>App: HWPX 계획서 로컬 추출 & 사진 1600px 압축
    App->>S1: 현장 사진 + code_execution (Zoom & Inspect) 전달
    S1-->>App: 명찰/명렬표/차량번호/얼굴 클로즈업 위험 좌표(bbox) + 사진 장면 설명 + 웹접근성 alt JSON
    App-->>PR: 로컬 Canvas 모자이크 편집기 표시 (원클릭 블러 적용 & 수동 브러시 보완)
    PR->>App: 사진 안전 처리 확인 → [📰 보도자료·포토뉴스·알림장 생성] 클릭
    App->>S2: 행사 계획서 + 현장 메모 + 사진 장면 요약 + 학교 홍보 프로필 전달
    S2-->>App: ① 교육청 보도자료 ② 홈페이지 포토뉴스 ③ 알림장/SNS 원고 JSON
    App-->>PR: 3-Tab 편집 스튜디오 & 보도자료(.hwpx) · 안전 사진 ZIP 활성화
```

### 3.2. 핵심 Interactions API 요청 코드 스니펫

```typescript
// Stage 1: 행사 사진 초상권·개인정보 노출 점검 & 웹접근성 alt 생성 (code_execution Zoom)
const stage1Response = await ai.interactions.create({
  model: "gemini-3.5-flash-lite",
  input: [
    {
      type: "text",
      text: `아래 학교 행사 사진(${photoId})을 Python code_execution으로 확대(Zoom & Inspect) 점검해 JSON으로 반환해줘.
1. privacyRisks[]: 교복 명찰/이름표, 칠판·벽면의 학생 명렬표, 차량 번호판, 정면 근접 얼굴 등 게시 전 모자이크가 권장되는 영역의 정규화 좌표 [ymin, xmin, ymax, xmax] (0~1000)와 사유
2. sceneSummary: 보도자료 본문과 사진 캡션에 쓸 객관적 활동 장면 묘사 (2문장)
3. altText: 공공기관 웹접근성 기준에 맞는 간결한 이미지 대체 텍스트 (1문장)`,
    },
    { type: "image", data: photoBase64Jpeg, mime_type: "image/jpeg" },
  ],
  tools: [{ type: "code_execution" }],
  response_format: {
    type: "text",
    mime_type: "application/json",
    schema: photoAuditJsonSchema,
  },
  generation_config: { thinking_level: "minimal" },
});
```

```typescript
// Stage 2: 교육청 보도자료 · 홈페이지 포토뉴스 · 학부모 알림장 3종 동시 생성 (thinking_level: medium)
const stage2Response = await ai.interactions.create({
  model: "gemini-3.5-flash-lite",
  input: buildThreeChannelPressPrompt(schoolProfile, eventPlanText, teacherNotes, auditedPhotos),
  response_format: {
    type: "text",
    mime_type: "application/json",
    schema: pressKitPackageJsonSchema,
  },
  generation_config: { thinking_level: "medium" },
});
```

---

## 4. 출력 엔진 설계 & 프로젝트 디렉토리 구조 (`press-kit/`)

* **교육청·언론사 표준 보도자료 `.hwpx` (`pressReleaseHwpxBuilder.ts`)**: `JSZip` + `mimetype` 무압축(`STORE`), A4 공문 여백, XML 특수문자 이스케이프.
  * 상단 **`[ 보 도 자 료 ]`** 배너 표(`<hp:tbl>`: 배포일시 | 학교명 | 담당 부서·행정실 전화번호 — 교사 개인 휴대폰 차단!)
  * **헤드라인(16pt 굵게) · 부제(12pt) · 육하원칙 리드문 · 본문(□ 핵심 내용, ○ 세부 활동, 인터뷰 인용) · 붙임 사진 캡션 목록 표**로 교육청 홍보담당관실 제출 양식에 맞춰 즉시 생성.
  * **안전 사진 + 캡션 일괄 ZIP**: 로컬 Canvas에서 블러·모자이크 처리 완료된 고화질 JPEG 사진(`photo_01_safe.jpg`...)과 보도자료 `.hwpx`를 한 번에 묶어 다운로드!

```text
press-kit/
├── index.html
├── package.json                        # react, vite, tailwindcss, @google/genai, zod, jszip, idb, lucide-react, vitest
├── vite.config.ts
├── tsconfig.json
└── src/
    ├── main.tsx
    ├── App.tsx
    ├── types/
    │   └── pressKit.ts                 # SchoolPressProfile, AuditedPhoto, PrivacyRiskBox, PressKitPackage
    ├── schemas/
    │   └── pressSchemas.ts             # Stage 1·2 JSON Schema & Zod 검증기
    ├── services/
    │   ├── image/
    │   │   └── photoMosaicEditor.ts    # 정규화 bbox(0~1000) 기반 로컬 Canvas 가우시안 블러/픽셀 모자이크 적용기
    │   ├── parsers/
    │   │   ├── hwpxPlanExtractor.ts    # 행사 계획서 .hwpx 텍스트 추출기
    │   │   └── contactPiiGuard.ts      # 본문·담당자란 교사 개인 휴대폰(010) 노출 차단(학교 대표번호 유도)
    │   ├── gemini/
    │   │   ├── geminiClient.ts
    │   │   └── pressKitPipeline.ts     # Stage 1 사진 Zoom 점검 → Stage 2 3채널 원고 동시 생성
    │   ├── export/
    │   │   ├── pressReleaseHwpxBuilder.ts # 교육청 표준 보도자료 .hwpx & 안전사진 일괄 ZIP (mimetype STORE)
    │   │   └── templates/              # containerXml.ts, contentHpf.ts, headerXml.ts, pressSectionXml.ts
    │   └── storage/
    │       └── pressDb.ts              # IndexedDB 학교 홍보 프로필 & 최근 보도자료 보관
    ├── hooks/
    │   └── usePressKitStudio.ts
    ├── components/
    │   ├── EventInputPanel.tsx         # 계획서(PDF/HWPX/메모) + 사진 업로드
    │   ├── PhotoPrivacyEditor.tsx      # 탐지 bbox 오버레이 + 원클릭 모자이크/수동 브러시 + alt 편집
    │   └── tabs/
    │       ├── PressReleaseTab.tsx     # 교육청 보도자료 미리보기·편집 & .hwpx/ZIP
    │       ├── HomepageNewsTab.tsx     # 홈페이지 포토뉴스(HTML 복사 + alt 태그 포함)
    │       └── ParentSnsTab.tsx        # 하이클래스/e알리미/SNS 짧은 홍보 문구 복사
    └── __tests__/
        ├── photoMosaicEditor.test.ts   # 지정 bbox 영역 픽셀 모자이크 변환 검증
        ├── contactPiiGuard.test.ts     # 담당자 연락처 010 휴대폰 번호 차단 테스트
        └── pressReleaseHwpxBuilder.test.ts # 보도자료 .hwpx ZIP 구조(mimetype STORE) 및 XML 유효성 테스트
```

---

## 5. 단계별 개발 로드맵 및 검증 체크리스트

```mermaid
flowchart LR
    P1["Phase 1<br/>계획서 추출 · 연락처 가드 &<br/>Canvas 모자이크 편집기"] --> P2["Phase 2<br/>Stage 1 사진 Zoom 점검 &<br/>위험 bbox 오버레이"]
    P2 --> P3["Phase 3<br/>Stage 2 3채널 원고 생성 &<br/>스튜디오 편집 UI"]
    P3 --> P4["Phase 4<br/>표준 보도자료 .hwpx &<br/>안전사진 일괄 ZIP"]
    P4 --> P5["Phase 5<br/>Vitest/Playwright 검증 &<br/>배포"]
```

* **자동화 검증 (`npx vitest run` / Playwright)**:
  * `photoMosaicEditor`: `[100, 200, 300, 400]` bbox에 모자이크 적용 시 해당 영역 픽셀이 정상 변형되고 원본 외부 영역은 유지되는지 검증.
  * `contactPiiGuard`: 보도자료 담당자란에 `010-xxxx-xxxx` 입력 시 경고 후 학교 대표번호 형식으로 교정 유도하는지 검증.
  * `pressReleaseHwpxBuilder`: `mimetype` 무압축 최우선 배치 및 보도자료 헤더 표·캡션 표 XML 유효성 검증.
* **수동 실사용 검증**: 행사 계획서 `.hwpx` + 명찰/번호판이 보이는 테스트 사진 3장으로 ① Zoom & Inspect가 위험 영역을 짚어주고 로컬 모자이크가 깔끔히 적용되는지, ② 보도자료·포토뉴스·알림장 3종 톤 차이가 자연스러운지, ③ 한컴 한글에서 교육청 표준 보도자료 `.hwpx`가 오류 없이 열리는지 확인.
