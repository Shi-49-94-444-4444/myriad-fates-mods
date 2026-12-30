// Danh mục build và thẻ ưu tiên. Phép tính bố trí luôn lấy từ engine runtime (bao gồm patch mod đang bật).

export const MAIN_GOALS = Object.freeze([
  { value: 'cong', label: 'Giao chiến', hint: 'Ưu tiên sát thương thực chiến, đủ linh lực xoay chiêu, kích hoạt bộ đồ và combo.' },
  { value: 'thu', label: 'Phòng thủ', hint: 'Ưu tiên khí huyết, hộ thể, hộ thuẫn, hồi phục, phản đòn và tránh điểm nghịch.' },
  { value: 'tu_luyen', label: 'Tu luyện', hint: 'Ưu tiên tốc độ tu vi, đột phá, kháng tâm ma, ẩn tức hoặc 5 dòng Ngự linh (thú, khôi lỗi, tằm cổ, thi, hồn).' },
  { value: 'can_bang', label: 'Cân bằng', hint: 'Cân đối công kích, linh lực, phòng thủ, tốc độ tu và thông mạch toàn diện.' },
]);

export const SEARCH_DEPTHS = Object.freeze([
  { value: 'fast', label: 'Nhanh', maxEvals: 900, starts: 8, localRounds: 2, hint: 'Tối đa 900 cấu hình; thời gian tùy số mảnh và mod đang bật' },
  { value: 'deep', label: 'Sâu', maxEvals: 2800, starts: 12, localRounds: 3, hint: 'Tối đa 2.800 cấu hình; thời gian tùy số mảnh và mod đang bật' },
  { value: 'ultra', label: 'Cực sâu', maxEvals: 7500, starts: 20, localRounds: 5, hint: 'Tối đa 7.500 cấu hình; thời gian tùy số mảnh và mod đang bật' },
  { value: 'infinite', label: 'Vô hạn', maxEvals: Infinity, starts: 24, localRounds: Infinity, hint: 'Chạy liên tục với seed mới sau mỗi chu kỳ; bấm Dừng & lấy kết quả này để kết thúc' },
]);

// Tên module đổi ở game 0.3.6a. Giữ fallback để các bản game cũ còn dùng được.
export function getMeridiansApi(tt) {
  return tt?.core?.['character/meridians'] || tt?.core?.['character/kinh_mach'] || null;
}

export function evaluateMeridians(tt, nv, content, owner = 'player') {
  const api = getMeridiansApi(tt);
  const fn = api?.computeMeridianEffects || api?.tinhKinhMach;
  if (typeof fn !== 'function') return null;
  return fn.call(api, nv, content, owner);
}

export function isMeridianPiece(tt, item) {
  const api = getMeridiansApi(tt);
  const fn = api?.isPiece || api?.laManh;
  try {
    return typeof fn === 'function' ? Boolean(fn.call(api, item)) : Boolean(item?.hinh);
  } catch {
    return Boolean(item?.hinh);
  }
}

export function pieceRealmOf(tt, item) {
  const api = getMeridiansApi(tt);
  const fn = api?.pieceRealm || api?.canhGioiDungManh;
  try {
    const value = typeof fn === 'function' ? Number(fn.call(api, item)) : Number(item?.canh_gioi);
    return Number.isFinite(value) ? value : 0;
  } catch {
    return Number(item?.canh_gioi) || 0;
  }
}

export function itemRealmForOptimizer(tt, item) {
  const gradeApi = tt?.core?.['character/grades'];
  try {
    if (typeof gradeApi?.itemRealmOf === 'function') return Number(gradeApi.itemRealmOf(item)) || 0;
  } catch {}
  return Number(item?.canh_gioi) || 0;
}

export function gradeRankForOptimizer(tt, grade) {
  const rankApi = tt?.core?.['character/gradeOrder'];
  const gradeApi = tt?.core?.['character/grades'];
  try {
    if (typeof rankApi?.gradeRank === 'function') return Number(rankApi.gradeRank(Number(grade) || 1)) || 1;
    if (typeof gradeApi?.gradeRankOf === 'function') return Number(gradeApi.gradeRankOf({ pham_cap: Number(grade) || 1 })) || 1;
  } catch {}
  const value = Number(grade) || 1;
  return value === 8 ? 100 : value;
}

