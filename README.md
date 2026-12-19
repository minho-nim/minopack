<p align="center">
  <img src="public/icons/minopack.svg" width="88" alt="미노팩 아이콘 — 노을 진 남산과 한강을 담은 창">
</p>

<h1 align="center">미노팩</h1>

<p align="center"><b>한강이 보이는 작업실에서, 내 앱을 한 번에 연다.</b><br>흩어진 개인 앱과 게임을 모아 여는 런처 + 브라우저 안에서 끝나는 간편 도구</p>

<p align="center">
  <img src="https://img.shields.io/badge/버전-0.9.14-2f6f8f?style=flat-square" alt="버전 0.9.14">
  <img src="https://img.shields.io/badge/로그인-없음-3b5a4a?style=flat-square" alt="로그인 없음">
  <img src="https://img.shields.io/badge/파일-서버로_안_보냄-41aeb8?style=flat-square" alt="파일을 서버로 보내지 않음">
  <img src="https://img.shields.io/badge/PWA-설치·오프라인-ff9997?style=flat-square" alt="PWA 설치와 오프라인 앱 셸">
</p>
<p align="center">
  <img src="https://img.shields.io/badge/React-19-61dafb?style=flat-square&logo=react&logoColor=white" alt="React 19">
  <img src="https://img.shields.io/badge/TypeScript-5-3178c6?style=flat-square&logo=typescript&logoColor=white" alt="TypeScript 5">
  <img src="https://img.shields.io/badge/Vite-6-646cff?style=flat-square&logo=vite&logoColor=white" alt="Vite 6">
  <img src="https://img.shields.io/badge/배포-GitHub_Pages-222222?style=flat-square&logo=github&logoColor=white" alt="GitHub Pages 배포">
</p>

<p align="center">
  <a href="https://minho-nim.github.io/minopack/"><b>▶ 미노팩 열기</b></a> ·
  <a href="#담긴-앱">담긴 앱</a> ·
  <a href="#간편-도구">간편 도구</a> ·
  <a href="#자주-묻는-것">자주 묻는 것</a> ·
  <a href="#같이-보면-좋은-프로젝트">같이 보면 좋은 프로젝트</a>
</p>

<p align="center">
  <img src="docs/screenshots/home-desktop.webp" width="760" alt="미노팩 홈 화면(컴퓨터) — 한강과 남산 배경 위에 시계와 내 앱 패널, 아래 메뉴 막대">
  <img src="docs/screenshots/home-mobile.webp" width="200" alt="미노팩 홈 화면(휴대폰)">
  <br><sub>홈 화면. 고정한 앱이 ‘내 앱’ 패널에 모이고, 아래 막대에서 전체 앱·간편 도구·검색·작업실·설정을 엽니다.</sub>
</p>

## 한눈에

- **내 앱 한 곳에** — 따로 만든 앱과 게임을 반투명 패널에 모아 두고, 누르면 원래 앱이 새 탭으로 열립니다. 기록은 각 앱이 그대로 관리합니다.
- **실제 서울 시간과 날씨** — 서울의 일출·일몰과 구름, 비, 눈이 창밖 한강 풍경에 반영됩니다. 위치 권한은 묻지 않습니다.
- **간편 도구 9개** — 사진 편집, 배경 제거, 글자 추출, PDF 편집, 엑셀 변환, 스캔, ZIP, QR, 텍스트 정리. 파일은 서버로 가지 않고 브라우저 안에서만 처리합니다.
- **빠른 실행** — 검색이나 Ctrl/⌘ + K로 앱 이름, 한글 초성, 용도로 찾아 엽니다.
- **로그인 없이** — 고정, 순서, 테마, 메모는 이 기기에 저장되고 JSON 파일로 백업·복원합니다.

## 왜 만들었나

만든 앱과 게임이 늘어나자 주소가 여기저기 흩어졌습니다. 필요할 때마다 북마크를 뒤지지 않고, 휴대폰에서 한 번 열어 원하는 앱을 바로 실행하려고 만들었습니다. 사진 줄이기나 PDF 합치기처럼 자주 하는 파일 작업도 다른 사이트에 올리지 않고 같은 자리에서 끝내도록 간편 도구를 넣었습니다.

