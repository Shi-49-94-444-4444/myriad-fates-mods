// Mô-đun sâu Lôi Đài Giao Hữu & Thử Bộ Trận — mô phỏng trực tiếp bằng core/combat/autoCombat.tocChien (không tốn khí huyết/đan/năm)

function getRealmName(tt, idx) {
  const list = tt?.core?.['kernel/realms']?.CANH_GIOI;
  if (Array.isArray(list) && list[idx]?.ten) return list[idx].ten;
  const fallback = ['Phàm Nhân', 'Luyện Khí', 'Trúc Cơ', 'Kết Đan', 'Nguyên Anh', 'Hóa Thần', 'Luyện Hư', 'Hợp Thể', 'Đại Thừa'];
  return fallback[idx] || `Cảnh giới ${idx}`;
}

export function listArenaOpponents(tt) {
  const enemies = tt?.content?.enemies;
  if (!enemies) return [];
  const arr = typeof enemies.values === 'function' ? [...enemies.values()] : Object.values(enemies);
  return arr
    .filter((e) => e && e.id && e.ten && typeof e.canh_gioi === 'number')
    .map((e) => ({
      id: e.id,
      name: e.ten,
      realm: e.canh_gioi,
      realmName: getRealmName(tt, e.canh_gioi),
      defaultRank: e.muc || 'thuong',
      kind: e.loai === 'tu_si' ? 'Tu sĩ' : 'Yêu thú',
    }))
    .sort((a, b) => a.realm - b.realm || a.name.localeCompare(b.name, 'vi'));
}

/**
 * Chạy N trận mô phỏng giao hữu trên bản sao chỉ đọc readCtx() với các hạt giống khác nhau.
 * Không ghi save, không trừ khí huyết, không tiêu đan dược, không tăng năm.
 */
export function runPracticeBout(tt, { enemyId, rank = 'thuong', trials = 5 }) {
  const autoCombat = tt?.core?.['combat/autoCombat'];
  const baseCtx = tt?.game?.readCtx?.();
  if (!autoCombat?.tocChien || !baseCtx?.run) {
    throw new Error('Không thể khởi chạy mô phỏng: chưa vào kiếp hoặc thiếu mô-đun giao chiến.');
  }
  const enemyDef = tt.content?.enemies?.get?.(enemyId);
  if (!enemyDef) {
    throw new Error(`Không tìm thấy đối thủ "${enemyId}".`);
  }

  const count = Math.max(1, Math.min(20, Math.round(Number(trials) || 1)));
  const safeRank = ['lau_la', 'thuong', 'tinh_anh', 'boss'].includes(rank) ? rank : (enemyDef.muc || 'thuong');
  const samples = [];

  let wins = 0;
  let sumRounds = 0;
  let sumHpLost = 0;
  let sumPlayerDps = 0;
  let sumEnemyDps = 0;
  let worstMinHp = Infinity;

  for (let i = 0; i < count; i++) {
    // Mỗi lượt dùng 1 bản sao readCtx với năm lệch nhỏ để thay đổi seed mô phỏng của tocChien
    const ctx = tt.game.readCtx();
    ctx.run = { ...ctx.run, nam: (ctx.run.nam || 1000) + i * 7 };
    const req = { enemyId, muc: safeRank };
    const r = autoCombat.tocChien(ctx, req);
    if (!r) continue;
    if (r.thang) wins += 1;
    const rounds = Number(r.nHiep) || 1;
    const hpLost = Number(r.khiHuyetMat) || 0;
    const minHp = Number(r.khiHuyetThapNhat) || 0;
    const pDps = Number(r.stTa) || 0;
    const eDps = Number(r.stDich) || 0;
    sumRounds += rounds;
    sumHpLost += hpLost;
    sumPlayerDps += pDps;
    sumEnemyDps += eDps;
    if (minHp < worstMinHp) worstMinHp = minHp;
    samples.push({
      index: i + 1,
      won: !!r.thang,
      rounds,
      hpLost: Math.round(hpLost),
      minHp: Math.round(minHp),
    });
  }

  const done = samples.length || 1;
  return {
    enemyId,
    enemyName: enemyDef.ten || enemyId,
    realm: enemyDef.canh_gioi || 0,
    realmName: getRealmName(tt, enemyDef.canh_gioi || 0),
    rank: safeRank,
    trials: samples.length,
    wins,
    winRate: Math.round((wins / done) * 100),
    avgRounds: Number((sumRounds / done).toFixed(1)),
    avgHpLost: Math.round(sumHpLost / done),
    worstMinHp: Number.isFinite(worstMinHp) ? Math.round(worstMinHp) : 0,
    avgPlayerDps: Math.round(sumPlayerDps / done),
    avgEnemyDps: Math.round(sumEnemyDps / done),
    samples,
  };
}

/**
 * Đối chiếu hai mốc thử bộ trận (Trước ↔ Sau khi xếp lại Kinh mạch / đổi Khôi lỗi).
 */
export function compareBoutResults(before, after) {
  if (!before || !after) return null;
  return {
    winRateDelta: Math.round((after.winRate || 0) - (before.winRate || 0)),
    roundsDelta: Number(((after.avgRounds || 0) - (before.avgRounds || 0)).toFixed(1)),
    hpLostDelta: Math.round((after.avgHpLost || 0) - (before.avgHpLost || 0)),
    dpsDelta: Math.round((after.avgPlayerDps || 0) - (before.avgPlayerDps || 0)),
  };
}