export const PATH_OPTIONS = Object.freeze([
  { value: 'chinh', label: 'Chính đạo', hint: 'Dùng công pháp và pháp khí chính đạo' },
  { value: 'ta', label: 'Tà đạo', hint: 'Dùng công pháp và pháp khí ma, huyết, thi, hồn, độc cổ, hợp hoan' },
]);

export const ELEM_CHIPS = Object.freeze([
  { id: 'he:kim', label: 'Kim', elem: 'kim' },
  { id: 'he:moc', label: 'Mộc', elem: 'moc' },
  { id: 'he:thuy', label: 'Thủy', elem: 'thuy' },
  { id: 'he:hoa', label: 'Hỏa', elem: 'hoa' },
  { id: 'he:tho', label: 'Thổ', elem: 'tho' },
  { id: 'he:loi', label: 'Lôi', elem: 'loi' },
  { id: 'he:bang', label: 'Băng', elem: 'bang' },
  { id: 'he:phong', label: 'Phong', elem: 'phong' },
  { id: 'he:am', label: 'Ám', elem: 'am' },
  { id: 'he:vo_sac', label: 'Vô sắc', elem: 'vo_sac' },
]);

// Tứ Mạch & Hệ thống Hồng Trần Tiên (tự động hiện khi phát hiện mod Hồng Trần Tiên / mảnh hệ tương ứng)
export const HTT_ELEM_CHIPS = Object.freeze([
  { id: 'he:tien', label: 'Tiên mạch', elem: 'tien' },
  { id: 'he:phat', label: 'Phật mạch', elem: 'phat' },
  { id: 'he:yeu', label: 'Yêu mạch', elem: 'yeu' },
  { id: 'he:ma', label: 'Ma mạch', elem: 'ma' },
]);

export const HTT_ARCHETYPE_CHIPS = Object.freeze([
  { id: 'htt:cuu_bi', label: 'Cửu Bí (9 món)' },
  { id: 'htt:thap_hung', label: 'Thập Hung (10 món)' },
  { id: 'htt:luc_tu', label: 'Lục Tự Chân Ngôn' },
  { id: 'htt:tien_de', label: 'Tiên Đế / Đế Binh' },
  { id: 'htt:thai_so_kiem', label: 'Thái Sơ Kiếm Đạo' },
]);

export function hasHongTranTienContent(tt) {
  const items = tt?.content?.items;
  if (!items) return false;
  if (typeof items.has === 'function') {
    if (items.has('item.hong_tran_tien_cuu_bi_lam') || items.has('item.hong_tran_tien_chan_long_bao_thuat') || items.has('item.hong_tran_tien_um_chan_ngon')) {
      return true;
    }
  }
  const vals = typeof items.values === 'function' ? items.values() : Object.values(items);
  for (const it of vals) {
    if (!it) continue;
    const id = String(it.id || '');
    if (id.includes('hong_tran_tien') || id.includes('cuu_bi') || id.includes('thap_hung')) return true;
    const hes = Array.isArray(it.he) ? it.he : [];
    if (hes.some((h) => h === 'tien' || h === 'phat' || h === 'yeu' || h === 'ma')) return true;
  }
  return false;
}

export function getElemChips(tt) {
  return hasHongTranTienContent(tt) ? [...ELEM_CHIPS, ...HTT_ELEM_CHIPS] : ELEM_CHIPS;
}

export function getTagGroupsForGoal(tt, goal) {
  const base = TAG_GROUPS_BY_GOAL[goal] || TAG_GROUPS_BY_GOAL.can_bang;
  if (!hasHongTranTienContent(tt)) return base;
  const groups = base.map((g) => (g.key === 'he' ? { ...g, chips: [...ELEM_CHIPS, ...HTT_ELEM_CHIPS] } : g));
  groups.push({ key: 'htt', title: 'Hồng Trần Tiên (Tứ Mạch & Bộ Thần Thông)', chips: HTT_ARCHETYPE_CHIPS });
  return groups;
}

