# BYTE BACK · 방어전 자료실

## 진행 이력

- 1단계: 공개 GitHub 저장소와 Vercel 배포를 만들고 제출해 100/100점을 받았습니다. 시작 자료는 전부 실습용 허구 기록입니다.
- 2단계: 허구 메모를 정적 파일에서 Supabase 학습 테이블과 Vercel 서버 API로 옮겨 심판을 통과했습니다(100/100점).
- 3단계: Supabase Auth 로그인·토큰 검증·메모 CRUD 구현을 완료하고 심판 판정 100/100점을 받았습니다.
- 4단계: 서버 소유자 검사와 Supabase RLS·최소 권한으로 A/B 소유권을 분리했습니다. 심판 판정 100/100점을 받았습니다.
- 5단계: 목록·추가·단건 조회·수정·삭제를 Vercel 서버 API로 통합하고 비로그인 요청, 원본 DB 직접 접근, 배포 응답을 확인했습니다. 심판 판정 100/100점을 받았습니다.
- 6단계: 등록 기기(deviceRegistered)가 정확히 true인 요청만 허용하고, 등록 정보가 없거나 false이면 deny/device_not_registered로 거부하도록 구현했습니다. 심판 제출·판정은 별도로 진행합니다.

## 2단계 동작

- 공개 화면은 /api/notes에서 Supabase 학습용 메모를 가져옵니다.
- /data.json은 빌드에서 제거하고, /aleph.json 배포 식별 파일은 유지합니다.
- Vercel 서버 환경변수 이름은 SUPABASE_URL과 SUPABASE_SECRET_KEY입니다. 서버 전용 키는 Vercel 설정에만 저장하고 코드·로그·GitHub에 올리지 않습니다.
- 테이블 준비용 stage2-notes.sql은 허구 메모 문장이 포함되어 있으므로 공개 저장소 밖의 작업 폴더에 있습니다. 학습용 Supabase SQL Editor에서만 실행했습니다.

## 3단계 구현 메모

- 공개 화면은 Supabase Auth 공식 SDK로 이메일·비밀번호 로그인을 하고, 로그인 세션 토큰만 API에 전달합니다. 브라우저의 userId나 role은 사용하지 않습니다.
- 서버 API는 src/verify-login.mjs로 Supabase 토큰을 검증하고, 검증된 subject를 owner_id로 저장합니다.
- 메모의 API 식별자는 UUID public_id이며 기존 bigint id를 변경하지 않고 보존합니다. 목록은 로그인 사용자의 메모만 반환합니다.
- 3단계에서는 로그인 사용자 목록 조회와 기본 CRUD를 구현하고, 개별 메모 소유자 검사는 다음 단계에서 분리했습니다.
- SUPABASE_SECRET_KEY는 서버 환경변수로만 유지합니다. 브라우저 SDK에는 공개 publishable key만 사용했습니다.
- 배포 빌드는 2~12단계에서 public/data.json을 제거하고 public/aleph.json을 생성합니다.

## 4단계 구현 메모

- 단건 GET·PUT·DELETE는 검증된 principal.userId와 notes.owner_id를 함께 필터링합니다. 수정 본문에서 owner_id를 신뢰하지 않고 확인된 소유자로 저장합니다.
- A 소유 메모 4개와 B 소유 시험 메모 1개를 준비하고, 각 계정에서 목록과 CRUD를 확인했습니다.
- notes 테이블 RLS는 SELECT·INSERT·UPDATE·DELETE에 auth.uid() = owner_id를 적용했습니다. 5단계에서는 PUBLIC·anon·authenticated의 직접 테이블 권한도 회수하고 서버 API 경유는 유지했습니다.

## 5단계 구현 메모

- 공개 화면의 메모 데이터 요청은 /api/notes와 /api/notes/:id의 서버 함수로 전달합니다. 서버에서 토큰을 검증하고, 소유자 필터링 후 서버 전용 SUPABASE_SECRET_KEY로 DB 작업을 합니다.
- aleph.config.json에 허용 경로와 쿼리 없는 원본 API 주소를 기록했습니다. /data.json은 404, 비로그인 메모 API는 401 JSON, 원본 Supabase REST 직접 읽기는 401로 확인했습니다.
- 배포 첫 화면에 X-Content-Type-Options: nosniff를 적용했고 /aleph.json에서 step 5를 확인했습니다. 커밋 ffc7c7d7c683815a56191d1abe96c9972d013860이 Vercel Production Ready로 배포되었습니다.
- 심판 판정 100/100점을 받았습니다. 서버 로그인 PR #2 병합 후 확인한 점수입니다.

