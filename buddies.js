// ==========================================================
// 夥伴（buddies.js）：孩子每蓋一個章，就解鎖一個新夥伴
// 全部是蜂采原創的像素角色。每個孩子可以選自己的主題：
//   block  方塊冒險（方塊世界）
//   garden 花園小夥伴（原本的花園）
// 畫法：12×12 的像素格，一個字元一格，「.」是透明。
// 想換造型：改下面的格子和顏色就好。
// ==========================================================
const K = '#2B1B0A', W = '#FFFFFF';
const B = (name, colors, rows) => ({ name, colors: { k: K, w: W, ...colors }, rows });

export const BUDDY_THEMES = {
  block: {
    name: '方塊冒險', world: '方塊世界', round: false,
    list: [
      B('方塊小蜜蜂', { y: '#FFC83D' }, [
        '............', '.ww......ww.', 'wwww....wwww', '.www.kk.www.', '...kkyykk...', '..kyyyyyyk..',
        '..kykyykyk..', '..kyyyyyyk..', '..kkkkkkkk..', '..kyyyyyyk..', '..kkkkkkkk..', '...kyyyyk...']),
      B('像素狐狸', { o: '#F2852E' }, [
        'k..........k', 'kk........kk', 'kok......kok', 'koookkkkoook', 'kooooooooook', 'kokooooookok',
        'kooooooooook', 'kwwwookoowwk', '.kwwwwwwwwk.', '..kwwwwwwk..', '...kkkkkk...', '............']),
      B('水晶精靈', { b: '#7FD4F5', d: '#2E8FC4' }, [
        '.....kk.....', '....kbbk....', '...kbwbbk...', '..kbwbbbdk..', '..kbbbbbdk..', '.kbkbbbbkdk.',
        '.kbbbbbbbdk.', '.kbbbkkbbdk.', '..kbbbbbdk..', '...kbbbdk...', '....kbdk....', '.....kk.....']),
      B('寶箱怪', { n: '#B97A3E', d: '#7A4A1E', g: '#FFC83D', r: '#E5484D' }, [
        '............', '.kkkkkkkkkk.', '.knnnnnnnnk.', '.knwknnwknk.', '.knnnnnnnnk.', '.kkkkggkkkk.',
        '.kddddggddk.', '.kdwdwwdwdk.', '.kdrrrrrrdk.', '.kddddddddk.', '.kkkkkkkkkk.', '............']),
      B('蘑菇小子', { r: '#E5484D', s: '#FFE3C2' }, [
        '...kkkkkk...', '..krrwwrrk..', '.krrrwwrrrk.', 'krwwrrrrwwrk', 'krwwrrrrrrrk', 'kkkkkkkkkkkk',
        '..kssssssk..', '..ksksskssk.', '..kssssssk..', '..ksskkssk..', '...kssssk...', '....kkkk....']),
      B('方塊烏龜', { g: '#5CBF8A', d: '#2A8A5C', y: '#FFE08A' }, [
        '............', '....kkkkk...', '...kgdgdgk..', '..kgdgdgdgk.', '.kdgdgdgdgdk', '.kgdgdgdgdgk',
        'kkkkkkkkkkkk', 'kyyk....kyyk', 'kyyk....kyyk', '.kk......kk.', '............', '............']),
      B('火焰小龍', { r: '#E5484D', o: '#F59A4A', y: '#FFD23F' }, [
        '..k.....k...', '.kok...kok..', '.krrkkkrrk..', 'krrrrrrrrrk.', 'krkrrrrkrrk.', 'krrrrrrrrrkk',
        'krryyyyrrrok', '.krrkkrrrok.', '..krrrrrrk..', '..kyyyyyyk..', '..kok..kok..', '..kk....kk..']),
      B('冰塊企鵝', { o: '#F59A4A', b: '#BEE6FA' }, [
        '....kkkk....', '...kkkkkk...', '..kkwwwwkk..', '..kwkwwkwk..', '..kwwoowwk..', '.kkwwwwwwkk.',
        'kbkwwwwwwkbk', 'kbkwwwwwwkbk', '.kkwwwwwwkk.', '..kkwwwwkk..', '...ook.oo...', '...kk..kk...']),
      B('星星機器人', { s: '#C9CED6', d: '#7D8590', y: '#FFD23F', b: '#6CB8F0' }, [
        '.....yy.....', '.....kk.....', '..kkkkkkkk..', '..kssssssk..', '..ksbssbsk..', '..kssssssk..',
        '..kskkkksk..', 'kkkkkkkkkkkk', 'kdkssyyssdk.', '.kkssyysskk.', '..kssssssk..', '..kk....kk..']),
      B('雲朵鯨魚', { b: '#6CB8F0', l: '#BEE6FA' }, [
        '............', '.........k.k', '..kkkkkk.kbk', '.kbbbbbbkkbk', 'kbbkbbbbbbbk', 'kbbbbbbbbbk.',
        'kllllllbbbk.', '.klllllllk..', '..kkkkkkk...', '............', '..w...w.....', '.www.www....'])
    ]
  },
  garden: {
    name: '花園小夥伴', world: '花園', round: false,
    list: [
      B('小瓢蟲', { r: '#E5484D' }, [
        '............', '...k....k...', '....kkkk....', '...kkkkkk...', '..krrkkrrk..', '.krkrrrrkrk.',
        '.krrrkkrrrk.', '.krkrkkrkrk.', '.krrrkkrrrk.', '..krrkkrrk..', '...kkkkkk...', '............']),
      B('小蝴蝶', { p: '#F08DB0', v: '#A98BEA' }, [
        '............', '.kk..k.k..kk', 'kppk..k..kpk', 'kpvpk.k.kpvk', 'kppppkkkpppk', '.kppkkkkkppk',
        '..kkkkkkkk..', '.kvvkkkkvvk.', 'kvvvk.kkvvvk', '.kkk..kk.kk.', '............', '............']),
      B('慢慢蝸牛', { n: '#C98A4B', d: '#8B5A2B', y: '#FFE08A' }, [
        '............', '.k.k........', '.k.k..kkkk..', '.kyk.knnnnk.', 'kyyykndddnnk', 'kykyknkknnnk',
        'kyyyknknnndk', '.kyyknnkkdnk', '.kyyykkkkkkk', '.kyyyyyyyyyk', '..kkkkkkkkk.', '............']),
      B('跳跳青蛙', { g: '#5CBF8A', d: '#2A8A5C' }, [
        '............', '..kk....kk..', '.kwwk..kwwk.', '.kwkkkkkwkk.', 'kggggggggggk', 'kggggggggggk',
        'kgkggggggkgk', 'kggkkkkkkggk', '.kggggggggk.', 'kdkk....kkdk', 'kk........kk', '............']),
      B('小刺蝟', { n: '#8B5A2B', s: '#FFE3C2' }, [
        '............', '..k.k.k.k...', '.knknknknk..', 'knnnnnnnnnk.', 'knnnnnnnssk.', 'knnnnnnsksk.',
        'knnnnnnsssk.', 'knnnnnnsskkk', '.knnnnnnssk.', '..kkkkkkkk..', '..kk....kk..', '............']),
      B('藍色小鳥', { b: '#6CB8F0', o: '#F59A4A' }, [
        '............', '....kkkk....', '...kbbbbk...', '..kbbwkbbk..', '..kbbbbbbkok', '.kbbbbbbbkk.',
        'kbbbwwwbbk..', 'kbbwwwwwbk..', '.kbbwwwbbk..', '..kkkkkkk...', '...k...k....', '..kk..kk....']),
      B('毛毛蟲', { g: '#9BD56A', d: '#5CBF8A', r: '#E5484D' }, [
        '............', '........k.k.', '.......kkkkk', '......krrrrk', '......krkrkk', '..kk.kkrrrrk',
        '.kgdkgdkrrk.', 'kgdgdgdgkk..', 'kgggggggk...', '.k.k.k.k....', '............', '............']),
      B('小蜻蜓', { b: '#6CB8F0', l: '#DDF2FF' }, [
        '............', '.....kk.....', '....kbbk....', 'kllk.kk.kllk', 'klllkbbklllk', '.kllkbbkllk.',
        'klllkbbklllk', '.kk.kbbk.kk.', '.....kbk....', '.....kbk....', '.....kbk....', '......k.....'])
    ]
  }
};

