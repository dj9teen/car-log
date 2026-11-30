# 운행기록부 (업무용승용차)

국세청 업무용승용차 운행기록부 양식으로 주행을 기록하는 웹 앱입니다. 설치 없이 브라우저에서 열고, 기록은 그 브라우저(localStorage)에만 저장됩니다.

## 쓰는 법

1. https://dj9teen.github.io/car-log/ 를 Chrome(또는 삼성 인터넷)으로 엽니다.
2. 설정 탭에서 상호명·사업자등록번호·차량번호·계기판을 입력합니다.
3. 홈에서 **주행 시작** → 도착 후 **주행 종료**로 계기판을 기록합니다.
4. 기록 탭 → 내보내기에서 국세청 양식 **엑셀(.xlsx)**, CSV, 인쇄/PDF로 받습니다.

## 갤럭시 루틴 연동

앱 오른쪽 위 ⓘ 버튼(설정 방법과 URL 보기)에서 차량별 시작/종료 URL을 복사해
설정 → 모드 및 루틴 → 루틴의 '웹사이트 열기' 동작에 붙여넣습니다.

- 차량1 시작: `https://dj9teen.github.io/car-log/?car=car1&action=start`
- 차량1 종료: `https://dj9teen.github.io/car-log/?car=car1&action=stop`
- 차량2 시작: `https://dj9teen.github.io/car-log/?car=car2&action=start`
- 차량2 종료: `https://dj9teen.github.io/car-log/?car=car2&action=stop`

## 백업

기록은 서버로 전송되지 않습니다. 설정 → 데이터에서 JSON 백업을 받아 두고, 다른 기기에서는 같은 파일을 **백업 불러오기**로 복원하세요.

예전에 쓰던 오프라인 파일(`car-log-app.html`)의 기록도 그 파일에서 **설정 → JSON 백업**으로 받은 뒤, 이 앱의 **백업 불러오기**로 그대로 옮길 수 있습니다(차량·기록·설정이 함께 들어옵니다).

## 구성

- `index.html` — 앱 전체(단일 파일, 외부 라이브러리 없음)