export function classifyHttPiece(item) {
  if (!item) return null;
  const id = String(item.id || '');
  const tags = Array.isArray(item.tag) ? item.tag : [];
  if (id.includes('cuu_bi')) return 'cuu_bi';
  if (id.includes('thap_hung') || id.includes('chan_long_bao_thuat') || id.includes('con_bang_bao_thuat')) return 'thap_hung';
  if (id.includes('chan_ngon') || tags.includes('chan_ngon')) return 'luc_tu';
  if (id.includes('de_binh') || id.includes('tien_de') || id.includes('bat_tu_tien_kinh') || id.includes('bi_ngan_minh_luc') || id.includes('dau_chien_phat_phap') || id.includes('hang_vu_kinh') || id.includes('hu_khong_kinh') || id.includes('tay_hoang_kinh') || id.includes('van_long_quyen')) return 'tien_de';
  if (id.includes('thai_so_kiem') || id.includes('thai_hoang_kiem') || id.includes('kiem_tam_thong_minh') || id.includes('thien_ha_kiem_vu') || id.includes('van_kiep_')) return 'thai_so_kiem';
  return null;
}

export const WEAPON_SCHOOL_CHIPS = Object.freeze([
  { id: 'wk:kiem', label: 'Kiếm' },
  { id: 'wk:dao', label: 'Đao' },
  { id: 'wk:trong_binh', label: 'Trọng binh' },
  { id: 'wk:am_khi', label: 'Ám khí / Châm' },
  { id: 'phai:the', label: 'Thể tu' },
  { id: 'phai:phu', label: 'Phù tu' },
  { id: 'phai:tran', label: 'Trận tu' },
  { id: 'phai:am', label: 'Âm nhạc' },
  { id: 'phai:phat', label: 'Phật' },
  { id: 'phai:nho', label: 'Nho' },
  { id: 'phai:dan', label: 'Đan' },
  { id: 'phai:khi', label: 'Khí' },
  { id: 'phai:am_sat', label: 'Ám sát' },
  { id: 'phai:doc', label: 'Độc cổ' },
  { id: 'phai:ma', label: 'Huyết ma' },
  { id: 'phai:thi', label: 'Luyện thi' },
  { id: 'phai:quy', label: 'Luyện hồn' },
  { id: 'phai:hop_hoan', label: 'Hợp hoan' },
]);

export const COMBAT_STYLE_CHIPS = Object.freeze([
  { id: 'sty:burst', label: 'Dồn sát thương' },
  { id: 'sty:dot', label: 'Độc / Thiêu / Chảy máu' },
  { id: 'sty:control', label: 'Khống chế' },
  { id: 'sty:sunder', label: 'Phá giáp / Xé thuẫn' },
  { id: 'sty:combo_set', label: 'Kích bộ & Combo' },
  { id: 'sty:ngu_linh', label: 'Đánh kèm Ngự linh' },
]);

export const DEFENSE_CHIPS = Object.freeze([
  { id: 'def:hp', label: 'Khí huyết dày' },
  { id: 'def:guard', label: 'Hộ thể cao' },
  { id: 'def:shield', label: 'Hộ thuẫn' },
  { id: 'def:heal', label: 'Hồi phục / Tái sinh' },
  { id: 'def:reflect', label: 'Phản đòn / Bất khuất' },
  { id: 'def:demon', label: 'Kháng tâm ma' },
  { id: 'def:stealth', label: 'Ẩn tức / Sinh tồn' },
]);

export const CULTIVATION_CHIPS = Object.freeze([
  { id: 'cult:speed', label: 'Thuần tu vi' },
  { id: 'cult:break', label: 'Đột phá / Phá cảnh' },
  { id: 'cult:demon', label: 'Kháng tâm ma' },
  { id: 'cult:stealth', label: 'Ẩn tức' },
  { id: 'cult:mind', label: 'Ngộ tính & Đạo tâm' },
  { id: 'cult:sense', label: 'Thần thức' },
  { id: 'cult:body', label: 'Căn cốt & Khí vận' },
]);

export const FAMILIAR_COMBAT_CHIPS = Object.freeze([
  { id: 'nl:thu', label: 'Ngự thú', kind: 'thu' },
  { id: 'nl:khoi_loi', label: 'Khôi lỗi', kind: 'khoi_loi' },
  { id: 'nl:trung', label: 'Ngự trùng / Tằm', kind: 'trung' },
  { id: 'nl:thi', label: 'Luyện thi', kind: 'thi' },
  { id: 'nl:hon', label: 'Luyện hồn (Quỷ)', kind: 'hon' },
]);