// ---------- v0.30.0 夥伴系列：每個系列就是一張大圖卡（也是孩子的花園） ----------
// e＝夥伴（先用手機內建的 emoji 畫）、x/y＝在大圖卡上的位置（百分比）。小系列 9 隻、大系列 18 隻。
const E = (name, e, x, y) => ({ name, e, x, y });
Object.assign(BUDDY_THEMES, {
  forest: { name: '森林系', world: '森林', icon: '🌲', emoji: true, list: [
    E('老鷹', '🦅', 14, 13), E('貓頭鷹', '🦉', 50, 10), E('小鳥', '🐦', 86, 14), E('蝴蝶', '🦋', 32, 25), E('蜜蜂', '🐝', 68, 23),
    E('松鼠', '🐿️', 14, 43), E('小鹿', '🦌', 38, 47), E('猴子', '🐒', 62, 41), E('大熊', '🐻', 86, 47),
    E('狐狸', '🦊', 11, 64), E('兔子', '🐇', 31, 66), E('青蛙', '🐸', 51, 62), E('山豬', '🐗', 71, 66), E('浣熊', '🦝', 90, 63),
    E('刺蝟', '🦔', 18, 85), E('蝸牛', '🐌', 40, 87), E('毛毛蟲', '🐛', 62, 86), E('小蛇', '🐍', 84, 85)] },
  ocean: { name: '海洋系', world: '海洋', icon: '🐠', emoji: true, list: [
    E('海豚', '🐬', 18, 12), E('鯨魚', '🐳', 56, 10), E('海豹', '🦭', 88, 15),
    E('熱帶魚', '🐠', 12, 34), E('小魚', '🐟', 34, 30), E('河豚', '🐡', 57, 35), E('鯊魚', '🦈', 82, 31),
    E('海龜', '🐢', 22, 51), E('魷魚', '🦑', 46, 53), E('章魚', '🐙', 70, 50), E('水母', '🪼', 91, 47),
    E('海獺', '🦦', 36, 67), E('企鵝', '🐧', 88, 66),
    E('螃蟹', '🦀', 11, 82), E('龍蝦', '🦞', 30, 86), E('小蝦', '🦐', 50, 81), E('貝殼', '🐚', 68, 87), E('生蠔', '🦪', 87, 84)] },
  sky: { name: '飛鳥系', world: '天空', icon: '🐦', emoji: true, list: [
    E('老鷹', '🦅', 20, 22), E('鴿子', '🕊️', 52, 16), E('鸚鵡', '🦜', 80, 26), E('小鳥', '🐦', 30, 44), E('天鵝', '🦢', 66, 46),
    E('貓頭鷹', '🦉', 14, 64), E('紅鶴', '🦩', 78, 64), E('企鵝', '🐧', 44, 88), E('公雞', '🐓', 74, 89)] },
  bug: { name: '昆蟲系', world: '草叢', icon: '🐞', emoji: true, list: [
    E('瓢蟲', '🐞', 18, 26), E('蝴蝶', '🦋', 50, 16), E('蜜蜂', '🐝', 82, 24), E('螞蟻', '🐜', 26, 52), E('毛毛蟲', '🐛', 62, 50),
    E('蝸牛', '🐌', 14, 78), E('蟋蟀', '🦗', 42, 76), E('甲蟲', '🪲', 66, 80), E('小蜘蛛', '🕷️', 88, 66)] }
});
BUDDY_THEMES.garden.icon = '🌼'; BUDDY_THEMES.garden.name = '花園系';
BUDDY_THEMES.block.icon = '🧱'; BUDDY_THEMES.block.name = '方塊系';
// 選系列畫面的順序；soon＝之後加入（先顯示灰色）
export const SERIES = ['forest', 'ocean', 'sky', 'bug', 'garden', 'block'];
export const SERIES_SOON = [['深海系', '🦑', 18], ['螃蟹系', '🦀', 9], ['小幽靈系', '👻', 9], ['寵物系', '🐶', 9]];
// 舊的兩個系列沒有固定位置：排成格子
export function spotOf(sid, i) {
  const T = BUDDY_THEMES[sid] || BUDDY_THEMES.garden, b = T.list[i];
  if (b && b.x != null) return { x: b.x, y: b.y };
  const n = T.list.length, cols = 3, rows = Math.ceil(n / cols);
  return { x: 18 + (i % cols) * 32, y: 14 + Math.floor(i / cols) * (76 / Math.max(1, rows - 1 || 1)) };
}

