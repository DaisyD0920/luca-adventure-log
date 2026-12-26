/* ==========================================================================
   小勇者的冒险手账 · Shared Input Validation
   ========================================================================== */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory(require('./constants'), require('./format'));
  } else {
    root.AdventureCore = root.AdventureCore || {};
    Object.assign(root.AdventureCore, factory(root.AdventureCore, root.AdventureCore));
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function (C, F) {
  'use strict';

  function validateWordInput(value) {
    const word = String(value || '').trim().replace(/\s+/g, ' ');
    if (!word) return { ok: false, message: '先输入一个英文单词，再点「收进图鉴」。' };
    if (word.length > 40) return { ok: false, message: '这个词有点长，控制在 40 个字符以内吧。' };
    if (!/^[A-Za-z][A-Za-z' -]*$/.test(word)) {
      return { ok: false, message: '只能输入英文单词或短语，比如 apple、ice cream。' };
    }
    return { ok: true, word };
  }

  function validateTaskTitle(rawTitle, existingTasks = [], isToday = true) {
    const title = String(rawTitle || '').trim().replace(/\s+/g, ' ');
    if (!title) return { ok: false, message: '先写下任务的名字，再点添加。' };
    if (title.length > 30) return { ok: false, message: '任务名字太长啦，控制在 30 个字以内。' };
    if (existingTasks.some((t) => t.title === title)) {
      return { ok: false, message: isToday ? '今天的清单里已经有这项任务啦。' : '这天的计划里已经有这项任务啦。' };
    }
    return { ok: true, title };
  }

  function validateMemoInput(input, existingMemos = [], editingId = null) {
    const day = Number(input.day);
    const title = String(input.title || '').trim().replace(/\s+/g, ' ');
    const start = String(input.start || '').trim();
    const end = String(input.end || '').trim();
    const note = String(input.note || '').trim().replace(/\s+/g, ' ').slice(0, 40);

    if (!(day >= 1 && day <= 7)) return { ok: false, field: 'day', message: '请先选一下是星期几。' };
    if (!title) return { ok: false, field: 'title', message: '写一下这件备忘的名字吧，比如「秦老师英语课」。' };
    if (title.length > 20) return { ok: false, field: 'title', message: '名字最多 20 个字，短一点更好记。' };
    if (start && !C.TIME_RE.test(start)) return { ok: false, field: 'start', message: '开始时间的格式不对，请重新选择。' };
    if (end && !C.TIME_RE.test(end)) return { ok: false, field: 'end', message: '结束时间的格式不对，请重新选择。' };
    if (start && !end) {
      return { ok: false, field: 'end', message: '填了开始时间，也请把结束时间填上；时间还没定就两格都空着。' };
    }
    if (end && !start) {
      return { ok: false, field: 'start', message: '填了结束时间，也请补上开始时间；时间还没定就两格都空着。' };
    }
    if (start && end && end <= start) return { ok: false, field: 'end', message: '结束时间要晚于开始时间哦。' };
    const duplicate = existingMemos.some(
      (x) => x.id !== editingId && x.day === day && x.title.toLowerCase() === title.toLowerCase()
    );
    if (duplicate) {
      return {
        ok: false,
        field: 'title',
        message: `${C.MEMO_DAYS[day - 1]}已经有「${title}」啦，直接修改原来那条就好。`,
      };
    }
    return { ok: true, value: { day, title, start, end, note } };
  }

  function validateBookInput(input, lang) {
    const safeLang = lang === 'en' ? 'en' : 'zh';
    const title = String(input.title || '').trim().replace(/\s+/g, ' ');
    const author = String(input.author || '').trim().replace(/\s+/g, ' ');
    const pagesRaw = String(input.pagesRaw != null ? input.pagesRaw : input.pages != null ? input.pages : '').trim();
    const pages = parseInt(pagesRaw, 10);
    const method = input.method === 'exact' ? 'exact' : 'estimate';
    const dens = C.DENSITY[safeLang];
    const densityOpt =
      dens.find((o) => o.key === input.density) || dens.find((o) => o.def) || dens[dens.length - 1];
    const status = input.status === 'finished' ? 'finished' : 'reading';

    if (!title) return { ok: false, message: '先写上书名吧。' };
    if (title.length > 60) return { ok: false, message: '书名太长啦，控制在 60 个字以内。' };
    if (pagesRaw && (!/^\d+$/.test(pagesRaw) || !Number.isFinite(pages) || pages <= 0 || pages > 9999)) {
      return { ok: false, message: '页数要填 1–9999 之间的整数。' };
    }

    let wordCount = 0;
    let estimated = false;
    let densityLabel = '';
    let perPage = null;

    if (method === 'estimate') {
      if (!Number.isFinite(pages) || pages <= 0 || pages > 9999) {
        return { ok: false, message: '按页数估算需要先填页数（1–9999）；不知道页数就选「写准确字数」。' };
      }
      wordCount = pages * densityOpt.perPage;
      densityLabel = densityOpt.label;
      perPage = densityOpt.perPage;
      estimated = true;
    } else {
      const exactRaw = String(input.exactRaw != null ? input.exactRaw : '').trim();
      const wan = parseFloat(exactRaw);
      if (!Number.isFinite(wan) || wan <= 0) {
        return { ok: false, message: '请填写大于 0 的准确字数（单位：万字）。' };
      }
      if (wan > 10000) {
        return { ok: false, message: '这个字数有点太大啦，检查一下单位是不是「万字」。' };
      }
      wordCount = Math.round(wan * 10000);
      estimated = false;
    }

    return {
      ok: true,
      value: {
        lang: safeLang,
        title,
        author,
        pages: Number.isFinite(pages) && pages > 0 ? pages : null,
        wordCount,
        estimated,
        density: densityLabel,
        perPage,
        status,
      },
    };
  }

  function validateExamInput(scoreRaw, examNameRaw) {
    const raw = String(scoreRaw == null ? '' : scoreRaw).trim();
    const score = Number(raw);
    if (raw === '' || !Number.isFinite(score)) {
      return { ok: false, message: '先填一个分数吧，比如 98 或 92。' };
    }
    if (score < 0 || score > 100) {
      return { ok: false, message: '分数要在 0 到 100 之间哦。' };
    }
    const examName = String(examNameRaw || '').trim().replace(/\s+/g, ' ').slice(0, 20);
    const scoreText = String(Math.round(score * 10) / 10);
    const delta = score >= 95 ? 10 : -5;
    const reason = examName ? `考试 ${scoreText} 分 · ${examName}` : `考试 ${scoreText} 分`;
    return { ok: true, value: { examName, score, scoreText, delta, reason } };
  }

  function validateSpendInput(amountRaw, balance) {
    const raw = String(amountRaw == null ? '' : amountRaw).trim();
    const amount = Number(raw);
    if (raw === '' || !Number.isInteger(amount) || amount <= 0) {
      return { ok: false, message: '请输入大于 0 的整数分钟，比如 10。' };
    }
    if (amount > 600) {
      return { ok: false, message: '一次最多使用 600 分钟，检查一下是不是多写了一个 0？' };
    }
    if (balance <= 0) {
      return {
        ok: false,
        message:
          balance < 0
            ? `现在欠着 ${Math.abs(balance)} 分钟，还不能使用哦，先去赚时间吧。`
            : '现在没有可用的游戏时间，先去完成任务吧。',
      };
    }
    if (amount > balance) {
      return { ok: false, message: `游戏时间不够，还差 ${amount - balance} 分钟。` };
    }
    return { ok: true, amount };
  }

  function validateNameInput(nameRaw) {
    const name = String(nameRaw || '').trim().replace(/\s+/g, ' ');
    if (!name) return { ok: false, message: '名字不能为空哦，写一个喜欢的名字吧。' };
    if (name.length > 10) return { ok: false, message: '名字最多 10 个字。' };
    return { ok: true, name };
  }

  function validateWordEditInput(input, existingWords = [], editingWord = null) {
    const word = String(input.word || '').trim().replace(/\s+/g, ' ');
    const phoneticUK = F.stripSlashes(input.phoneticUK || '');
    const zh = String(input.zhText || '')
      .split('\n')
      .map((s) => s.trim())
      .filter(Boolean);
    const enLines = String(input.enText || '')
      .split('\n')
      .map((s) => s.trim())
      .filter(Boolean);
    if (!word) return { ok: false, message: '单词不能为空哦。' };
    if (!/^[A-Za-z][A-Za-z' -]*$/.test(word)) {
      return { ok: false, message: '单词只能包含英文字母、空格、撇号或连字符。' };
    }
    if (editingWord) {
      const duplicate = existingWords.some(
        (x) =>
          x.id !== editingWord.id &&
          x.weekKey === editingWord.weekKey &&
          x.word.toLowerCase() === word.toLowerCase()
      );
      if (duplicate) return { ok: false, message: `「${word}」已经在本周图鉴里啦。` };
    }
    return { ok: true, value: { word, phoneticUK, zh, enLines } };
  }

  return {
    validateWordInput,
    validateTaskTitle,
    validateMemoInput,
    validateBookInput,
    validateExamInput,
    validateSpendInput,
    validateNameInput,
    validateWordEditInput,
  };
});