미니허브가 기록과 작업을 잇는 곳이라면, 미노팩은 따로 떨어진 앱을 빠르게 여는 곳입니다.

## 화면 둘러보기

| 화면 | 할 수 있는 것 |
| --- | --- |
| **홈** | 시계·날짜·서울 날씨, 고정한 ‘내 앱’ 패널, 아래 메뉴 막대 |
| **전체 앱** | 담긴 앱과 간편 도구를 한 목록으로. 별을 눌러 내 앱에 고정하고, ⓘ로 소개를 봅니다 |
| **간편 도구** | 파일을 놓거나 붙여넣어 시작. 이미지·문서·기타 도구 9개가 작업창으로 열립니다 |
| **작업실** | 책상과 창밖 한강 그림. 모니터는 전체 앱, 노트는 메모, 스피커는 음악, 스탠드는 조명 |
| **빠른 실행** | 검색이나 Ctrl/⌘ + K로 앱 이름·한글 초성·용도로 찾아 엽니다 |

<p align="center">
  <img src="docs/screenshots/tools-desktop.webp" width="560" alt="간편 도구 작업창 — 왼쪽 파일로 시작하기, 오른쪽 이미지·문서·기타 도구 목록">
  <img src="docs/screenshots/apps-mobile.webp" width="200" alt="전체 앱 목록(휴대폰)">
  <br><sub>왼쪽: 간편 도구 작업창. 오른쪽: 휴대폰의 전체 앱 목록.</sub>
</p>

<p align="center">
  <img src="public/studio.webp" width="560" alt="미노팩 작업실 배경 — 책상 위 모니터와 스탠드, 창밖으로 한강철교와 남산">
  <br><sub>작업실 배경 그림.</sub>
</p>

## 담긴 앱

누르면 각 앱의 원래 주소가 새 탭으로 열립니다. 아이콘은 각 저장소의 원본을 썼고, 원본 아이콘이 없는 앱은 비워 두었습니다([출처](docs/icon-sources.md)).

