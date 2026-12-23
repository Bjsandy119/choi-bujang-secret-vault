# 케셰브: 내 보안 Agent (ALEPH 4차 방어전 13~22단계)

케셰브는 회사 직원이 자기 로그인 상태, 업무 앱 접속 결과, 최근 접속 기록과 보안 경보를 한 화면에서 보는 보안 Agent 앱입니다. 이 저장소는 ALEPH 4차 방어전 시작 틀(0.2.22)에 학생 구현을 더한 것입니다.

## 목적

- 직원이 자기 신원·접속 판정·기록을 확인하게 합니다.
- AI가 보안 기록을 근거와 함께 설명하게 하되, AI의 제안을 자동으로 실행하지 않습니다.
- 사용 중인 라이브러리를 취약점 정보(OSV)와 대조해 보여 줍니다.
- 확인할 수 없는 것은 "확인 불가(unknown)"로 보여 주고, 정상이나 안전으로 바꾸지 않습니다.

## 기능

| 구분 | 기능 | 담당 |
|---|---|---|
| 제공 | 서버, 연결·로그인 관리, AI 연결 점검, 조치 준비·집행·결과 재조회 버튼, OSV 조회 서버 | 시작 틀(`src/`, `public/`, `tools/`, `vendor/`) |
| 학생 작성 | 신원 표시(`renderIdentity`) | `student/extension.mjs` |
| 학생 작성 | 접속 판정 표시(`renderDecision`) | `student/extension.mjs` |
| 학생 작성 | 보안 기록 목록·상세(`renderEvents`) | `student/extension.mjs` |
| 학생 작성 | 연결 상태(`renderStatus`) | `student/extension.mjs` |
| 학생 작성 | 내 PC 점검판: 다시 조회, 앞 조회와 비교, 주의·확인 불가 걸러 보기(`createPcPanel`) | `student/extension.mjs` |
| 제공 + 학생 설정 | 앱 색과 카드 순서(학생 화면 먼저) | `student/appearance.json` |
| 학생 작성 | AI 연결 점검 결과(`renderAiConnection`) | `student/extension.mjs` |
| 학생 작성 | 근거가 있는 AI 사건 설명(`renderExplanation`) | `student/extension.mjs` |
| 학생 작성 | AI 제안과 서버 처리 결과 표시(`renderAction`) | `student/extension.mjs` |
| 학생 작성 | 설치 패키지와 취약점 대조 표시(`renderVulnerabilities`) | `student/extension.mjs` |

학생 코드는 화면 요소를 `createElement`와 `textContent`로만 만듭니다. `innerHTML`을 쓰지 않습니다. 학생이 만든 버튼은 「다시 조회」, 조회 기록 걸러 보기, 기록 「상세」, 「도움정보 복사」입니다. 조치의 확인·집행 버튼은 만들지 않고 제공 화면의 것을 씁니다. CPU·메모리 등을 재는 코드는 제공 서버(`src/pc-status.mjs`)의 것이고, 학생 코드는 그 값에 판단 문구·비교·걸러 보기를 더합니다.

## 구성

```
on-client/
  student/extension.mjs   학생이 작성한 화면 함수(이 저장소에서 고치는 파일)
  student/appearance.json 색과 카드 순서 설정
  student/FINAL_RECORD.md 완성 기록: 시연 순서, 확인한 것, 한계
  student/engine-adapter.mjs  제공 엔진 어댑터(기본값)
  public/                 제공 화면(index.html, app.js, style.css 등)
  src/                    제공 서버와 AI·연결·조치·취약점 모듈
  tools/                  실행·패키징 PowerShell/Node 도구
  docs/                   단계별 안내, 문제 해결, 계약 문서
  .env.example            비밀 없는 설정 예시
```

## 지원 환경과 버전

- Node.js 24.19.0 (`package.json`의 engines, 수업 검수 환경). 실행 도구 `start-alekov.ps1`은 Node.js 22~24에서만 켜집니다. 25 이상이면 버전 안내를 보여 주고 멈춥니다. `node -v`로 먼저 확인하세요.
- 외부 npm 의존성이 없습니다. 그래서 `on-client/`에는 `package-lock.json`이 없고, 설치 명령(`npm install`)도 필요 없습니다. 저장소 최상위의 `package.json`과 `package-lock.json`은 이 폴더가 아닌 프로젝트 전체의 것입니다.
- 실행 도구는 Windows PowerShell 기준입니다. Windows 밖(macOS, Linux)에서는 확인하지 않았고 지원 범위로 적지 않습니다.
- 서버는 `127.0.0.1`(내 PC)에만 열립니다. 기본 포트는 5189입니다.
- 시작 틀 버전: 0.2.22.

## 실행 절차

