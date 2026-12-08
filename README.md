# eero web — About eero + Feel your Time

## 폴더 구조

```
eero-web/
├─ index.html              메인 화면 + About eero (가로 슬라이드 14p)
├─ feel-your-time.html     Feel your Time (Time Ownership 카드 만들기)
├─ card.html               QR로 열리는 카드 저장 페이지 (스타일·스크립트 포함 단일 파일) (feel-your-time.html과 같은 폴더에 있어야 해요)
├─ css/
│  ├─ about.css
│  └─ feel-your-time.css
├─ js/
│  ├─ about.js             슬라이드 이동, 하단 원판, 페이지별 애니메이션
│  ├─ feel-your-time.js    체험 화면 흐름, 슬라이더, 결과 + QR
│  ├─ fyt-card.js          Feel your Time·card.html용 카드 그래픽 엔진
│  └─ eero-card.js         About 페이지 메인 카드·12p·13p Time Pulse용 그래픽 엔진
├─ embed/                  About 12p 「3가지의 그래픽 모드」, 13p 회복 제안, 메인 화면에 들어가는 그래픽
│  ├─ pulse.html  timeline.html  ring.html
│  ├─ css/
│  └─ js/                  *-model.js 데이터 · *-render.js 그리기 · *-settings.js 배경색·밀도 설정
└─ img/                    사진, 영상, 셰이프 SVG, 팝업 이미지
```

## 실행

`index.html`을 더블클릭해서 열면 12p·13p 그래픽과 메인 화면 Time Pulse가 막힐 수 있어요. 로컬 서버로 여세요.

```
cd eero-web
python3 -m http.server 8000
```

그다음 브라우저에서 http://localhost:8000 을 열면 돼요.

## 링크

- 메인 → About eero: `index.html` 안에서 전환 (`index.html#home`, `index.html#p1` ~ `#p14`)
- About eero ↔ Feel your Time: `feel-your-time.html`, `index.html#p1`
- Main 버튼: `index.html#home`

## 서체

- 영문: Articulat CF (Adobe Fonts 키트 `uhj0jka`) — 모든 페이지의 서체 지정이 `'articulat-cf'`로 시작해요
- 국문: Asta Sans (Google Fonts) — Articulat에 한글이 없어서 한글은 자동으로 Asta Sans로 표시돼요
- 올릴 도메인을 Adobe Fonts 웹 프로젝트(키트 uhj0jka)에 등록해야 Articulat이 표시돼요. 등록 전에는 영문도 Asta Sans로 보여요.

## QR

`js/feel-your-time.js` 맨 위 `CONFIG.SHARE_URL`이 비어 있으면 같은 폴더의 `card.html` 주소가 QR에 들어가요.
휴대폰에서 열려야 하므로, 실제 전시에서는 사이트를 인터넷에 올린 주소로 열어 주세요 (localhost는 휴대폰에서 열리지 않아요).

## 기타

- About 페이지에서 2분 동안 아무 입력이 없으면 메인 화면으로 돌아가요 (`js/about.js`의 `IDLE` 값으로 조절).
- 하단 원판(태엽)을 누르면 전체 목차가 떠요.

## 가볍게 만든 내용 (2026-12-07)

- 쓰지 않는 이미지·영상 정리, 사진은 WebP로 변환 (이미지 전체 약 3.4MB → 0.5MB)
- 첫 화면 밖의 이미지는 필요할 때 불러오기 (lazy loading)
- 메인 화면의 Time Pulse는 메인 화면에 있을 때만 움직이기
- 두 장 이상 떨어진 슬라이드는 그리지 않기
- 그래픽 캔버스 해상도를 레티나에서 2배 → 1.5배로 (부드러운 그래픽이라 눈으로는 차이 없음)
- `eero-web-publish`는 CSS·JS를 압축한 배포용, `eero-web-source`는 고치기 쉬운 원본이에요. 수정은 원본에서 하고, 올릴 때는 배포용을 쓰세요.

## 가벼운 모드 (스탠바이미·TV 브라우저)

- LG 스탠바이미 등 TV 브라우저(webOS)에서 열면 자동으로 가벼운 모드로 바뀌어요.
  - 움직이는 그래픽을 화면 기본 해상도(1배)·초당 30장으로 그리고, 배경 흐림(backdrop blur) 효과를 꺼요.
  - 부드러운 그래픽이라 화면상 차이는 거의 없어요.
- 다른 기기에서도 주소 끝에 `?lite`를 붙이면 가벼운 모드로 열려요. (예: `.../index.html?lite`)
- 자동으로 켜진 걸 끄려면 `?nolite`를 붙이세요.

## 메인 ↔ About / Feel your Time 이동 속도

- 메인 화면에 있는 동안 Feel your Time 파일을 미리 받아 둬요 (prefetch).
- Feel your Time의 외부 스크립트(QR 코드)가 페이지 표시를 막지 않도록 `defer`로 불러와요.
- 메인 ↔ About 전환 때 화면 전체가 바뀌는 큰 레이어는 그래픽 카드에서 미리 준비해 둬요 (`will-change`).

## About 페이지 넘김 렉 줄이기

- 그래픽(12p·13p)은 페이지 넘김이 끝나고 1.3초 뒤에, 한 번에 하나씩만 미리 불러와요. 12p는 지금 선택된 탭 그래픽만 먼저 불러오고, 나머지 탭은 12p에 도착한 뒤 차례로 불러와요.
- 그래픽은 슬라이드가 넘어가는 동안(약 0.8초) 멈춰 있다가, 다 넘어간 뒤 움직이기 시작해요. 메인 화면 Time Pulse도 같아요.
- 가벼운 모드에서는 계속 반복되는 장식 움직임(떠다니는 말풍선, 11p 아이콘 흔들림, 링 흔들림, 7p 로고 빛 숨쉬기)을 꺼요.