export const FAMILIAR_CHIPS = Object.freeze([
  { id: 'nl:thu', label: 'Luyện thú (Ngự thú)', kind: 'thu' },
  { id: 'nl:khoi_loi', label: 'Luyện khôi lỗi', kind: 'khoi_loi' },
  { id: 'nl:trung', label: 'Luyện tằm / Cổ trùng', kind: 'trung' },
  { id: 'nl:thi', label: 'Luyện thi', kind: 'thi' },
  { id: 'nl:hon', label: 'Luyện hồn (Quỷ)', kind: 'hon' },
]);

export const FAMILIAR_SPLASH_OPTIONS = Object.freeze([
  { kind: 'thu', label: '+1 ô Thú', hint: 'Chỉ gắn 1 tâm pháp mở slot mang Linh thú, phần lưới còn lại dồn cho build chính' },
  { kind: 'khoi_loi', label: '+1 ô Khôi lỗi', hint: 'Chỉ gắn 1 tâm pháp mở slot mang Khôi lỗi, phần lưới còn lại dồn cho build chính' },
  { kind: 'trung', label: '+1 ô Cổ trùng', hint: 'Chỉ gắn 1 tâm pháp mở slot mang Kỳ trùng/Tằm, phần lưới còn lại dồn cho build chính' },
  { kind: 'thi', label: '+1 ô Luyện thi', hint: 'Chỉ gắn 1 tâm pháp mở slot mang Thi khôi, phần lưới còn lại dồn cho build chính' },
  { kind: 'hon', label: '+1 ô Luyện hồn', hint: 'Chỉ gắn 1 tâm pháp mở slot mang Hồn phiên, phần lưới còn lại dồn cho build chính' },
]);

export const TAG_GROUPS_BY_GOAL = Object.freeze({
  cong: [
    { key: 'he', title: 'Hệ linh lực', chips: ELEM_CHIPS },
    { key: 'wk_phai', title: 'Vũ khí & Phái', chips: WEAPON_SCHOOL_CHIPS },
    { key: 'nl_combat', title: 'Phân hệ Ngự linh (ưu tiên giao chiến)', chips: FAMILIAR_COMBAT_CHIPS },
    { key: 'style', title: 'Lối đánh', chips: COMBAT_STYLE_CHIPS },
  ],
  thu: [
    { key: 'def', title: 'Hướng phòng thủ', chips: DEFENSE_CHIPS },
    { key: 'nl_def', title: 'Phân hệ Ngự linh (ưu tiên trụ đòn)', chips: FAMILIAR_COMBAT_CHIPS },
    { key: 'he', title: 'Ưu tiên hệ', chips: ELEM_CHIPS },
  ],
  tu_luyen: [
    { key: 'cult', title: 'Tu hành bản thân', chips: CULTIVATION_CHIPS },
    { key: 'nl', title: 'Phân hệ Ngự linh (ưu tiên nuôi luyện & giảm phí)', chips: FAMILIAR_CHIPS },
    { key: 'he', title: 'Ưu tiên hệ', chips: ELEM_CHIPS },
  ],
  can_bang: [
    { key: 'he', title: 'Ưu tiên hệ', chips: ELEM_CHIPS },
    { key: 'wk_phai', title: 'Vũ khí & Phái', chips: WEAPON_SCHOOL_CHIPS },
    { key: 'cult_nl', title: 'Tu luyện & Phân hệ Ngự linh', chips: [CULTIVATION_CHIPS[0], CULTIVATION_CHIPS[1], ...FAMILIAR_CHIPS] },
  ],
});

/**
 * Hệ số giảm dần theo thứ tự ưu tiên (#1 mạnh nhất -> #2 -> #3 -> #4+).
 */
export function tagRankWeight(rankIndex) {
  if (rankIndex <= 0) return 1.0;
  if (rankIndex === 1) return 0.68;
  if (rankIndex === 2) return 0.46;
  return Math.max(0.24, 0.34 - (rankIndex - 3) * 0.04);
}

/**
 * Kiểm tra 1 mảnh có phải Tâm pháp mở slot cho dòng Ngự linh `kind` hay không (đúng công thức Vv của 0.3.5k).
 */
export function isFamiliarSlotUnlocker(item, kind) {
  if (!item || !kind || item.loai !== 'cong_phap') return false;
  const nl = item.ngu_linh;
  if (!nl?.loai) return false;
  const norm = nl.loai === 'linh_thu' ? 'thu' : nl.loai;
  if (norm !== kind) return false;
  // Tâm pháp không có chiêu hoặc có giam_gia (không phải đấu pháp thuần bắt thú)
  return !item.chieu || Boolean(nl.giam_gia);
}

