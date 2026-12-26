/* ==========================================================================
   小勇者的冒险手账 · Shared Constants (Web + WeChat Mini Program + Node)
   ========================================================================== */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.AdventureCore = root.AdventureCore || {};
    Object.assign(root.AdventureCore, factory());
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const STORAGE_KEY = 'adventure-log-v1';
  const DAY_NAMES = ['星期日', '星期一', '星期二', '星期三', '星期四', '星期五', '星期六'];
  const TABS = ['home', 'words', 'reading', 'reward', 'memo', 'cards'];

  // 备忘录：1 = 周一 … 7 = 周日
  const MEMO_DAYS = ['周一', '周二', '周三', '周四', '周五', '周六', '周日'];
  const MEMO_TONES = ['sun', 'leaf', 'coral', 'sky'];
  const PRESET_MEMOS = [
    { id: 'memo-preset-qin', title: '秦老师英语课', day: 4, start: '16:30', end: '17:30', tone: 'sun' },
    { id: 'memo-preset-zhong', title: '钟老师英语课', day: 7, start: '15:00', end: '16:00', tone: 'leaf' },
    { id: 'memo-preset-trumpet', title: '小号课社团', day: 3, start: '', end: '', tone: 'coral' },
  ];
  const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;
  const ALL_CORRECT_MINUTES = 5;

  const NAV_BACK_DAYS = 30;
  const NAV_FORWARD_DAYS = 14;

  const CARD_RARITY = {
    legend: { label: '传说', stars: 3 },
    rare: { label: '稀有', stars: 2 },
    common: { label: '普通', stars: 1 },
  };

  const CARD_POOL = [
    {
      id: 'link',
      name: '勇者林克',
      en: 'LINK',
      rarity: 'legend',
      weight: 9,
      praise: '能闯过海拉鲁的勇者，写作业也一定又快又稳！',
      art: `<circle cx="50" cy="48" r="22" fill="#FFE0BC"/>
        <path d="M28 52l-9 4 8 5M72 52l9 4-8 5" fill="#FFE0BC" stroke-width="3.2"/>
        <ellipse cx="41" cy="51" rx="3.2" ry="4.4" fill="#2F3B2A" stroke="none"/>
        <ellipse cx="59" cy="51" rx="3.2" ry="4.4" fill="#2F3B2A" stroke="none"/>
        <path d="M40 59c3.2 3.2 6.8 3.2 10 0" fill="none" stroke-width="3.2"/>
        <path d="M25 48C22 30 34 17 52 15c13-1 22 3 28 9-8 1-13 5-17 11L51 46c-8-4-16-6-26 2z" fill="#8DC26A"/>
        <path d="M80 24c5 6 5 14 1 20-3-6-5-12-5-19z" fill="#5E9B45" stroke-width="3.2"/>
        <path d="M22 94c3-13 13-19 28-19s25 6 28 19z" fill="#7CB85C"/>
        <path d="M43 77l7 9 7-9" fill="none" stroke-width="3.2"/>`,
    },
    {
      id: 'zelda',
      name: '塞尔达公主',
      en: 'ZELDA',
      rarity: 'legend',
      weight: 9,
      praise: '智慧与勇气并存，说的就是你啦！',
      art: `<circle cx="50" cy="52" r="21" fill="#FFE0BC"/>
        <path d="M27 56c-4-22 8-36 25-36 17 0 28 14 23 36-3-10-8-17-15-21 1 4 0 7-1 10-6-8-16-12-27-10-3 10-4 14-5 21z" fill="#F2C94C"/>
        <path d="M34 24l6-11 10 7 10-7 6 11z" fill="#FFD34E" stroke-width="3.5"/>
        <circle cx="50" cy="11" r="4" fill="#DE6049" stroke-width="3"/>
        <ellipse cx="41.5" cy="55" rx="3" ry="4.2" fill="#2F3B2A" stroke="none"/>
        <ellipse cx="58.5" cy="55" rx="3" ry="4.2" fill="#2F3B2A" stroke="none"/>
        <path d="M45.5 64c3 2.6 6 2.6 9 0" fill="none" stroke-width="3"/>
        <path d="M24 94c4-13 13-19 26-19s22 6 26 19z" fill="#BFE3E0"/>
        <path d="M42 76c1 6 4 10 8 10s7-4 8-10" fill="none" stroke-width="3"/>`,
    },
    {
      id: 'mastersword',
      name: '大师之剑',
      en: 'MASTER SWORD',
      rarity: 'legend',
      weight: 9,
      praise: '只有真正的勇者才拔得出的剑，见到你就亮了起来！',
      art: `<path d="M28 56L44 72L88 12Z" fill="#DCEFF2"/>
        <path d="M38 64L80 18" fill="none" stroke-width="2.4" opacity=".5"/>
        <path d="M25 53L47 75" fill="none" stroke="#2F3B2A" stroke-width="12"/>
        <path d="M25 53L47 75" fill="none" stroke="#FFD34E" stroke-width="6"/>
        <path d="M36 66L18 84" fill="none" stroke="#2F3B2A" stroke-width="11"/>
        <path d="M36 66L18 84" fill="none" stroke="#B97A45" stroke-width="6"/>
        <circle cx="14" cy="88" r="6" fill="#FFD34E" stroke-width="3.5"/>
        <path d="M58 12l3 6.5 7 .8-5 4.6 1.3 6.6-6.3-3.5-6.3 3.5 1.3-6.6-5-4.6 7-.8z" fill="#FFD34E" stroke-width="3"/>
        <path d="M22 30l2 4.4 4.4 2-4.4 2-2 4.4-2-4.4-4.4-2 4.4-2z" fill="#FFF2C7" stroke-width="2.6"/>
        <path d="M90 42l1.6 3.6 3.6 1.6-3.6 1.6-1.6 3.6-1.6-3.6-3.6-1.6 3.6-1.6z" fill="#FFF2C7" stroke-width="2.4"/>`,
    },
    {
      id: 'shield',
      name: '海利亚盾',
      en: 'HYLIAN SHIELD',
      rarity: 'rare',
      weight: 16,
      praise: '再难的题也挡得住，像海利亚盾一样靠谱！',
      art: `<path d="M50 8l32 10v26c0 22-14 36-32 46-18-10-32-24-32-46V18z" fill="#7EA6C9"/>
        <path d="M50 17l23 7v20c0 15-10 26-23 34-13-8-23-19-23-34V24z" fill="#DCE8F2" stroke-width="3"/>
        <path d="M50 27l8 14H42z" fill="#FFD34E" stroke-width="3"/>
        <path d="M42 41l-9 0 9-14zM58 41l9 0-9-14z" fill="#FFD34E" stroke-width="2.4" opacity=".85"/>
        <path d="M50 48v28M37 53c4 8 9 12 13 16 4-4 9-8 13-16" fill="none" stroke-width="3"/>`,
    },
    {
      id: 'triforce',
      name: '三角力量',
      en: 'TRIFORCE',
      rarity: 'rare',
      weight: 16,
      praise: '勇气、智慧、力量，三块三角你全都占啦！',
      art: `<path d="M50 12L72 49H28z" fill="#FFD34E"/>
        <path d="M26 54L48 91H4z" fill="#FFD34E"/>
        <path d="M74 54L96 91H52z" fill="#FFD34E"/>
        <path d="M50 22v17M41 39l9 6 9-6" fill="none" stroke-width="2.4" opacity=".5"/>
        <path d="M14 14l2.4 5.5 5.6.7-4.2 3.7 1.2 5.6-5-2.9-5 2.9 1.2-5.6-4.2-3.7 5.6-.7z" fill="#FFF2C7" stroke-width="3"/>
        <path d="M88 18l1.8 4.2 4.3.5-3.2 2.8.9 4.3-3.8-2.2-3.8 2.2.9-4.3-3.2-2.8 4.3-.5z" fill="#FFF2C7" stroke-width="2.8"/>`,
    },
    {
      id: 'ocarina',
      name: '时之笛',
      en: 'OCARINA',
      rarity: 'rare',
      weight: 16,
      praise: '吹响时之笛，时间都愿意为你慢下来～',
      art: `<path d="M16 54c0-17 15-30 36-30 20 0 33 11 33 26 0 17-16 28-40 28-18 0-29-9-29-24z" fill="#8DC7E0"/>
        <path d="M14 47l14 5v10l-14 4z" fill="#6FAFD0" stroke-width="3.5"/>
        <circle cx="46" cy="48" r="4.5" fill="#2F3B2A" stroke="none"/>
        <circle cx="61" cy="44" r="4.5" fill="#2F3B2A" stroke="none"/>
        <circle cx="70" cy="56" r="4.5" fill="#2F3B2A" stroke="none"/>
        <circle cx="55" cy="62" r="4.5" fill="#2F3B2A" stroke="none"/>
        <circle cx="41" cy="61" r="4.5" fill="#2F3B2A" stroke="none"/>
        <path d="M40 74c10 4 20 2 26-4" fill="none" stroke-width="3" opacity=".55"/>
        <path d="M68 20v-12l14-4v12" fill="none" stroke-width="3.2"/>
        <ellipse cx="64" cy="20" rx="4.5" ry="3.4" fill="#FFD34E" stroke-width="2.4"/>
        <ellipse cx="78" cy="16" rx="4.5" ry="3.4" fill="#FFD34E" stroke-width="2.4"/>`,
    },
    {
      id: 'korok',
      name: '呀哈哈',
      en: 'KOROK',
      rarity: 'rare',
      weight: 16,
      praise: '呀哈哈！被你找到啦，好运正在咕噜咕噜冒出来！',
      art: `<path d="M30 40C22 34 18 26 18 16c10 2 18 8 22 18" fill="#6FAE52"/>
        <path d="M70 40c8-6 12-14 12-24-10 2-18 8-22 18" fill="#6FAE52"/>
        <path d="M50 34c-16 0-28 11-28 25s12 23 28 23 28-9 28-23-12-25-28-25z" fill="#8DC26A"/>
        <path d="M50 36c-1-10 5-18 17-23 0 12-6 20-17 23z" fill="#5E9B45"/>
        <circle cx="40" cy="55" r="5.5" fill="#2F3B2A" stroke="none"/>
        <circle cx="60" cy="55" r="5.5" fill="#2F3B2A" stroke="none"/>
        <circle cx="41.8" cy="53" r="1.6" fill="#FFFDF4" stroke="none"/>
        <circle cx="61.8" cy="53" r="1.6" fill="#FFFDF4" stroke="none"/>
        <path d="M43 66c4 4 10 4 14 0" fill="none" stroke-width="3.4"/>
        <path d="M26 66c-6 4-9 10-9 16M74 66c6 4 9 10 9 16" fill="none" stroke-width="3.4"/>`,
    },
    {
      id: 'slate',
      name: '希卡石板',
      en: 'SHEIKAH SLATE',
      rarity: 'rare',
      weight: 16,
      praise: '小脑袋一转就像希卡石板，什么难题都能扫出来！',
      art: `<rect x="23" y="8" width="54" height="84" rx="11" fill="#4F5F59"/>
        <rect x="29" y="18" width="42" height="58" rx="5" fill="#CDE8E4" stroke-width="3"/>
        <path d="M50 36c-9 0-15 5-18 11 6 1 13 0 18-4 5 4 12 5 18 4-3-6-9-11-18-11z" fill="#FFD34E" stroke-width="2.8"/>
        <circle cx="50" cy="46" r="4.5" fill="#2F3B2A" stroke="none"/>
        <path d="M42 56c5 4 11 4 16 0" fill="none" stroke-width="2.8"/>
        <path d="M50 24l3.5 4h-7zM39 26l2.5 3h-5zM61 26l2.5 3h-5z" fill="#2F3B2A" stroke="none"/>
        <circle cx="50" cy="81" r="3.5" fill="#8DC26A" stroke-width="2.4"/>`,
    },
    {
      id: 'bow',
      name: '光之弓',
      en: 'LIGHT BOW',
      rarity: 'rare',
      weight: 16,
      praise: '瞄准目标，你的专注力比光之弓还要准！',
      art: `<path d="M22 10c38 10 58 36 54 72" fill="none" stroke="#2F3B2A" stroke-width="12"/>
        <path d="M22 10c38 10 58 36 54 72" fill="none" stroke="#FFD34E" stroke-width="6"/>
        <path d="M22 10L76 82" fill="none" stroke-width="2.8"/>
        <path d="M12 90L82 24" fill="none" stroke="#2F3B2A" stroke-width="6"/>
        <path d="M12 90L82 24" fill="none" stroke="#FFE7A0" stroke-width="2.6"/>
        <path d="M88 16L82.5 33.6L70.1 20.4Z" fill="#FFD34E" stroke-width="3.2"/>
        <path d="M18 84l-8 2M22 80l2-8" fill="none" stroke-width="3"/>`,
    },
    {
      id: 'fairy',
      name: '小妖精',
      en: 'FAIRY',
      rarity: 'rare',
      weight: 16,
      praise: '小妖精来给你加油啦，今天一定顺顺利利！',
      art: `<path d="M40 44C26 28 12 24 6 32c6 12 20 16 34 12z" fill="#CDE8E4" stroke-width="3.5"/>
        <path d="M60 44c14-16 28-20 34-12-6 12-20 16-34 12z" fill="#CDE8E4" stroke-width="3.5"/>
        <path d="M40 58c-12 10-24 14-30 8 6 10 20 10 30 0z" fill="#CDE8E4" stroke-width="3.5"/>
        <path d="M60 58c12 10 24 14 30 8-6 10-20 10-30 0z" fill="#CDE8E4" stroke-width="3.5"/>
        <path d="M50 68c5 6 9 14 9 22-4-2-6-6-9-6-3 0-5 4-9 6 0-8 4-16 9-22z" fill="#FFE07A" stroke-width="3.2"/>
        <circle cx="50" cy="46" r="13" fill="#FFE0BC" stroke-width="3.6"/>
        <path d="M37 44c2-12 24-14 26 0-8-5-18-5-26 0z" fill="#FFD34E" stroke-width="3.2"/>
        <circle cx="45" cy="48" r="2.2" fill="#2F3B2A" stroke="none"/>
        <circle cx="55" cy="48" r="2.2" fill="#2F3B2A" stroke="none"/>
        <path d="M47 54c2 1.6 4 1.6 6 0" fill="none" stroke-width="2.6"/>
        <path d="M14 12l2 5 5 2-5 2-2 5-2-5-5-2 5-2z" fill="#FFE07A" stroke-width="2.8"/>
        <path d="M86 80l1.8 4.2 4.2 1.8-4.2 1.8-1.8 4.2-1.8-4.2-4.2-1.8 4.2-1.8z" fill="#FFE07A" stroke-width="2.6"/>`,
    },
    {
      id: 'apple',
      name: '苹果',
      en: 'APPLE',
      rarity: 'common',
      weight: 22,
      praise: '连海拉鲁的苹果都知道，今天的你甜度满分！',
      art: `<path d="M50 34c-11-8-29-6-32 13-3 20 14 39 32 44 18-5 35-24 32-44-3-19-21-21-32-13z" fill="#E8604C"/>
        <path d="M50 34c0-9 2-15 7-21" fill="none" stroke-width="5"/>
        <path d="M57 18c8-9 18-11 27-8-4 10-14 14-25 10z" fill="#6FAE52" stroke-width="3.6"/>
        <path d="M30 48c3-7 8-11 14-12" fill="none" stroke="#FFFDF4" stroke-width="4" opacity=".8"/>`,
    },
    {
      id: 'heart',
      name: '心之容器',
      en: 'HEART',
      rarity: 'common',
      weight: 22,
      praise: '每一点认真都在给你加心，能量已经满格啦！',
      art: `<path d="M50 88S10 62 10 35c0-14 10-25 24-25 8 0 13 4 16 10 3-6 8-10 16-10 14 0 24 11 24 25 0 27-40 53-40 53z" fill="#E8604C"/>
        <path d="M24 34c3-8 10-12 17-10" fill="none" stroke="#FFFDF4" stroke-width="4.5" opacity=".8"/>
        <path d="M69 64c-4 8-11 14-17 19" fill="none" stroke="#B83B2A" stroke-width="3" opacity=".5"/>`,
    },
    {
      id: 'stamina',
      name: '精力轮',
      en: 'STAMINA',
      rarity: 'common',
      weight: 22,
      praise: '精力环转得飞快，再来十道题也不在话下！',
      art: `<path d="M50 12a38 38 0 10 35 23" fill="none" stroke="#2F3B2A" stroke-width="18" stroke-linecap="round"/>
        <path d="M50 12a38 38 0 10 35 23" fill="none" stroke="#8DC26A" stroke-width="10" stroke-linecap="round"/>
        <circle cx="50" cy="52" r="8" fill="#FFD34E" stroke-width="3.5"/>
        <path d="M50 38v-3M50 69v3M36 52h-3M67 52h3" fill="none" stroke-width="3" opacity=".55"/>`,
    },
    {
      id: 'rupee',
      name: '卢比',
      en: 'RUPEE',
      rarity: 'common',
      weight: 22,
      praise: '亮晶晶的卢比看到你，都要自愧不如啦！',
      art: `<path d="M33 10h34l20 28-37 52L13 38z" fill="#4FA36B"/>
        <path d="M13 38h74M33 10l17 28 17-28M50 38v52" fill="none" stroke="#FFFDF4" stroke-width="3" opacity=".75"/>
        <path d="M24 34l6-10" fill="none" stroke="#FFFDF4" stroke-width="3" opacity=".6"/>`,
    },
    {
      id: 'chest',
      name: '宝箱',
      en: 'TREASURE CHEST',
      rarity: 'common',
      weight: 22,
      praise: '打开宝箱的那一刻，和看到你的进步一样开心！',
      art: `<path d="M16 48c0-15 12-24 34-24s34 9 34 24z" fill="#A8683B"/>
        <rect x="16" y="48" width="68" height="34" rx="7" fill="#C98B55"/>
        <path d="M14 46h72" fill="none" stroke="#2F3B2A" stroke-width="8"/>
        <path d="M14 46h72" fill="none" stroke="#FFD34E" stroke-width="4"/>
        <rect x="41" y="39" width="18" height="18" rx="4" fill="#FFD34E"/>
        <circle cx="50" cy="47" r="3.4" fill="#2F3B2A" stroke="none"/>
        <path d="M50 50v8" fill="none" stroke-width="3.5"/>
        <path d="M26 60v18M74 60v18" fill="none" stroke-width="3.2" opacity=".35"/>`,
    },
    {
      id: 'parasail',
      name: '滑翔伞',
      en: 'PARAGLIDER',
      rarity: 'common',
      weight: 22,
      praise: '乘着风稳稳落地，你今天稳得不得了！',
      art: `<path d="M10 48C20 20 80 20 90 48c-11-6-20-6-27 0-4-7-21-7-26 0-7-6-16-6-27 0z" fill="#FFD34E"/>
        <path d="M36 31c2 7 3 13 2 19M50 27v22M64 31c-2 7-3 13-2 19" fill="none" stroke="#E8846F" stroke-width="4.5" opacity=".85"/>
        <path d="M13 48l33 36M87 48L54 84" fill="none" stroke-width="2.8"/>
        <rect x="43" y="80" width="14" height="8" rx="3.5" fill="#B97A45" stroke-width="3.2"/>`,
    },
    {
      id: 'campfire',
      name: '篝火',
      en: 'CAMPFIRE',
      rarity: 'common',
      weight: 22,
      praise: '暖暖的小火堆，给认真了一天的你回回血。',
      art: `<rect x="14" y="72" width="72" height="13" rx="6.5" transform="rotate(-12 50 78)" fill="#B97A45"/>
        <rect x="14" y="72" width="72" height="13" rx="6.5" transform="rotate(12 50 78)" fill="#A8683B"/>
        <path d="M50 14c9 13 21 20 21 38 0 17-9 27-21 27s-21-10-21-27c0-11 6-17 9-27 4 9 6 11 11 5 4-5 5-10 1-16z" fill="#FF9F43"/>
        <path d="M50 44c5 7 10 11 10 20 0 9-4 15-10 15s-10-6-10-15c0-7 4-12 10-20z" fill="#FFE07A" stroke-width="3.2"/>`,
    },
    {
      id: 'bomb',
      name: '炸弹',
      en: 'BOMB',
      rarity: 'common',
      weight: 22,
      praise: '小小的炸弹有大能量，小小的你也有大爆发！',
      art: `<circle cx="46" cy="60" r="28" fill="#3B4A56"/>
        <rect x="55" y="26" width="17" height="13" rx="4" transform="rotate(35 63 32)" fill="#7E8A76" stroke-width="3.5"/>
        <path d="M70 24c5-7 12-9 20-6" fill="none" stroke-width="4"/>
        <path d="M88 8l2.6 6 6 2.6-6 2.6-2.6 6-2.6-6-6-2.6 6-2.6z" fill="#FFD34E" stroke-width="3.2"/>
        <path d="M30 48c4-8 10-12 17-13" fill="none" stroke="#FFFDF4" stroke-width="4.5" opacity=".35"/>`,
    },
    {
      id: 'cucco',
      name: '咕咕鸡',
      en: 'CUCCO',
      rarity: 'common',
      weight: 22,
      praise: '咕咕鸡都看呆啦，你认真的样子太酷了！',
      art: `<path d="M22 64c0-22 15-36 36-36 20 0 34 13 34 32 0 17-14 26-35 26-21 0-35-7-35-22z" fill="#FFFDF4"/>
        <path d="M85 46c8-8 9-18 6-27-5 5-9 7-14 9M86 55c8-3 12-8 13-15-6 2-11 4-15 8" fill="#FFFDF4" stroke-width="3.2"/>
        <path d="M44 30c0-7 3-11 8-10 2-6 10-6 12 0 6-1 9 4 8 10z" fill="#E8604C" stroke-width="3.4"/>
        <circle cx="46" cy="49" r="3.6" fill="#2F3B2A" stroke="none"/>
        <path d="M25 55L9 62l17 7z" fill="#FFD34E" stroke-width="3.4"/>
        <circle cx="34" cy="72" r="4.5" fill="#E8604C" stroke-width="2.6"/>
        <path d="M58 60c10 2 19 8 21 18-10 1-18-4-22-12" fill="#FFE7A0" stroke-width="3.4"/>
        <path d="M48 86v8M48 94l-6 3M48 94l6 3M68 86v8M68 94l-6 3M68 94l6 3" fill="none" stroke-width="3.2"/>`,
    },
    {
      id: 'meat',
      name: '烤肉串',
      en: 'MEAT SKEWER',
      rarity: 'common',
      weight: 22,
      praise: '滋滋冒油的烤肉，专门犒劳认真的你！',
      art: `<path d="M16 86L82 16" fill="none" stroke-width="4.5"/>
        <rect x="30" y="51" width="26" height="20" rx="9" transform="rotate(-44 43 61)" fill="#C96B4B"/>
        <rect x="43" y="37" width="24" height="18" rx="8" transform="rotate(-44 55 46)" fill="#D07A55"/>
        <rect x="58" y="22" width="22" height="18" rx="8" transform="rotate(-44 69 31)" fill="#C96B4B"/>
        <path d="M36 52l5 4M51 38l5 4M62 26l4 3" fill="none" stroke="#FFFDF4" stroke-width="2.8" opacity=".7"/>
        <path d="M81 15l9-4M84 22l8 1" fill="none" stroke-width="3" opacity=".7"/>`,
    },
  ];

  const CARD_BY_ID = new Map(CARD_POOL.map((c) => [c.id, c]));
  const CARD_NO = new Map(CARD_POOL.map((c, i) => [c.id, i + 1]));

  const PRESET_TASKS = [
    { key: 'fix', title: '学校作业改错', bonusKind: '' },
    { key: 'finish', title: '完成学校作业并检查', bonusKind: '' },
    { key: 'oral', title: '口算', bonusKind: 'oral' },
    { key: 'read', title: '10 分钟英语阅读', bonusKind: '' },
    { key: 'baicizhan', title: '百词斩', bonusKind: '' },
  ];

  const DENSITY = {
    zh: [
      { key: 'picture', label: '绘本', perPage: 150, unit: '字' },
      { key: 'bridge', label: '桥梁书', perPage: 280, unit: '字' },
      { key: 'text', label: '文字书', perPage: 500, unit: '字', def: true },
    ],
    en: [
      { key: 'picture', label: '绘本', perPage: 80, unit: '词' },
      { key: 'bridge', label: '初章书', perPage: 110, unit: '词' },
      { key: 'chapter', label: '章节书', perPage: 220, unit: '词', def: true },
    ],
  };

  const ICON_PATHS = {
    check: '<path d="M4.5 12.5l5 5L20 6.5"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    trash: '<path d="M4 7h16M9 7V4.5h6V7M6.5 7l1 13h9l1-13M10 11v5.5M14 11v5.5"/>',
    edit: '<path d="M4 20l1-4.5L16.5 4l3.5 3.5L8.5 19zM14.5 6l3.5 3.5"/>',
    search: '<circle cx="10.5" cy="10.5" r="6.5"/><path d="M15.5 15.5L21 21"/>',
    close: '<path d="M6 6l12 12M18 6L6 18"/>',
    refresh: '<path d="M4 10a8 8 0 0113.5-4.5L20 8M20 4v4h-4M20 14a8 8 0 01-13.5 4.5L4 16M4 20v-4h4"/>',
    star: '<path d="M12 3l2.7 6 6.3.7-4.7 4.3 1.3 6.2L12 17l-5.6 3.2L7.7 14 3 9.7 9.3 9z"/>',
    bolt: '<path d="M13 2.5L5.5 13H11l-1 8.5L18.5 10H13z"/>',
    book: '<path d="M12 6C9 4 6 4 3 5v14c3-1 6-1 9 1 3-2 6-2 9-1V5c-3-1-6-1-9 1zM12 6v14M6.5 9.5h2.5M6.5 13h2.5M15 9.5h2.5M15 13h2.5"/>',
    clock: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3.5 2"/>',
    leaf: '<path d="M5 19c1-8 6-13 15-14 0 9-5 14-13 14M5 19c3-5 6-8 11-10"/>',
    download: '<path d="M12 4v11M7.5 11l4.5 4.5L16.5 11M5 20h14"/>',
    upload: '<path d="M12 16V5M7.5 9L12 4.5 16.5 9M5 20h14"/>',
    save: '<path d="M5 3.5h11l3 3v14H5z"/><path d="M8 3.5v6h8v-6M8 20.5v-7h8v7"/>',
    info: '<circle cx="12" cy="12" r="8.5"/><path d="M12 11v5M12 8h.01"/>',
    arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>',
    gamepad: '<rect x="3" y="8" width="18" height="11" rx="4"/><path d="M8 11v5M5.5 13.5h5M15.5 12.5h.01M18 15h.01"/>',
    gem: '<path d="M7 3h10l4 7-9 11-9-11z"/><path d="M3 10h18M7.5 3.5L12 10l4.5-6.5M12 10v10"/>',
    bell: '<path d="M6 16.5V11a6 6 0 0112 0v5.5l2 2.5H4z"/><path d="M10 21a2.2 2.2 0 004 0"/>',
    cards: '<rect x="6" y="3.5" width="14" height="18" rx="3"/><path d="M13 8l1.7 3.4 3.7.5-2.7 2.5.7 3.7-3.4-1.9-3.4 1.9.7-3.7-2.7-2.5 3.7-.5z"/><path d="M3 7.5v11"/>',
    play: '<path d="M8 4.8v14.4L19.5 12z"/>',
    pause: '<rect x="7" y="5" width="3.6" height="14" rx="1.3"/><rect x="13.4" y="5" width="3.6" height="14" rx="1.3"/>',
    cloud: '<path d="M6.5 18.5h11a4 4 0 00.6-7.95A5.5 5.5 0 007.4 8.6 4.2 4.2 0 006.5 18.5z"/>',
  };

  const TAB_META = [
    { id: 'home', label: '今日作业', shortLabel: '作业', sub: 'Daily Quests', icon: 'home' },
    { id: 'words', label: '本周单词', shortLabel: '单词', sub: 'Word Dex', icon: 'words' },
    { id: 'reading', label: '阅读手账', shortLabel: '阅读', sub: 'Reading Map', icon: 'reading' },
    { id: 'reward', label: '奖励存折', shortLabel: '存折', sub: 'Time Vault', icon: 'reward' },
    { id: 'memo', label: '备忘录', shortLabel: '备忘', sub: 'Memo Board', icon: 'memo' },
    { id: 'cards', label: '勇气卡册', shortLabel: '卡册', sub: 'Card Album', icon: 'cards' },
  ];

  return {
    STORAGE_KEY,
    DAY_NAMES,
    TABS,
    TAB_META,
    MEMO_DAYS,
    MEMO_TONES,
    PRESET_MEMOS,
    TIME_RE,
    ALL_CORRECT_MINUTES,
    NAV_BACK_DAYS,
    NAV_FORWARD_DAYS,
    CARD_RARITY,
    CARD_POOL,
    CARD_BY_ID,
    CARD_NO,
    PRESET_TASKS,
    DENSITY,
    ICON_PATHS,
  };
});