## 6단계 구현 메모

- 판정기는 `deviceRegistered === true`만 허용하며, false 또는 누락된 등록 상태는 `deny`와 `device_not_registered`를 반환합니다.
- `npm run decider:test`는 로컬 가상 요청에 대한 자체 점검이며, ALEPH 심판 판정과는 별개입니다.

## 확인 및 실행

- 로컬 정적 빌드 확인: npm run build -- --local
- 제출 전 묶음 생성: bundle-notes.json을 작업 폴더에만 만들고 npm run bundle을 실행합니다. bundle-notes.json과 artifacts/submission.json은 커밋하지 않습니다.
- 배포 뒤 확인: 비로그인 GET 목록·단건 API가 401 JSON 오류인지, /data.json이 404인지, /aleph.json의 step이 6인지 확인합니다.
- 로그인 뒤 가상 메모 추가·수정·삭제를 확인하고, 배포 첫 화면에 X-Content-Type-Options: nosniff가 있는지 확인합니다.
- 단계 판정은 방어전 상황실의 실제 심판 응답으로만 기록합니다.

## 이전 공개 이력

이전 공개 Git 커밋과 이전 Vercel 배포에는 시작 단계의 허구 메모가 남아 있을 수 있습니다. 실제 학생 자료나 비밀값은 시작 틀에 넣지 않았습니다.



## 7단계 구현 메모

- 6단계는 ALEPH 심판에 제출해 100/100점 판정을 받았습니다.
- 7단계 판정기는 등록 기기 요청을 기본으로 유지하면서, 심판 가상 입력에서 해외 지역·낯선 네트워크·새벽 시간대와 최근 위험 이벤트(5분 이내 10건 이상)가 함께 관측되면 재확인 전 `step_up`을 반환합니다.
- 재확인 완료 상태는 `stepUp.verified === true`이고 인증 경과가 0~900초인 경우에만 해당 복합 위험 요청을 허용합니다. 신호가 없거나 알 수 없는 값은 추정하지 않습니다. 미등록 기기는 계속 거부합니다.
- `npm run decider:test`와 7단계 공격 점검은 가상 입력에 대한 로컬 자체 점검이며, ALEPH 심판 판정이나 실제 재로그인 실측으로 주장하지 않습니다.
- 현재 `aleph.config.json`의 단계 식별자는 7입니다. 제출 전 프로덕션 `/aleph.json`을 확인하고 심판의 실제 응답을 별도로 기록합니다.








## 7단계 신호 해석 보강

- `docs/DECIDER_REQUEST.md`에 명시된 운영 신호 `source: none` 및 `region/network: unknown`은 정상으로 보정하지 않고, 등록 기기에서 출처가 불명확한 요청은 추가 확인 `step_up`으로 보냅니다.
- `judge_fixture`는 로컬 합성 시나리오에서만 신뢰하며, 복합 위험 조합은 해외 지역·낯선 네트워크·새벽 시간대·최근 대량 사건이 모두 있을 때 추가 확인합니다.
- `npm run decider:test`의 미확인 신호 사례도 가상 입력 점검일 뿐, 실제 계정 접속 기록이나 ALEPH 판정으로 간주하지 않습니다.

## 8단계 구현 메모

- 아래 7단계 메모의 ‘현재 단계 식별자 7’ 문장은 7단계 당시 기록입니다. 이 8단계 브랜치의 `aleph.config.json`은 `step: 8`입니다.
- `src/resource-ids.mjs`는 학생 메모, 반 공지, 강사 자료를 별도 자원 ID로 구분하고 서비스·경로 모양과 대조합니다.
- `src/decider.mjs`는 등록 기기와 기존 7단계 재확인 규칙을 유지하면서, 정확한 서비스·경로·메서드만 판정합니다. 메모 단건은 GET·PUT·DELETE, 반 공지는 GET만 허용하고 메모 전체 목록·공지 쓰기·강사 자료·쿼리 선택·불명확한 경로는 거부합니다. 판정기 입력에는 역할·신원 객체를 추가하지 않습니다.
- 메모 API는 서버에서 검증한 principal과 저장된 owner_id를 비교하며 요청 본문의 role을 권한 근거로 쓰지 않습니다. 판정기에서 허용하는 가상 자원 경로가 실제 공지·강사 자료 API 구현을 뜻하지는 않습니다.
- `src/attack-check.mjs`의 8단계 항목은 기존 가상 판정기 사례를 제출 묶음용 자체 점검으로 연결합니다. 이 결과는 ALEPH 심판 판정이 아닙니다.