const EVIL_TAGS = new Set(['ma', 'nghich', 'thi', 'quy', 'doc', 'hop_hoan', 'huyet']);
const FALLBACK_REALM_NAMES = ['Phàm Nhân', 'Luyện Khí', 'Trúc Cơ', 'Kết Đan', 'Nguyên Anh', 'Hóa Thần', 'Luyện Hư', 'Hợp Thể', 'Đại Thừa'];

export function getAllChipsForGoal(goal, tt = null) {
  const groups = tt ? getTagGroupsForGoal(tt, goal) : (TAG_GROUPS_BY_GOAL[goal] || TAG_GROUPS_BY_GOAL.can_bang);
  return groups.flatMap((g) => g.chips);
}

export function getChipLabel(tagId) {
  for (const list of [ELEM_CHIPS, HTT_ELEM_CHIPS, HTT_ARCHETYPE_CHIPS, WEAPON_SCHOOL_CHIPS, COMBAT_STYLE_CHIPS, DEFENSE_CHIPS, CULTIVATION_CHIPS, FAMILIAR_COMBAT_CHIPS, FAMILIAR_CHIPS]) {
    const hit = list.find((c) => c.id === tagId);
    if (hit) return hit.label;
  }
  return tagId;
}

export function countSplashUnlockers(tt, nv, { allowChinh = true, allowTa = true } = {}) {
  const owned = collectOwnedMeridianPieces(tt, nv, { allowChinh, allowTa });
  const counts = { thu: 0, khoi_loi: 0, trung: 0, thi: 0, hon: 0 };
  for (const entry of owned) {
    for (const kind of Object.keys(counts)) {
      if (isFamiliarSlotUnlocker(entry.item, kind)) counts[kind] += 1;
    }
  }
  return counts;
}

export function isEvilItem(tt, item) {
  if (!item) return false;
  try {
    const mod = tt?.core?.['character/evilSchool'];
    if (mod?.evilSchoolOf) return Boolean(mod.evilSchoolOf(item));
  } catch {}
  const tags = Array.isArray(item.tag) ? item.tag : [];
  if (tags.some((t) => EVIL_TAGS.has(t))) return true;
  const nl = item.ngu_linh?.loai;
  return nl === 'thi' || nl === 'hon';
}

export function getRealmName(tt, realmIdx) {
  const idx = Number(realmIdx) || 0;
  try {
    if (typeof window !== 'undefined' && typeof window.__tddtGetDynamicRealms === 'function') {
      const dyn = window.__tddtGetDynamicRealms(tt);
      const hit = dyn?.find?.((r) => r.index === idx);
      if (hit?.name) return hit.name;
    }
  } catch {}
  try {
    const rMod = tt?.core?.['kernel/realms'] || tt?.core?.['character/canh_gioi'];
    const def = rMod?.realmDef?.(idx) || rMod?.canhGioiDef?.(idx) || rMod?.canhGioi?.(idx);
    if (def?.ten) return def.ten;
  } catch {}
  try {
    const arr = tt?.content?.canhGioi;
    if (Array.isArray(arr) && arr[idx]?.ten) return arr[idx].ten;
  } catch {}
  return FALLBACK_REALM_NAMES[idx] || `Cảnh ${idx}`;
}

export function getMinRealmOptions(tt, nv) {
  const curRealm = Math.max(0, Number(nv?.canhGioi) || 0);
  const out = [{ value: -1, label: 'Mọi bậc (chắp vá)' }];
  const start = curRealm >= 1 ? 1 : 0;
  for (let r = start; r <= curRealm; r++) {
    out.push({ value: r, label: `${getRealmName(tt, r)}+` });
  }
  return out;
}

function getSkillList(item) {
  if (!item?.chieu) return [];
  return Array.isArray(item.chieu) ? item.chieu : [item.chieu];
}

function getItemElements(item) {
  if (!item) return [];
  if (Array.isArray(item.he)) return item.he;
  if (typeof item.he === 'string') return [item.he];
  return [];
}

function getItemEffectKinds(item) {
  const kinds = new Set();
  for (const ch of getSkillList(item)) {
    for (const ef of ch?.effects || []) {
      if (ef?.kind) kinds.add(ef.kind);
    }
  }
  return kinds;
}

