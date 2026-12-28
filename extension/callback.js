const query = location.search;
history.replaceState(null, '', location.pathname);
chrome.runtime.sendMessage({ type: 'callback', query }).catch(() => null).then((text) => {
  document.getElementById('said').textContent = text || '로그인하지 못했습니다. 이 탭을 닫고 Asterize 사이드 패널에서 다시 로그인해 주십시오.';
});
