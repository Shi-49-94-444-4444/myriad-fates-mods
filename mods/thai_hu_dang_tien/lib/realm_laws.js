// Lõi tính toán đặc quyền 3 cảnh giới Luyện Hư, Hợp Thể, Đại Thừa (thuần khiết, không phụ thuộc DOM)

export const INTENT_VIEN_MAN_TIER = 4;
// Trần hộ thể tối đa engine 0.3.5i cho phép trong playerSheet (Qb = 0.6)
export const ENGINE_GUARD_CAP = 0.6;

export const REALM_PROFILES = {
  6: {
    idx: 6,
    id: 'luyen_hu',
    ten: 'Luyện Hư',
    title: 'Phản Hư Nguyên Khí',
    badge: 'Phản Hư Nguyên Khí',
    color: '#c88a04',
    pham: 'Thánh phẩm',
    tho: '4.500 năm',
    dan: 'Phá Hư Đan (+8%)',
    yeuDan: 'Lục Giai Yêu Đan',
    perks: [
      'Pháp lực tăng thêm 8% cho mỗi tầng Ý cảnh đang có (tối đa +32% ở Viên mãn).',
      'Hồi thêm +4 linh lực mỗi lượt, tốc độ +10%, thần thức +15%, tầm phá sương ×1,35.',
      'Chiêu trùng hệ Ý cảnh tăng +14% uy lực (chiêu khác +6%), tỉ lệ gây hiệu ứng +12%.',
    ],
  },
  7: {
    idx: 7,
    id: 'hop_the',
    ten: 'Hợp Thể',
    title: 'Pháp Tướng Thiên Địa',
    badge: 'Pháp Tướng Thiên Địa',
    color: '#d91656',
    pham: 'Chí Bảo',
    tho: '9.500 năm',
    dan: 'Hợp Đạo Đan (+7%)',
    yeuDan: 'Thất Giai Yêu Đan',
    perks: [
      'Khí huyết tối đa ×1,45, hộ thể +6% (tối đa theo trần 60% của game), hồi thêm +8 linh lực mỗi lượt.',
      'Pháp lực ×1,18 kèm +15% sức thân thể, sát thương gây ra +18%, giảm 8% sát thương nhận vào.',
      'Hộ thuẫn ×1,25, hồi khí huyết ×1,20, hút linh khí địa mạch ×1,25, tầm phá sương ×1,50.',
    ],
  },
  8: {
    idx: 8,
    id: 'dai_thua',
    ten: 'Đại Thừa',
    title: 'Uy Áp Nhất Giới',
    badge: 'Uy Áp Nhất Giới',
    color: '#0d7c8c',
    pham: 'Đạo Bảo',
    tho: '22.000 năm',
    dan: 'Đại Thừa Tiên Đan (+6%)',
    yeuDan: 'Bát Giai Yêu Đan',
    perks: [
      'Khí huyết ×1,90, pháp lực ×1,35, thân lực ×1,40, hộ thể +10% (tới trần 60%), hồi +14 linh lực/lượt và trần linh lực +20.',
      'Chiêu thức +24% uy lực, tỉ lệ hiệu ứng +18%; đánh địch dưới Đại Thừa cộng thêm ×1,15 sát thương và giảm 18% sát thương nhận vào.',
      'Linh khí địa mạch ×1,45, phá sương ×1,80, tốc độ +25%, thần thức +30%.',
    ],
  },
};

export function getRealmTierProfile(realm) {
  return REALM_PROFILES[Number(realm)] || null;
}

function safeNonNegInt(val, min = 0) {
  const n = Number(val);
  if (!Number.isFinite(n)) return min;
  return Math.max(min, Math.round(n));
}

function clampGuard(baseGuard, add) {
  const g = Number(baseGuard);
  const cur = Number.isFinite(g) && g >= 0 ? g : 0;
  return Math.min(ENGINE_GUARD_CAP, Number((cur + add).toFixed(4)));
}

/**
 * Tính lại bảng chỉ số giao chiến theo đặc quyền cảnh giới 6–8 (luôn tuân thủ trần guard <= 0.6 của engine).
 */
