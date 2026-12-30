(() => {
  const seen = new Map();
  let turn = 0;
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const say = (type, data) => {
    document.dispatchEvent(new CustomEvent('asterize-page', { detail: JSON.stringify({ type, ...data }) }));
  };
  const keyOf = (id, kind) => `${id}|${kind === 'asr' ? 'asr' : 'cc'}`;

  function keep(url, text) {
    try {
      const { pathname, searchParams: ask } = new URL(url, location.href);
      const english = ask.get('lang')?.startsWith('en') && !ask.has('tlang');
      if (pathname !== '/api/timedtext' || !english || !text) return;
      const spoken = JSON.parse(text).events.some((e) => e.segs?.some((x) => x.utf8?.trim()));
      if (spoken) seen.set(keyOf(ask.get('v'), ask.get('kind')), text);
    } catch {}
  }

  function textOf(xhr) {
    if (xhr.responseType === 'json') return JSON.stringify(xhr.response);
    return ['', 'text'].includes(xhr.responseType) ? xhr.responseText : '';
  }
  const open = XMLHttpRequest.prototype.open;
  XMLHttpRequest.prototype.open = function (method, url, ...rest) {
    if (String(url).includes('/api/timedtext')) this.addEventListener('load', () => keep(url, textOf(this)));
    return open.call(this, method, url, ...rest);
  };
  const fetch0 = window.fetch;
  window.fetch = async function (input, init) {
    const res = await fetch0.call(this, input, init);
    const url = String(input?.url || input);
    if (url.includes('/api/timedtext')) res.clone().text().then((t) => keep(url, t)).catch(() => {});
    return res;
  };

  function videoId() {
    const { pathname, searchParams } = new URL(location.href);
    return searchParams.get('v') || /^\/live\/([\w-]+)/.exec(pathname)?.[1];
  }
  function englishTrack(p) {
    p.loadModule?.('captions');
    const list = p.getOption?.('captions', 'tracklist', { includeAsr: true }) || [];
    const en = list.filter((t) => t.languageCode?.startsWith('en'));
    return en.find((t) => t.kind !== 'asr') || en[0];
  }
  async function turnOnCaptions(p, track, key, live) {
    const wasOn = p.isSubtitlesOn?.() ?? true;
    // YouTube sometimes returns empty captions right after playback starts.
    for (let k = 0; k < 4 && live() && !seen.has(key); k++) {
      p.setOption('captions', 'track', {});
      await sleep(150);
      if (!live()) break;
      p.setOption('captions', 'track', track);
      for (let w = 0; w < 10 && live() && !seen.has(key); w++) await sleep(300);
    }
    if (!wasOn) p.setOption('captions', 'track', {});
  }
  async function read(p, track, id, live) {
    const key = keyOf(id, track.kind);
    await turnOnCaptions(p, track, key, live);
    if (!live()) return;
    if (!seen.has(key)) return say('problem', { id, text: '영어 자막을 읽지 못했습니다. 페이지를 새로 고친 뒤 다시 켜 주십시오.' });
    const v = p.getPlayerResponse?.()?.videoDetails;
    const info = v?.videoId === id ? { title: v.title, channel: v.author, description: v.shortDescription } : {};
    say('captions', { id, json: seen.get(key), info });
  }

  document.addEventListener('asterize-stop', () => { turn++; });
  document.addEventListener('asterize-start', async ({ detail: id }) => {
    const me = ++turn;
    const live = () => me === turn;
    let tries = 0;
    let told = false;
    while (live()) {
      const p = document.getElementById('movie_player');
      if (videoId() !== id) return;
      const state = p?.getPlayerState?.() ?? -1;
      const waiting = state === -1 || state === 5;
      if (waiting && !told) {
        told = true;
        say('note', { id, text: '영상을 재생하면 번역을 시작할게요~' });
      }
      if (!waiting && !p.classList.contains('ad-showing')) {
        const track = englishTrack(p);
        if (track) return read(p, track, id, live);
        tries++;
        if (tries > 24) return say('problem', { id, text: '이 영상에는 영어 자막이 없습니다.' });
      }
      await sleep(400);
    }
  });
})();