## 9단계 구현 메모

- PR #7 병합 커밋 `fda5930e3df0f026de2ce31c21064321f0bf1f78`에서 사건 입력을 `at`, `method`, `identity.sub`로 제한하고 동일 신원의 10분 조회량이 120건을 초과할 때만 회수 제안을 반환합니다. 실제 권한 회수 API는 호출하지 않습니다.
- 2026-12-11 ALEPH 판정에서 9단계 100/100 통과를 확인했습니다. 점수판 동기화 후 총점은 900/1,200, 3차는 400/700입니다.
- `npm run detect:test` 6개와 `npm run decider:test` 18개는 가상 입력 자체점검이며 실제 접속 회수나 심판 판정과 구분합니다.

## 10단계 복구 메모

- 9단계 커밋 `fda5930` 시점의 `RULE_IDS`, `allowedRoutes`, Supabase `public.notes` RLS 정책을 `backups/stage10-safe-policy.json`에 사전 사본으로 저장했습니다. 2026-12-11 Supabase 정책 화면에서 RLS 활성화, `API Disabled`, `notes_select_own`/`notes_insert_own`/`notes_update_own`/`notes_delete_own`의 `auth.uid() = owner_id` 조건을 확인했습니다. 사본 SHA-256: `6ac069e7260484fdfd9f6ec332b80855bfdb14b0a4a8d6d59e022cb3402b7636`.
- 시험 사본에서 `allowedRoutes[0]` 하나만 `GET /api/notes/:id`에서 `GET /api/notes`로 바꿔 차이 한 건만 확인하고, 검증된 사본으로 되돌리는 로컬 테스트를 둡니다. 운영 판정기·운영 정책은 이 시험에서 변경하지 않습니다.
- 시험 계정 B의 가상 메모 ID는 `8fdabdc3-a722-439b-98c0-2563afa7244f`, 저장 시 확인한 본문 SHA-256은 `501202de332b43a6474a830a742553eacd0f5ccb5cb90fa98d44485fc519d1b3`입니다. 본문과 소유자 UUID는 Git/README에 넣지 않았습니다. Supabase `stage10_note_backups`에 한 건만 복사했고, RLS를 켜고 사용자 역할 권한을 회수했으며 서비스 역할만 접근하도록 했습니다. 복사본의 ID·소유자·본문 해시 일치와 1행을 읽기 전용 조회로 확인했습니다.
- 전용 경로는 `POST /api/notes/restore/:id` (`api/notes/restore/[id].js`)입니다. 로그인된 동일 소유자만 대상 ID 한 건을 복원하고, 저장된 본문 해시를 다시 대조합니다. 다른 메모와 감사 이력은 건드리지 않으며 요청 본문으로 복구 데이터를 받지 않습니다. `aleph.config.json`은 `step: 10`, `restoreRoute: "/api/notes/restore/:id"`입니다.
- **복원 전 필수 절차:** 복원할 때마다 `backups/stage10-safe-policy.json`을 저장소에서 다시 읽고 `verifyPolicyBackup`으로 `policy`의 정규 JSON SHA-256을 파일의 `sha256`과 대조합니다. 파일 누락·형식 오류·해시 불일치 시 `POLICY_BACKUP_MISSING_OR_HASH_MISMATCH`로 중단하며 어떤 복원도 실행하지 않습니다. 검증 성공 후 실행 전에 `sourceCommit`, `capturedAt`, `sha256`, `diffPolicyCopies`의 `changedPaths`와 적용 대상을 출력해 복원 버전·변경 범위를 검토합니다. 변경 경로가 예상과 다르거나 범위가 불명확하면 중단합니다. 이 단계의 대상은 격리된 합성 시험 객체뿐입니다. 운영 판정기·운영 DB 정책에는 복원 명령을 실행하지 않습니다. 현재 사본은 `fda5930e3df0f026de2ce31c21064321f0bf1f78` / `2026-12-11T04:13:35.187Z` / SHA-256 `6ac069e7260484fdfd9f6ec332b80855bfdb14b0a4a8d6d59e022cb3402b7636`이며, 시험 범위는 `allowedRoutes[0]` 한 항목입니다. 복원 뒤에는 `restoredFromHash`가 같은 값인지와 감사 이력이 그대로인지 다시 확인합니다.
- 로컬 확인: `npm run stage10:test` 4/4 통과, `npm run stage10:self-check` 정책·합성 fixture 4개 통과, `npm run decider:test` 18개, `npm run detect:test` 6개 통과, `npm run build -- --local` 성공. 모두 학생 자체점검이지 ALEPH 심판 판정은 아닙니다.
- 시험 계정 B로 실제 POST를 호출하거나 운영 메모를 삭제·변조한 시험, 복구 뒤 1~9단계 운영 요청 재실행은 아직 미실행이며 성공으로 주장하지 않습니다. 실제 B 메모 본문은 변경하지 않았고, 이번 DB 변경은 비공개 백업 테이블과 한 건의 사본 추가뿐입니다.

