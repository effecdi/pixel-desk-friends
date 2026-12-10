# 기여 가이드 (Contributing)

픽셀 데스크 친구에 관심 가져 주셔서 고마워요. 버그 제보, 기능 제안, PR 모두 환영해요.

## 이슈 올리기

- 버그는 [Issues](https://github.com/effecdi/pixel-desk-friends/issues)에 올려 주세요.
- 아래 내용을 같이 적어 주면 빨리 고칠 수 있어요.
  - OS와 버전 (macOS / Windows / Linux)
  - Node.js 버전 (`node -v`)
  - Claude CLI 버전 (`claude --version`)
  - 재현 순서와 기대한 동작, 실제 동작
  - 가능하면 스크린샷이나 로그

## 개발 환경

```bash
git clone https://github.com/effecdi/pixel-desk-friends.git
cd pixel-desk-friends
npm install
npm start          # 실행
npm run check      # 셀프 테스트
```

macOS 전용 앱이에요. 자세한 사용법은 [README](README.md)를 보세요.

## PR 보내기

1. 저장소를 포크하고 `main`에서 새 브랜치를 만드세요. (예: `fix/terminal-resize`)
2. 변경은 작게, 한 PR에 한 가지 목적만 담아 주세요.
3. 커밋 메시지는 무엇을 왜 바꿨는지 알 수 있게 적어 주세요.
4. 바꾼 뒤 `npm run check`로 셀프 테스트를 돌려 확인해 주세요.
5. PR 설명에 바꾼 내용과 확인한 방법을 적어 주세요.

## 보안

이 앱은 인터넷으로 아무것도 보내지 않는 게 원칙이에요. 외부 전송이 생기는 변경은 받지 않아요. 보안 문제를 발견하면 공개 이슈 대신 저장소 관리자에게 먼저 알려 주세요.

## 라이선스

기여한 코드는 이 저장소의 [MIT 라이선스](LICENSE)로 배포돼요.
