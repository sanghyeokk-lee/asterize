# Asterize Beta

Asterize is a free, open-source Chrome extension that shows Korean subtitles on YouTube videos with English captions.
It translates with the viewer's own ChatGPT Plus or Pro plan and adds short notes to difficult terms.
It has no server of its own. [Read the English summary.](README.en.md)

---

유튜브의 영어 자막을 한국어로 번역해 영상 위에 보여 주고, 어려운 용어를 설명하는 크롬 확장 프로그램입니다. 좋은 강의와 대담은 대부분 영어로 되어 있어서, 원본을 한국어로 보며 공부하려고 만들었습니다.

- **[소개 페이지](https://asterize.app/)**
- **[Chrome 웹 스토어에서 설치](https://chromewebstore.google.com/detail/hnfaeicbepmdlikjdfahppgafoffgcfb)**

지금은 베타 테스트 중입니다. 번역이 이상하거나 작동하지 않는 부분이 있으면 [알려 주십시오](#의견-보내기).

![영어 강의 위에 한국어 자막이 나오고, 별 모양의 애스터가 KV cache라는 용어를 말풍선으로 설명하는 화면](store/1-footnote.png)

## 기능

- 짧게 끊긴 자막을 문장으로 묶어 번역합니다.
- 자막 전체를 먼저 읽고, 자동 자막이 잘못 인식한 이름과 용어를 바로잡습니다.
- 보고 있는 곳의 앞뒤 5분을 미리 번역합니다. 조금 앞이나 뒤로 이동해도 기다리지 않고 볼 수 있습니다.
- 어려운 용어에 별표를 달고, 영상 위의 작은 별 애스터가 한 줄로 설명합니다.
- 애스터나 밑줄이 그어진 용어를 누르면 영상을 멈추고, 그 화면과 앞뒤 자막을 바탕으로 더 자세히 설명합니다.
- 설명을 읽다가 궁금한 점이 있으면 그 자리에서 바로 질문할 수 있습니다.
- 분야마다 얼마나 아는지 설정하면 각주와 설명을 그 수준에 맞춥니다.

## 필요한 것

- **컴퓨터용 Chrome 120 이상.** macOS와 Windows에서 작동을 확인했습니다.
- **ChatGPT Plus 또는 Pro 구독.** 무료 계정으로는 이용할 수 없습니다. 번역하고 설명한 만큼 구독 사용량이 차감됩니다. API 키는 필요 없습니다.
- **영어 자막이 있는 YouTube 영상.** 자동 생성 자막과 라이브 다시보기도 지원합니다.

확장 프로그램 하나로 작동합니다. 파이썬 같은 다른 프로그램은 설치하지 않아도 됩니다.

## 설치

1. [Chrome 웹 스토어](https://chromewebstore.google.com/detail/hnfaeicbepmdlikjdfahppgafoffgcfb)를 열고 **Chrome에 추가**를 누릅니다. 베타 테스트 중이라 스토어 검색에는 나오지 않습니다.
2. 처음 설정하기 페이지가 열리면 안내에 따라 동의하고 ChatGPT에 로그인합니다. 비밀번호는 OpenAI 페이지에서만 입력합니다.
3. 설치하기 전에 열어 둔 YouTube 페이지는 새로고침합니다.

새 버전이 나오면 Chrome이 자동으로 업데이트합니다.

### 스토어판으로 바꾸기

압축 파일로 설치하신 분만 해당합니다. 압축 파일로 설치한 것은 자동으로 업데이트되지 않습니다.

1. `chrome://extensions`에서 기존 Asterize Beta의 **삭제**를 누릅니다. 설정도 함께 삭제되므로, 필요하시면 미리 적어 두십시오.
2. 위의 순서대로 스토어에서 설치하고, 로그인과 설정을 다시 합니다.
3. 보관하던 `asterize-beta` 폴더를 삭제합니다.

## 사용 방법

1. 영어 자막이 있는 YouTube 영상을 재생하고, 플레이어 오른쪽 아래의 점 세 개 버튼이나 키보드의 `A`를 누릅니다. 몇 초 뒤에 한국어 자막이 나옵니다.
2. 더 자세히 알고 싶은 용어가 나오면 애스터나 밑줄이 그어진 용어, `A`를 누릅니다. 다시 누르면 설명이 닫히고 영상이 이어집니다.
3. Chrome 오른쪽 위의 Asterize 아이콘을 누르면 사이드 패널이 열립니다. 분야별 수준, 자막 스타일, 번역 모델, 애스터의 단축키를 바꿀 수 있습니다.

![영상 옆에 사이드 패널을 열어 분야별 수준과 자막 스타일을 설정하는 화면](store/2-panel.png)

다음은 고장이 아닙니다.

- **Chrome을 종료하면 다시 로그인해야 합니다.** 로그인 정보를 파일로 저장하지 않기 때문입니다.
- **다른 영상으로 넘어가면 자막이 꺼집니다.** 직접 켠 영상만 번역합니다.

번역과 설명은 AI가 생성하므로 틀릴 수 있습니다. 중요한 내용은 원문으로 확인해 주십시오.

## 개인정보

Asterize는 자체 서버를 운영하지 않습니다. 개발자는 이용자가 이메일로 보낸 의견 말고는 어떤 정보도 받지 않습니다. 번역과 설명에 필요한 정보는 이용자의 Chrome에서 OpenAI로 직접 전송됩니다.

- **번역할 때:** 영어 자막 전체(아직 시청하지 않은 부분 포함), 영상의 제목과 채널과 설명 앞부분, 이용자가 설정한 분야별 수준과 요청사항.
- **더 자세한 설명을 요청할 때:** 위의 영상 정보와 설정한 내용, 멈춘 화면 1장, 멈춘 곳의 앞 1분과 뒤 30초의 자막
- **설명을 읽고 질문할 때:** 위의 정보, 입력한 질문, 그 설명과 앞서 주고받은 질문과 답변

로그인 정보와 번역은 Chrome을 종료하면 삭제됩니다. 자세한 내용은 [개인정보 처리방침](https://asterize.app/extension/privacy.html)에 있습니다.

## 의견 보내기

불편한 점이나 바라는 점을 [asterize.ai@gmail.com](mailto:asterize.ai@gmail.com)으로 보내 주십시오. 사이드 패널의 **의견 보내기**를 눌러도 됩니다. 사용하시는 컴퓨터(macOS나 Windows)와 문제가 생긴 영상의 주소를 함께 적어 주시면 원인을 찾는 데 도움이 됩니다.

## 코드를 고치려는 분께

여기부터는 코드를 직접 고칠 때만 필요합니다. 확장 프로그램은 JavaScript로 만들었고, 빌드 과정이 없습니다. `chrome://extensions`에서 **압축해제된 확장 프로그램을 로드합니다**를 누르고 이 저장소의 `extension` 폴더를 선택합니다. 코드를 고친 뒤에는 같은 페이지에서 새로고침 단추를 누릅니다. 시험과 채점 도구는 이 저장소에 포함하지 않았습니다.

| 파일 | 하는 일 |
|---|---|
| `extension/content.js` | 자막을 문장으로 묶고, 번역을 요청하고, 영상 위에 표시합니다 |
| `extension/buddy.js` | 영상 위의 애스터와 말풍선입니다 |
| `extension/rules.js` | AI에 전송하는 번역, 각주, 설명의 규칙입니다 |
| `extension/chatgpt.js` | ChatGPT 로그인과 OpenAI로 전송하는 요청을 담당합니다 |
| `extension/panel.js` | 사이드 패널입니다 |

## 고지와 라이선스

- Asterize는 OpenAI, YouTube, Google의 공식 서비스가 아닙니다. 
- ChatGPT는 OpenAI의 상표이고, YouTube와 Chrome은 Google의 상표입니다. `extension`에 있는 ChatGPT 로고 파일에는 MIT 라이선스가 적용되지 않습니다.
- 코드는 Anthropic의 Claude Code를 이용해 작성했습니다.

[MIT License](LICENSE). 
- 수식을 그리는 [KaTeX](https://katex.org)의 저작권 표시는 [extension/katex-license.txt](extension/katex-license.txt)에 있습니다.
- Windows에서 사용하는 글꼴 [Pretendard](https://github.com/orioncactus/pretendard)에는 MIT 라이선스가 아니라 SIL Open Font License 1.1이 적용됩니다. 저작권 표시는 [extension/pretendard-license.txt](extension/pretendard-license.txt)에 있습니다.
