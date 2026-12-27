# 인형 뽑기 기계 부품 `<lesson-claw-machine>`

외주 소개 사이트 1면에 태그 하나로 끼워 넣는 독립 부품입니다. 앱스토어 저장소(`kimyounggaur/lesson_designer_app_store`) PR #12에서 만든 부품을 단독 저장소로 옮긴 것입니다. 설계서: 프로젝트 파일 `landing-claw/claw-machine-landing-spec.md` (v1.1).

## 끼워 넣기

```html
<script type="module" src="https://<배포 주소>/claw-machine.js"></script>

<lesson-claw-machine
  apps-src="https://<배포 주소>/apps.json"
  sound="off">
  <!-- 자바스크립트가 꺼져 있거나 앱 목록을 못 불러오면 이 안의 내용(정지 그림, 링크)이 보입니다 -->
</lesson-claw-machine>
```

`<배포 주소>`는 이 저장소를 배포한 곳입니다(아직 배포 전). 모든 파일에 `Access-Control-Allow-Origin: *` 헤더가 붙도록 `vercel.json`에 적어 두었습니다.

기계 높이는 CSS 변수로 정합니다(가로:세로 = 2:3).

```css
lesson-claw-machine { --lcm-machine-height: calc(min(100svh - 64px - 48px, 820px) - 88px); }
```

부품 폭이 600px 이상이면 "내가 뽑은 앱" 선반이 기계 오른쪽에, 그보다 좁으면 기계 아래에 놓입니다.

## 속성

| 속성 | 기본값 | 설명 |
| --- | --- | --- |
| `apps-src` | `./apps.json` | 앱 목록 JSON 주소 |
| `icons-base` | `apps-src`와 같은 폴더의 `icons/` | 아이콘 SVG 폴더 |
| `pit-size` | `28` | 유리창 안 아이콘 수 (12~36) |
| `sound` | `off` | `on`이면 효과음 |
| `seed` | 없음 | 더미 배치 고정(테스트·스크린샷용) |
| `data-time-limit` | `0` | 한 판 시간 제한(초). 0이면 없음 |

## 이벤트 (부품 → 사이트)

| 이벤트 | `detail` | 용도 |
| --- | --- | --- |
| `claw:start` | `{}` | 첫 조작 시 1회 |
| `claw:prize` | `{ appId, name, category }` (목록·무작위로 고르면 `via: 'list' \| 'random'` 추가) | 뽑기 성공 |
| `claw:miss` | `{ streak }` | 실패 |
| `claw:error` | `{ message }` | 앱 목록을 못 불러옴 |

## 조작

- 데스크톱: 조작판 위 버튼(마우스) 또는 키보드(부품에 포커스가 있을 때). ←→ / A D 좌우, ↑↓ / W S 안쪽·앞쪽, 스페이스 잡기, Enter 시작, Esc 포커스 놓기.
- 휴대폰·태블릿(터치 기기 또는 기계 폭 360px 미만): 기계 아래 큰 버튼.
- "목록에서 앱 고르기": 화면 낭독기·키보드 대체 경로. 움직임 줄이기 설정이면 "무작위로 하나 뽑기"도 보입니다.

## 폴더 구성

| 경로 | 내용 |
| --- | --- |
| `claw-machine.js`, `src/`, `styles.css` | 부품 본체(외부 라이브러리 없음) |
| `demo.html` | 단독 확인용 페이지 |
| `catalog/data.json`, `catalog/icons/` | 앱스토어 저장소에서 가져온 앱 목록·아이콘 원본 |
| `scripts/` | 빌드·데이터 생성·카탈로그 동기화 |
| `tests/` | `node --test` 테스트 |

## 개발 (Node 22 이상, 설치할 의존성 없음)

- `npm run build` → `dist/` (부품 파일 + `catalog/data.json`에서 공개 필드만 뽑은 `apps.json` + `icons/`)
- 단독 확인: 빌드 후 `dist/`를 정적 서버로 열고 `demo.html?seed=42`
- 테스트: `npm test`
- 앱 목록 갱신: `npm run sync-catalog -- ../lesson_designer_app_store` (앱스토어 저장소의 `data.json`·`icons/`를 `catalog/`로 복사) 후 빌드
- 더미에서 앱을 빼려면 `scripts/build-data.mjs`의 `LANDING_EXCLUDED_APP_IDS`에 app_id를 한 줄 추가합니다.

## 독립 음악 교육 게임 · Jazz Claw

빌드 후 정적 서버의 `/music-theory/` 에서 실행합니다. 기존 랜딩용
`<lesson-claw-machine>`과 앱 카탈로그는 그대로 동작합니다.

- 재즈 코드 → 텐션 → 가이드톤 → 투파이브원 순서의 학습 과정
- 터치 방향 버튼, 키보드 방향키 또는 WASD, Space로 잡기
- 토큰 목록을 통한 직접 선택, 무음 학습, 개별 화음 비교 재생
- 학습 기록은 기기에 별도로 저장되며 앱스토어 선반 기록에 영향을 주지 않습니다.

학습 화면은 기존 월드·집게·입력 엔진을 사용하며, 음악 판정 및 화면은
`src/music-theory/` 아래에서 관리합니다.

학습 콘텐츠는 25개 미션(필수 23개, 선택 청음 2개)입니다. 현재
C/F/B♭장조와 C단조 투파이브원을 포함합니다. 다음 조성으로 확대할 때는
콘텐츠 정의의 음이름 철자와 MIDI 피치, 정답 슬롯을 함께 검증합니다.

검증 방법:

- `npm test` — 기존 랜딩 회귀 및 음악 데이터, 학습 저장, 물리·레이아웃 단위 검증
- `npm run build` — 랜딩과 학습 앱의 정적 빌드
- `python3 tests/browser-regression.py` — Playwright 설치 및 Chromium 사용 가능 환경에서 25문제, 단계 잠금, 저장, 7개 뷰포트, 오디오, 랜딩을 검증
- `python3 tests/browser-physical.py` — 실제 집게 놓침과 뽑기의 학습 이벤트 확인

시스템 Chromium을 사용하는 경우 `CHROMIUM_EXECUTABLE`로 실행 파일 경로를
줄 수 있습니다.