function getItemWeaponKinds(item) {
  const out = new Set();
  if (item?.vu_khi) out.add(item.vu_khi);
  if (item?.weapon) out.add(item.weapon);
  if (item?.bi_dong?.vu_khi_uy && typeof item.bi_dong.vu_khi_uy === 'object') {
    for (const k of Object.keys(item.bi_dong.vu_khi_uy)) out.add(k);
  }
  for (const ch of getSkillList(item)) {
    if (ch?.vu_khi) out.add(ch.vu_khi);
    if (ch?.weapon) out.add(ch.weapon);
  }
  return out;
}

function getFamiliarKind(item) {
  const loai = item?.ngu_linh?.loai;
  if (!loai) return '';
  if (loai === 'linh_thu') return 'thu';
  return loai;
}

/**
 * Kiểm tra chính xác 1 mảnh kinh mạch có khớp thẻ ưu tiên `tagId` hay không.
 */
export function itemMatchesTag(tt, item, tagId) {
  if (!item || !tagId) return false;
  const colon = tagId.indexOf(':');
  if (colon < 0) return false;
  const ns = tagId.slice(0, colon);
  const val = tagId.slice(colon + 1);
  const tags = Array.isArray(item.tag) ? item.tag : [];
  const bd = item.bi_dong || {};
  const cs = bd.chi_so || {};
  const chs = getSkillList(item);
  const effs = getItemEffectKinds(item);
  const weapons = getItemWeaponKinds(item);
  const famKind = getFamiliarKind(item);

  if (ns === 'he') {
    const hes = getItemElements(item);
    if (hes.includes(val)) return true;
    return chs.some((c) => (Array.isArray(c?.he) ? c.he.includes(val) : c?.he === val));
  }

  if (ns === 'wk') {
    if (weapons.has(val)) return true;
    if (val === 'kiem' && tags.includes('kiem')) return true;
    if (val === 'am_khi' && tags.includes('am_sat')) return true;
    return false;
  }

  if (ns === 'phai') {
    if (val === 'ma') return tags.includes('ma') || tags.includes('huyet') || tags.includes('nghich');
    if (val === 'thi') return tags.includes('thi') || famKind === 'thi';
    if (val === 'quy') return tags.includes('quy') || famKind === 'hon';
    return tags.includes(val);
  }

  if (ns === 'sty') {
    if (val === 'burst') return chs.some((c) => (!c.dang || c.dang === 'cong') && (Number(c.uy) || 0) >= 1.15) || Number(bd.phap_luc) > 0 || effs.has('charge') || effs.has('empower');
    if (val === 'dot') return effs.has('poison') || effs.has('burn') || effs.has('bleed') || effs.has('detonate') || effs.has('decay');
    if (val === 'control') return chs.some((c) => c.dang === 'khong_che') || effs.has('chill') || effs.has('slow');
    if (val === 'sunder') return effs.has('sunder') || effs.has('shieldBreak') || effs.has('mark');
    if (val === 'combo_set') {
      try {
        if (tt?.core?.['character/itemSet']?.setIdOf?.(item.id)) return true;
      } catch {}
      return Boolean(item.bo || effs.size > 0);
    }
    if (val === 'ngu_linh') return Boolean(famKind || tags.includes('ngu_linh') || tags.includes('ngu_thu'));
    return false;
  }

  if (ns === 'def') {
    if (val === 'hp') return Number(bd.khi_huyet) > 0 || Number(cs.can_cot) > 0;
    if (val === 'guard') return Number(bd.ho_the) > 0;
    if (val === 'shield') return chs.some((c) => c.dang === 'thu');
    if (val === 'heal') return chs.some((c) => c.dang === 'hoi_phuc') || effs.has('regen') || effs.has('steal') || effs.has('cleanse');
    if (val === 'reflect') return effs.has('reflect') || effs.has('endure') || effs.has('afterimage');
    if (val === 'demon') return Number(bd.khang_tam_ma) > 0 || Number(cs.dao_tam) > 0;
    if (val === 'stealth') return Number(bd.an_tuc) > 0 || tags.includes('liem_tuc');
    return false;
  }

  if (ns === 'cult') {
    if (val === 'speed') return Number(bd.toc_do) > 0;
    if (val === 'break') return Number(bd.dot_pha) > 0 || Number(bd.khang_tam_ma) > 0;
    if (val === 'demon') return Number(bd.khang_tam_ma) > 0;
    if (val === 'stealth') return Number(bd.an_tuc) > 0 || tags.includes('liem_tuc');
    if (val === 'mind') return Number(cs.ngo_tinh) > 0 || Number(cs.dao_tam) > 0;
    if (val === 'sense') return Number(cs.than_thuc) > 0;
    if (val === 'body') return Number(cs.can_cot) > 0 || Number(cs.khi_van) > 0;
    return false;
  }

  if (ns === 'nl') {
    if (famKind === val) return true;
    if (val === 'thi' && tags.includes('thi')) return true;
    if (val === 'hon' && tags.includes('quy')) return true;
    if (val === 'trung' && tags.includes('doc')) return true;
    return false;
  }

  if (ns === 'htt') {
    return classifyHttPiece(item) === val;
  }

  return false;
}

