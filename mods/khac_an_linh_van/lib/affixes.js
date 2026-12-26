// Kho 12 Linh Vận thuộc 3 bậc (Linh Ấn · Đạo Vận · Thái Cổ Ấn) & bộ dựng biến thể an toàn

export const MOD_ID = 'khac_an_linh_van';

export const TIERS = {
  linh: {
    id: 'linh',
    label: 'Linh Ấn',
    suffix: '· Linh Ấn',
    color: '#2e6e58',
    weight: 65,
    priceMult: 1.25,
  },
  dao: {
    id: 'dao',
    label: 'Đạo Vận',
    suffix: '· Đạo Vận',
    color: '#a36a10',
    weight: 27,
    priceMult: 1.6,
  },
  thai_co: {
    id: 'thai_co',
    label: 'Thái Cổ Ấn',
    suffix: '· Thái Cổ Ấn',
    color: '#9b221c',
    weight: 8,
    priceMult: 2.1,
  },
};

export const AFFIXES = [
  // Bậc 1: Linh Ấn (65%)
  {
    id: 'tinh_hoa',
    tier: 'linh',
    name: 'Tinh Hoa',
    summary: 'Pháp lực +4%, Ngộ tính +1',
    biDong: { phap_luc: 0.04, chi_so: { ngo_tinh: 1 } },
  },
  {
    id: 'kien_co',
    tier: 'linh',
    name: 'Kiên Cố',
    summary: 'Khí huyết +5%, Hộ thể +2%',
    biDong: { khi_huyet: 0.05, ho_the: 0.02 },
  },
  {
    id: 'thong_tue',
    tier: 'linh',
    name: 'Thông Tuệ',
    summary: 'Ngộ tính +2, Thần thức +1',
    biDong: { chi_so: { ngo_tinh: 2, than_thuc: 1 } },
  },
  {
    id: 'phi_van',
    tier: 'linh',
    name: 'Phi Vân',
    summary: 'Thân pháp +2, Khí vận +1',
    biDong: { chi_so: { than_phap: 2, khi_van: 1 } },
  },
  {
    id: 'thanh_tam',
    tier: 'linh',
    name: 'Thanh Tâm',
    summary: 'Đạo tâm +2, Kháng tâm ma +4%',
    biDong: { khang_tam_ma: 0.04, chi_so: { dao_tam: 2 } },
  },

  // Bậc 2: Đạo Vận (27%)
  {
    id: 'phap_nguyen',
    tier: 'dao',
    name: 'Pháp Nguyên',
    summary: 'Pháp lực +8%, Thần thức +2, Ngộ tính +2',
    biDong: { phap_luc: 0.08, chi_so: { than_thuc: 2, ngo_tinh: 2 } },
  },
  {
    id: 'huyen_giap',
    tier: 'dao',
    name: 'Huyền Giáp',
    summary: 'Khí huyết +9%, Hộ thể +4%, Căn cốt +2',
    biDong: { khi_huyet: 0.09, ho_the: 0.04, chi_so: { can_cot: 2 } },
  },
  {
    id: 'pha_canh',
    tier: 'dao',
    name: 'Phá Cảnh',
    summary: 'Đột phá +3%, Kháng tâm ma +6%, Đạo tâm +2',
    biDong: { dot_pha: 0.03, khang_tam_ma: 0.06, chi_so: { dao_tam: 2 } },
  },
  {
    id: 'thien_co',
    tier: 'dao',
    name: 'Thiên Cơ',
    summary: 'Khí vận +3, Thần thức +3, Thân pháp +2',
    biDong: { chi_so: { khi_van: 3, than_thuc: 3, than_phap: 2 } },
  },
  {
    id: 'an_tuc',
    tier: 'dao',
    name: 'Ẩn Tức',
    summary: 'Liễm tức +15, Thân pháp +3, Hộ thể +4%',
    biDong: { an_tuc: 15, ho_the: 0.04, chi_so: { than_phap: 3 } },
  },

  // Bậc 3: Thái Cổ Ấn (8%)
  {
    id: 'thai_co_linh',
    tier: 'thai_co',
    name: 'Thái Cổ Linh Mạch',
    summary: 'Pháp lực +12%, Khí huyết +8%, Ngộ tính +3, Thần thức +3',
    biDong: { phap_luc: 0.12, khi_huyet: 0.08, chi_so: { ngo_tinh: 3, than_thuc: 3 } },
  },
  {
    id: 'hong_hoang_dao',
    tier: 'thai_co',
    name: 'Hồng Hoang Đạo Vận',
    summary: 'Khí huyết +10%, Hộ thể +6%, Đột phá +4%, Kháng tâm ma +8%, Căn cốt +3, Đạo tâm +3',
    biDong: {
      khi_huyet: 0.1,
      ho_the: 0.06,
      dot_pha: 0.04,
      khang_tam_ma: 0.08,
      chi_so: { can_cot: 3, dao_tam: 3 },
    },
  },
];

