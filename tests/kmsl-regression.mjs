import assert from 'node:assert/strict';
import {
  MAIN_GOALS,
  collectOwnedMeridianPieces,
  itemMatchesTag,
  migrateGoalTags,
  normalizeGoalSelection,
} from '../mods/kinh_mach_sach_luoc/lib/build_catalog.js';
import {
  applyLayoutSafe,
  evaluateLayout,
  startOptimizationSearch,
} from '../mods/kinh_mach_sach_luoc/lib/solver.js';
import {
  buildPrestigeBadges,
  computePlayerPrestige,
  getRealmStyle,
} from '../mods/quan_ly_tich_hop_mod/lib/prestige_badges.js';

let passed = 0;
function check(name, run) {
  run();
  passed += 1;
  console.log(`[PASS] ${name}`);
}

function makeFixture({ extraItems = [], current = [], bag = null } = {}) {
  const defs = [
    {
      id: 'piece.attack', ten: 'Đấu pháp thử', loai: 'cong_phap', pham_cap: 5, canh_gioi: 1,
      hinh: ['X'], he: ['kim'], linh_luc: 12, bi_dong: { phap_luc: 16, chi_so: { than_phap: 2, dao_tam: 1 } },
      chieu: { id: 'skill.attack', ten: 'Kiếm thức', dang: 'cong', uy: 2, phi: 10, hoi: 3, effects: [] },
    },
    {
      id: 'piece.shield', ten: 'Thuẫn pháp thử', loai: 'cong_phap', pham_cap: 4, canh_gioi: 1,
      hinh: ['X'], he: ['kim'], linh_luc: 8, bi_dong: { ho_the: 0.2, chi_so: {} },
      chieu: { id: 'skill.shield', ten: 'Hộ thể', dang: 'thu', uy: 1, phi: 5, hoi: 2, effects: [] },
    },
    ...extraItems,
  ];
  const items = new Map(defs.map((item) => [item.id, item]));
  const open = Array.from({ length: 8 }, (_, x) => ({ x, y: 0, he: 'kim', huyet: x === 0 }));
  const nv = {
    canhGioi: 6,
    tieuCanhGioi: 1,
    khiHuyetToiDa: 1000,
    tuiDo: bag || { 'piece.attack': 1, 'piece.shield': 1 },
    trangBi: {},
    kinhMach: { o: open, manh: current.map((piece) => ({ ...piece })) },
  };
  const getCells = (item) => {
    const shape = Array.isArray(item?.hinh) ? item.hinh : ['X'];
    const points = [];
    for (let y = 0; y < shape.length; y += 1) {
      for (let x = 0; x < shape[y].length; x += 1) {
        if (shape[y][x] === 'X' || shape[y][x] === '#' || shape[y][x] === '1') points.push([x, y]);
      }
    }
    return points.length ? points : [[0, 0]];
  };
  const km = {
    isPiece: (item) => Boolean(item?.hinh),
    pieceRealm: (item) => Number(item?.canh_gioi) || 0,
    oHinh: (shape) => getCells({ hinh: shape }),
    validPlacements(_nv, _content, id, rotations = [0]) {
      const item = items.get(id);
      if (!item) return [];
      const occupied = new Set();
      for (const piece of _nv.kinhMach?.manh || []) {
        const placed = items.get(piece.item);
        if (!placed) continue;
        for (const [dx, dy] of getCells(placed)) occupied.add(`${piece.x + dx},${piece.y + dy}`);
      }
      const out = [];
      for (const rotation of rotations) {
        for (const cell of open) {
          if (getCells(item).every(([dx, dy]) => open.some((o) => o.x === cell.x + dx && o.y === cell.y + dy) && !occupied.has(`${cell.x + dx},${cell.y + dy}`))) {
            out.push({ item: id, x: cell.x, y: cell.y, xoay: rotation });
          }
        }
      }
      return out;
    },
    computeMeridianEffects(simNv, content) {
      const pieces = (simNv.kinhMach?.manh || []).map((piece) => {
        const item = content.items.get(piece.item);
        return { ...piece, item, o: [[piece.x, piece.y]], thong: true, heSo: 1, acupoints: piece.x === 0 ? 1 : 0, generators: 0, kinhLo: 1 };
      }).filter((piece) => piece.item);
      const chiSo = {};
      let phapLuc = 0;
      let linhLuc = 0;
      const chieu = [];
      for (const piece of pieces) {
        phapLuc += Number(piece.item.bi_dong?.phap_luc) || 0;
        linhLuc += Number(piece.item.linh_luc) || 0;
        for (const [key, value] of Object.entries(piece.item.bi_dong?.chi_so || {})) chiSo[key] = (chiSo[key] || 0) + Number(value || 0);
        if (piece.item.chieu) chieu.push(piece.item.chieu);
      }
      return {
        manh: pieces,
        biDong: { phap_luc: phapLuc, khi_huyet: 0.1, ho_the: 0, chi_so: chiSo },
        chieu,
        linhLuc,
        linhLucToiDa: linhLuc * 3,
        diemNghich: 0,
        perks: [],
        hoUng: 0,
      };
    },
  };
  const tt = {
    content: { items },
    core: { 'character/meridians': km, 'character/bag': {
      spareOffGrid: (_nv, id) => Math.max(0, Number(_nv.tuiDo?.[id]) || 0),
      bagSlots: (_nv, content) => Object.keys(_nv.tuiDo || {}).filter((id) => Number(_nv.tuiDo[id]) > 0 && content.items.has(id)),
      bagCapacity: () => 40,
    } },
  };
  return { tt, nv, items, open };
}

