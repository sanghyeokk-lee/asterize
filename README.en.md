# Asterize Beta

[한국어](README.md)

Asterize is a Chrome extension for Korean speakers who study with English videos on YouTube. It adds Korean subtitles to the video and explains difficult terms. The interface is in Korean.

**[Website (in Korean)](https://asterize.app/)** · **[Install from the Chrome Web Store](https://chromewebstore.google.com/detail/hnfaeicbepmdlikjdfahppgafoffgcfb)**

![Korean subtitles on an English lecture, with a small star explaining the term "KV cache"](store/1-footnote.png)

## What it does

- It joins short caption lines into sentences before it translates them.
- It reads all the captions before it translates, to correct names and terms that automatic captions got wrong.
- It translates about five minutes before and after the current position in advance, so a short jump does not mean another wait.
- It works with automatic captions and with replays of live streams.
- It keeps technical terms in English and adds a one-line note to the difficult ones. The user can set how well they know each field.
- When the user presses a term or Aster, the star on the video, it pauses the video and explains the term from that frame and the captions around it.
- The user can ask a question about that explanation right there and read the answer in the same place.

## How it uses ChatGPT

Each user signs in on OpenAI's own page with [Sign in with ChatGPT](https://developers.openai.com/siwc), and requests count against that user's Plus or Pro plan. Asterize is free, and it does not ask for an API key or a password.

## Privacy

Asterize has no server. Chrome sends all the captions of the video, including parts the user has not watched, the video's title, channel and description, and the user's own settings directly to OpenAI. It sends one frame of the video only when the user asks for a longer explanation or asks a question about it. A question is sent together with that explanation and the earlier questions and answers. Sign-in tokens stay in Chrome's session storage, which Chrome clears when it closes. See the [privacy policy](https://asterize.app/extension/privacy.html#en).

## Status

This is a beta. It has been tested on macOS and Windows. The [Chrome Web Store page](https://chromewebstore.google.com/detail/hnfaeicbepmdlikjdfahppgafoffgcfb) is unlisted, so it does not appear in the store's search.

If you installed Asterize from a zip file, remove that copy at `chrome://extensions` and install it again from the store. Your settings do not carry over.

Send feedback to [asterize.ai@gmail.com](mailto:asterize.ai@gmail.com).

The code was written with Anthropic's Claude Code.

Asterize is not affiliated with or endorsed by OpenAI, YouTube or Google. The code is released under the [MIT License](LICENSE), which does not cover the ChatGPT logo files in `extension`. The bundled [Pretendard](https://github.com/orioncactus/pretendard) font is under the [SIL Open Font License 1.1](extension/pretendard-license.txt).