| | 앱 | 분류 | 한 줄 소개 |
| :---: | --- | --- | --- |
| <img src="public/icons/valumin.png" width="32" alt=""> | [Valumin](https://github.com/minho-nim/Valumin) | 생활 | 산 물건과 구독을 얼마나 썼는지 기록하고, 한 번 쓸 때 드는 비용을 봅니다 |
| | [ChoicePilot](https://github.com/minho-nim/ChoicePilot) | 생활 | 고민과 선택지를 정리하고 판단 기준과 다음 행동을 정합니다 |
| | [NutriFit](https://github.com/minho-nim/NutriFit-web) | 건강 | 식사와 영양 목표를 기록하고 밥친구를 키웁니다 |
| | [MuscleMap](https://github.com/minho-nim/musclemap) | 건강 | 근육 지도를 보며 운동 종목, 세트, 휴식 시간을 기록합니다 |
| <img src="public/icons/minfolder.png" width="32" alt=""> | [MinFolder](https://github.com/minho-nim/MinLab/tree/main/apps/minfolder) | 도구 | 가로 폴더 지도에서 파일 이름과 위치를 정리합니다 |
| | [공식 핑계 발급소](https://github.com/minho-nim/excuseoffice) | 도구 | 상황에 맞는 핑계를 공식 문서로 발급합니다 |
| <img src="public/icons/minova.png" width="32" alt=""> | [MINOVA](https://github.com/minho-nim/MINOVA) | 게임 | AI 행정 시스템의 정책을 검토하며 선택하는 스토리 카드 게임 |
| <img src="public/icons/minsnakey.png" width="32" alt=""> | [MinSnakey](https://github.com/minho-nim/MinSnakey) | 게임 | 직접 그린 뱀으로 코스를 달리고 친구 기록에 도전하는 경주 게임 |
| | [minoom](https://github.com/minho-nim/minoom) | 게임 | 두 방을 둘러보며 가구를 배치하는 3D 온라인 하우스 |
| | [MINIGLASS](https://github.com/minho-nim/MINIGLASS) | 게임 | 시험실 수험생을 살피고 확인한 근거로 판단하는 1인칭 감독 게임(PC) |
| <img src="public/icons/b2048.png" width="32" alt=""> | [2048 당구](https://github.com/minho-nim/2048-puzzle-billiards) | 게임 | 당구처럼 공을 쳐서 같은 숫자 공을 합치는 2048 퍼즐 |

미노피아와 미니허브(미니어리·미니로그·미모티콘)는 일부러 넣지 않았습니다. 미니허브는 기록과 작업을 잇는 곳이고, 미노팩은 따로 떨어진 앱을 빠르게 여는 곳입니다.

## 간편 도구

자주 쓰는 파일 작업을 앱 안에서 바로 합니다. 도구마다 예제가 들어 있어 내 파일 없이도 결과를 먼저 볼 수 있습니다.

| 도구 | 하는 일 |
| --- | --- |
| 이미지 편집·압축 | HEIC 변환, 자르기·회전·모자이크, 레이어, 목표 용량에 맞춘 압축, 사진 정보 제거 |
| 배경 제거 | 인물·물건 배경을 지우고 투명 PNG로 저장, 브러시로 지우기·복원 |
| 글자 추출(OCR) | 사진 속 한글·영어를 읽어 복사하거나 TXT로 저장 |
| PDF 편집기 | 쪽 순서·회전·삭제, 여러 PDF 합치기, 사진을 PDF로, 손글씨 서명과 메모 |
| 엑셀을 PDF로 | 인쇄 범위와 제목 행 반복을 정해 A4 문서로 |
| 여러 장 스캔 | 문서 사진의 모서리·그림자를 보정해 검색되는 PDF로 |
| ZIP 압축·해제 | 파일을 묶거나 필요한 파일만 골라 풀기 |
| QR 만들기·읽기 | 사진·카메라로 읽고 PNG·SVG로 만들기 |
| 텍스트 정리 | 찾아 바꾸기, 공백·중복 줄 정리, 글자 수 세기 |

CSV와 JSON 파일은 열면 바로 편집기로 고칠 수 있습니다. 한 도구의 결과를 다음 도구로 넘길 수 있습니다(사진 → 배경 제거 → PDF 등).

<p align="center">
  <img src="public/tools/image.jpg" width="640" alt="이미지 편집 도구 화면 — 왼쪽 편집 메뉴와 한강 사진 미리보기, 오른쪽 저장 형식·목표 용량·품질 설정">
  <br><sub>이미지 편집 도구의 예제 화면. 왼쪽에서 편집하고 오른쪽에서 저장 형식과 용량을 정합니다.</sub>
</p>

## 개인 정보는 이렇게 다룹니다

- 파일과 입력한 글은 서버로 보내지 않습니다. 배경 제거와 글자 추출도 브라우저 안에서 돌아갑니다(필요한 모델은 처음 쓸 때 미노팩 주소에서 받습니다).
- 최근 실행에는 앱·도구 이름만 남고, 검색어나 파일 이름은 남지 않습니다.
- 작업 자동 복구는 기본으로 꺼져 있습니다. 켜면 이 브라우저(IndexedDB)에만 저장됩니다.

## 새 소식

| 버전 | 바뀐 것 |
| --- | --- |
| 0.9.13 | 내장 도구 9개 작업창 정리, 휴대폰 하단 작업 막대, ZIP·QR·긴 글 처리를 별도 작업 스레드로 |
| 0.9.12 | PDF 손글씨 서명 개선, 내장 도구 응답 속도 개선 |
| 0.9.11 | 작업창 이동·크기 조절, 휴대폰에서 밀어 최대화·최소화, 창 전환과 최근 작업 다시 열기 |
| 0.9.10 | 한강 홈에서 간편 도구를 같은 탭 작업창으로 열기 |
| 0.9.9 | 홈 하단 아이콘 간격 통일, 반복되는 화면 끊김 감지 |

전체 기록은 [CHANGELOG.md](CHANGELOG.md)에 있습니다.

## 자주 묻는 것

**로그인해야 하나요?**
아니요. 고정한 앱, 순서, 테마, 메모는 이 기기에만 저장됩니다. 다른 기기로 옮길 때는 설정의 백업 저장·복원(JSON)을 씁니다. 기기 간 동기화는 아직 없습니다.

**간편 도구에 올린 파일은 어디로 가나요?**
서버로 가지 않습니다. 브라우저 안에서만 처리하고, 배경 제거·글자 추출 모델도 처음 쓸 때 미노팩 주소에서 받아 기기에서 돌립니다.

**미노피아나 미니어리는 왜 목록에 없나요?**
일부러 뺐습니다. 미노팩은 따로 떨어진 앱을 여는 곳이고, 미니허브 하위 앱과 미노피아는 각자 로그인해서 쓰는 곳이라 섞지 않았습니다.

**새 앱은 어떻게 들어가나요?**
GitHub Pages나 Cloudflare Pages에 올라간 독립 앱을 `src/data.ts` 목록에 한 줄 더하면 됩니다. 아이콘은 원본 저장소의 것만 쓰고, 없으면 이름 타일로 둡니다.

## 기술 스택

React 19 · TypeScript 5 · Vite 6 · PWA(서비스 워커·오프라인 앱 셸) · IndexedDB(선택한 경우의 작업 복구) · GitHub Pages 배포 · 날씨 [Open-Meteo](https://open-meteo.com/)

## 같이 보면 좋은 프로젝트

| 프로젝트 | 무엇인가 |
| --- | --- |
| [MinLab](https://minho-nim.github.io/MinLab/) | 모든 프로젝트를 한 장비실에 모은 포트폴리오 |
| [미노피아](https://github.com/minho-nim/minoffia) | 휴대폰으로 AI 개발팀을 지휘하는 1인 사무실. 가장 공들인 대표 프로젝트 |
| [미니허브](https://github.com/minho-nim/minihub) | 미니어리·미니로그·미모티콘을 묶은 기록·작업 연결 앱 |

## 개발자용

```bash
npm install
npm run dev        # http://localhost:3000
npm run typecheck
npm test
npm run build      # GitHub Pages용: APP_BASE=/minopack/ npm run build
```

- main에 합치면 GitHub Actions가 검사(타입·테스트·빌드) 후 GitHub Pages로 배포합니다.
- 화면 기준은 [PRODUCT.md](PRODUCT.md)·[DESIGN.md](DESIGN.md)·[ART_DIRECTION.md](ART_DIRECTION.md), 바뀐 내용은 [CHANGELOG.md](CHANGELOG.md)에 있습니다.
- 날씨는 [Open-Meteo](https://open-meteo.com/)에서 서울 고정 좌표 자료를 15분마다 받습니다. 못 받으면 마지막 자료를 최대 한 시간까지 씁니다.

### 설정 백업과 복원

설정의 **백업 저장**은 앱 배치, 최근 실행, 테마, 목록 보기, 패널, 서울 배경, 작업실 조명과 커튼을 `minopack-settings.json`으로 저장합니다. 각 앱의 내부 기록은 빠집니다. 작업실 메모는 고른 경우에만 평문으로 들어갑니다.

**백업 복원**은 1MB 이하 JSON을 열어 적용 전에 내용을 보여 줍니다. 기존 메모를 바꾸려면 미리보기에서 따로 고르세요. 예전 `minopack-kit.json`은 앱 구성과 테마만 복원합니다. 설정 화면을 떠나거나 새로고침하기 전에는 마지막 복원을 되돌릴 수 있습니다.

로그인과 기기 간 설정 동기화는 아직 없고 다음 단계로 남겨 두었습니다.
