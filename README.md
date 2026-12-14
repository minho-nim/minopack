# 미노팩
승인된 아이폰·PC 시안을 구현한 독립 앱 런처입니다. 기존 앱은 새 탭으로 열고 실제 기록은 각 앱에서 관리합니다.

실행: `npm install` 후 `npm run dev`. 검사: `npm run typecheck`, `npm test`, `npm run build`.

내 앱 담기·빼기·되돌리기·순서 이동, 최근 실행, 검색·분류, 앱 소개, 시스템/밝은/어두운 테마, JSON 백업·복원, PWA 설치 안내를 제공합니다. 초기 즐겨찾기는 추천 4개이며 최근 실행은 빈 상태로 시작합니다. 저장 실패는 화면에 알립니다. 프로덕션 빌드에는 오프라인 앱 셸과 업데이트 알림이 포함됩니다. 외부 앱의 오프라인 실행은 보장하지 않습니다.

로그인·키트 서버 동기화는 후속 범위입니다. GitHub 저장소: https://github.com/minho-nim/minopack . 앱 주소: https://minho-nim.github.io/minopack/ . main 변경 시 GitHub Actions에서 검사 후 Pages로 배포합니다. 원본 아이콘 출처와 별도 아이콘이 없는 앱의 처리 방식은 docs/icon-sources.md에 정리했습니다.

GitHub Pages 빌드: `APP_BASE=/minopack/ npm run build`. 로컬 실행은 기본 `/` 경로를 사용합니다.

0.4.0은 서울 시각과 Open-Meteo의 서울 날씨를 표시합니다. 위치 권한 없이 고정 좌표를 사용합니다. 15분마다 구름량·강수량·풍속을 확인하고 서울의 일출과 일몰, 구름, 안개, 비와 눈을 풍경과 작업실 창밖에 반영합니다. 날씨를 받지 못하면 마지막 자료를 해당 시각부터 최대 한 시간만 사용합니다. 설정에서 움직임을 멈출 수 있습니다.