export function computeRealmSheetBonus(realm, intentTier, baseSheet) {
  const cg = Number(realm) || 0;
  if (!baseSheet || cg < 6) return baseSheet;
  const tier = Math.max(0, Math.min(4, Number(intentTier) || 0));
  const s = { ...baseSheet };

  if (cg === 6) {
    const intentMult = 1 + 0.08 * tier;
    s.spellPower = safeNonNegInt((s.spellPower || 0) * intentMult);
    s.spiritPerTurn = safeNonNegInt((s.spiritPerTurn || 0) + 4);
    s.speed = safeNonNegInt((s.speed || 0) * 1.1);
    s.sense = safeNonNegInt((s.sense || 0) * 1.15);
    return s;
  }

  if (cg === 7) {
    const bodyBonus = s.bodyPower !== undefined ? Math.round((Number(s.bodyPower) || 0) * 0.15) : 0;
    s.maxHp = safeNonNegInt((s.maxHp || 1) * 1.45, 1);
    s.spellPower = safeNonNegInt((s.spellPower || 0) * 1.18 + bodyBonus);
    if (s.bodyPower !== undefined) s.bodyPower = safeNonNegInt((s.bodyPower || 0) * 1.25);
    s.guard = clampGuard(s.guard, 0.06);
    s.spiritPerTurn = safeNonNegInt((s.spiritPerTurn || 0) + 8);
    s.speed = safeNonNegInt((s.speed || 0) * 1.15);
    s.sense = safeNonNegInt((s.sense || 0) * 1.2);
    return s;
  }

  // Đại Thừa (8+)
  s.maxHp = safeNonNegInt((s.maxHp || 1) * 1.9, 1);
  s.spellPower = safeNonNegInt((s.spellPower || 0) * 1.35);
  if (s.bodyPower !== undefined) s.bodyPower = safeNonNegInt((s.bodyPower || 0) * 1.4);
  s.guard = clampGuard(s.guard, 0.1);
  s.spiritPerTurn = safeNonNegInt((s.spiritPerTurn || 0) + 14);
  s.spiritMax = safeNonNegInt((s.spiritMax || 0) + 20);
  s.speed = safeNonNegInt((s.speed || 0) * 1.25);
  s.sense = safeNonNegInt((s.sense || 0) * 1.3);
  return s;
}

export function computeRealmDamageMult({
  playerRealm,
  attackerIsPlayer,
  enemyRealm = 0,
  intentMatchesSkill = false,
}) {
  const cg = Number(playerRealm) || 0;
  if (cg < 6) return 1;

  if (attackerIsPlayer) {
    if (cg === 6) return intentMatchesSkill ? 1.14 : 1.06;
    if (cg === 7) return 1.18;
    const base = 1.24;
    return Number(enemyRealm) < 8 ? Number((base * 1.15).toFixed(4)) : base;
  }

  if (cg === 7) return 0.92;
  if (cg >= 8) return Number(enemyRealm) < 8 ? 0.82 : 0.9;
  return 1;
}

const SUPPORT_TABLE = {
  6: { shield: 1.1, heal: 1.05, effect: 0.12, spiritQi: 1.15, fog: 1.35 },
  7: { shield: 1.25, heal: 1.2, effect: 0.14, spiritQi: 1.25, fog: 1.5 },
  8: { shield: 1.35, heal: 1.3, effect: 0.18, spiritQi: 1.45, fog: 1.8 },
};

export function computeRealmSupportMult(realm, kind) {
  const row = SUPPORT_TABLE[Math.min(8, Number(realm) || 0)];
  if (!row) return kind === 'effect' ? 0 : 1;
  return row[kind] ?? (kind === 'effect' ? 0 : 1);
}

export function checkVoidBreakthroughGate({ realmFrom, isNpc, requireIntent, intentTier }) {
  if (!requireIntent || isNpc || Number(realmFrom) !== 5) return undefined;
  if (Number(intentTier) >= INTENT_VIEN_MAN_TIER) return undefined;
  return 'Cần Ý cảnh Viên mãn (tầng 4) để bước vào Luyện Hư';
}