/**
 * Thu thập toàn bộ mảnh kinh mạch hợp lệ của nhân vật (trên lưới + trong túi),
 * tôn trọng ngưỡng cảnh giới nhân vật & bộ lọc Chính/Tà đạo.
 */
export function collectOwnedMeridianPieces(tt, nv, { allowChinh = true, allowTa = true } = {}) {
  const content = tt?.content;
  if (!nv || !content?.items) return [];

  const counts = new Map();
  for (const m of nv.kinhMach?.manh || []) {
    if (m?.item) counts.set(m.item, (counts.get(m.item) || 0) + 1);
  }
  const onGridCounts = new Map(counts);
  for (const [id, qty] of Object.entries(nv.tuiDo || {})) {
    const free = (Number(qty) || 0) - (onGridCounts.get(id) || 0);
    if (free > 0) counts.set(id, (counts.get(id) || 0) + free);
  }

  const out = [];
  const bothOff = !allowChinh && !allowTa;
  for (const [id, count] of counts.entries()) {
    const it = content.items.get(id);
    if (!it) continue;
    if (!isMeridianPiece(tt, it)) continue;
    // Dùng cổng cảnh giới động của game/mod; vẫn gọi lỗi đặt đồ riêng nếu mod mở rộng API.
    const kmMod = getMeridiansApi(tt);
    const reqRealm = pieceRealmOf(tt, it);
    if (Number.isFinite(reqRealm) && reqRealm > (Number(nv.canhGioi) || 0)) continue;
    if (typeof kmMod?.itemPlaceError === 'function') {
      try {
        if (kmMod.itemPlaceError(nv, it, id)) continue;
      } catch {}
    }
    const evil = isEvilItem(tt, it);
    if (!bothOff) {
      if (evil && !allowTa) continue;
      if (!evil && !allowChinh) continue;
    }
    out.push({ id, item: it, count, evil });
  }
  return out;
}

/**
 * Đếm số món người chơi đang sở hữu theo từng thẻ ưu tiên để hiện số lượng (n) ngay trên nút.
 */
export function countPoolByTags(tt, nv, { goal = 'cong', allowChinh = true, allowTa = true, minRealm = -1 } = {}) {
  const owned = collectOwnedMeridianPieces(tt, nv, { allowChinh, allowTa });
  const chips = getAllChipsForGoal(goal, tt);
  const counts = {};
  for (const ch of chips) counts[ch.id] = 0;

  for (const entry of owned) {
    if (minRealm >= 0 && itemRealmForOptimizer(tt, entry.item) < minRealm) continue;
    for (const ch of chips) {
      if (itemMatchesTag(tt, entry.item, ch.id)) counts[ch.id] += 1;
    }
  }
  return { counts, totalOwned: owned.length };
}

/**
 * Tính điểm độ khớp của 1 mảnh kinh mạch với cấu hình mục tiêu + đa thẻ + ngưỡng cảnh giới.
 * Dùng để xếp thứ tự ưu tiên khởi tạo và đánh giá mảnh khớp tiêu chí (giảm dần mượt nếu thiếu đồ).
 */
