# Coinlog Review 0.9.1

2026-11-26 (한국 시간)

- 원 표시의 너비와 높이를 각각 저장합니다. 기존 markerSize만 있는 원은 이전 크기의 정원으로 불러옵니다.
- 8개 크기 조절 손잡이는 반대쪽 가장자리를 고정합니다. 위/아래는 높이만, 좌/우는 너비만 바뀝니다. 크기 제한은 기존과 같은 6~160px입니다.
- 선택 모드에서 작도를 클릭하면 모습/좌표/보임 설정창이 바로 열립니다. 피보나치 되돌림/확장은 기존 전체 레벨 편집기로 바로 연결합니다.
- 드래그와 클릭을 구분하고, 모달 내 색상표·키보드·닫기·위치 저장을 지원합니다. 설정은 기존 방식대로 즉시 반영됩니다.

검증: drawing-geometry, drawing-studio, advanced-tools, advanced-studio, drawing-dialog-resize, fibonacci-editor, drawing-settings, recent-tool-settings, annotation-resize, rsi-tools, review-screenshot, update-ui, background-storage, text-palette-panel, inline-copy-favorites 테스트 통과. 변경된 제목/크기 입력/모달 위치 기대값도 새 동작에 맞춰 갱신했습니다.

실제 Chromium에서 원 손잡이 드래그, 클릭과 모달 열기, 탭 전환, 색상 선택, Escape 닫기, 피보나치 바로 열기, 800×600 화면 배치를 확인했습니다. 91개 도구의 설정창은 DOM/Canvas 통합 검사로 확인했습니다.

Windows x64 NSIS 빌드와 포함 파일 일치, 버전 및 자동 업데이트 프로토콜 검사를 수행했습니다. 빌드 호스트는 Linux이므로 실제 Windows 설치/재실행 검증은 수행하지 않았습니다.
