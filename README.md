# LawCast Frontend MCP

LawCast의 디자인 자료를 조회하고 Svelte 코드를 검사하는 stdio MCP 서버입니다. Node.js 22 이상이 필요합니다.

## 설치와 연결

```sh
git submodule update --init frontend-mcp
cd frontend-mcp
npx --yes npm@11.13.0 ci
```

설치 과정에서 TypeScript를 `dist/`로 빌드합니다. Codex의 `~/.codex/config.toml`에 체크아웃 경로를 등록합니다.

```toml
[mcp_servers.lawcast_frontend]
command = "node"
args = ["/path/to/frontend-mcp/src/server.js"]
env = { LAWCAST_FRONTEND_ROOT = "/path/to/frontend" }
```

다른 MCP 클라이언트에서도 같은 명령과 인수를 사용합니다.

## 제공 도구

- `get_design_system(topic)`: 토큰·클래스·컴포넌트·UX 패턴·검사 규칙 조회
- `get_style_rules(query)`: CSS 선언과 소스 위치 조회
- `get_component(name)`: 공통 Svelte 컴포넌트 원문 조회
- `get_responsive_audit()`: 휴대전화·태블릿·컴퓨터 화면별 Playwright 검사기와 필수 화면 조합 조회
- `get_cursor_audit()`: 브라우저에서 실행할 버튼 커서 검사 함수 조회
- `get_layout_audit()`: 브라우저에서 실행할 구분선·가로 넘침 검사 함수 조회
- `review_css(source, filename?)`: 공유·컴포넌트 CSS에 공통인 선언 규칙 검사
- `review_project(evidence?)`: 연결된 프론트엔드 전체를 현재 CSS 정의와 정책 규칙으로 검사
- `review_svelte(source, filename?)`: 검사 결과와 수정 방향 조회

리소스는 `lawcast://design/{tokens,classes,components,patterns,rules}`, 프롬프트는 `lawcast_ui_change(task)`입니다.

## CLI 검사

```sh
npm run check -- --project ../frontend
# Standalone source checks use bundled reference definitions.
npm run check -- ../frontend/src/routes/+page.svelte
```

종료 코드는 `0` 통과, `1` 위반, `2` 수동 검토 필요 또는 입력 오류입니다. MCP 응답은 `structuredContent.verdict`의 `pass`·`fail`·`review`로 구분합니다. 정적 검사만으로 실제 화면의 배치나 접근성을 검증할 수는 없습니다.

## 개발

```sh
npm run build
npm run typecheck
npm run lint
npm test
npm run snapshot -- ../frontend
```

MCP 구현을 변경하면 다시 빌드하고 연결을 재시작합니다. `LAWCAST_FRONTEND_ROOT`를 설정하면 조회와 검사는 요청마다 해당 프론트엔드의 현재 소스를 읽습니다. 프론트엔드 편집이나 버전 변경에는 스냅샷 교체나 재연결이 필요하지 않습니다. 경로를 설정하지 않으면 번들 자료를 참고하며 전체 프로젝트 검사는 연결 경로를 요구합니다. `snapshot` 명령은 배포용 참고 자료를 갱신할 때만 사용합니다.

결과 필드와 검토 과제·증거 제출 방법은 [검토 흐름](docs/review-workflow.md), 내부 모듈의 책임과 호환 경로는 [코드 구조](docs/architecture.md)를 참고하세요.

상세 내용은 [정책 원본](design/policy.json)과 [디자인 분석](design/analysis.md)을 참고하세요.

## 라이선스

배포 조건은 [MIT License](LICENSE)를 참고하세요.