export function computeItemPriorityScore(tt, item, config = {}) {
  if (!item) return { score: 0, matchCount: 0, weightedMatch: 0, isSplashSlot: false, belowMinRealm: false };
  const goal = config.goal || 'can_bang';
  const tags = Array.isArray(config.tags) ? config.tags : [];
  const splashSlots = Array.isArray(config.splashSlots) ? config.splashSlots : [];
  const minRealm = Number.isFinite(config.minRealm) ? config.minRealm : -1;
  const realmPolicy = config.realmPolicy === 'strict' ? 'strict' : 'prefer';
  const itemRealm = itemRealmForOptimizer(tt, item);
  const grade = Number(item.pham_cap) || 1;
  const gradeW = gradeRankForOptimizer(tt, grade);
  const bd = item.bi_dong || {};
  const cs = bd.chi_so || {};
  const chs = getSkillList(item);
  const famKind = getFamiliarKind(item);

  let matchCount = 0;
  let weightedMatch = 0;
  for (let i = 0; i < tags.length; i++) {
    if (itemMatchesTag(tt, item, tags[i])) {
      matchCount += 1;
      weightedMatch += tagRankWeight(i);
    }
  }
  const isSplashSlot = splashSlots.some((k) => isFamiliarSlotUnlocker(item, k));

  let score = gradeW * 45 + (item.loai === 'cong_phap' ? 50 : 0);

  // Cộng điểm nhận diện nhóm công pháp/bảo thuật đặc quyền Hồng Trần Tiên (Cửu Bí, Thập Hung, Lục Tự, Tiên Đế, Thái Sơ Kiếm)
  const httCls = classifyHttPiece(item);
  if (httCls) score += httCls === 'cuu_bi' || httCls === 'tien_de' ? 160 : 120;

  // Ưu tiên cực mạnh theo thứ tự ưu tiên #1 -> #2 -> #3 đã bấm chọn!
  if (tags.length && weightedMatch > 0) {
    score += weightedMatch * 460;
    if (matchCount >= 2) score += 180;
  }

  // Nếu là mảnh Tâm pháp mở 1 slot Ngự linh đi kèm -> đẩy lên top để chắc chắn có cơ hội neo 1 mảnh gọn!
  if (isSplashSlot) {
    const cells = Array.isArray(item.hinh) ? item.hinh.join('').replace(/[^X#1]/gi, '').length || 3 : 3;
    score += 420 - cells * 22;
  }

  // Cảnh giới đồ là chính sách do người chơi chọn: mặc định chỉ ưu tiên mềm.
  // Không để phạt cảnh giới che lấp chỉ số/đặc tính của pháp khí nghịch thiên bậc thấp.
  if (minRealm >= 0 && itemRealm < minRealm) {
    if (realmPolicy === 'strict') score -= (minRealm - itemRealm) * 100000;
    else score -= Math.min(900, (minRealm - itemRealm) * 24);
  }

  // Trọng số nền theo mục tiêu chính
  if (goal === 'cong') {
    const maxUy = chs.reduce((mx, c) => (!c.dang || c.dang === 'cong' || c.dang === 'khong_che') ? Math.max(mx, Number(c.uy) || 0) : mx, 0);
    const spiritW = config.balanceSpirit === false ? 12 : 55;
    score += maxUy * 115 + (Number(bd.phap_luc) || 0) * 600 + (Number(item.linh_luc) || 0) * spiritW;
  } else if (goal === 'thu') {
    const hasDef = chs.some((c) => c.dang === 'thu' || c.dang === 'hoi_phuc');
    score += (Number(bd.khi_huyet) || 0) * 900 + (Number(bd.ho_the) || 0) * 1400 + (hasDef ? 150 : 0) + (Number(bd.khang_tam_ma) || 0) * 500;
  } else if (goal === 'tu_luyen') {
    score += (Number(bd.toc_do) || 0) * 850 + (Number(bd.dot_pha) || 0) * 1200 + (Number(bd.khang_tam_ma) || 0) * 500 + (Number(bd.an_tuc) || 0) * 2.5;
    score += ((Number(cs.ngo_tinh) || 0) + (Number(cs.dao_tam) || 0) + (Number(cs.than_thuc) || 0)) * 28;
    if (famKind) score += 90;
  } else {
    const maxUy = chs.reduce((mx, c) => Math.max(mx, Number(c.uy) || 0), 0);
    const spiritW = config.balanceSpirit === false ? 15 : 48;
    score += maxUy * 60 + (Number(bd.toc_do) || 0) * 320 + (Number(bd.khi_huyet) || 0) * 350 + (Number(bd.ho_the) || 0) * 500 + (Number(item.linh_luc) || 0) * spiritW;
  }

  return { score, matchCount, weightedMatch, isSplashSlot, belowMinRealm: minRealm >= 0 && itemRealm < minRealm, realmPolicy };
}
