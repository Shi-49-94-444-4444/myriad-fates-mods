// Kho 36 Linh Vận thuộc 5 bậc (Linh Ấn · Huyền Văn · Đạo Vận · Thái Cổ Ấn · Hỗn Độn Ấn)
// Phủ toàn bộ chỉ số thật của game: 7 bị động (kể cả Tu luyện), 4 Uy lực binh khí, 6 chỉ số nhân vật, Phương tiện & Trữ vật.

export const MOD_ID = 'khac_an_linh_van';

export const TIERS = {
  linh: {
    id: 'linh',
    label: 'Linh Ấn',
    suffix: '· Linh Ấn',
    color: '#186349',
    weight: 48,
    priceMult: 1.25,
  },
  huyen: {
    id: 'huyen',
    label: 'Huyền Văn',
    suffix: '· Huyền Văn',
    color: '#1e5f99',
    weight: 26,
    priceMult: 1.45,
  },
  dao: {
    id: 'dao',
    label: 'Đạo Vận',
    suffix: '· Đạo Vận',
    color: '#b36b00',
    weight: 15,
    priceMult: 1.75,
  },
  thai_co: {
    id: 'thai_co',
    label: 'Thái Cổ Ấn',
    suffix: '· Thái Cổ Ấn',
    color: '#9e193d',
    weight: 8,
    priceMult: 2.2,
  },
  hon_don: {
    id: 'hon_don',
    label: 'Hỗn Độn Ấn',
    suffix: '· Hỗn Độn Ấn',
    color: '#6d28d9',
    weight: 3,
    priceMult: 2.8,
  },
};

