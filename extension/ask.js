importScripts('rules.js', 'translate.js', 'chatgpt.js');
const WORK = { translate: translateLines, explain: explainMore, outline: outlineVideo };

const AGREE = 7;
const CONSENT = {
  text: '정보 제공 동의',
  more: '서비스를 이용하시려면 번역에 필요한 정보를 OpenAI에 전송해야 합니다. 개발자에게는 전송되지 않습니다.',
  short: [
    ['caption', '영상 정보', '자막 전체, 제목, 채널, 설명 일부. 아직 시청하지 않은 부분의 자막도 포함됩니다.'],
    ['person', '나에 대해 설정한 내용', '분야별 수준, 전문 용어 표시, 요청사항. 번역과 설명을 맞추는 데 사용합니다.'],
    ['photo', '영상 화면 1장', '애스터에게 설명을 요청하거나 질문할 때만 전송합니다. 앞뒤 자막과 입력한 질문도 함께 전송됩니다.'],
  ],
  items: [
    '전송하는 정보: Asterize를 켠 영상의 영어 자막 전체(아직 시청하지 않은 부분 포함), 제목, 채널, 설명 앞부분과 나에 대해 선택하거나 입력한 내용. 로그인할 때는 이 브라우저를 구별하는 번호, 다시 로그인할 때는 최근 로그인한 이메일도 전송합니다.',
    '번역할 때마다 맥락으로 함께 전송하는 정보: 그 영상의 영어 자막 전체, 또는 OpenAI가 자막 전체를 읽고 영상의 주제와 이름을 정리한 짧은 메모.',
    '애스터나 말풍선, 자막에서 밑줄이 그어진 용어, 단축키(A)를 누를 때 추가로 전송하는 정보: 멈춘 영상의 화면 1장과 앞뒤 약 1분 30초의 자막. 화면은 이 브라우저에 저장하지 않습니다.',
    '설명을 읽고 질문할 때 추가로 전송하는 정보: 입력한 질문, 그 설명과 앞서 주고받은 질문과 답변, 위와 같은 화면 1장과 자막. 질문과 답변은 설명 창을 닫으면 삭제됩니다.',
    '받는 정보: ChatGPT에 로그인할 때 이메일. 이름도 함께 받지만 저장하지 않습니다.',
    '이 브라우저에 저장되는 정보: 이메일, 계정과 이 브라우저를 구별하는 번호, 나에 대해 선택하거나 입력한 내용, 설정. 로그인 정보, 번역, 영상별 메모는 Chrome을 종료하면 삭제됩니다.',
  ],
};
const agreed = async () => (await chrome.storage.local.get('agreed')).agreed === AGREE;

let busy = 0;
let beat = 0;
async function ask({ type, fresh, ...msg }) {
  // Chrome stops an idle service worker, even while it waits for an answer.
  if (!busy) beat = setInterval(() => chrome.runtime.getPlatformInfo(), 20000);
  busy++;
  try {
    if (type === 'agree') await chrome.storage.local.set({ agreed: AGREE });
    if (!await agreed()) {
      if (WORK[type]) return { error: 'consent', stop: true, text: '서비스를 이용하려면 동의가 필요합니다.' };
      return { state: 'consent', ...CONSENT };
    }
    if (WORK[type]) return await WORK[type](msg, chatgpt.answer);
    if (type === 'login') return await chatgpt.login(fresh);
    return await (type === 'agree' ? chatgpt.check() : chatgpt[type]());
  } finally {
    busy--;
    if (!busy) clearInterval(beat);
  }
}

chrome.runtime.onInstalled.addListener(({ reason }) => {
  if (reason === 'install') chrome.tabs.create({ url: 'guide.html' });
});