check('chỉ còn hai hướng build cấp cao và lựa chọn cũ được chuyển đúng', () => {
  assert.deepEqual(MAIN_GOALS.map((goal) => goal.value), ['giao_chien', 'tu_luyen']);
  assert.deepEqual(normalizeGoalSelection('thu'), { goal: 'giao_chien', combatProfile: 'endurance' });
  assert.deepEqual(normalizeGoalSelection('cong'), { goal: 'giao_chien', combatProfile: 'burst' });
  assert.deepEqual(normalizeGoalSelection('tu_luyen'), { goal: 'tu_luyen', combatProfile: 'strike_support' });
});

check('migration giữ thẻ build cũ và gộp chúng vào Giao chiến', () => {
  assert.deepEqual(migrateGoalTags({ cong: ['wk:kiem'], thu: ['def:shield'], can_bang: ['stat:than_phap'] }), {
    giao_chien: ['wk:kiem', 'def:shield', 'stat:than_phap'],
    tu_luyen: [],
  });
});

check('đồ trên lưới vẫn được tính sở hữu dù game không liệt kê trong túi', () => {
  const { tt, nv } = makeFixture({ current: [{ item: 'piece.attack', x: 0, y: 0, xoay: 0 }], bag: {} });
  const owned = collectOwnedMeridianPieces(tt, nv);
  assert.equal(owned.find((item) => item.id === 'piece.attack')?.count, 1);
});

check('các chỉ số nền có thể chọn trực tiếp trong build giao chiến', () => {
  const { tt, items } = makeFixture();
  assert.equal(itemMatchesTag(tt, items.get('piece.attack'), 'stat:than_phap'), true);
  assert.equal(itemMatchesTag(tt, items.get('piece.attack'), 'stat:dao_tam'), true);
  assert.equal(itemMatchesTag(tt, items.get('piece.shield'), 'stat:than_phap'), false);
});

check('điều kiện món bắt buộc và ít nhất một chiêu thuẫn được kiểm tra bằng kết quả engine', () => {
  const { tt, nv } = makeFixture();
  const result = evaluateLayout(tt, nv, [
    { item: 'piece.attack', x: 0, y: 0, xoay: 0 },
    { item: 'piece.shield', x: 1, y: 0, xoay: 0 },
  ], { goal: 'giao_chien', requiredItems: ['piece.attack'], requiredRoles: ['shield'] });
  assert.equal(result.constraintsSatisfied, true);
  assert.equal(result.requiredRoleCounts.shield, 1);
  assert.equal(result.attackSkillCount, 1);
  assert.equal(result.attackCooldownAvg, 3);
});