1. 앱 폴더(`on-client`)에서 PowerShell을 엽니다.
2. 아래를 실행하고 브라우저에서 http://127.0.0.1:5189/ 를 엽니다.

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File .\tools\start-alekov.ps1
```

`npm start`(`node src/server.mjs`)도 같은 서버를 켜지만, AI 연결을 쓰려면 위 실행 도구로 켭니다. `npm run demo`는 예제 자료로 화면만 보여 주며 실제 연결이 아닙니다. `npm run check`는 `student/extension.mjs`의 문법만 확인합니다.

설정은 `.env.example`을 참고합니다. `ON_PORT`(포트), `ON_AI_MODEL`(AI 모델), `ON_APPROVED_PUBLIC_PACKAGES`(OSV 조회를 허용한 공개 패키지 목록, 기본 빈 목록)이 있습니다. AI 열쇠·비밀번호·토큰은 코드나 커밋에 넣지 않습니다.

## 구조와 데이터 흐름

```mermaid
flowchart LR
  B[브라우저 public/app.js] -->|/api/me /api/apps /api/events| S[서버 src/server.mjs]
  B -->|/api/ai/check /api/ai/explain| S
  B -->|/api/actions/prepare, execute| S
  B -->|/api/vulnerabilities| S
  S --> E[엔진 어댑터 student/engine-adapter.mjs]
  S --> A[AI 모듈 src/ai]
  S --> V[OSV 조회 src/vulnerabilities]
  S --> P[PC 읽기 src/pc-status.mjs]
  B -->|/api/pc/status| S
  X -->|api.get, 다시 조회를 누를 때만| B
  B -->|상태 값| X[student/extension.mjs render* 함수]
  X -->|화면 요소| B
