# eero web — About eero + Feel your Time

## 폴더 구조

```
eero-web/
├─ index.html              메인 화면 + About eero (가로 슬라이드 17p)
├─ feel-your-time.html     Feel your Time (Time Ownership 카드 만들기)
├─ card.html               QR로 열리는 카드 저장 페이지 (feel-your-time.html과 같은 폴더에 있어야 해요)
├─ css/
│  ├─ about.css
│  ├─ feel-your-time.css
│  └─ card.css
├─ js/
│  ├─ about.js             슬라이드 이동, 하단 원판, 페이지별 애니메이션
│  ├─ feel-your-time.js    체험 화면 흐름, 슬라이더, 결과 + QR
│  ├─ card.js              카드 저장 페이지
│  └─ eero-card.js         메타볼·셰이프 그래픽 엔진 (Feel your Time, card, About 14p 공용)
├─ embed/                  About 14p 「3가지의 그래픽 모드」 안에 들어가는 그래픽
│  ├─ pulse.html  timeline.html  ring.html
│  ├─ css/
│  └─ js/                  *-model.js 데이터 · *-render.js 그리기 · *-settings.js 배경색·밀도 설정
└─ img/                    사진, 영상, 셰이프 SVG, 팝업 이미지
```

## 실행

`index.html`을 더블클릭해서 열면 14p 그래픽과 13p 영상이 막힐 수 있어요. 로컬 서버로 여세요.

```
cd eero-web
python3 -m http.server 8000
```

그다음 브라우저에서 http://localhost:8000 을 열면 돼요.

## 링크

- 메인 → About eero: `index.html` 안에서 전환 (`index.html#home`, `index.html#p1` ~ `#p17`)
- About eero ↔ Feel your Time: `feel-your-time.html`, `index.html#p1`
- Main 버튼: `index.html#home`

## 서체

- 영문: Articulat CF (Adobe Fonts 키트 `uhj0jka`) — 모든 페이지의 서체 지정이 `'articulat-cf'`로 시작해요
- 국문: Asta Sans (Google Fonts) — Articulat에 한글이 없어서 한글은 자동으로 Asta Sans로 표시돼요
- 올릴 도메인을 Adobe Fonts 웹 프로젝트(키트 uhj0jka)에 등록해야 Articulat이 표시돼요. 등록 전에는 영문도 Asta Sans로 보여요.

## QR

`js/feel-your-time.js` 맨 위 `CONFIG.SHARE_URL`이 비어 있으면 같은 폴더의 `card.html` 주소가 QR에 들어가요.
휴대폰에서 열려야 하므로, 실제 전시에서는 사이트를 인터넷에 올린 주소로 열어 주세요 (localhost는 휴대폰에서 열리지 않아요).
