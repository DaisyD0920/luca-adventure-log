import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const Core = require('../packages/core/index.js');
const proxy = require('../packages/core/proxy-logic.js');

test('defaultState creates valid initial data with 5 preset tasks and 3 preset memos', () => {
  const now = new Date('2026-12-26T10:00:00+08:00');
  const s = Core.defaultState(now);
  assert.equal(s.version, 1);
  assert.equal(s.name, 'Luca');
  assert.equal(s.homework.date, '2026-12-26');
  assert.equal(s.homework.tasks.length, 5);
  assert.equal(s.memos.length, 3);
  assert.equal(s.cards.pending, 0);
});

test('ensureTodayState archives yesterday and promotes planned tasks for today', () => {
  const yesterday = new Date('2026-12-25T18:00:00+08:00');
  const today = new Date('2026-12-26T09:00:00+08:00');
  const s = Core.defaultState(yesterday);
  s.homework.tasks[0].done = true;
  s.homeworkPlan['2026-12-26'] = {
    createdAt: yesterday.toISOString(),
    tasks: [
      { id: 'custom-1', title: '预习英语第三课', done: false, bonusKind: '', isCustom: true },
    ],
  };

  const changed = Core.ensureTodayState(s, today);
  assert.equal(changed, true);
  assert.equal(s.homework.date, '2026-12-26');
  assert.equal(s.homework.tasks.length, 1);
  assert.equal(s.homework.tasks[0].title, '预习英语第三课');
  assert.ok(s.homeworkLog['2026-12-25']);
  assert.equal(s.homeworkLog['2026-12-25'].tasks[0].done, true);
  assert.equal(s.homeworkPlan['2026-12-26'], undefined);
});

test('rewardSummary calculates carryover from previous week and current week net', () => {
  const now = new Date('2026-12-26T12:00:00+08:00'); // Saturday; week start is Mon 2026-12-21
  const s = Core.defaultState(now);
  s.ledger = [
    { id: 'e1', delta: 15, category: 'exam', reason: '上周考试', at: '2026-12-19T12:00:00+08:00' },
    { id: 'e2', delta: -5, category: 'spend', reason: '上周游戏', at: '2026-12-20T12:00:00+08:00' },
    { id: 'e3', delta: 6, category: 'allcorrect', reason: '本周口算', at: '2026-12-22T12:00:00+08:00' },
    { id: 'e4', delta: -4, category: 'spend', reason: '本周游戏', at: '2026-12-24T12:00:00+08:00' },
  ];
  const sum = Core.rewardSummary(s, now);
  assert.equal(sum.carry, 10);
  assert.equal(sum.earned, 6);
  assert.equal(sum.spent, -4);
  assert.equal(sum.weekNet, 2);
  assert.equal(sum.balance, 12);
});

test('mergeStates preserves work from both phone and iPad without losing cards, words, or finished books', () => {
  const now = new Date('2026-12-26T14:00:00+08:00');
  const ipad = Core.defaultState(now);
  ipad.homework.tasks[0].done = true;
  ipad.cards.items.link = { count: 1, firstAt: '2026-12-25T10:00:00Z', lastAt: '2026-12-25T10:00:00Z' };
  ipad.words.push(Core.normalizeWordItem({ id: 'w1', word: 'adventure', zh: ['n. 冒险'] }));
  ipad.books.push(Core.normalizeBook({ id: 'b1', lang: 'zh', title: '夏洛的网', wordCount: 80000, status: 'reading' }));

  const phone = Core.clone(ipad);
  phone.homework.tasks[1].done = true;
  phone.cards.items.zelda = { count: 2, firstAt: '2026-12-26T08:00:00Z', lastAt: '2026-12-26T09:00:00Z' };
  phone.words.push(Core.normalizeWordItem({ id: 'w2', word: 'courage', zh: ['n. 勇气'] }));
  phone.books[0].status = 'finished';
  phone.books[0].finishedAt = now.toISOString();

  const merged = Core.mergeStates(ipad, phone, {
    now,
    localUpdatedAt: 1000,
    remoteUpdatedAt: 2000,
  });

  assert.equal(merged.homework.tasks[0].done, true);
  assert.equal(merged.homework.tasks[1].done, true);
  assert.equal(merged.words.length, 2);
  assert.equal(merged.books[0].status, 'finished');
  assert.equal(merged.cards.items.link.count, 1);
  assert.equal(merged.cards.items.zelda.count, 2);
});

test('extractDoubanCoverUrl supports both proxied Web URLs and direct doubanio URLs', () => {
  const raw = 'https://img9.doubanio.com/view/subject/l/public/s12345.jpg';
  assert.equal(Core.extractDoubanCoverUrl(raw), raw);
  assert.equal(Core.extractDoubanCoverUrl(`/api/cover?url=${encodeURIComponent(raw)}`), raw);
  assert.equal(Core.extractDoubanCoverUrl('https://evil.example.com/a.jpg'), '');
});

test('validation helpers reject invalid input and accept valid input', () => {
  assert.equal(Core.validateWordInput('ice cream').ok, true);
  assert.equal(Core.validateWordInput('苹果').ok, false);
  assert.equal(Core.validateExamInput('98', '数学').value.delta, 10);
  assert.equal(Core.validateExamInput('92', '语文').value.delta, -5);
  assert.equal(Core.validateSpendInput('20', 10).ok, false);
  assert.equal(Core.validateSpendInput('10', 10).ok, true);
  assert.equal(Core.validateMemoInput({ day: 3, title: '钢琴课', start: '18:00', end: '17:00' }).ok, false);
  assert.equal(Core.validateMemoInput({ day: 3, title: '钢琴课', start: '17:00', end: '18:00' }).ok, true);
  assert.equal(Core.validateBookInput({ title: '测试书', pagesRaw: '100', method: 'estimate', density: 'text' }, 'zh').value.wordCount, 50000);
});

test('proxy-logic parsers handle Youdao, Free Dictionary, and Douban HTML cleanly', () => {
  const yd = proxy.parseYoudao({
    ec: {
      word: [{
        ukphone: 'ədˈventʃə',
        trs: [{ tr: [{ l: { i: ['n. 冒险；奇遇'] } }] }],
        wfs: [{ wf: { name: '复数', value: 'adventures' } }],
        'return-phrase': { l: { i: 'adventure' } },
      }],
    },
  });
  assert.equal(yd.word, 'adventure');
  assert.equal(yd.phoneticUK, 'ədˈventʃə');
  assert.equal(yd.zh[0], 'n. 冒险；奇遇');
  assert.equal(yd.forms[0], '复数 adventures');

  const db = proxy.parseDoubanDetail(
    `<span property="v:itemreviewed">夏洛的网</span>
     <div id="info">作者: E.B.怀特<br/>出版社: 上海译文出版社<br/>页数: 176<br/></div>
     <meta property="og:image" content="https://img1.doubanio.com/view/subject/l/public/s1070959.jpg">`,
    '1070959'
  );
  assert.equal(db.title, '夏洛的网');
  assert.equal(db.pages, 176);
  assert.equal(db.author, 'E.B.怀特');
  assert.equal(db.rawCover, 'https://img1.doubanio.com/view/subject/l/public/s1070959.jpg');
});
