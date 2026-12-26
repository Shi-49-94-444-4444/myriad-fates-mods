// Lõi đặc quyền cảnh giới Hậu Hóa Thần (Luyện Hư · Hợp Thể · Đại Thừa)
// Thiết kế theo nguyên lý mô-đun sâu: mọi công thức thuần khiết, không phụ thuộc DOM hay state toàn cục.

export const INTENT_VIEN_MAN_TIER = 4;

export const REALM_PROFILES = {
  6: {
    idx: 6,
    id: 'luyen_hu',
    ten: 'Luyện Hư',
    title: 'Nguyên Thần Phản Hư · Điều Động Nguyên Khí',
    badge: 'Phản Hư Nguyên Khí',
    color: '#4e7fa8',
    pham: 'Hư phẩm',
    tho: '4.500 năm',
    dan: 'Phá Hư Đan (+8%)',
    yeuDan: 'Lục Giai Yêu Đan',
    perks: [
      'Pháp lực cộng thêm +8% cho mỗi tầng Ý cảnh đang tu (tối đa +32% ở Viên mãn).',
      'Đan điền cộng thêm +4 linh lực mỗi lượt; tốc độ +10%, thần thức +15%, phá sương ×1,35.',
      'Chiêu thức trùng Ý cảnh chủ đạo gây thêm +14% uy lực (chiêu khác +6%) và +12% tỉ lệ gây trạng thái.',
    ],
  },
  7: {
    idx: 7,
    id: 'hop_the',
    ten: 'Hợp Thể',
    title: 'Thiên Nhân Hợp Nhất · Pháp Tướng Thiên Địa',
    badge: 'Pháp Tướng Thiên Địa',
    color: '#7c5295',
    pham: 'Hợp phẩm',
    tho: '9.500 năm',
    dan: 'Hợp Đạo Đan (+7%)',
    yeuDan: 'Thất Giai Yêu Đan',
    perks: [
      'Pháp Tướng hiển hóa: Khí huyết tối đa tăng vọt ×1,45, hộ thể cộng thẳng +8%, đan điền +8 linh lực/lượt.',
      'Dung hợp Thân – Pháp: Pháp lực ×1,18 và nhận thêm 15% cộng hưởng từ Sức thân thể; sát thương +18%, giảm 8% sát thương nhận vào.',
      'Hộ thuẫn tăng ×1,25, mọi nguồn hồi máu tăng ×1,20; hấp thu linh khí địa mạch ×1,25, phá sương ×1,50.',
    ],
  },
  8: {
    idx: 8,
    id: 'dai_thua',
    ten: 'Đại Thừa',
    title: 'Pháp Tắc Đại Thành · Uy Áp Nhất Giới',
    badge: 'Uy Áp Nhất Giới',
    color: '#c28a1e',
    pham: 'Thừa phẩm',
    tho: '22.000 năm',
    dan: 'Đại Thừa Tiên Đan (+6%)',
    yeuDan: 'Bát Giai Yêu Đan',
    perks: [
      'Tiên Khiếu tự sinh: Khí huyết ×1,90, Pháp lực ×1,35, Thân lực ×1,40, hộ thể +12%, đan điền +14/lượt và trần linh lực +20.',
      'Uy Áp Nhất Giới: chiêu thức tăng +24% uy lực (+18% tỉ lệ trạng thái); đánh kẻ địch dưới Đại Thừa cộng thêm ×1,15 sát thương áp chế và giảm 18% sát thương nhận từ hạ giai.',
      'Linh khí tự hội ×1,45, phá sương ×1,80, tốc độ +25% và thần thức +30%.',
    ],
  },
};

export function getRealmTierProfile(realm) {
  return REALM_PROFILES[Number(realm)] || null;
}

/**
 * Tính lại bảng chỉ số giao chiến theo đặc quyền cảnh giới 6–8 (không đột biến baseSheet).
 */
