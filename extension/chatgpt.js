const chatgpt = (() => {
  const AUTH = 'https://auth.openai.com';
  const API = 'https://api.openai.com/v1';
  const TOKEN = `${AUTH}/api/accounts/oauth/token`;
  const NAME = chrome.runtime.getManifest().name;
  const PLAN = 'chatgpt.tokens.use.direct';
  const SCOPE = `openid profile email offline_access resource.invoke ${PLAN}`;
  const APPROVE = 600000;
  const HEAD = 25000;
  const QUIET = 60000;
  const LONGEST = 20000;
  const PROBLEMS = {
    login: '서비스를 이용하려면 로그인해 주십시오.',
    plan: '이 계정으로는 이용할 수 없습니다. Plus 또는 Pro를 구독 중인지 확인하고, 승인할 때 구독 사용을 허용해 주십시오.',
    limit: 'ChatGPT 사용 한도에 도달했습니다. ChatGPT 설정에서 구독과 Asterize의 한도를 확인해 주십시오.',
  };
  const CODES = {
    subscription_sharing_usage_limit_exceeded: 'limit',
    subscription_sharing_user_not_eligible: 'plan',
    subscription_sharing_invalid_user: 'login',
  };
  const PASSING = ['server_error', 'rate_limit_exceeded', 'subscription_sharing_usage_unavailable'];

  const { local, session } = chrome.storage;
  const kept = async () => (await local.get('chatgpt')).chatgpt || {};
  const tokens = async () => (await session.get('chatgpt')).chatgpt || {};
  const keep = (got, old = {}) => session.set({
    chatgpt: {
      access_token: got.access_token,
      refresh_token: got.refresh_token || old.refresh_token,
      expires_at: Date.now() + (got.expires_in || 3600) * 1000,
      scopes: got.scope ? got.scope.split(' ') : old.scopes || [],
    },
  });
  // Each refresh token works once, so token changes run one at a time.
  let last = Promise.resolve();
  function alone(work) {
    const mine = last.then(work);
    last = mine.catch(() => {});
    return mine;
  }

  const sleep = (ms) => new Promise((done) => { setTimeout(done, ms); });
  async function send(url, { form, token, body, signal = AbortSignal.timeout(HEAD) } = {}) {
    const data = form ? new URLSearchParams(form) : body && JSON.stringify(body);
    const headers = {
      ...(token && { Authorization: `Bearer ${token}` }),
      ...(body && { 'Content-Type': 'application/json' }),
    };
    const r = await fetch(url, {
      method: data ? 'POST' : 'GET', headers, body: data, credentials: 'omit', cache: 'no-store', signal,
    });
    if (r.ok) return r;
    const code = await r.json().then((x) => x.error?.code, () => null);
    throw Object.assign(new Error(`HTTP ${r.status}`), { status: r.status, code });
  }
  const get = async (url, more) => (await send(url, more)).json();
  const site = (more) => get(`${AUTH}/.well-known/openid-configuration`, more);
  function ours(url) {
    if (new URL(url).origin !== new URL(AUTH).origin) throw new Error('OpenAI의 주소가 아닙니다');
    return url;
  }

  const bytesOf = (text) => new TextEncoder().encode(text);
  function b64(bytes) {
    const text = btoa(String.fromCharCode(...new Uint8Array(bytes)));
    return text.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }
  const un64 = (text) => Uint8Array.from(atob(text.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
  const jsonOf = (part) => JSON.parse(new TextDecoder().decode(un64(part)));
  const random = () => b64(crypto.getRandomValues(new Uint8Array(48)));

  async function identity(token, client, nonce) {
    const [head, body, sign] = token.split('.');
    const { alg, kid } = jsonOf(head);
    const who = jsonOf(body);
    const { issuer, jwks_uri } = await site();
    const { keys } = await get(ours(jwks_uri));
    const { n, e } = keys.find((k) => k.kid === kid && k.kty === 'RSA');
    const rsa = { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' };
    const key = await crypto.subtle.importKey('jwk', { kty: 'RSA', n, e }, rsa, false, ['verify']);
    const real = alg === 'RS256'
      && await crypto.subtle.verify(rsa, key, un64(sign), bytesOf(`${head}.${body}`))
      && [who.aud].flat().includes(client)
      && who.iss === issuer
      && who.exp > Date.now() / 1000
      && who.nonce === nonce;
    if (!real) throw new Error('ID 토큰이 맞지 않습니다');
    return who;
  }

  // Nothing listens on this local address. Chrome redirects it to callback.html before connecting.
  const RULE = 1;
  const closeBack = () => chrome.declarativeNetRequest.updateSessionRules({ removeRuleIds: [RULE] });
  function openBack(back) {
    const rule = {
      id: RULE,
      condition: {
        regexFilter: `^${back.replace(/\./g, '\\.')}(\\?.*)$`,
        isUrlFilterCaseSensitive: true,
        resourceTypes: ['main_frame'],
      },
      action: { type: 'redirect', redirect: { regexSubstitution: `${chrome.runtime.getURL('callback.html')}\\1` } },
    };
    return chrome.declarativeNetRequest.updateSessionRules({ removeRuleIds: [RULE], addRules: [rule] });
  }
  closeBack();

  let attempt = null;
  function newAttempt() {
    const port = 49152 + crypto.getRandomValues(new Uint16Array(1))[0] % 16384;
    return {
      state: random(),
      nonce: random(),
      verifier: random(),
      back: `http://127.0.0.1:${port}/auth/callback`,
      answer: Promise.withResolvers(),
      result: Promise.withResolvers(),
      done: false,
    };
  }
  async function login(fresh) {
    const me = newAttempt();
    attempt = me;
    const timer = setTimeout(me.answer.resolve, APPROVE, {});
    const failed = await signIn(me, fresh).catch((x) => {
      record(x);
      return '로그인하지 못했습니다. 다시 시도해 주십시오.';
    });
    clearTimeout(timer);
    attempt = null;
    await closeBack();
    const r = { ...await check(), ...(failed && { failed }) };
    me.result.resolve(r);
    return r;
  }
  async function signIn(me, fresh) {
    const old = await kept();
    const my = { ...(fresh ? {} : old), host_id: old.host_id || `urn:uuid:${crypto.randomUUID()}` };
    await openBack(me.back);
    await openApproval(me, my);
    const back = await me.answer.promise;
    const client = my.client_id || back.client_id;
    if (!back.code || !client || (back.client_id || client) !== client) return;

    const got = await get(TOKEN, {
      form: {
        grant_type: 'authorization_code',
        client_id: client,
        code: back.code,
        code_verifier: me.verifier,
        redirect_uri: me.back,
        resource: API,
      },
    });
    const giveBack = () => revoke(got.refresh_token, client);
    const { sub, email } = await identity(got.id_token, client, me.nonce).catch(async (x) => {
      await giveBack();
      throw x;
    });
    if (my.sub && my.sub !== sub) {
      await giveBack();
      return "최근 로그인한 계정과 다릅니다. '다른 계정으로 로그인'을 눌러 주십시오.";
    }
    await alone(async () => {
      await keep(got);
      await local.set({ chatgpt: { host_id: my.host_id, client_id: client, sub, email } });
    });
    me.done = true;
  }
  async function openApproval(me, my) {
    const who = my.client_id
      ? { client_id: my.client_id, ...(my.email && { login_hint: my.email }) }
      : { client_id: 'dynamic_agent_client', agent_name_hint: NAME };
    const query = {
      ...who,
      ext_agent_host_id: my.host_id,
      response_type: 'code',
      redirect_uri: me.back,
      scope: SCOPE,
      resource: API,
      state: me.state,
      nonce: me.nonce,
      code_challenge_method: 'S256',
      code_challenge: b64(await crypto.subtle.digest('SHA-256', bytesOf(me.verifier))),
    };
    const words = Object.entries(query).map(([k, v]) => `${k}=${encodeURIComponent(v)}`).join('&');
    const [tab] = await chrome.tabs.query({ active: true, lastFocusedWindow: true });
    await chrome.tabs.create({
      url: `${AUTH}/api/accounts/authorize?${words}`, openerTabId: tab?.id, windowId: tab?.windowId,
    });
  }
  async function returned(query, tab) {
    const back = Object.fromEntries(new URLSearchParams(query));
    const me = attempt;
    const close = '이 탭을 닫고 Asterize 사이드 패널을 확인해 주십시오.';
    if (!me || back.state !== me.state) return `지금 진행 중인 로그인 페이지가 아닙니다. ${close}`;
    me.answer.resolve(back);
    const r = await me.result.promise;
    if (me.done && r.state === 'ready') {
      await chrome.tabs.remove(tab.id);
      return '';
    }
    return `${r.failed || (me.done ? r.text : '연결이 승인되지 않아 로그인하지 못했습니다.')} ${close}`;
  }
  chrome.runtime.onMessage.addListener((m, from, reply) => {
    const callback = from.frameId === 0 && from.url?.split('?')[0] === chrome.runtime.getURL('callback.html');
    if (m.type !== 'callback' || !callback) return;
    returned(m.query, from.tab).then(reply);
    return true;
  });
  async function cancel() {
    attempt?.answer.resolve({});
    return {};
  }

  async function revoke(token, client_id) {
    const form = { token, token_type_hint: 'refresh_token', client_id };
    const signal = AbortSignal.timeout(15000);
    const tell = async () => send(ours((await site({ signal })).revocation_endpoint), { form, signal });
    try {
      await tell().catch(async (x) => {
        if (x.status < 500 || signal.aborted) throw x;
        await sleep(1500);
        await tell();
      });
      return true;
    } catch {
      return false;
    }
  }
  async function logout() {
    const told = await alone(async () => {
      const { refresh_token } = await tokens();
      const { client_id } = await kept();
      await session.remove('chatgpt');
      return !refresh_token || revoke(refresh_token, client_id);
    });
    const failed = `이 브라우저에서는 로그아웃했지만 OpenAI에는 알리지 못했습니다. ChatGPT 설정에서 ${NAME} 연결을 해제해 주십시오.`;
    return { ...await check(), ...(!told && { failed }) };
  }

  const refused = (name) => Object.assign(new Error(name), { refused: name });
  const access = (stale) => alone(async () => {
    const t = await tokens();
    if (!t.access_token) throw refused('login');
    if (!t.scopes.includes(PLAN)) throw refused('plan');
    if (t.access_token !== stale && t.expires_at > Date.now() + 90000) return t.access_token;
    const { client_id } = await kept();
    try {
      const got = await get(TOKEN, {
        form: { grant_type: 'refresh_token', client_id, refresh_token: t.refresh_token, resource: API },
      });
      await keep(got, t);
      return got.access_token;
    } catch (x) {
      if (![400, 401].includes(x.status)) throw x;
      await session.remove('chatgpt');
      throw refused('login');
    }
  });
  async function call(url, more) {
    const token = await access();
    try {
      return await send(url, { token, ...more });
    } catch (x) {
      if (x.status !== 401) throw x;
    }
    const renewed = await access(token);
    try {
      return await send(url, { token: renewed, ...more });
    } catch (x) {
      if (x.status !== 401) throw x;
      await alone(async () => {
        if ((await tokens()).access_token === renewed) await session.remove('chatgpt');
      });
      throw refused('login');
    }
  }

  // A SyntaxError quotes the reply, which can hold tokens.
  const record = (x) => console.error('Asterize:', x.name === 'SyntaxError' ? x.name : x);
  const problem = (name) => ({ error: name, stop: true, text: PROBLEMS[name] });
  function problemOf(code, status) {
    if (CODES[code]) return problem(CODES[code]);
    // OpenAI says that sending these again does not help.
    const rejected = code === 'invalid_prompt' || [400, 403, 404].includes(status);
    const passing = PASSING.includes(code) || status === 429 || status >= 500;
    return { error: 'chatgpt', rejected, passing, text: `번역에 실패했습니다${code ? `(${code})` : ''}.` };
  }
  function trouble(x, other) {
    if (x.refused) return problem(x.refused);
    return x.status ? problemOf(x.code || `HTTP ${x.status}`, x.status) : other;
  }

  async function check() {
    const { email } = await kept();
    try {
      const r = await call(`${API}/models`);
      const { models = [] } = await r.json();
      const listed = models.filter((m) => m.visibility === 'list');
      return { state: 'ready', email, models: listed.map((m) => ({ id: m.slug, name: m.display_name || m.slug })) };
    } catch (x) {
      const why = trouble(x, { text: 'ChatGPT에 연결하지 못했습니다. 인터넷 연결을 확인해 주십시오.' });
      const text = why.text.replace('번역에 실패했습니다', 'ChatGPT에 연결하지 못했습니다');
      return { state: why.stop ? why.error : 'offline', text, ...(x.refused && email && { last: email }) };
    }
  }

  async function* eventsOf(body) {
    const stop = new AbortController();
    let timer;
    const wait = (ms) => {
      clearTimeout(timer);
      timer = setTimeout(() => stop.abort(), ms);
    };
    try {
      wait(HEAD);
      const r = await call(`${API}/responses`, { body, signal: stop.signal });
      const reader = r.body.pipeThrough(new TextDecoderStream()).getReader();
      let left = '';
      let end = false;
      while (!end) {
        wait(QUIET);
        const { done, value } = await reader.read();
        const rows = (left + (done ? '\n' : value)).split('\n');
        end = done;
        left = rows.pop();
        for (const row of rows) {
          if (row.startsWith('data: {')) yield JSON.parse(row.slice(6));
        }
      }
    } finally {
      clearTimeout(timer);
      stop.abort();
    }
  }
  async function answer(model, system, ask, picture) {
    const image = { type: 'input_image', image_url: `data:image/jpeg;base64,${picture}` };
    const content = picture ? [{ type: 'input_text', text: ask }, image] : ask;
    const body = {
      model,
      instructions: system,
      input: [{ role: 'user', content }],
      reasoning: { effort: 'low' },
      store: false,
      stream: true,
    };
    const slow = { error: 'slow', text: 'ChatGPT 응답을 받지 못했습니다.' };
    let text = '';
    try {
      for await (const e of eventsOf(body)) {
        if (e.type === 'response.output_text.delta') text += e.delta;
        if (text.length > LONGEST) return [text, { tokens: 0 }];
        if (e.type === 'response.completed') return [text, { tokens: e.response.usage?.total_tokens || 0 }];
        if (e.type === 'response.incomplete') {
          return [null, { ...problemOf(e.response?.incomplete_details?.reason), rejected: true }];
        }
        if (['response.failed', 'error'].includes(e.type)) {
          return [null, problemOf(e.response?.error?.code || e.code)];
        }
      }
      return [null, slow];
    } catch (x) {
      if (!x.refused && !x.status) record(x);
      return [null, trouble(x, slow)];
    }
  }

  return { check, login, cancel, logout, answer };
})();