export const themeOfKid = kid => (kid && BUDDY_THEMES[kid.theme] ? kid.theme : 'garden');
export const buddyList = theme => (BUDDY_THEMES[theme] || BUDDY_THEMES.garden).list;

// 像素角色畫成 SVG；silhouette＝還沒收集到（灰色剪影）
export function buddySVG(theme, idx, cls = '', silhouette = false) {
  const T = BUDDY_THEMES[theme] || BUDDY_THEMES.garden, b = T.list[idx % T.list.length];
  if (T.emoji) return `<span class="buddy bemo ${cls}${silhouette ? ' sil' : ''}" aria-hidden="true">${b.e}</span>`;
  let r = '';
  b.rows.forEach((row, y) => {
    const s = (row.replace(/ /g, '.') + '............').slice(0, 12);
    if (T.round) {
      for (let x = 0; x < 12; x++) { const ch = s[x]; if (ch === '.') continue; r += `<rect x="${x}" y="${y}" width="1.04" height="1.04" rx=".32" fill="${silhouette ? '#CFC6B2' : b.colors[ch] || K}"/>`; }
    } else {
      // 方塊主題：同一列同顏色合成一條，邊緣銳利
      let x = 0;
      while (x < 12) {
        const ch = s[x];
        if (ch === '.') { x++; continue; }
        let e = x; while (e + 1 < 12 && s[e + 1] === ch) e++;
        r += `<rect x="${x}" y="${y}" width="${e - x + 1}" height="1.02" fill="${silhouette ? '#CFC6B2' : b.colors[ch] || K}"/>`;
        x = e + 1;
      }
    }
  });
  return `<svg class="buddy ${cls}" viewBox="-.5 -.5 13 13" shape-rendering="${T.round ? 'auto' : 'crispEdges'}" aria-hidden="true">${r}</svg>`;
}
export const buddyName = (theme, idx) => buddyList(theme)[idx % buddyList(theme).length].name;

// 這個孩子收集到哪些夥伴（從他蓋過的章算）
export function collected(stamps, kidKey) {
  const set = new Set();
  stamps.forEach(c => { const v = (c.buddy || {})[kidKey]; if (v != null) set.add(v); });
  return set;
}
// 下一個要解鎖的夥伴：還沒收集到的第一個；全部收集完就隨機「再遇到」
export function nextBuddy(theme, got) {
  const n = buddyList(theme).length;
  const miss = []; for (let i = 0; i < n; i++) if (!got.has(i)) miss.push(i);
  if (miss.length) return { idx: miss[Math.floor(Math.random() * miss.length)], isNew: true, last: miss.length === 1 };
  return { idx: Math.floor(Math.random() * n), isNew: false };
}