export const AFFIXES = [
  // ═══ NHÓM 1: CÔNG PHÁP & PHÁP KHÍ (28 dòng) ═══
  // Bậc 1: Linh Ấn (7 dòng)
  {
    id: 'tinh_hoa',
    kind: 'gear',
    tier: 'linh',
    name: 'Tinh Hoa',
    summary: 'Pháp lực +4%, Ngộ tính +1',
    biDong: { phap_luc: 0.04, chi_so: { ngo_tinh: 1 } },
  },
  {
    id: 'kien_co',
    kind: 'gear',
    tier: 'linh',
    name: 'Kiên Cố',
    summary: 'Khí huyết +5%, Hộ thể +2%',
    biDong: { khi_huyet: 0.05, ho_the: 0.02 },
  },
  {
    id: 'thong_tue',
    kind: 'gear',
    tier: 'linh',
    name: 'Thông Tuệ',
    summary: 'Ngộ tính +2, Thần thức +1',
    biDong: { chi_so: { ngo_tinh: 2, than_thuc: 1 } },
  },
  {
    id: 'phi_van',
    kind: 'gear',
    tier: 'linh',
    name: 'Phi Vân',
    summary: 'Thân pháp +2, Khí vận +1',
    biDong: { chi_so: { than_phap: 2, khi_van: 1 } },
  },
  {
    id: 'thanh_tam',
    kind: 'gear',
    tier: 'linh',
    name: 'Thanh Tâm',
    summary: 'Đạo tâm +2, Kháng tâm ma +4%',
    biDong: { khang_tam_ma: 0.04, chi_so: { dao_tam: 2 } },
  },
  {
    id: 'tu_linh',
    kind: 'gear',
    tier: 'linh',
    name: 'Tụ Linh',
    summary: 'Tu luyện +4%, Ngộ tính +1',
    biDong: { toc_do: 0.04, chi_so: { ngo_tinh: 1 } },
  },
  {
    id: 'loi_nhan',
    kind: 'gear',
    tier: 'linh',
    name: 'Lợi Nhẫn',
    summary: 'Uy lực Kiếm +4%, Uy lực Đao +4%',
    biDong: { vu_khi_uy: { kiem: 0.04, dao: 0.04 } },
  },

  // Bậc 2: Huyền Văn (8 dòng — chuyên phái & binh khí)
  {
    id: 'kiem_tam',
    kind: 'gear',
    tier: 'huyen',
    name: 'Kiếm Tâm',
    summary: 'Uy lực Kiếm +8%, Thần thức +2, Thân pháp +1',
    biDong: { vu_khi_uy: { kiem: 0.08 }, chi_so: { than_thuc: 2, than_phap: 1 } },
  },
  {
    id: 'ba_dao',
    kind: 'gear',
    tier: 'huyen',
    name: 'Bá Đao',
    summary: 'Uy lực Đao +8%, Khí huyết +5%, Căn cốt +2',
    biDong: { vu_khi_uy: { dao: 0.08 }, khi_huyet: 0.05, chi_so: { can_cot: 2 } },
  },
  {
    id: 'pha_quan',
    kind: 'gear',
    tier: 'huyen',
    name: 'Phá Quân',
    summary: 'Uy lực Trọng binh +8%, Hộ thể +3%, Căn cốt +2',
    biDong: { vu_khi_uy: { trong_binh: 0.08 }, ho_the: 0.03, chi_so: { can_cot: 2 } },
  },
  {
    id: 'am_anh',
    kind: 'gear',
    tier: 'huyen',
    name: 'Ám Ảnh',
    summary: 'Uy lực Ám khí +8%, Liễm tức +12, Thân pháp +2',
    biDong: { vu_khi_uy: { am_khi: 0.08 }, an_tuc: 12, chi_so: { than_phap: 2 } },
  },
  {
    id: 'tinh_tu',
    kind: 'gear',
    tier: 'huyen',
    name: 'Tĩnh Tu',
    summary: 'Tu luyện +7%, Kháng tâm ma +5%, Đạo tâm +2',
    biDong: { toc_do: 0.07, khang_tam_ma: 0.05, chi_so: { dao_tam: 2 } },
  },
  {
    id: 'linh_tuyen',
    kind: 'gear',
    tier: 'huyen',
    name: 'Linh Tuyền',
    summary: 'Pháp lực +6%, Tu luyện +5%, Ngộ tính +2',
    biDong: { phap_luc: 0.06, toc_do: 0.05, chi_so: { ngo_tinh: 2 } },
  },
  {
    id: 'cuu_khieu',
    kind: 'gear',
    tier: 'huyen',
    name: 'Cửu Khiếu',
    summary: 'Ngộ tính +3, Thần thức +2, Khí vận +2',
    biDong: { chi_so: { ngo_tinh: 3, than_thuc: 2, khi_van: 2 } },
  },
  {
    id: 'bat_dong',
    kind: 'gear',
    tier: 'huyen',
    name: 'Bất Động',
    summary: 'Khí huyết +7%, Hộ thể +4%, Đạo tâm +2',
    biDong: { khi_huyet: 0.07, ho_the: 0.04, chi_so: { dao_tam: 2 } },
  },

  // Bậc 3: Đạo Vận (6 dòng)
  {
    id: 'phap_nguyen',
    kind: 'gear',
    tier: 'dao',
    name: 'Pháp Nguyên',
    summary: 'Pháp lực +9%, Thần thức +3, Ngộ tính +2',
    biDong: { phap_luc: 0.09, chi_so: { than_thuc: 3, ngo_tinh: 2 } },
  },
  {
    id: 'huyen_giap',
    kind: 'gear',
    tier: 'dao',
    name: 'Huyền Giáp',
    summary: 'Khí huyết +10%, Hộ thể +5%, Căn cốt +3',
    biDong: { khi_huyet: 0.1, ho_the: 0.05, chi_so: { can_cot: 3 } },
  },
  {
    id: 'pha_canh',
    kind: 'gear',
    tier: 'dao',
    name: 'Phá Cảnh',
    summary: 'Đột phá +4%, Kháng tâm ma +7%, Đạo tâm +3',
    biDong: { dot_pha: 0.04, khang_tam_ma: 0.07, chi_so: { dao_tam: 3 } },
  },
  {
    id: 'thien_co',
    kind: 'gear',
    tier: 'dao',
    name: 'Thiên Cơ',
    summary: 'Khí vận +4, Thần thức +3, Thân pháp +3',
    biDong: { chi_so: { khi_van: 4, than_thuc: 3, than_phap: 3 } },
  },
  {
    id: 'an_tuc',
    kind: 'gear',
    tier: 'dao',
    name: 'Ẩn Tức',
    summary: 'Liễm tức +20, Thân pháp +3, Hộ thể +4%',
    biDong: { an_tuc: 20, ho_the: 0.04, chi_so: { than_phap: 3 } },
  },
  {
    id: 'van_binh',
    kind: 'gear',
    tier: 'dao',
    name: 'Vạn Binh',
    summary: 'Uy lực 4 binh khí +7%, Pháp lực +5%',
    biDong: {
      phap_luc: 0.05,
      vu_khi_uy: { kiem: 0.07, dao: 0.07, trong_binh: 0.07, am_khi: 0.07 },
    },
  },

  // Bậc 4: Thái Cổ Ấn (4 dòng)
  {
    id: 'thai_co_linh',
    kind: 'gear',
    tier: 'thai_co',
    name: 'Thái Cổ Linh Mạch',
    summary: 'Pháp lực +12%, Tu luyện +9%, Khí huyết +8%, Ngộ tính +3, Thần thức +3',
    biDong: { phap_luc: 0.12, toc_do: 0.09, khi_huyet: 0.08, chi_so: { ngo_tinh: 3, than_thuc: 3 } },
  },
  {
    id: 'hong_hoang_dao',
    kind: 'gear',
    tier: 'thai_co',
    name: 'Hồng Hoang Đạo Vận',
    summary: 'Khí huyết +11%, Hộ thể +6%, Đột phá +5%, Kháng tâm ma +8%, Căn cốt +3, Đạo tâm +3',
    biDong: {
      khi_huyet: 0.11,
      ho_the: 0.06,
      dot_pha: 0.05,
      khang_tam_ma: 0.08,
      chi_so: { can_cot: 3, dao_tam: 3 },
    },
  },
  {
    id: 'vo_song_kiem',
    kind: 'gear',
    tier: 'thai_co',
    name: 'Vô Song Kiếm Đạo',
    summary: 'Uy lực Kiếm +14%, Đao +10%, Pháp lực +8%, Thần thức +4, Thân pháp +3',
    biDong: {
      phap_luc: 0.08,
      vu_khi_uy: { kiem: 0.14, dao: 0.1 },
      chi_so: { than_thuc: 4, than_phap: 3 },
    },
  },
  {
    id: 'u_minh_an',
    kind: 'gear',
    tier: 'thai_co',
    name: 'U Minh Đạo Ấn',
    summary: 'Liễm tức +32, Uy lực Ám khí +12%, Hộ thể +5%, Thân pháp +4, Khí vận +3',
    biDong: {
      an_tuc: 32,
      ho_the: 0.05,
      vu_khi_uy: { am_khi: 0.12 },
      chi_so: { than_phap: 4, khi_van: 3 },
    },
  },

  // Bậc 5: Hỗn Độn Ấn (3 dòng — siêu hiếm 3%)
  {
    id: 'hon_don_nguyen',
    kind: 'gear',
    tier: 'hon_don',
    name: 'Hỗn Độn Đạo Nguyên',
    summary: 'Pháp lực +15%, Tu luyện +12%, Khí huyết +12%, Hộ thể +7%, Đột phá +6%, Ngộ tính +4, Khí vận +4',
    biDong: {
      phap_luc: 0.15,
      toc_do: 0.12,
      khi_huyet: 0.12,
      ho_the: 0.07,
      dot_pha: 0.06,
      chi_so: { ngo_tinh: 4, khi_van: 4 },
    },
  },
  {
    id: 'thai_so_chien',
    kind: 'gear',
    tier: 'hon_don',
    name: 'Thái Sơ Chiến Hồn',
    summary: 'Uy lực 4 binh khí +14%, Pháp lực +10%, Khí huyết +12%, Hộ thể +6%, Căn cốt +4, Thần thức +4',
    biDong: {
      phap_luc: 0.1,
      khi_huyet: 0.12,
      ho_the: 0.06,
      vu_khi_uy: { kiem: 0.14, dao: 0.14, trong_binh: 0.14, am_khi: 0.14 },
      chi_so: { can_cot: 4, than_thuc: 4 },
    },
  },
  {
    id: 'van_kiep_bat_diet',
    kind: 'gear',
    tier: 'hon_don',
    name: 'Vạn Kiếp Bất Diệt',
    summary: 'Khí huyết +15%, Hộ thể +9%, Kháng tâm ma +12%, Đột phá +6%, Liễm tức +25, Đạo tâm +5, Căn cốt +4',
    biDong: {
      khi_huyet: 0.15,
      ho_the: 0.09,
      khang_tam_ma: 0.12,
      dot_pha: 0.06,
      an_tuc: 25,
      chi_so: { dao_tam: 5, can_cot: 4 },
    },
  },

  // ═══ NHÓM 2: PHƯƠNG TIỆN / TỌA KỴ (5 dòng) ═══
  {
    id: 'truy_phong',
    kind: 'mount',
    tier: 'linh',
    name: 'Truy Phong',
    summary: 'Tốc độ đi lại +10%, Bỏ chạy +6%, Hành trang +2 ô',
    mount: { di_lai_mult: 0.1, bo_chay: 0.06, tui: 2 },
  },
  {
    id: 'dap_tuyet',
    kind: 'mount',
    tier: 'huyen',
    name: 'Đạp Tuyết',
    summary: 'Tốc độ đi lại +15%, Truy đuổi +8%, Thân pháp +6%, Hành trang +4 ô',
    mount: { di_lai_mult: 0.15, duoi_theo: 0.08, than_phap: 0.06, tui: 4 },
  },
  {
    id: 'ngu_hu',
    kind: 'mount',
    tier: 'dao',
    name: 'Ngự Hư',
    summary: 'Tốc độ đi lại +22%, Bỏ chạy +10%, Phục kích +8%, Hành trang +6 ô',
    mount: { di_lai_mult: 0.22, bo_chay: 0.1, phuc_kich: 0.08, tui: 6 },
  },
  {
    id: 'suc_dia',
    kind: 'mount',
    tier: 'thai_co',
    name: 'Súc Địa',
    summary: 'Tốc độ đi lại +30%, Tầm đi +15%, Bỏ chạy +14%, Truy đuổi +12%, Hành trang +8 ô',
    mount: { di_lai_mult: 0.3, tam_mult: 0.15, bo_chay: 0.14, duoi_theo: 0.12, tui: 8 },
  },
  {
    id: 'pha_khong',
    kind: 'mount',
    tier: 'hon_don',
    name: 'Phá Không',
    summary: 'Tốc độ đi lại +40%, Tầm đi +20%, Bỏ chạy +18%, Truy đuổi +16%, Thân pháp +12%, Hành trang +12 ô',
    mount: { di_lai_mult: 0.4, tam_mult: 0.2, bo_chay: 0.18, duoi_theo: 0.16, than_phap: 0.12, tui: 12 },
  },

  // ═══ NHÓM 3: TÚI / NHẪN TRỮ VẬT (3 dòng) ═══
  {
    id: 'nap_vat',
    kind: 'bag',
    tier: 'linh',
    name: 'Nạp Vật',
    summary: 'Sức chứa túi trữ vật +6 ô',
    bag: { tru_vat: 6 },
  },
  {
    id: 'tu_di',
    kind: 'bag',
    tier: 'dao',
    name: 'Tu Di',
    summary: 'Sức chứa túi trữ vật +14 ô',
    bag: { tru_vat: 14 },
  },
  {
    id: 'can_khon',
    kind: 'bag',
    tier: 'hon_don',
    name: 'Càn Khôn',
    summary: 'Sức chứa túi trữ vật +28 ô',
    bag: { tru_vat: 28 },
  },
];

