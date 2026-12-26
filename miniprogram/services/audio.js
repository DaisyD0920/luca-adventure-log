'use strict';

const api = require('./api');
const config = require('./config');

let ctx = null;
let playSeq = 0;
let playingWordId = null;
let listener = null;

function notify() {
  if (typeof listener === 'function') listener(playingWordId);
}

function hashWord(word, type) {
  const str = `${type}:${String(word || '').toLowerCase()}`;
  let h = 2166136261;
  for (let i = 0; i < str.length; i += 1) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(36);
}

function stop() {
  playSeq += 1;
  if (ctx) {
    try {
      ctx.stop();
      ctx.destroy();
    } catch (err) {
      // ignore
    }
    ctx = null;
  }
  if (playingWordId !== null) {
    playingWordId = null;
    notify();
  }
}

function setListener(fn) {
  listener = fn;
}

function getPlayingWordId() {
  return playingWordId;
}

async function resolveAudioPath(word, type = '1') {
  const fs = wx.getFileSystemManager();
  const filePath = `${wx.env.USER_DATA_PATH}/audio_${hashWord(word, type)}.mp3`;
  try {
    fs.accessSync(filePath);
    return filePath;
  } catch (err) {
    // not cached yet
  }

  try {
    const res = await api.fetchWordAudioBase64(word, type);
    if (!res || !res.base64) throw new Error('no audio base64');
    fs.writeFileSync(filePath, res.base64, 'base64');
    return filePath;
  } catch (cloudErr) {
    if (config.fallbackApiBase) {
      return `${config.fallbackApiBase.replace(/\/+$/, '')}/api/audio?word=${encodeURIComponent(word)}&type=${type}`;
    }
    throw cloudErr;
  }
}

async function playWord(wordObj) {
  if (!wordObj || !wordObj.word) return { ok: false, error: '无效的单词' };
  stop();
  const seq = playSeq;
  playingWordId = wordObj.id;
  notify();

  try {
    if (wx.setInnerAudioOption) {
      wx.setInnerAudioOption({ obeyMuteSwitch: false });
    }
    const src = await resolveAudioPath(wordObj.word, '1');
    if (seq !== playSeq) return { ok: true, cancelled: true };

    return await new Promise((resolve) => {
      const audio = wx.createInnerAudioContext();
      ctx = audio;
      audio.obeyMuteSwitch = false;
      audio.src = src;

      const finish = (ok, error) => {
        if (seq !== playSeq) return;
        if (ctx === audio) {
          try {
            audio.destroy();
          } catch (err) {
            // ignore
          }
          ctx = null;
        }
        playingWordId = null;
        notify();
        resolve(ok ? { ok: true } : { ok: false, error: error || '发音加载失败，检查一下网络再试试' });
      };

      audio.onEnded(() => finish(true));
      audio.onError(() => finish(false, '发音加载失败，检查一下网络再试试'));
      audio.play();
    });
  } catch (err) {
    if (seq === playSeq) {
      playingWordId = null;
      notify();
    }
    return {
      ok: false,
      error: (err && err.message) || '发音加载失败，检查一下网络再试试',
    };
  }
}

module.exports = {
  playWord,
  stop,
  setListener,
  getPlayingWordId,
};