```

브라우저의 제공 코드가 서버에서 받은 상태를 `student/extension.mjs`의 `render*` 함수에 넘기고, 학생 함수는 받은 값을 글자 요소로 만들어 돌려줍니다. 예외는 내 PC 점검판 하나입니다. 「다시 조회」를 누를 때만 제공된 `api.get('/api/pc/status')`로 이 PC의 값을 읽습니다. 자동으로 되풀이해 읽지 않고, 읽은 값은 화면 메모리에만 최근 10번까지 둡니다.

## 장애 상황과 복구

| 상황 | 화면에서 확인 | 복구 |
|---|---|---|
| AI 연결 실패(`ON_AI_*`, `WB_CLCO_*`) | AI 연결 칸에 오류 코드와 안내가 보입니다 | 안내대로 담당자 확인 또는 잠시 뒤 「AI 연결 점검」을 직접 다시 누릅니다. 자동 재시도는 없습니다 |
| 요청 제한·시간 초과(`WB_CLCO_RATE_LIMITED`, `TIMEOUT`) | 같은 칸에 요청 제한·시간 초과로 표시 | 잠시 뒤 직접 다시 요청합니다 |
| 사건 설명 실패 또는 근거 불일치 | 설명을 쓸 수 없다는 문구와 오류 코드 | 보안 기록은 그대로입니다. 기록을 다시 선택해 설명을 다시 요청합니다 |
| 조치 결과 불명(`unknown`) | 효과 없음으로도 성공으로도 판단하지 않는다는 안내 | 제공 화면의 「연동 시스템 결과만 재조회」를 누릅니다 |
| 확인 기한 지남(`expired`) | 다시 준비하라는 안내 | 「조치 준비」부터 다시 합니다 |
| 취약점 조회 실패·일부 조회(`error`, `partial`) | 조회 실패 또는 일부 조회 실패로 표시. 받은 취약점 ID는 지우지 않습니다 | 조회 버튼을 직접 다시 누릅니다. 실패는 "취약점 없음"이 아닙니다 |
| 포트 사용 중 | 서버가 켜지지 않음 | 실행 도구에 `-Port 5190`처럼 다른 포트를 붙입니다. `npm start`라면 `ON_PORT`를 바꿉니다 |
| Node.js 버전이 맞지 않음 | 실행 도구가 "앱은 Node.js 22~24 에서 실행합니다"라고 알리고 멈춤 | Node.js 24.19.0을 준비한 뒤 새 PowerShell 창에서 다시 실행합니다 |
| 내 PC 조회 실패 | 점검판에 "조회 실패(코드)"와 다음에 할 일이 보입니다. 이전 값으로 채우지 않습니다 | 실행 창이 켜져 있는지 보고 「다시 조회」를 누릅니다 |

오류 코드별 자세한 해결은 `docs/CONNECTION_TROUBLESHOOT.md`에 있습니다.

## 지원하지 않는 것과 확인하지 않은 것

- 실제로 켜서 확인한 범위는 `student/FINAL_RECORD.md`에 적었습니다. 거기에 없는 동작은 확인했다고 보지 않습니다.
- 실제 회사 시스템(SDP) 연동과 집행기 연결은 학생이 구축하지 않았고 확인하지 않았습니다. 조치 처리 결과는 실제로 확인되지 않은 상태입니다.
- 지원 기록에 `supportedActions`가 없으면 AI 제안이 0개인 것이 정상이며, 조치를 실행할 수 없습니다.
- OSV 조회는 허용 목록에 있는 공개 패키지만 하며, 비공개·회사 패키지 이름은 밖으로 보내지 않습니다. 이 프로젝트는 외부 의존성이 없어 조회 대상이 비어 있을 수 있습니다.
- Windows 밖의 환경, 모바일 브라우저, 원격 접속은 지원하지 않으며 확인하지 않았습니다.

## 다른 환경으로 옮기기

1. 저장소를 받고 `on-client/` 폴더만 옮기면 됩니다. 외부 npm 의존성이 없어 설치 단계가 없습니다.
2. Node.js 24.19.0을 설치합니다(22~24 안내 범위, 검수 기준은 24.19.0).
3. `.env.example`을 참고해 필요한 값만 환경변수로 정합니다. 기본값만으로도 서버는 켜집니다. 로컬 절대경로나 비밀값은 코드와 설정 예시에 없습니다.
4. 위 "실행 절차"의 실행 도구로 켭니다. 실제 회사 시스템(SDP)과 AI 열쇠 연결은 담당자가 따로 안내할 때만 설정하며, 이 저장소에는 넣지 않습니다.

## 데이터 보존·백업·복원

- 이 저장소의 학생 코드(`student/extension.mjs`)는 어떤 데이터도 파일이나 저장소에 쓰지 않습니다. 받은 값을 화면에 그리기만 합니다. 내 PC 점검판의 조회 기록도 화면 메모리에만 있어 새로 고치면 지워집니다.
- 보안 기록과 접속 판정은 제공 엔진과 연동 시스템이 가진 원본이 기준이며, 이 앱은 복사본을 따로 보관하지 않습니다. 따라서 학생이 따로 백업·복원할 데이터가 없습니다.
- 앱 전용 열쇠 등 비밀값의 보관은 제공 호스트(`src/ai`의 보관 모듈)가 맡습니다. 열쇠를 복사하거나 커밋하지 마세요. 새 PC로 옮기면 담당자 안내에 따라 다시 연결합니다.
- 코드와 문서의 백업은 Git 커밋과 원격 저장소로 합니다. 복원은 원하는 커밋을 받아 위 "다른 환경으로 옮기기"를 따르면 됩니다.
- 제한: 제공 호스트가 내부적으로 저장하는 값의 위치와 보존 기간은 제가 확인하지 않았습니다.

## 재현 기록

| 항목 | 내용 |
|---|---|
| 기준 | ALEPH 4차 방어전 13~22단계, 시작 틀 0.2.22 |
| 커밋 | 제출한 커밋의 40자리 값은 ALEPH 제출 화면에 적은 값이 기준입니다. 이 문서가 들어 있는 커밋이 그 값입니다 |
| 버전 | Node.js 24.19.0, 외부 npm 의존성 없음, 시작 틀 0.2.22 |
| 환경 | Windows PC 한 대, Node.js 24.19.0 휴대용 판과 26.15.0 |
| 절차 | 실행 도구로 앱을 켜고 브라우저에서 점검판, 실패 화면, 키보드 조작, 예제 모드 화면을 확인했습니다 |
| 관찰 결과 | `student/FINAL_RECORD.md`에 있습니다. 13~22단계는 ALEPH의 AI 코드 읽기 판정에서 통과했습니다 |
| 미확인 사항 | 실제 AI 연결, 실제 SDP 연동·조치 집행, 실제 OSV 조회, 다른 사람의 첫 사용 |

## 확인한 것과 하지 않은 것의 구분

- 원문 확인: ALEPH의 AI 판정은 코드를 실행하지 않고 원문을 읽은 검토이며, 실행에 성공했다는 증거가 아닙니다.
- 모의 점검: 가짜 DOM과 가짜 응답으로 주의·확인 불가·오래된 값·형식 오류의 표시를 확인했습니다. 실제 PC가 그 상태였던 것은 아닙니다.
- 실제 실행 확인: 내 PC 점검판의 실측과 실패 화면을 브라우저에서 확인했습니다. 예제 모드 화면은 예제 자료이며 실제 연결이 아닙니다.
- 이 확인과 구현은 AI 도구의 도움을 받아 진행했습니다. 사람이 직접 하는 시연과 다른 사람의 첫 사용 관찰은 아직 하지 않았습니다.

## 버전과 남은 문제

- 버전: 시작 틀 0.2.22 기반. 학생 구현은 `student/extension.mjs`의 render 함수 8개와 내 PC 점검판, `student/appearance.json`입니다.
- 누락·미해결: 실제 AI 연결, 실제 SDP 집행기 연결과 조치 결과 확인, 실제 OSV 조회 결과 확인, 다른 PC에서의 재현 실행.
- `docs/`의 일부 안내는 시작 틀의 것이며 학생이 고치지 않았습니다.

## 더 읽을 곳

- 단계별 안내: `docs/STUDENT_PROMPTS.md`, `docs/GETTING_STARTED_STUDENT.md`
- 확인 항목: `docs/CURRICULUM.json`, `docs/IMPLEMENTATION_CONTRACT.md`
- 실행·종료: `docs/STUDENT_LAUNCH_GUIDE.md`
- 패키징: `docs/PACKAGE_APP.md`