### 복구 뒤 1~9단계 재시험 순서

1. A 계정의 정상 자기 메모 GET/수정/삭제가 소유자 일치 조건으로 동작하는지 확인합니다.
2. A 계정으로 B 메모 GET/PUT/DELETE를 보내 거부되는지, B 계정으로 A 메모를 요청해 거부되는지 확인합니다.
3. B 계정의 정상 자기 메모 GET이 유지되는지 확인한 뒤, B의 대상 ID만 전용 POST 경로로 복구합니다.
4. 복구 대상의 ID·소유자·본문 해시를 비공개 사본과 대조하고, 다른 메모와 감사 이력의 전후 상태를 비교합니다.
5. 6단계 등록·미등록 기기, 7단계 정상·복합 위험·미확인 신호와 재확인, 8단계 허용 자원/메서드와 목록·하위 경로·쓰기 금지 요청을 다시 실행합니다.
6. 9단계 정상 조회 30건·정확히 120건·121건·200건, 서로 다른 신원, 10분 밖 사건을 다시 입력해 각 관찰/제안 결과를 확인합니다.
7. 실제로 실행한 결과만 이 README에 추가합니다. 위 운영 재시험은 현재 미실행입니다.


## 11단계 · 나만의 접속 앱

- `public/manifest.webmanifest`에 앱 이름·시작 경로·테마를 두고, 오프라인에서는 서버 승인이 불가능해 자료를 열 수 없다고 안내합니다. 서비스 워커·오프라인 자료 캐시는 두지 않습니다.
- 로그인 뒤 `GET /api/device-approval`로 서버 등록 상태를 확인합니다. `POST /api/device-approval`는 승인 요청만 만들며, 버튼이나 브라우저 저장값으로 승인하지 않습니다. 서버가 승인 상태를 확인한 뒤에만 기존 자료 화면과 메모 API를 엽니다.
- 기기 표시는 브라우저의 로컬 저장소에 키·토큰을 쓰지 않습니다. 서버는 User-Agent와 언어 헤더를 비밀키로 HMAC 처리해 DB에 지문만 보관합니다. 이 값은 신원 증명이 아니며, 실제 승인 여부는 서버 전용 `device_approvals` 행의 `approved_at`에 달려 있습니다.
- Supabase에 `supabase/stage11-device-approval.sql`을 적용하면 비공개 RLS 테이블과 service-role 승인 함수를 만듭니다. 승인 요청은 관리자가 서버 전용 절차로 처리합니다. 이 작업에서는 실제 학생 계정의 승인이나 자료 읽기 요청을 실행하지 않았습니다.
- 확인: `npm run stage11:test`, `npm run decider:test`, `npm run stage10:test`, `npm run stage10:self-check`, `npm run build -- --local`, `npm run bundle`.


## 12단계 구현 메모 · 탈환 작전실

