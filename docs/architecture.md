# 코드 구조

공개 실행 경로와 검증 결과는 유지하면서 내부 코드를 책임별로 분리합니다.

```text
src/
├── cli.js                    # Existing CLI compatibility launcher
├── server.js                 # Existing stdio compatibility launcher
├── entrypoints/
│   ├── cli.ts                # CLI arguments, output and exit codes
│   └── server.ts             # MCP tools, resources, prompts and stdio wiring
├── design/
│   ├── catalog.ts            # Bundled/live design-system queries and policy loading
│   ├── snapshot.ts           # Frontend source collection and CSS inventory
│   └── types.ts              # Design, policy and review-result contracts
├── validation/
│   ├── svelte.ts             # Svelte AST/compiler review
│   ├── css.ts                # Shared CSS declaration inspection
│   ├── utilities.ts          # Tailwind utility normalization and checks
│   ├── section-dividers.ts   # Static section-boundary analysis
│   ├── project.ts            # Project-wide gate and inherited-debt accounting
│   ├── review-subject.ts     # Review-relevant syntax fingerprints
│   └── review-tasks.ts       # Review tasks and evidence-integrity checks
└── browser/
    ├── layout-audit.ts        # Browser divider and overflow inspection
    ├── responsive-audit.ts    # Fixed Playwright matrix and artifact capture
    └── cursor-audit.ts        # Rendered button-cursor inspection
```

## 의존 방향

- `entrypoints`가 CLI/MCP 전송 형식과 실행 수명주기를 담당하고 나머지 모듈을 조합합니다.
- `design`은 데이터 계약, 정책 조회와 현재 프론트엔드 소스 수집을 소유합니다. 실행 진입점이나 검증기를 참조하지 않습니다.
- `validation`은 `design`의 자료를 사용해 정적 진단과 검토 과제를 만듭니다. Tailwind 검사도 이 계층에 두며 범용 유틸리티 폴더로 분산하지 않습니다.
- `browser`는 브라우저에서 실행되는 검사와 그 실행기를 소유합니다. Node 전용 디자인 자료나 정적 검증기를 가져오지 않습니다. 반응형 실행기만 파일 저장·해시 계산을 위해 Node 표준 라이브러리를 사용합니다.
- 루트 `design/`의 JSON은 배포 자료이며 `src/design/`의 구현 코드와 구분합니다. 모듈 이동을 이유로 스냅샷·승인·기술부채 자료를 재생성하지 않습니다.

## 호환 경로와 빌드

기존 `node src/server.js`, `node src/cli.js`와 npm 실행 명령은 그대로 사용합니다. 두 JavaScript 파일은 새 컴파일 경로를 가리키는 얇은 실행기입니다. 공개 패키지 경로 `lawcast-frontend-mcp/layout-audit`, `lawcast-frontend-mcp/responsive-audit`, `lawcast-frontend-mcp/cursor-audit`도 유지합니다.

내부 TypeScript import는 실제 소유 모듈을 직접 참조합니다. 이전 내부 경로를 보존하는 재수출 파일이나 별도 별칭 계층은 추가하지 않습니다. `scripts/`와 `test/`도 새 소유 경로를 사용하며 기존 runner와 엄격한 타입 검사를 유지합니다.

`npm run build`는 먼저 생성물인 `dist/`를 비우고 컴파일합니다. 이름이 바뀌거나 이동한 모듈의 오래된 JavaScript·선언 파일이 다음 패키지에 섞이는 것을 방지합니다. 배포 JSON과 패키지 메타데이터 경로는 컴파일된 모듈 위치를 기준으로 해석하므로 실행 작업 디렉터리에 의존하지 않습니다.