const SCALAR_KEYS = ['phap_luc', 'khi_huyet', 'ho_the', 'dot_pha', 'khang_tam_ma', 'an_tuc'];
const TOTAL_TIER_WEIGHT = Object.values(TIERS).reduce((sum, t) => sum + t.weight, 0);

function roundNum(n) {
  return Math.round(n * 10000) / 10000;
}

/**
 * Chọn ngẫu nhiên một Linh Vận theo trọng số bậc bằng luồng ngẫu nhiên xác định của mod.
 */
export function rollAffix(randFn) {
  const r = Math.max(0, Math.min(0.999999, Number(randFn()) || 0)) * TOTAL_TIER_WEIGHT;
  let acc = 0;
  let chosenTier = 'linh';
  for (const tier of Object.values(TIERS)) {
    acc += tier.weight;
    if (r < acc) {
      chosenTier = tier.id;
      break;
    }
  }
  const pool = AFFIXES.filter((a) => a.tier === chosenTier);
  const idx = Math.floor(Math.max(0, Math.min(0.999999, Number(randFn()) || 0)) * pool.length);
  return pool[idx] || AFFIXES[0];
}

/**
 * Gộp chỉ số bị động mới vào bản sao sâu của bi_dong gốc (không bao giờ làm sai khóa bị động).
 */
export function mergeBiDong(baseBiDong, addBiDong) {
  const next = baseBiDong && typeof baseBiDong === 'object'
    ? JSON.parse(JSON.stringify(baseBiDong))
    : {};

  for (const key of SCALAR_KEYS) {
    if (typeof addBiDong[key] === 'number') {
      next[key] = roundNum((Number(next[key]) || 0) + addBiDong[key]);
    }
  }

  if (addBiDong.chi_so && typeof addBiDong.chi_so === 'object') {
    const nextChiSo = next.chi_so && typeof next.chi_so === 'object' ? { ...next.chi_so } : {};
    for (const [statKey, val] of Object.entries(addBiDong.chi_so)) {
      if (typeof val === 'number') {
        nextChiSo[statKey] = Math.round((Number(nextChiSo[statKey]) || 0) + val);
      }
    }
    next.chi_so = nextChiSo;
  }

  return next;
}

/**
 * Tạo đối tượng patch hợp lệ cho h.addItemVariant(baseId, patch).
 * Không đụng vào id, loai, hinh, theo_kiep, goi_y, linh_luc hay chieu để luôn vượt qua bộ kiểm tra của game.
 */
export function buildVariantPatch(baseItem, affix) {
  const tier = TIERS[affix.tier] || TIERS.linh;
  const baseName = String(baseItem.ten || baseItem.id || 'Pháp vật').trim();
  const baseDesc = String(baseItem.mo_ta || '').trim();
  const noteLine = `[${tier.label} · ${affix.name}] ${affix.summary}.`;

  const patch = {
    ten: `${baseName} ${tier.suffix}`,
    bi_dong: mergeBiDong(baseItem.bi_dong, affix.biDong),
    mo_ta: baseDesc ? `${baseDesc}\n${noteLine}` : noteLine,
  };

  if (typeof baseItem.gia === 'number' && baseItem.gia > 0) {
    patch.gia = Math.max(1, Math.round(baseItem.gia * tier.priceMult));
  }

  return patch;
}

/**
 * Nhận diện bậc Linh Vận của một vật phẩm biến thể do mod tạo ra (từ tên hoặc mô tả đã lưu theo save).
 */
export function detectVariantMeta(item) {
  if (!item || typeof item.ten !== 'string') return null;
  for (const tier of Object.values(TIERS)) {
    if (item.ten.endsWith(tier.suffix)) {
      const desc = String(item.mo_ta || '');
      const match = desc.match(/\[(Linh Ấn|Đạo Vận|Thái Cổ Ấn) · ([^\]]+)\]\s*([^\n]+)/);
      return {
        tier,
        affixName: match ? match[2] : tier.label,
        summary: match ? match[3].replace(/\.$/, '') : '',
      };
    }
  }
  return null;
}