export function computeRealmSheetBonus(realm, intentTier, baseSheet) {
  const cg = Number(realm) || 0;
  if (!baseSheet || cg < 6) return baseSheet;
  const tier = Math.max(0, Math.min(4, Number(intentTier) || 0));
  const s = { ...baseSheet };

  if (cg === 6) {
    // Luyện Hư: Pháp lực cộng hưởng trực tiếp theo tầng Ý cảnh
    const intentMult = 1 + 0.08 * tier;
    s.spellPower = Math.round((s.spellPower || 0) * intentMult);
    s.spiritPerTurn = Math.round((s.spiritPerTurn || 0) + 4);
    s.speed = Math.round((s.speed || 0) * 1.1);
    s.sense = Math.round((s.sense || 0) * 1.15);
    return s;
  }

  if (cg === 7) {
    // Hợp Thể: Pháp Tướng Thiên Địa (bước nhảy vọt sinh mệnh, hộ thể và dung hợp thân-pháp)
    const bodyBonus = s.bodyPower !== undefined ? Math.round(s.bodyPower * 0.15) : 0;
    s.maxHp = Math.max(1, Math.round((s.maxHp || 1) * 1.45));
    s.spellPower = Math.round((s.spellPower || 0) * 1.18 + bodyBonus);
    if (s.bodyPower !== undefined) s.bodyPower = Math.round(s.bodyPower * 1.25);
    s.guard = Math.min(0.85, Number(((s.guard || 0) + 0.08).toFixed(4)));
    s.spiritPerTurn = Math.round((s.spiritPerTurn || 0) + 8);
    s.speed = Math.round((s.speed || 0) * 1.15);
    s.sense = Math.round((s.sense || 0) * 1.2);
    return s;
  }

  // Đại Thừa (8+): Tiên Khiếu Đại Thành
  s.maxHp = Math.max(1, Math.round((s.maxHp || 1) * 1.9));
  s.spellPower = Math.round((s.spellPower || 0) * 1.35);
  if (s.bodyPower !== undefined) s.bodyPower = Math.round(s.bodyPower * 1.4);
  s.guard = Math.min(0.9, Number(((s.guard || 0) + 0.12).toFixed(4)));
  s.spiritPerTurn = Math.round((s.spiritPerTurn || 0) + 14);
  s.spiritMax = Math.round((s.spiritMax || 0) + 20);
  s.speed = Math.round((s.speed || 0) * 1.25);
  s.sense = Math.round((s.sense || 0) * 1.3);
  return s;
}

/**
 * Hệ số sát thương đặc trưng theo cảnh giới 6–8 (bao gồm cộng hưởng Ý cảnh & Uy Áp Nhất Giới).
 */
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
    // Đại Thừa: Pháp tắc +24%, gặp địch dưới Đại Thừa thêm Uy Áp Nhất Giới ×1,15
    const base = 1.24;
    return Number(enemyRealm) < 8 ? Number((base * 1.15).toFixed(4)) : base;
  }

  // Kẻ địch tấn công người chơi ở tầng 7–8
  if (cg === 7) return 0.92;
  if (cg >= 8) return Number(enemyRealm) < 8 ? 0.82 : 0.9;
  return 1;
}

const SUPPORT_TABLE = {
  6: { shield: 1.1, heal: 1.05, effect: 0.12, spiritQi: 1.15, fog: 1.35 },
  7: { shield: 1.25, heal: 1.2, effect: 0.14, spiritQi: 1.25, fog: 1.5 },
  8: { shield: 1.35, heal: 1.3, effect: 0.18, spiritQi: 1.45, fog: 1.8 },
};

/**
 * Trả hệ số cộng hưởng theo cảnh giới cho shield / heal / spiritQi / fog (nhân) và effect (cộng xác suất).
 */
export function computeRealmSupportMult(realm, kind) {
  const row = SUPPORT_TABLE[Math.min(8, Number(realm) || 0)];
  if (!row) return kind === 'effect' ? 0 : 1;
  return row[kind] ?? (kind === 'effect' ? 0 : 1);
}

/**
 * Cửa ải đột phá từ Hóa Thần (5) lên Luyện Hư (6).
 */
export function checkVoidBreakthroughGate({ realmFrom, isNpc, requireIntent, intentTier }) {
  if (!requireIntent || isNpc || Number(realmFrom) !== 5) return undefined;
  if (Number(intentTier) >= INTENT_VIEN_MAN_TIER) return undefined;
  return 'Cần Ý cảnh bậc Viên mãn (tầng 4) để luyện Nguyên Thần phản hư bước vào Luyện Hư';
}