const SCALAR_KEYS = ['toc_do', 'phap_luc', 'khi_huyet', 'ho_the', 'dot_pha', 'khang_tam_ma', 'an_tuc'];
const WEAPON_KEYS = ['kiem', 'dao', 'trong_binh', 'am_khi'];

function roundNum(n) {
  return Math.round(n * 10000) / 10000;
}

export function resolveAffixKind(baseItem) {
  if (!baseItem) return null;
  if (baseItem.loai === 'cong_phap' || baseItem.loai === 'phap_khi') return 'gear';
  if (baseItem.loai === 'phuong_tien' && Number.isFinite(baseItem.di_lai) && baseItem.di_lai > 0) return 'mount';
  if (baseItem.loai === 'tru_vat' && Number(baseItem.tru_vat) > 0) return 'bag';
  return null;
}

/**
 * Chọn ngẫu nhiên một Linh Vận theo loại vật phẩm và trọng số bậc bằng luồng ngẫu nhiên xác định của mod.
 */
export function rollAffix(randFn, kind = 'gear') {
  const kindPool = AFFIXES.filter((a) => a.kind === kind);
  if (!kindPool.length) return AFFIXES[0];

  // Chỉ tính trọng số trên các bậc thực sự có dòng thuộc loại vật phẩm này
  const availableTiers = Object.values(TIERS).filter((t) => kindPool.some((a) => a.tier === t.id));
  const totalW = availableTiers.reduce((s, t) => s + t.weight, 0);
  const r = Math.max(0, Math.min(0.999999, Number(randFn()) || 0)) * totalW;

  let acc = 0;
  let chosenTier = availableTiers[0].id;
  for (const tier of availableTiers) {
    acc += tier.weight;
    if (r < acc) {
      chosenTier = tier.id;
      break;
    }
  }
  const pool = kindPool.filter((a) => a.tier === chosenTier);
  const idx = Math.floor(Math.max(0, Math.min(0.999999, Number(randFn()) || 0)) * pool.length);
  return pool[idx] || kindPool[0];
}