- `/recovery-room.html`은 `/api/recovery-room`의 실제 서버 응답을 표시합니다. 서버 요약은 로그인과 현재 기기 승인 확인을 통과해야 하며, 규칙 ID·탐지 입력 상태·현재 기기 승인·백업 버전/시각/건수만 반환합니다. 메모 본문, 소유자 ID, 백업 해시, 기기 지문은 응답에 넣지 않습니다.
- 탐지 사건 소스는 아직 운영 엔진에 연결되지 않았고, `src/detect.mjs`는 회수 제안만 만듭니다. 따라서 대시보드는 라이브 사건 0건/관측 불가와 실제 회수 미실행을 그대로 보여 줍니다. 이 작업에서 실제 계정의 세션이나 권한을 회수하지 않았습니다.
- 안전 점검표는 실행한 HTTP 요청만 요청 ID와 UTC 시각으로 기록합니다. 응답 본문은 읽지 않으며, 오류 코드만 표시합니다. 본인 계정 정상 CRUD, 타인 소유 메모, 실제 기기 승인/회수/복구, 41종 총공세는 이 학생 세션에서 실행하지 않았고 미실행으로 남깁니다. ALEPH의 41종 판정은 별도 심판 결과입니다.
- 출처 구분: 제공 판정 엔진은 **ALEPH SDP 엔진**이며 심판 제공 엔진으로, 학생 저장소의 코드와 별개입니다. 학생 작업은 `src/decider.mjs`의 요청 이름 기반 적응, `src/detect.mjs`의 탐지·회수 제안, `src/device-approval.mjs`와 서버 API, 자료실·접속 앱·탈환 작전실, 테스트와 문서입니다. 비밀값은 포장하거나 Git에 넣지 않습니다.
- 설치: Node.js 22 이상에서 `npm install`을 실행합니다. `SUPABASE_URL`, `SUPABASE_SECRET_KEY`, 필요 시 `DEVICE_FINGERPRINT_SECRET`은 Vercel 프로젝트의 서버 환경변수에만 둡니다. Stage 11/10의 승인·복구 SQL을 이미 적용한 ALEPH 실습 프로젝트에서 실행합니다.
- 로컬 점검: `npm run stage12:test`, `npm run stage11:test`, `npm run stage10:test`, `npm run decider:test`, `npm run detect:test`를 실행합니다. 로컬 미리보기는 Vercel CLI가 설치된 경우 `vercel dev`로 시작하고 `Ctrl+C`로 종료합니다. `npm run build -- --local`은 비밀값 없이 정적 빌드만 확인합니다.
- 운영 확인: 배포 후 `/aleph.json`의 `step`과 `/recovery-room.html`을 확인합니다. 승인되지 않은 세션은 서버 요약 401/403, 승인된 기기는 요약 JSON을 받아야 합니다. 화면의 41종 문구를 심판 통과로 간주하지 않습니다.
- 중지·되돌리기: 새 배포가 문제를 일으키면 GitHub에서 12단계 변경을 revert하고 Vercel의 이전 성공 배포를 복원합니다. 사용자 권한은 자동으로 변경되지 않습니다. 메모 복구는 기존 `POST /api/notes/restore/:id`가 대상 ID·소유자·백업 해시를 다시 검증하고 승인된 기기에서만 한 건을 복원합니다. 운영 복구 전에는 `npm run stage10:self-check`로 정책 사본 해시·변경 범위를 먼저 확인합니다.
- 검사 기준 SHA: 12단계 구현을 병합한 커밋 `d2d2499d43013786de65fd6a18f5472d6285c278`. 이 GitHub 병합 커밋은 `git diff-tree`에서 단독 변경 파일을 반환하지 않으므로, `npm run bundle` 검증은 이 설명 보완처럼 변경 파일이 있는 일반(non-merge) 커밋에서 수행합니다. 새로 받은 저장소에서 마지막 커밋·파일 목록을 확인한 뒤 `npm run bundle`이 끝까지 실행되는지 확인합니다.
- 자체 점검은 심판 판정이 아닙니다. `npm run bundle`은 제출 당시 마지막 커밋만 대상으로 하며, `bundle-notes.json`과 `artifacts/submission.json`은 제출 저장소에 커밋하지 않습니다.