function applyMock({ capacity, failId = '' }) {
  const { tt, nv } = makeFixture({ current: [{ item: 'piece.attack', x: 0, y: 0, xoay: 0 }], bag: { 'piece.shield': 1 } });
  let goCalls = 0;
  tt.core['character/bag'].bagSlots = () => [];
  tt.core['character/bag'].bagCapacity = () => capacity;
  tt.state = () => ({ run: { nhanVat: nv } });
  tt.game = {
    goHetManh() { goCalls += 1; nv.kinhMach.manh = []; },
    datManh(piece) {
      if (piece.item === failId) throw new Error('fixture placement failure');
      nv.kinhMach.manh.push({ ...piece });
    },
  };
  return { tt, nv, get goCalls() { return goCalls; } };
}

check('túi không đủ chỗ thì chặn trước khi tháo kinh mạch hiện tại', () => {
  const mock = applyMock({ capacity: 0 });
  const result = applyLayoutSafe(mock.tt, [{ item: 'piece.shield', x: 1, y: 0, xoay: 0 }]);
  assert.equal(result.ok, false);
  assert.equal(mock.goCalls, 0);
  assert.equal(mock.nv.kinhMach.manh[0].item, 'piece.attack');
});

check('lỗi đặt giữa chừng khôi phục chính xác lưới cũ', () => {
  const mock = applyMock({ capacity: 3, failId: 'piece.shield' });
  const result = applyLayoutSafe(mock.tt, [{ item: 'piece.shield', x: 1, y: 0, xoay: 0 }]);
  assert.equal(result.ok, false);
  assert.equal(result.restored, true);
  assert.deepEqual(mock.nv.kinhMach.manh, [{ item: 'piece.attack', x: 0, y: 0, xoay: 0 }]);
});

check('huy hiệu Phàm Nhân không tự nhận Hạng/Thiên Kiêu/Chí Tôn', () => {
  const badge = buildPrestigeBadges({ realmIndex: 0, rankPos: 1, rankTotal: 239 });
  assert.equal(badge.realmPill.text, 'Phàm Nhân');
  assert.equal(badge.titlePills.some((pill) => /Hạng|Tu vi|Thiên Kiêu|Chí Tôn/.test(pill.text)), false);
});

check('Chí Tôn chỉ gắn khi đứng đầu, còn xếp hạng kiếp được ghi rõ là tu vi cục bộ', () => {
  const notLeader = buildPrestigeBadges({ realmIndex: 5, realmName: 'Hóa Thần', rankPos: 3, rankTotal: 20 });
  const leader = buildPrestigeBadges({ realmIndex: 5, realmName: 'Hóa Thần', minorName: 'Đại Viên Mãn', rankPos: 1, rankTotal: 20 });
  assert.equal(notLeader.titlePills.some((pill) => pill.text.includes('Nhân Gian Chí Tôn')), false);
  assert.equal(leader.titlePills.some((pill) => pill.text.includes('Nhân Gian Chí Tôn')), true);
  assert.equal(leader.titlePills.some((pill) => pill.text.startsWith('Tu vi #1/20')), true);
});

check('huy hiệu vượt cảnh giới gốc nhận màu riêng, không dồn tất cả về cùng màu cuối', () => {
  assert.notEqual(getRealmStyle(10).bg, getRealmStyle(11).bg);
});

const fixture = makeFixture();
let progress = null;
let searchHandle;
const donePromise = new Promise((resolve) => {
  searchHandle = startOptimizationSearch(fixture.tt, fixture.nv, { goal: 'giao_chien', depth: 'continuous' }, new Set(), {
    onProgress: (value) => { progress = value; },
    onDone: resolve,
  });
});
await new Promise((resolve) => setTimeout(resolve, 25));
searchHandle.stopAndFinish();
const continuousResult = await donePromise;
check('rà liên tục chạy đến khi dừng và trả lại kết quả tốt nhất đã thấy', () => {
  assert.equal(progress?.targetEvals, null);
  assert.equal(continuousResult.continuous, true);
  assert.equal(continuousResult.stoppedByUser, true);
  assert.ok(continuousResult.evalCount >= 0);
});

console.log(`KMSL regression: ${passed} passed.`);