/**
 * Gộp chỉ số bị động mới vào bản sao sâu của bi_dong gốc (tất cả khóa đều chuẩn STAT_DEFS của game).
 */
export function mergeBiDong(baseBiDong, addBiDong) {
  const next = baseBiDong && typeof baseBiDong === 'object'
    ? JSON.parse(JSON.stringify(baseBiDong))
    : {};

  if (!addBiDong || typeof addBiDong !== 'object') return next;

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

  if (addBiDong.vu_khi_uy && typeof addBiDong.vu_khi_uy === 'object') {
    const nextWeapon = next.vu_khi_uy && typeof next.vu_khi_uy === 'object' ? { ...next.vu_khi_uy } : {};
    for (const wk of WEAPON_KEYS) {
      const val = addBiDong.vu_khi_uy[wk];
      if (typeof val === 'number') {
        nextWeapon[wk] = roundNum((Number(nextWeapon[wk]) || 0) + val);
      }
    }
    next.vu_khi_uy = nextWeapon;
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
    mo_ta: baseDesc ? `${baseDesc}\n${noteLine}` : noteLine,
  };

  if (affix.kind === 'gear' && affix.biDong) {
    patch.bi_dong = mergeBiDong(baseItem.bi_dong, affix.biDong);
  } else if (affix.kind === 'mount' && affix.mount) {
    const m = affix.mount;
    if (typeof m.di_lai_mult === 'number' && Number.isFinite(baseItem.di_lai)) {
      patch.di_lai = roundNum(baseItem.di_lai * (1 + m.di_lai_mult));
    }
    if (typeof m.tam_mult === 'number' && Number.isFinite(baseItem.tam) && baseItem.tam > 0) {
      patch.tam = roundNum(baseItem.tam * (1 + m.tam_mult));
    }
    for (const k of ['bo_chay', 'phuc_kich']) {
      if (typeof m[k] === 'number') {
        patch[k] = roundNum(Math.min(0.98, Math.max(0.01, (Number(baseItem[k]) || 0) + m[k])));
      }
    }
    for (const k of ['duoi_theo', 'than_phap']) {
      if (typeof m[k] === 'number') {
        patch[k] = roundNum(Math.min(0.98, Math.max(0, (Number(baseItem[k]) || 0) + m[k])));
      }
    }
    if (typeof m.tui === 'number') {
      patch.tui = Math.max(0, Math.round((Number(baseItem.tui) || 0) + m.tui));
    }
  } else if (affix.kind === 'bag' && affix.bag) {
    const baseSlots = Number(baseItem.tru_vat) || 0;
    if (baseSlots > 0 && typeof affix.bag.tru_vat === 'number') {
      patch.tru_vat = Math.round(baseSlots + affix.bag.tru_vat);
    }
  }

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
      const match = desc.match(/\[(Linh Ấn|Huyền Văn|Đạo Vận|Thái Cổ Ấn|Hỗn Độn Ấn) · ([^\]]+)\]\s*([^\n]+)/);
      return {
        tier,
        affixName: match ? match[2] : tier.label,
        summary: match ? match[3].replace(/\.$/, '') : '',
      };
    }
  }
  return null;
}
