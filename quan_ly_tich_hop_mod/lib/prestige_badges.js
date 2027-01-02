// Hệ thống 100 Huy Hiệu Lưu Quang chuẩn dữ liệu game 0.3.7d cho Main & NPC
// Hiển thị tối đa Top 2–3 huy hiệu cao nhất mỗi người (1 Huy hiệu Cảnh giới + tối đa 2 Danh hiệu đỉnh nhất),
// cache O(1) toàn bản đồ để mở bảng Nhân vật / thẻ NPC mượt 0ms!

const REALM_STYLES = [
  // Phàm Nhân: Thạch mặc cổ
  { key: 'r0', bg: 'linear-gradient(100deg, #21232b 0%, #2e313c 60%, #3a3e4c 100%)', border: 'rgba(182, 188, 204, 0.52)', text: '#e9ecf2', icon: '#c7cedb' },
  // Luyện Khí: Thanh ngọc trầm
  { key: 'r1', bg: 'linear-gradient(100deg, #102a27 0%, #16403a 58%, #1e5249 100%)', border: 'rgba(116, 198, 172, 0.58)', text: '#e7f7f2', icon: '#8ce0c5' },
  // Trúc Cơ: Thương lam trầm
  { key: 'r2', bg: 'linear-gradient(100deg, #13213c 0%, #1c335c 58%, #264473 100%)', border: 'rgba(134, 178, 232, 0.58)', text: '#ebf3fc', icon: '#9ec5f2' },
  // Kết Đan: Tử tinh huyền
  { key: 'r3', bg: 'linear-gradient(100deg, #28133e 0%, #3f1d61 58%, #54257a 100%)', border: 'rgba(196, 152, 240, 0.62)', text: '#f4ecfc', icon: '#d5b2fa' },
  // Nguyên Anh: Hổ phách sơn mài
  { key: 'r4', bg: 'linear-gradient(100deg, #3c1b0e 0%, #612e14 56%, #87471a 100%)', border: 'rgba(232, 180, 92, 0.72)', text: '#fdf4e3', icon: '#f4cb78' },
  // Hóa Thần: Chu sa hoàng kim cổ
  { key: 'r5', bg: 'linear-gradient(98deg, #4f1014 0%, #7d1f18 52%, #a8561e 100%)', border: 'rgba(240, 196, 102, 0.78)', text: '#fff6e5', icon: '#f8d682' },
  // Luyện Hư / Tàn Tiên: Chu sa lưu kim
  { key: 'r6', bg: 'linear-gradient(98deg, #4a0e18 0%, #7a1c22 50%, #ad5222 100%)', border: 'rgba(246, 206, 114, 0.82)', text: '#fff7e8', icon: '#fbe094' },
  // Hợp Thể / Chân Tiên: Tử hồng vương giả
  { key: 'r7', bg: 'linear-gradient(98deg, #3d0a24 0%, #611245 54%, #4f1666 100%)', border: 'rgba(242, 112, 156, 0.78)', text: '#fdf0f5', icon: '#fca5c3' },
  // Đại Thừa / Tiên Vương: Phỉ thúy tiên ngọc
  { key: 'r8', bg: 'linear-gradient(98deg, #0d2b2e 0%, #14494c 54%, #1e6664 100%)', border: 'rgba(128, 224, 206, 0.76)', text: '#ecfaf7', icon: '#99ede0' },
  // Tiên Đế / Chí Tôn: Đế kim vạn cổ
  { key: 'r9', bg: 'linear-gradient(98deg, #3b2208 0%, #6b410f 52%, #9a661b 100%)', border: 'rgba(247, 214, 122, 0.86)', text: '#fff9ea', icon: '#fde293' },
];

const MINOR_LABELS = ['Sơ Kỳ', 'Trung Kỳ', 'Hậu Kỳ', 'Đại Viên Mãn'];

export function getRealmStyle(realmIndex) {
  const idx = Math.max(0, Math.min(REALM_STYLES.length - 1, Math.floor(Number(realmIndex) || 0)));
  return REALM_STYLES[idx];
}

// =========================================================================
// CACHE XẾP HẠNG TOÀN BẢN ĐỒ O(1) — TRÁNH QUÉT LẠI 240+ NPC KHI MỞ NHÂN VẬT
// =========================================================================
let _worldCache = {
  key: '',
  npcRef: null,
  totalLiving: 1,
  rankById: null,
  playerRank: 1,
  topDemonId: null,
  topRighteousId: null,
  playerIsTopDemon: false,
  playerIsTopRighteous: false,
};

function getAlign(entity) {
  const raw = String(entity?.duongTu || entity?.phe || entity?.daoLo || entity?.alignment || '').toLowerCase();
  if (raw.includes('ma') || raw.includes('ta') || raw.includes('demon') || raw.includes('evil')) return 'ma';
  if (raw.includes('chinh') || raw.includes('righteous') || raw.includes('good')) return 'chinh';
  return 'trung';
}

function entityPowerScore(entity) {
  const cg = Math.max(0, Number(entity?.canhGioi) || 0);
  const tcg = Math.max(0, Math.min(3, Number(entity?.tieuCanhGioi) || 0));
  const tuVi = Math.max(0, Number(entity?.tuVi) || 0);
  return cg * 100 + tcg * 20 + Math.min(19, Math.log10(tuVi + 1) * 3);
}

function ensureWorldRanking(run) {
  if (!run) return _worldCache;
  const nv = run.nhanVat;
  const npcObj = run.npc || {};
  const npcKeys = Object.keys(npcObj);
  const pScore = Math.round(entityPowerScore(nv));
  const key = `${run.seed || ''}|${Math.floor(Number(run.nam) || 0)}|${npcKeys.length}|${pScore}|${getAlign(nv)}`;
  if (_worldCache.key === key && _worldCache.npcRef === npcObj && _worldCache.rankById) {
    return _worldCache;
  }

  const entries = [];
  if (nv) {
    entries.push({ id: '__PLAYER__', score: entityPowerScore(nv), align: getAlign(nv), cg: Number(nv.canhGioi) || 0 });
  }
  for (const id of npcKeys) {
    const n = npcObj[id];
    if (!n || n.chet || n.biGiet) continue;
    entries.push({ id, score: entityPowerScore(n), align: getAlign(n), cg: Number(n.canhGioi) || 0 });
  }
  entries.sort((a, b) => b.score - a.score);

  const rankById = new Map();
  let topDemonId = null;
  let topRighteousId = null;
  let playerRank = entries.length || 1;

  for (let i = 0; i < entries.length; i++) {
    const e = entries[i];
    const rank = i + 1;
    rankById.set(e.id, rank);
    if (e.id === '__PLAYER__') playerRank = rank;
    if (!topDemonId && e.align === 'ma' && e.cg >= 3) topDemonId = e.id;
    if (!topRighteousId && e.align === 'chinh' && e.cg >= 3) topRighteousId = e.id;
  }

  _worldCache = {
    key,
    npcRef: npcObj,
    totalLiving: Math.max(1, entries.length),
    rankById,
    playerRank,
    topDemonId,
    topRighteousId,
    playerIsTopDemon: topDemonId === '__PLAYER__',
    playerIsTopRighteous: topRighteousId === '__PLAYER__',
  };
  return _worldCache;
}

// =========================================================================
// 100 HUY HIỆU LOGIC CHUẨN DỮ LIỆU GAME 0.3.7d
// Mỗi mục: { id, group, priority, variant, label(ctx), reason(ctx), check(ctx) }
// group: tránh hiển thị 2 huy hiệu trùng nhóm (ví dụ chỉ lấy bậc nghề/phú hào/xếp hạng cao nhất)
// =========================================================================
export const BADGE_CATALOG = [
  // --- 1. ĐỘC TÔN & XẾP HẠNG TOÀN BẢN ĐỒ (12) ---
  {
    id: 'chinh_dao_minh_chu', group: 'supreme', priority: 1000, variant: 'celestial_gold',
    check: (c) => c.isChinhAllianceLeader,
    label: () => '✦ Chính Đạo Minh Chủ',
    reason: () => 'Minh chủ Liên minh Chính Đạo đương thời',
  },
  {
    id: 'ma_dao_minh_chu', group: 'supreme', priority: 1000, variant: 'demon_supreme',
    check: (c) => c.isMaAllianceLeader,
    label: () => '☾ Ma Đạo Chí Tôn',
    reason: () => 'Tôn chủ Liên minh Ma Đạo đương thời',
  },
  {
    id: 'de_nhat_ma_tu', group: 'supreme', priority: 985, variant: 'demon_supreme',
    check: (c) => c.cg >= 3 && c.isTopDemon,
    label: () => '☾ Đệ Nhất Ma Tu',
    reason: (c) => `Ma tu mạnh nhất toàn bản đồ (Hạng ${c.rankPos}/${c.rankTotal})`,
  },
  {
    id: 'de_nhat_chinh_dao', group: 'supreme', priority: 985, variant: 'righteous_supreme',
    check: (c) => c.cg >= 3 && c.isTopRighteous,
    label: () => '✦ Đệ Nhất Chính Đạo',
    reason: (c) => `Chính đạo cường giả đứng đầu bản đồ (Hạng ${c.rankPos}/${c.rankTotal})`,
  },
  {
    id: 'de_nhat_thien_ha', group: 'supreme', priority: 975, variant: 'imperial_gold',
    check: (c) => c.cg >= 2 && c.rankPos === 1,
    label: () => '❖ Thiên Hạ Đệ Nhất',
    reason: (c) => `Đứng hạng 1/${c.rankTotal} tu sĩ toàn bản đồ`,
  },
  {
    id: 'tien_gioi_chi_ton', group: 'realm_honor', priority: 960, variant: 'celestial_gold',
    check: (c) => c.cg >= 7,
    label: () => '✦ Tiên Giới Chí Tôn',
    reason: () => 'Siêu việt phàm trần, bước vào Tiên đạo cảnh giới',
  },
  {
    id: 'nhan_gian_chi_ton', group: 'realm_honor', priority: 940, variant: 'imperial_gold',
    check: (c) => c.cg >= 5 && c.cg < 7,
    label: () => '◈ Nhân Gian Chí Tôn',
    reason: () => 'Đạt cảnh giới Hóa Thần / Luyện Hư, đứng đỉnh nhân gian',
  },
  {
    id: 'thien_ha_cu_dau', group: 'world_rank', priority: 920, variant: 'crimson_rank',
    check: (c) => c.cg >= 1 && c.rankPos >= 1 && c.rankPos <= 3 && c.rankTotal >= 10,
    label: (c) => `✦ Hạng ${c.rankPos}/${c.rankTotal} · Thiên Hạ Cự Đầu`,
    reason: (c) => `Top 3 tu sĩ mạnh nhất trong ${c.rankTotal} người đang sống`,
  },
  {
    id: 'nhat_phuong_ba_chu', group: 'world_rank', priority: 905, variant: 'crimson_rank',
    check: (c) => c.cg >= 1 && c.rankPos >= 4 && c.rankPos <= 10 && c.rankTotal >= 15,
    label: (c) => `✦ Hạng ${c.rankPos}/${c.rankTotal} · Nhất Phương Bá Chủ`,
    reason: (c) => `Top 10 cường giả toàn bản đồ (${c.rankPos}/${c.rankTotal})`,
  },
  {
    id: 'danh_chan_nhat_phuong', group: 'world_rank', priority: 860, variant: 'jade_rank',
    check: (c) => c.cg >= 1 && c.rankPos >= 11 && c.rankPos <= 25 && c.rankTotal >= 30,
    label: (c) => `✦ Hạng ${c.rankPos}/${c.rankTotal} · Danh Chấn Nhất Phương`,
    reason: (c) => `Top 25 tu sĩ mạnh nhất toàn bản đồ`,
  },
  {
    id: 'thien_kieu_bang_thu', group: 'prodigy_rank', priority: 875, variant: 'starlight_violet',
    check: (c) => c.cg >= 2 && c.age > 0 && c.age <= 60 && c.rankPos <= 15,
    label: () => '✦ Thiên Kiêu Bảng Thủ',
    reason: (c) => `${c.age} tuổi đã lọt Top 15 toàn bản đồ`,
  },
  {
    id: 'an_the_cao_nhan', group: 'hermit', priority: 780, variant: 'ink_jade',
    check: (c) => c.cg >= 4 && !c.hasFaction,
    label: () => '✧ Ẩn Thế Cao Nhân',
    reason: () => 'Đạt Nguyên Anh trở lên nhưng tiêu dao không vào tông môn',
  },

  // --- 2. CẢNH GIỚI, TUỔI TRẺ TÀI CAO & THỌ NGUYÊN (12) ---
  {
    id: 'pha_canh_cuong_gia', group: 'realm_milestone', priority: 830, variant: 'starlight_violet',
    check: (c) => c.cg >= 6,
    label: () => '✦ Phá Cảnh Cường Giả',
    reason: () => 'Phá vỡ cực hạn Hóa Thần, đặt chân cảnh giới cao hơn',
  },
  {
    id: 'tam_bach_hoa_than', group: 'youth', priority: 855, variant: 'imperial_gold',
    check: (c) => c.cg >= 5 && c.age > 0 && c.age <= 300,
    label: () => '✦ Tam Bách Hóa Thần',
    reason: (c) => `Đạt Hóa Thần khi mới ${c.age} tuổi`,
  },
  {
    id: 'bach_tue_nguyen_anh', group: 'youth', priority: 815, variant: 'starlight_violet',
    check: (c) => c.cg >= 4 && c.age > 0 && c.age <= 120,
    label: () => '✦ Bách Tuế Nguyên Anh',
    reason: (c) => `Ngưng tụ Nguyên Anh trước 120 tuổi (${c.age} tuổi)`,
  },
  {
    id: 'thieu_nien_kim_dan', group: 'youth', priority: 765, variant: 'azure_frost',
    check: (c) => c.cg >= 3 && c.age > 0 && c.age <= 50,
    label: () => '✦ Thiếu Niên Kết Đan',
    reason: (c) => `Kết Đan khi mới ${c.age} tuổi`,
  },
  {
    id: 'nhi_thap_truc_co', group: 'youth', priority: 640, variant: 'jade_rank',
    check: (c) => c.cg >= 2 && c.age > 0 && c.age <= 25,
    label: () => '✦ Nhị Thập Trúc Cơ',
    reason: (c) => `Trúc Cơ thành công trước 25 tuổi (${c.age} tuổi)`,
  },
  {
    id: 'dai_vien_man_ky', group: 'perfection', priority: 690, variant: 'sect_gold',
    check: (c) => c.cg >= 3 && c.tcg === 3,
    label: () => '✦ Cảnh Giới Viên Mãn',
    reason: () => 'Tu vi đã chạm đỉnh Đại Viên Mãn của cảnh giới hiện tại',
  },
  {
    id: 'hoan_my_dao_co', group: 'enlightenment', priority: 745, variant: 'azure_frost',
    check: (c) => c.enlightenCount >= 3 || c.coreInsightTimes >= 2,
    label: () => '✦ Hoàn Mỹ Đạo Cơ',
    reason: () => 'Nhiều lần đốn ngộ, đạo cơ kiên cố hiếm có',
  },
  {
    id: 'van_co_ky_tai', group: 'talent', priority: 790, variant: 'starlight_violet',
    check: (c) => c.ngoTinh >= 85 || (c.isTianOrMutantRoot && c.cg >= 4),
    label: () => '✦ Vạn Cổ Kỳ Tài',
    reason: () => 'Ngộ tính siêu phàm hoặc Thiên/Biến dị linh căn đạt Nguyên Anh+',
  },
  {
    id: 'dai_dao_chi_gian', group: 'grit', priority: 775, variant: 'ink_jade',
    check: (c) => c.rootCount >= 4 && c.cg >= 3,
    label: () => '✦ Ngũ Căn Nghịch Mệnh',
    reason: () => 'Tư chất đa linh căn nhưng vẫn nghịch thiên tu tới Kết Đan+',
  },
  {
    id: 'hoa_thach_co_tu', group: 'longevity', priority: 840, variant: 'celestial_gold',
    check: (c) => c.age >= 2000,
    label: () => '✧ Cổ Tu Hoạt Hóa Thạch',
    reason: (c) => `Sống qua hơn hai ngàn năm (${c.age} tuổi)`,
  },
  {
    id: 'thien_nien_lao_to', group: 'longevity', priority: 770, variant: 'imperial_gold',
    check: (c) => c.age >= 1000 && c.age < 2000,
    label: () => '✧ Thiên Niên Lão Tổ',
    reason: (c) => `Thọ nguyên vượt nghìn năm (${c.age} tuổi)`,
  },
  {
    id: 'truong_sinh_cuu_thi', group: 'longevity', priority: 660, variant: 'ink_jade',
    check: (c) => c.age >= 500 && c.age < 1000,
    label: () => '✧ Trường Sinh Cửu Thị',
    reason: (c) => `Sống hơn năm trăm năm (${c.age} tuổi)`,
  },

  // --- 3. LINH CĂN, THỂ CHẤT & DỊ HỎA (14) ---
  {
    id: 'thien_hoa_luyen_tam', group: 'fire', priority: 895, variant: 'flame_ruby',
    check: (c) => c.hasStrangeFire && (c.fireRefined || c.fireTier >= 3),
    label: () => '✴ Thiên Hỏa Phần Thiên',
    reason: () => 'Đã luyện hóa Dị Hỏa cấp cao đến cảnh giới thuần thục',
  },
  {
    id: 'di_hoa_chi_chu', group: 'fire', priority: 850, variant: 'flame_ruby',
    check: (c) => c.hasStrangeFire,
    label: () => '✴ Dị Hỏa Chi Chủ',
    reason: () => 'Sở hữu Dị Hỏa thiên địa hiếm gặp',
  },
  {
    id: 'bien_di_linh_can', group: 'root', priority: 755, variant: 'starlight_violet',
    check: (c) => c.rootGrade === 'bien_di',
    label: () => '✧ Biến Dị Linh Căn',
    reason: () => 'Sở hữu Biến Dị Linh Căn cực hiếm',
  },
  {
    id: 'thien_linh_can', group: 'root', priority: 740, variant: 'azure_frost',
    check: (c) => c.rootGrade === 'thien',
    label: () => '✦ Thiên Linh Căn',
    reason: () => 'Thiên Linh Căn đơn hệ tinh thuần, trăm năm khó gặp',
  },
  {
    id: 'loi_linh_chi_the', group: 'element', priority: 720, variant: 'starlight_violet',
    check: (c) => c.elements.includes('loi'),
    label: () => '✧ Lôi Linh Chi Thể',
    reason: () => 'Mang thuộc tính Lôi linh căn hiếm có',
  },
  {
    id: 'bang_linh_chi_the', group: 'element', priority: 715, variant: 'azure_frost',
    check: (c) => c.elements.includes('bang'),
    label: () => '✵ Băng Phách Linh Thể',
    reason: () => 'Mang thuộc tính Băng linh căn hiếm có',
  },
  {
    id: 'phong_linh_chi_the', group: 'element', priority: 710, variant: 'craft_teal',
    check: (c) => c.elements.includes('phong'),
    label: () => '❖ Thanh Phong Linh Thể',
    reason: () => 'Mang thuộc tính Phong linh căn hiếm có',
  },
  {
    id: 'ngu_hanh_vien_man', group: 'element', priority: 760, variant: 'celestial_gold',
    check: (c) => c.rootCount >= 5 && c.cg >= 4,
    label: () => '☯ Ngũ Hành Quy Nhất',
    reason: () => 'Đủ cả Ngũ Hành linh căn và tu tới Nguyên Anh+',
  },
  {
    id: 'kim_linh_kiem_the', group: 'element', priority: 540, variant: 'sect_gold',
    check: (c) => c.elements.length === 1 && c.elements[0] === 'kim',
    label: () => '✴ Canh Kim Chi Thể',
    reason: () => 'Đơn hệ Kim linh căn sắc bén',
  },
  {
    id: 'moc_linh_truong_sinh', group: 'element', priority: 540, variant: 'jade_rank',
    check: (c) => c.elements.length === 1 && c.elements[0] === 'moc',
    label: () => '❖ Ất Mộc Sinh Cơ',
    reason: () => 'Đơn hệ Mộc linh căn dồi dào sinh cơ',
  },
  {
    id: 'thuy_linh_huyen_am', group: 'element', priority: 540, variant: 'azure_frost',
    check: (c) => c.elements.length === 1 && c.elements[0] === 'thuy',
    label: () => '◈ Huyền Thủy Linh Thể',
    reason: () => 'Đơn hệ Thủy linh căn linh hoạt',
  },
  {
    id: 'hoa_linh_viem_the', group: 'element', priority: 540, variant: 'flame_ruby',
    check: (c) => c.elements.length === 1 && c.elements[0] === 'hoa',
    label: () => '✴ Ly Hỏa Linh Thể',
    reason: () => 'Đơn hệ Hỏa linh căn cuồng liệt',
  },
  {
    id: 'tho_linh_hau_tai', group: 'element', priority: 540, variant: 'bronze_flame',
    check: (c) => c.elements.length === 1 && c.elements[0] === 'tho',
    label: () => '◈ Hậu Thổ Linh Thể',
    reason: () => 'Đơn hệ Thổ linh căn vững chãi',
  },
  {
    id: 'tien_thien_dao_the', group: 'constitution', priority: 730, variant: 'celestial_gold',
    check: (c) => Boolean(c.constitution && c.constitution !== 'pham_the' && c.constitution !== 'thuong'),
    label: (c) => `✦ ${c.constitutionName || 'Tiên Thiên Đạo Thể'}`,
    reason: (c) => `Sở hữu thể chất đặc biệt: ${c.constitutionName || c.constitution}`,
  },

  // --- 4. TÔNG MÔN, GIA TỘC & QUYỀN THẾ (12) ---
  {
    id: 'thai_thuong_lao_to', group: 'authority', priority: 935, variant: 'celestial_gold',
    check: (c) => c.isAncestor,
    label: () => '✦ Thái Thượng Lão Tổ',
    reason: () => 'Lão tổ tọa trấn thế lực tông môn / gia tộc',
  },
  {
    id: 'nhat_tong_chi_chu', group: 'authority', priority: 915, variant: 'sect_gold',
    check: (c) => c.isSectLeader,
    label: () => '✦ Nhất Tông Chi Chủ',
    reason: () => 'Đương nhiệm Chưởng Môn / Tông Chủ',
  },
  {
    id: 'nhat_toc_chi_chu', group: 'authority', priority: 900, variant: 'sect_gold',
    check: (c) => c.isClanLeader,
    label: () => '✦ Nhất Tộc Chi Chủ',
    reason: () => 'Đương nhiệm Gia Chủ thế gia tu tiên',
  },
  {
    id: 'bo_lac_dai_tu_truong', group: 'authority', priority: 890, variant: 'bronze_flame',
    check: (c) => c.isTribeLeader,
    label: () => '✦ Đại Tù Trưởng',
    reason: () => 'Thủ lĩnh tối cao của bộ tộc',
  },
  {
    id: 'de_nhat_quoc_su', group: 'preceptor', priority: 870, variant: 'imperial_gold',
    check: (c) => c.isPreceptor,
    label: () => '✦ Hộ Quốc Thiên Sư',
    reason: () => 'Được triều đình / thế lực tôn làm Quốc Sư',
  },
  {
    id: 'dai_truong_lao', group: 'authority', priority: 785, variant: 'jade_rank',
    check: (c) => c.isElder,
    label: () => '✦ Tông Môn Trưởng Lão',
    reason: () => 'Giữ chức vị Trưởng Lão trong tông môn',
  },
  {
    id: 'chan_truyen_de_tu', group: 'authority', priority: 630, variant: 'azure_frost',
    check: (c) => c.isCoreDisciple,
    label: () => '✦ Chân Truyền Đệ Tử',
    reason: () => 'Đệ tử chân truyền được tông môn trọng dụng',
  },
  {
    id: 'khai_son_to_su', group: 'founder', priority: 880, variant: 'imperial_gold',
    check: (c) => c.adminPrestige >= 500,
    label: () => '✦ Uy Chấn Sơn Môn',
    reason: () => 'Điều hành thế lực đạt uy vọng cực thịnh',
  },
  {
    id: 'de_nhat_cong_than', group: 'merit', priority: 650, variant: 'sect_gold',
    check: (c) => c.congHien >= 5000,
    label: () => '✦ Tông Môn Công Thần',
    reason: (c) => `Cống hiến tông môn đạt ${c.congHien.toLocaleString('vi-VN')}`,
  },
  {
    id: 'khach_khanh_chi_ton', group: 'fame', priority: 725, variant: 'jade_rank',
    check: (c) => c.highFameFactions >= 3,
    label: () => '✦ Danh Vọng Tứ Phương',
    reason: (c) => `Được kính trọng tại ${c.highFameFactions} đại thế lực`,
  },
  {
    id: 'diet_mon_ma_dau', group: 'infamy', priority: 910, variant: 'demon_supreme',
    check: (c) => c.razedCount >= 2,
    label: () => '☾ Diệt Môn Ma Đầu',
    reason: (c) => `Từng san phẳng ${c.razedCount} tông môn`,
  },
  {
    id: 'thien_ha_cong_dich', group: 'infamy', priority: 835, variant: 'blood_crimson',
    check: (c) => c.razedCount >= 1 || c.isBlocTraitor,
    label: () => '☾ Thiên Hạ Công Địch',
    reason: () => 'Từng phản đạo hoặc công phá sơn môn thế lực lớn',
  },

  // --- 5. CHIẾN TÍCH, SÁT PHẠT & ĐẠO LỘ (12) ---
  {
    id: 'bach_chien_bach_thang', group: 'combat', priority: 910, variant: 'crimson_rank',
    check: (c) => c.wins >= 100 && c.losses === 0,
    label: () => '✴ Bách Chiến Bách Thắng',
    reason: (c) => `Toàn thắng ${c.wins} trận chưa từng nếm mùi thất bại`,
  },
  {
    id: 'bat_bai_chien_than', group: 'combat', priority: 845, variant: 'crimson_rank',
    check: (c) => c.wins >= 30 && c.losses === 0,
    label: () => '✴ Bất Bại Chiến Thần',
    reason: (c) => `Thắng liên tiếp ${c.wins} trận không bại`,
  },
  {
    id: 'co_doc_cau_bai', group: 'combat', priority: 805, variant: 'blood_crimson',
    check: (c) => c.wins >= 80 && c.cg >= 4,
    label: () => '✴ Độc Cô Cầu Bại',
    reason: (c) => `Kinh qua ${c.wins} trận thắng ở cảnh giới cao`,
  },
  {
    id: 'sa_truong_cu_dau', group: 'combat', priority: 700, variant: 'bronze_flame',
    check: (c) => c.wins >= 40,
    label: () => '✴ Sa Trường Chiến Tướng',
    reason: (c) => `Tích lũy ${c.wins} chiến thắng thực chiến`,
  },
  {
    id: 'dai_chien_cong_huan', group: 'war', priority: 885, variant: 'imperial_gold',
    check: (c) => c.grandWarHero,
    label: () => '✦ Chính Ma Đại Chiến Công Thần',
    reason: () => 'Lập đại công trong trận chiến Chính - Ma toàn giới',
  },
  {
    id: 'tru_ma_ve_dao', group: 'alignment_feat', priority: 795, variant: 'righteous_supreme',
    check: (c) => c.align === 'chinh' && (c.truMaTier >= 2 || (c.cg >= 4 && c.wins >= 20)),
    label: () => '✦ Trừ Ma Vệ Đạo',
    reason: () => 'Chính đạo cường giả tiếng tăm lừng lẫy',
  },
  {
    id: 'huyet_hai_ma_ton', group: 'alignment_feat', priority: 825, variant: 'blood_crimson',
    check: (c) => c.align === 'ma' && (c.wins >= 35 || c.cg >= 4),
    label: () => '☾ Huyết Hải Ma Tôn',
    reason: () => 'Ma đạo cự phách khiến chính đạo khiếp sợ',
  },
  {
    id: 'tu_nhan_thien_kiep', group: 'tribulation', priority: 865, variant: 'starlight_violet',
    check: (c) => c.heavenChosenBouts >= 2 || c.cg >= 5,
    label: () => '✧ Nghịch Thiên Độ Kiếp',
    reason: () => 'Vượt qua thiên kiếp hoặc thử thách Thiên Mệnh',
  },
  {
    id: 'thien_menh_chi_tu', group: 'destiny', priority: 820, variant: 'celestial_gold',
    check: (c) => c.hasChallenge || c.isHeavenChosen,
    label: () => '✦ Thiên Mệnh Chi Tử',
    reason: () => 'Mang khí vận Thiên Mệnh hoặc chinh phục chế độ thử thách',
  },
  {
    id: 'kiem_dao_tong_su', group: 'combat_style', priority: 675, variant: 'azure_frost',
    check: (c) => c.atkStat >= 600,
    label: () => '✴ Nhất Kiếm Phá Vạn Pháp',
    reason: (c) => `Công kích đạt ngưỡng ${Math.floor(c.atkStat)}`,
  },
  {
    id: 'the_tu_kim_than', group: 'combat_style', priority: 670, variant: 'sect_gold',
    check: (c) => c.hpStat >= 5000 || c.defStat >= 400,
    label: () => '❖ Kim Thân Bất Hoại',
    reason: () => 'Khí huyết và phòng ngự đạt cảnh giới kiên cố tuyệt luân',
  },
  {
    id: 'do_sat_yeu_vuong', group: 'hunt', priority: 695, variant: 'bronze_flame',
    check: (c) => c.beastKills >= 25,
    label: () => '❂ Đồ Sát Yêu Vương',
    reason: (c) => `Chém giết ${c.beastKills} yêu thú / hung thú`,
  },

  // --- 6. BÁCH NGHỆ TU TIÊN: ĐAN, KHÍ, TRẬN, PHÙ, NGỰ LINH (14) ---
  {
    id: 'van_nghe_thong_tai', group: 'craft_all', priority: 912, variant: 'celestial_gold',
    check: (c) => c.craftsAt3Plus >= 3,
    label: () => '✦ Bách Nghệ Thông Thần',
    reason: (c) => `${c.craftsAt3Plus} nghề tu tiên cùng đạt bậc Đại Sư trở lên`,
  },
  {
    id: 'dan_thanh', group: 'craft', priority: 890, variant: 'imperial_gold',
    check: (c) => c.craftDan >= 5,
    label: () => '✦ Đan Thánh Đương Thế',
    reason: () => 'Luyện Đan đạt cực cảnh Bậc 5',
  },
  {
    id: 'dan_dao_tong_su', group: 'craft', priority: 810, variant: 'craft_teal',
    check: (c) => c.craftDan === 4,
    label: () => '✦ Đan Đạo Tông Sư',
    reason: () => 'Luyện Đan đạt Bậc 4 (Tông Sư)',
  },
  {
    id: 'dan_dao_dai_su', group: 'craft', priority: 660, variant: 'craft_teal',
    check: (c) => c.craftDan === 3,
    label: () => '✦ Luyện Đan Đại Sư',
    reason: () => 'Luyện Đan đạt Bậc 3 (Đại Sư)',
  },
  {
    id: 'khi_thanh', group: 'craft', priority: 890, variant: 'imperial_gold',
    check: (c) => c.craftKhi >= 5,
    label: () => '✦ Khí Thánh Đúc Đạo',
    reason: () => 'Luyện Khí đạt cực cảnh Bậc 5',
  },
  {
    id: 'khi_dao_tong_su', group: 'craft', priority: 810, variant: 'craft_teal',
    check: (c) => c.craftKhi === 4,
    label: () => '✦ Khí Đạo Tông Sư',
    reason: () => 'Luyện Khí đạt Bậc 4 (Tông Sư)',
  },
  {
    id: 'khi_dao_dai_su', group: 'craft', priority: 660, variant: 'craft_teal',
    check: (c) => c.craftKhi === 3,
    label: () => '✦ Luyện Khí Đại Sư',
    reason: () => 'Luyện Khí đạt Bậc 3 (Đại Sư)',
  },
  {
    id: 'tran_thanh', group: 'craft', priority: 890, variant: 'imperial_gold',
    check: (c) => c.craftTran >= 5,
    label: () => '✦ Trận Thánh Thông Thiên',
    reason: () => 'Trận Pháp đạt cực cảnh Bậc 5',
  },
  {
    id: 'tran_dao_tong_su', group: 'craft', priority: 810, variant: 'craft_teal',
    check: (c) => c.craftTran === 4,
    label: () => '✦ Trận Đạo Tông Sư',
    reason: () => 'Trận Pháp đạt Bậc 4 (Tông Sư)',
  },
  {
    id: 'tran_dao_dai_su', group: 'craft', priority: 660, variant: 'craft_teal',
    check: (c) => c.craftTran === 3,
    label: () => '✦ Trận Pháp Đại Sư',
    reason: () => 'Trận Pháp đạt Bậc 3 (Đại Sư)',
  },
  {
    id: 'phu_thanh', group: 'craft', priority: 890, variant: 'imperial_gold',
    check: (c) => c.craftPhu >= 5,
    label: () => '✦ Phù Thánh Định Càn Khôn',
    reason: () => 'Chế Phù đạt cực cảnh Bậc 5',
  },
  {
    id: 'phu_dao_tong_su', group: 'craft', priority: 810, variant: 'craft_teal',
    check: (c) => c.craftPhu === 4,
    label: () => '✦ Phù Đạo Tông Sư',
    reason: () => 'Chế Phù đạt Bậc 4 (Tông Sư)',
  },
  {
    id: 'phu_dao_dai_su', group: 'craft', priority: 660, variant: 'craft_teal',
    check: (c) => c.craftPhu === 3,
    label: () => '✦ Chế Phù Đại Sư',
    reason: () => 'Chế Phù đạt Bậc 3 (Đại Sư)',
  },
  {
    id: 'ngu_linh_chi_chu', group: 'familiar', priority: 750, variant: 'jade_rank',
    check: (c) => c.familiarCount >= 3 || c.maxFamiliarRealm >= 4,
    label: () => '✧ Vạn Thú Ngự Linh Sư',
    reason: (c) => `Sở hữu ${c.familiarCount} linh thú đồng hành`,
  },

  // --- 7. PHÚ HÀO, THƯƠNG HỘI & BẢO VẬT (8) ---
  {
    id: 'phu_dich_thien_ha', group: 'wealth', priority: 880, variant: 'imperial_gold',
    check: (c) => c.wealth >= 1000000,
    label: () => '◈ Phú Địch Thiên Hạ',
    reason: (c) => `Sở hữu ${c.wealth.toLocaleString('vi-VN')} linh thạch`,
  },
  {
    id: 'van_bao_cu_phu', group: 'wealth', priority: 800, variant: 'imperial_gold',
    check: (c) => c.wealth >= 200000 && c.wealth < 1000000,
    label: () => '◈ Vạn Bảo Cự Phú',
    reason: (c) => `Sở hữu ${c.wealth.toLocaleString('vi-VN')} linh thạch`,
  },
  {
    id: 'kim_son_ngan_hai', group: 'wealth', priority: 645, variant: 'sect_gold',
    check: (c) => c.wealth >= 50000 && c.wealth < 200000,
    label: () => '◈ Kim Sơn Ngân Hải',
    reason: (c) => `Sở hữu ${c.wealth.toLocaleString('vi-VN')} linh thạch`,
  },
  {
    id: 'than_bao_man_than', group: 'gear', priority: 815, variant: 'starlight_violet',
    check: (c) => c.mythicItemCount >= 5,
    label: () => '✦ Thần Bảo Mãn Thân',
    reason: (c) => `Sở hữu ${c.mythicItemCount} vật phẩm Thần/Nghịch Thiên phẩm`,
  },
  {
    id: 'tu_bao_bon_chu', group: 'collector', priority: 655, variant: 'sect_gold',
    check: (c) => c.bagDistinctCount >= 70,
    label: () => '✦ Tụ Bảo Bồn Chủ',
    reason: (c) => `Tích trữ ${c.bagDistinctCount} loại bảo vật khác nhau`,
  },
  {
    id: 'kinh_mach_dai_thanh', group: 'meridian', priority: 735, variant: 'azure_frost',
    check: (c) => c.meridianCount >= 16,
    label: () => '✦ Kinh Mạch Đại Thành',
    reason: (c) => `Khảm ${c.meridianCount} mảnh công pháp trong kinh mạch`,
  },
  {
    id: 'don_phuong_bac_si', group: 'recipes', priority: 625, variant: 'craft_teal',
    check: (c) => c.recipeCount >= 20,
    label: () => '❖ Đan Phương Bác Sĩ',
    reason: (c) => `Tinh thông ${c.recipeCount} đan phương / bản vẽ`,
  },
  {
    id: 'truyen_thua_co_bao', group: 'relics', priority: 760, variant: 'imperial_gold',
    check: (c) => c.relicCount >= 3,
    label: () => '✦ Cổ Bảo Truyền Thừa',
    reason: (c) => `Sưu tầm ${c.relicCount} di vật Tiên Lộ`,
  },

  // --- 8. NHÂN MẠCH, TÌNH DUYÊN & HỒNG TRẦN (8) ---
  {
    id: 'dao_lu_thanh_quan', group: 'romance', priority: 740, variant: 'rose_silk',
    check: (c) => c.spouseCount >= 3,
    label: () => '✿ Đào Hoa Mãn Thiên Hạ',
    reason: (c) => `Kết duyên cùng ${c.spouseCount} vị đạo lữ`,
  },
  {
    id: 'song_tu_tien_lu', group: 'romance', priority: 615, variant: 'rose_silk',
    check: (c) => c.spouseCount >= 1 && c.spouseCount < 3,
    label: () => '✿ Song Tu Tiên Lữ',
    reason: () => 'Đã kết đạo lữ đồng hành trên con đường tu tiên',
  },
  {
    id: 'dao_thong_van_dai', group: 'lineage', priority: 710, variant: 'sect_gold',
    check: (c) => c.discipleOrChildCount >= 3,
    label: () => '✦ Đạo Thống Vạn Đại',
    reason: (c) => `Có ${c.discipleOrChildCount} đệ tử / hậu duệ kế thừa`,
  },
  {
    id: 'thien_ha_tri_ky', group: 'social', priority: 685, variant: 'rose_silk',
    check: (c) => c.closeFriendCount >= 5,
    label: () => '✦ Tri Kỷ Mãn Đường',
    reason: (c) => `Kết giao ${c.closeFriendCount} tri kỷ thâm tình`,
  },
  {
    id: 'giao_du_quang_khoat', group: 'social', priority: 600, variant: 'jade_rank',
    check: (c) => c.knownNpcCount >= 25,
    label: () => '✦ Giao Du Tứ Hải',
    reason: (c) => `Quen biết ${c.knownNpcCount} đạo hữu khắp thiên hạ`,
  },
  {
    id: 'cuu_dich_tu_phuong', group: 'enemies', priority: 715, variant: 'blood_crimson',
    check: (c) => c.enemyNpcCount >= 5,
    label: () => '✴ Cừu Địch Tứ Phương',
    reason: (c) => `Kết oán với ${c.enemyNpcCount} tu sĩ trên giang hồ`,
  },
  {
    id: 'pham_tran_luyen_tam', group: 'mortal', priority: 680, variant: 'ink_jade',
    check: (c) => c.mortalRealmsDone >= 2,
    label: () => '✧ Phàm Trần Luyện Tâm',
    reason: () => 'Từng nhập thế trải nghiệm phàm trần nhiều cảnh giới',
  },
  {
    id: 'hong_tran_khach', group: 'travel', priority: 620, variant: 'azure_frost',
    check: (c) => c.placesVisited >= 30,
    label: () => '✧ Hồng Trần Lãng Khách',
    reason: (c) => `Đặt chân tới ${c.placesVisited} địa danh khắp đại lục`,
  },

  // --- 9. LUÂN HỒI, KIẾP SỐ & THÀNH TỰU (8) ---
  {
    id: 'phi_thang_chi_to', group: 'ascend', priority: 950, variant: 'celestial_gold',
    check: (c) => c.ascendedCount >= 1,
    label: () => '✦ Phi Thăng Chi Tổ',
    reason: (c) => `Từng có ${c.ascendedCount} kiếp phi thăng thành công`,
  },
  {
    id: 'van_kiep_luan_hoi', group: 'reincarnation', priority: 840, variant: 'starlight_violet',
    check: (c) => c.kiep >= 10,
    label: () => '∞ Vạn Kiếp Luân Hồi',
    reason: (c) => `Trải qua ${c.kiep} kiếp luân hồi chuyển thế`,
  },
  {
    id: 'ngu_the_tuc_tue', group: 'reincarnation', priority: 730, variant: 'starlight_violet',
    check: (c) => c.kiep >= 5 && c.kiep < 10,
    label: () => '∞ Ngũ Thế Túc Tuệ',
    reason: (c) => `Trải qua ${c.kiep} kiếp tu hành`,
  },
  {
    id: 'tam_sinh_tam_the', group: 'reincarnation', priority: 610, variant: 'azure_frost',
    check: (c) => c.kiep >= 3 && c.kiep < 5,
    label: () => '∞ Tam Sinh Tam Thế',
    reason: (c) => `Bước sang kiếp thứ ${c.kiep}`,
  },
  {
    id: 'van_co_thanh_tuu', group: 'achievement', priority: 790, variant: 'imperial_gold',
    check: (c) => c.achievementCount >= 20,
    label: () => '✦ Vạn Cổ Công Thành',
    reason: (c) => `Mở khóa ${c.achievementCount} thành tựu Tiên Lộ`,
  },
  {
    id: 'tuyet_canh_sinh_ton', group: 'difficulty', priority: 830, variant: 'blood_crimson',
    check: (c) => c.difficulty === 'hardcore' || c.difficulty === 'oneLife',
    label: () => '☾ Tuyệt Cảnh Cầu Sinh',
    reason: () => 'Tu hành trong chế độ Tuyệt Cảnh / Nhất Sinh',
  },
  {
    id: 'dong_phu_luan_hoi_chu', group: 'cave', priority: 745, variant: 'starlight_violet',
    check: (c) => c.hasPortableCave,
    label: () => '✦ Luân Hồi Động Chủ',
    reason: () => 'Khai mở Động Phủ Luân Hồi tùy thân',
  },
  {
    id: 'thien_dao_chung_nhan', group: 'native_title', priority: 765, variant: 'imperial_gold',
    check: (c) => c.nativeTitleCount >= 3,
    label: () => '✦ Thiên Đạo Chứng Giám',
    reason: (c) => `Sở hữu ${c.nativeTitleCount} danh hiệu thiên hạ trong kiếp`,
  },
];

function extractCommonContext({ entity, isMain, run, meta, tt, npcId }) {
  const world = ensureWorldRanking(run);
  const cg = Math.max(0, Number(entity?.canhGioi) || 0);
  const tcg = Math.max(0, Math.min(3, Number(entity?.tieuCanhGioi) || 0));
  const align = getAlign(entity);
  const rankPos = isMain ? world.playerRank : (world.rankById?.get(npcId) || world.totalLiving);
  const rankTotal = world.totalLiving;

  const rootObj = isMain ? entity?.linhCan : (entity?.spiritRoot || entity?.linhCan);
  const rootGrade = String(rootObj?.pham || '').toLowerCase();
  const elements = Array.isArray(rootObj?.he) ? rootObj.he.map((x) => String(x).toLowerCase()) : [];
  const rootCount = elements.length;
  const constitution = String(isMain ? (entity?.theChat || '') : (entity?.constitution || entity?.theChat || ''));
  let constitutionName = '';
  if (constitution && tt?.content?.theChat?.get) {
    constitutionName = tt.content.theChat.get(constitution)?.ten || '';
  }

  const age = isMain
    ? Math.max(0, Math.floor(Number(entity?.tuoi) || 0))
    : Math.max(0, Math.floor((Number(run?.nam) || 0) - (Number(entity?.namSinh) || Number(run?.nam) || 0)));

  const nghe = entity?.nghe || {};
  const craftLv = (k) => Number(nghe?.[k]?.bac ?? nghe?.[k] ?? 0);
  const craftDan = craftLv('luyen_dan');
  const craftKhi = craftLv('luyen_bao');
  const craftTran = craftLv('tran_phap');
  const craftPhu = craftLv('che_phu');
  const craftsAt3Plus = [craftDan, craftKhi, craftTran, craftPhu].filter((x) => x >= 3).length;

  let isSectLeader = false;
  let isClanLeader = false;
  let isTribeLeader = false;
  let isAncestor = false;
  let isElder = false;
  let isCoreDisciple = false;
  let adminPrestige = 0;

  if (isMain) {
    isSectLeader = Boolean(run?.flags?.tong_chu || entity?.chucVu === 'leader');
    isClanLeader = Boolean(run?.flags?.gia_chu);
    const admins = Object.values(run?.admin || {});
    for (const a of admins) {
      if (!a) continue;
      if (a.role === 'ancestor') isAncestor = true;
      if (a.role === 'head') {
        if (a.kind === 'sect') isSectLeader = true;
        if (a.kind === 'clan') isClanLeader = true;
        if (a.kind === 'tribe') isTribeLeader = true;
      }
      if (Number(a.prestige) > adminPrestige) adminPrestige = Number(a.prestige) || 0;
    }
    if (Array.isArray(run?.truongLao) && run.truongLao.length) isElder = true;
  } else {
    const seat = String(entity?.seat || entity?.chuc || entity?.chucVu || entity?.factionRank || '').toLowerCase();
    isSectLeader = seat === 'leader' || seat === 'tong_chu' || seat === 'chuong_mon';
    isClanLeader = seat === 'gia_chu';
    isTribeLeader = seat === 'tu_truong';
    isAncestor = seat === 'ancestor' || seat === 'lao_to';
    isElder = seat === 'elder' || seat === 'truong_lao';
    isCoreDisciple = seat === 'core' || seat === 'chan_truyen';
  }

  const alliances = run?.allianceLeaders || {};
  const isChinhAllianceLeader = isMain
    ? Boolean(alliances?.chinh?.npc === 'player' || alliances?.chinh?.npc === '__player__')
    : Boolean(npcId && alliances?.chinh?.npc === npcId);
  const isMaAllianceLeader = isMain
    ? Boolean(alliances?.ma?.npc === 'player' || alliances?.ma?.npc === '__player__')
    : Boolean(npcId && alliances?.ma?.npc === npcId);

  const chiSo = entity?.chiSo || {};
  const bagObj = entity?.tuiDo || {};
  const bagKeys = Object.keys(bagObj).filter((k) => (Number(bagObj[k]) || 0) > 0);
  let mythicItemCount = 0;
  if (isMain && tt?.content?.items?.get) {
    for (const id of bagKeys) {
      const it = tt.content.items.get(id);
      if (it && Number(it.pham_cap) >= 7) mythicItemCount++;
    }
    for (const id of Object.values(entity?.trangBi || {})) {
      const it = id ? tt.content.items.get(id) : null;
      if (it && Number(it.pham_cap) >= 7) mythicItemCount++;
    }
  }

  // Nhân mạch (tính nhanh cho Main)
  let spouseCount = 0;
  let discipleOrChildCount = 0;
  let closeFriendCount = 0;
  let knownNpcCount = 0;
  let enemyNpcCount = 0;
  if (isMain && run?.npc) {
    for (const n of Object.values(run.npc)) {
      if (!n) continue;
      const qh = String(n.quanHe || n.rel || '');
      const hc = Number(n.haoCam ?? n.affinity ?? 0);
      if (qh.includes('dao_lu') || n.daoLu) spouseCount++;
      if (qh.includes('de_tu') || qh.includes('con')) discipleOrChildCount++;
      if (hc >= 70) closeFriendCount++;
      if (hc >= 10 || n.daGap) knownNpcCount++;
      if (hc <= -40 || n.thuHan) enemyNpcCount++;
    }
  }

  const familiars = Array.isArray(entity?.familiars) ? entity.familiars : [];
  let maxFamiliarRealm = 0;
  for (const f of familiars) {
    const r = Number(f?.canhGioi) || 0;
    if (r > maxFamiliarRealm) maxFamiliarRealm = r;
  }

  const fameMap = run?.danhVong || {};
  const highFameFactions = isMain ? Object.values(fameMap).filter((v) => Number(v) >= 60).length : 0;

  return {
    isMain,
    cg,
    tcg,
    age,
    align,
    rankPos,
    rankTotal,
    isTopDemon: isMain ? world.playerIsTopDemon : world.topDemonId === npcId,
    isTopRighteous: isMain ? world.playerIsTopRighteous : world.topRighteousId === npcId,
    isChinhAllianceLeader,
    isMaAllianceLeader,
    hasFaction: Boolean(isMain ? (run?.flags?.mon_phai || isSectLeader || isClanLeader || isTribeLeader) : (entity?.theLuc || entity?.phai)),
    rootGrade,
    elements,
    rootCount,
    isTianOrMutantRoot: rootGrade === 'thien' || rootGrade === 'bien_di',
    constitution,
    constitutionName,
    hasStrangeFire: Boolean(entity?.fire?.id || entity?.trangBi?.di_hoa || entity?.diHoa),
    fireRefined: Boolean(entity?.fire?.refined),
    fireTier: Number(entity?.fire?.tier) || 0,
    ngoTinh: Number(chiSo.ngo_tinh ?? chiSo.ngoTinh ?? 0),
    atkStat: Number(chiSo.cong ?? chiSo.congKich ?? 0),
    defStat: Number(chiSo.thu ?? chiSo.phongThu ?? 0),
    hpStat: Number(chiSo.khi_huyet ?? chiSo.khiHuyet ?? 0),
    enlightenCount: Array.isArray(entity?.enlightenments) ? entity.enlightenments.length : 0,
    coreInsightTimes: Number(entity?.coreInsight?.times) || 0,
    isSectLeader,
    isClanLeader,
    isTribeLeader,
    isAncestor,
    isElder,
    isCoreDisciple,
    isPreceptor: Boolean(isMain && run?.preceptor?.faction),
    adminPrestige,
    congHien: Number(entity?.congHien) || 0,
    highFameFactions,
    razedCount: isMain && Array.isArray(run?.razedByPlayer) ? run.razedByPlayer.length : 0,
    isBlocTraitor: Boolean(isMain && run?.blocTraitor?.bloc),
    wins: isMain ? (Number(run?.bienNien?.thang) || 0) : (Number(entity?.thang) || 0),
    losses: isMain ? (Number(run?.bienNien?.bai) || 0) : (Number(entity?.bai) || 0),
    grandWarHero: Boolean(isMain && run?.grandWarReward?.won && Number(run?.grandWarReward?.rank || 99) <= 3),
    truMaTier: isMain ? (Number(run?.truMa?.tier) || 0) : 0,
    heavenChosenBouts: isMain ? (Number(run?.heavenChosen?.bouts) || 0) : 0,
    isHeavenChosen: Boolean(isMain && run?.heavenChosen?.ascended),
    hasChallenge: Boolean(isMain && (run?.challenge?.spiritRoot || run?.challenge?.constitution || run?.challenge?.noCarvings)),
    beastKills: isMain ? (Number(run?.playerCounters?.yeu_thu_giet || run?.playerCounters?.beast_slain || 0)) : 0,
    craftDan,
    craftKhi,
    craftTran,
    craftPhu,
    craftsAt3Plus,
    familiarCount: familiars.length,
    maxFamiliarRealm,
    wealth: Number(entity?.linhThach) || 0,
    mythicItemCount,
    bagDistinctCount: bagKeys.length,
    meridianCount: Array.isArray(entity?.kinhMach?.manh) ? entity.kinhMach.manh.length : 0,
    recipeCount: Array.isArray(entity?.donPhuong) ? entity.donPhuong.length : 0,
    relicCount: isMain && Array.isArray(meta?.tienLo?.relics) ? meta.tienLo.relics.length : 0,
    spouseCount,
    discipleOrChildCount,
    closeFriendCount,
    knownNpcCount,
    enemyNpcCount,
    mortalRealmsDone: isMain && Array.isArray(run?.mortalLifeDone?.realms) ? run.mortalLifeDone.realms.length : 0,
    placesVisited: isMain && Array.isArray(meta?.daGhe) ? meta.daGhe.length : 0,
    ascendedCount: isMain && Array.isArray(meta?.ascended) ? meta.ascended.length : 0,
    kiep: isMain ? ((Number(meta?.kiep) || 0) + 1) : 1,
    achievementCount: isMain && Array.isArray(meta?.tienLo?.thanhTuu) ? meta.tienLo.thanhTuu.length : 0,
    difficulty: isMain ? String(run?.difficulty || 'normal') : 'normal',
    hasPortableCave: Boolean(isMain && meta?.shiLuanHoiCave?.portableCave),
    nativeTitleCount: isMain && Array.isArray(run?.playerTitles) ? run.playerTitles.length : 0,
  };
}

function evaluateBadges(ctx, { maxTitles = 2 } = {}) {
  const unlocked = [];
  for (const def of BADGE_CATALOG) {
    try {
      if (def.check(ctx)) {
        unlocked.push({
          id: def.id,
          group: def.group,
          priority: def.priority,
          variant: def.variant,
          text: def.label(ctx),
          reason: def.reason(ctx),
        });
      }
    } catch {}
  }
  unlocked.sort((a, b) => b.priority - a.priority);

  // Chọn Top 2–3 huy hiệu cao nhất nhưng không trùng nhóm (tránh 2 huy hiệu cùng loại)
  const picked = [];
  const usedGroups = new Set();
  for (const b of unlocked) {
    if (usedGroups.has(b.group)) continue;
    usedGroups.add(b.group);
    picked.push(b);
    if (picked.length >= maxTitles) break;
  }
  return { topTitles: picked, allUnlocked: unlocked };
}

function buildRealmPill(tt, cg, tcg) {
  const rMod = tt?.core?.['kernel/realms'] || tt?.core?.['core/kernel/realms'];
  const realms = Array.isArray(rMod?.CANH_GIOI) ? rMod.CANH_GIOI : [];
  const realmName = realms[cg]?.ten || `Cảnh giới ${cg}`;
  const minorName = cg > 0 ? (MINOR_LABELS[tcg] || '') : '';
  const fullRealm = minorName && cg > 0 ? `${realmName} ${minorName}` : realmName;
  return {
    text: cg >= 4 ? `✦ ${fullRealm} ✦` : fullRealm,
    style: getRealmStyle(cg),
    tier: cg,
    reason: `Cảnh giới hiện tại: ${fullRealm}`,
  };
}

let _playerPrestigeCache = { key: '', npcRef: null, value: null };

export function computePlayerPrestige(tt) {
  const st = tt?.state?.();
  const run = st?.run;
  const meta = st?.meta;
  const nv = run?.nhanVat;
  if (!nv) return null;

  const npcKeys = run.npc ? Object.keys(run.npc).length : 0;
  const cacheKey = `${run.seed || ''}|${Math.floor(Number(run.nam) || 0)}|${nv.canhGioi ?? 0}|${nv.tieuCanhGioi ?? 0}|${Math.floor((Number(nv.linhThach) || 0) / 10000)}|${nv.duongTu || ''}|${npcKeys}|${run.bienNien?.thang || 0}|${nv.kinhMach?.manh?.length || 0}|${nv.fire?.id || ''}|${Boolean(meta?.shiLuanHoiCave?.portableCave)}`;
  if (_playerPrestigeCache.key === cacheKey && _playerPrestigeCache.npcRef === run.npc && _playerPrestigeCache.value) {
    return _playerPrestigeCache.value;
  }

  const ctx = extractCommonContext({ entity: nv, isMain: true, run, meta, tt, npcId: null });
  const { topTitles, allUnlocked } = evaluateBadges(ctx, { maxTitles: 2 });
  const built = {
    isMain: true,
    realmPill: buildRealmPill(tt, ctx.cg, ctx.tcg),
    titlePills: topTitles,
    allUnlocked,
    totalCatalog: BADGE_CATALOG.length,
  };
  _playerPrestigeCache = { key: cacheKey, npcRef: run.npc, value: built };
  return built;
}

export function computeNpcPrestige(tt, npcId) {
  const st = tt?.state?.();
  const run = st?.run;
  const meta = st?.meta;
  const npc = run?.npc?.[npcId];
  if (!npc) return null;

  const ctx = extractCommonContext({ entity: npc, isMain: false, run, meta, tt, npcId });
  const { topTitles, allUnlocked } = evaluateBadges(ctx, { maxTitles: 2 });
  return {
    isMain: false,
    realmPill: buildRealmPill(tt, ctx.cg, ctx.tcg),
    titlePills: topTitles,
    allUnlocked,
    totalCatalog: BADGE_CATALOG.length,
  };
}

// Giữ export tương thích ngược cho preview hoặc caller cũ
export function buildPrestigeBadges({
  isMain = false,
  realmIndex = 0,
  realmName = 'Phàm Nhân',
  minorName = '',
  isDemon = false,
  isRighteous = false,
  rankPos = 0,
  rankTotal = 0,
  isSectLeader = false,
  isClanLeader = false,
  topCraftLabel = '',
  hasStrangeFire = false,
  wealth = 0,
} = {}) {
  const fullRealm = minorName && realmIndex > 0 ? `${realmName} ${minorName}` : realmName;
  const realmPill = {
    text: realmIndex >= 4 ? `✦ ${fullRealm} ✦` : fullRealm,
    style: getRealmStyle(realmIndex),
    tier: realmIndex,
    reason: fullRealm,
  };
  const titlePills = [];
  if (realmIndex >= 4 && rankPos === 1 && isDemon) titlePills.push({ text: '☾ Đệ Nhất Ma Tu', variant: 'demon_supreme', reason: 'Ma tu đứng đầu thiên hạ' });
  else if (realmIndex >= 4 && rankPos === 1 && isRighteous) titlePills.push({ text: '✦ Đệ Nhất Chính Đạo', variant: 'righteous_supreme', reason: 'Chính đạo đứng đầu thiên hạ' });
  else if (realmIndex >= 7) titlePills.push({ text: '✦ Tiên Giới Chí Tôn', variant: 'celestial_gold', reason: 'Tiên đạo chí tôn' });
  else if (realmIndex >= 5) titlePills.push({ text: '◈ Nhân Gian Chí Tôn', variant: 'imperial_gold', reason: 'Cường giả đỉnh nhân gian' });

  if (realmIndex > 0 && rankPos > 0 && rankPos <= 25 && rankTotal > 0) {
    const rankTitle = rankPos <= 3 ? 'Thiên Hạ Cự Đầu' : rankPos <= 10 ? 'Nhất Phương Bá Chủ' : 'Danh Chấn Nhất Phương';
    titlePills.push({
      text: `✦ Hạng ${rankPos}/${rankTotal} · ${rankTitle}`,
      variant: rankPos <= 10 ? 'crimson_rank' : 'jade_rank',
      reason: `Hạng ${rankPos}/${rankTotal} toàn bản đồ`,
    });
  }
  if (isSectLeader) titlePills.push({ text: '✦ Nhất Tông Chi Chủ', variant: 'sect_gold', reason: 'Chưởng môn đương nhiệm' });
  if (isClanLeader) titlePills.push({ text: '✦ Nhất Tộc Chi Chủ', variant: 'sect_gold', reason: 'Gia chủ đương nhiệm' });
  if (topCraftLabel) titlePills.push({ text: topCraftLabel, variant: 'craft_teal', reason: 'Tông sư bách nghệ' });
  if (hasStrangeFire) titlePills.push({ text: '✴ Dị Hỏa Chi Chủ', variant: 'flame_ruby', reason: 'Sở hữu Dị Hỏa' });
  if (isMain && wealth >= 100000) titlePills.push({ text: '◈ Vạn Bảo Cự Phú', variant: 'imperial_gold', reason: 'Tài phú kinh người' });

  return { isMain, realmPill, titlePills: titlePills.slice(0, 2) };
}

export function normalizeBadgeText(str) {
  return String(str || '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]+/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

const EXTERNAL_BADGE_SELECTOR = [
  '[class*="badge"]',
  '[class*="pill"]',
  '[class*="danh-hieu"]',
  '[class*="danhhieu"]',
  '[class*="huy-hieu"]',
  '[class*="huyhieu"]',
  '[class*="prestige"]',
  '[class*="htt-"]',
  '[class*="hct-"]',
  '[class*="hong-tran"]',
  '[class*="hongtran"]',
  '[class*="tdh-"]',
  '[class*="qcbh-"]',
  '[data-mod-id]',
].join(', ');

const VANILLA_STAT_SKIP = '.bnv-cg, .bnv-canh-gioi, .bnv-thong-so, .bnv-chi-so, .bnv-ten, .qlth-main-badge-host, .qlth-badge-stack';

export function scanExternalBadges(container, realmText = '') {
  const externalNormTexts = new Set();
  let hasExternalRealm = false;
  if (!container || typeof container.querySelectorAll !== 'function') {
    return { hasExternalRealm, externalNormTexts };
  }
  const realmNorm = normalizeBadgeText(realmText);
  const realmBase = realmNorm.split(' ').slice(0, 2).join(' ');
  const nodes = container.querySelectorAll(EXTERNAL_BADGE_SELECTOR);
  for (const el of nodes) {
    if (!el || el.closest(VANILLA_STAT_SKIP)) continue;
    if (el.hidden) continue;
    const raw = (el.textContent || '').trim();
    if (!raw || raw.length > 64) continue;
    const norm = normalizeBadgeText(raw);
    if (!norm) continue;
    externalNormTexts.add(norm);
    if (realmNorm && (norm === realmNorm || norm.includes(realmNorm) || (realmBase.length >= 4 && norm.includes(realmBase) && el.children.length <= 2))) {
      hasExternalRealm = true;
    }
  }
  return { hasExternalRealm, externalNormTexts };
}

function isNormDuplicate(candidateText, externalNormTexts) {
  if (!externalNormTexts || externalNormTexts.size === 0) return false;
  const cand = normalizeBadgeText(candidateText);
  if (!cand) return false;
  if (externalNormTexts.has(cand)) return true;
  for (const ext of externalNormTexts) {
    if (ext.length >= 6 && (ext.includes(cand) || cand.includes(ext))) return true;
  }
  return false;
}

const SVG_NS = 'http://www.w3.org/2000/svg';

// 28 biểu tượng SVG đơn sắc sắc nét (16×16) — tự ăn màu kim loại của từng huy hiệu, không trùng lặp đơn điệu
const BADGE_SVG_PATHS = {
  crown: 'M2 12.5h12v1.5H2v-1.5zm.5-1.5L1.5 5l3.5 3L8 3l3 5 3.5-3-1 6h-11z',
  demon_horns: 'M3 2.5C2 5.2 2.6 8 4.4 9.5L8 14l3.6-4.5C13.4 8 14 5.2 13 2.5c-1.2 1.8-2.4 2.7-5 2.7s-3.8-.9-5-2.7zm3 5.7a1 1 0 1 1 0 2 1 1 0 0 1 0-2zm4 0a1 1 0 1 1 0 2 1 1 0 0 1 0-2z',
  skull: 'M8 1.8C4.7 1.8 2.5 4.1 2.5 7c0 1.8.9 3.3 2.2 4.1V13h1.6v-1.4h1.1V13h1.2v-1.4h1.1V13h1.6v-1.9c1.3-.8 2.2-2.3 2.2-4.1 0-2.9-2.2-5.2-5.5-5.2zM6 8.3a1.2 1.2 0 1 1 0-2.4 1.2 1.2 0 0 1 0 2.4zm4 0a1.2 1.2 0 1 1 0-2.4 1.2 1.2 0 0 1 0 2.4z',
  flame: 'M8.4 1.5c.3 2.3-1.4 3.4-1.4 5.2 0 .9.6 1.5 1.3 1.5.9 0 1.5-.8 1.5-2.2 1.9 1.3 3 3.2 3 5.1 0 2.4-2 4.2-4.8 4.2-2.8 0-4.8-1.8-4.8-4.3 0-2.7 1.8-4.7 3.1-6.5.9-1.2 1.6-2 2.1-3z',
  sun_flame: 'M8 1l1.4 2.7 2.9-.9-.9 2.9L14.5 7l-2.4 1.8 1.1 2.8-3-.3L8 14.5l-2.2-3.2-3 .3 1.1-2.8L1.5 7l3.1-1.3-.9-2.9 2.9.9L8 1zm0 4.3a2.4 2.4 0 1 0 0 4.8 2.4 2.4 0 0 0 0-4.8z',
  sword: 'M13.5 1.8l.7.7-7.7 7.7 1.6 1.6-1 1-1.6-1.6-2.1 2.1-1.4-1.4 2.1-2.1-1.6-1.6 1-1 1.6 1.6 7.7-7.7.7-.3z',
  crossed_swords: 'M2.2 2.2l2.3.5 3.5 3.5 3.5-3.5 2.3-.5-.5 2.3-3.5 3.5 1.6 1.6 1.1-1.1 1 1-1.1 1.1 1.4 1.4-1.4 1.4-1.4-1.4-1.1 1.1-1-1 1.1-1.1L8 9.8l-1.6 1.6 1.1 1.1-1 1-1.1-1.1-1.4 1.4-1.4-1.4 1.4-1.4-1.1-1.1 1-1 1.1 1.1 1.6-1.6-3.5-3.5-.5-2.3z',
  halberd: 'M11.8 1.5l2.2 2.2c-.8 1.8-2.1 2.9-3.8 3.4l-5.7 5.7 1.1 1.1-1.1 1.1-2.2-2.2 1.1-1.1 1.1 1.1 5.4-5.4-1.8-1.8 1.2-1.2 1.8 1.8c.5-1.2.7-2.6.7-3.7z',
  shield: 'M8 1.5l5.5 2.2v4.1c0 3.4-2.3 5.8-5.5 6.9-3.2-1.1-5.5-3.5-5.5-6.9V3.7L8 1.5zm0 2.3L4.4 5.2v2.6c0 2.3 1.4 4.1 3.6 5 2.2-.9 3.6-2.7 3.6-5V5.2L8 3.8z',
  ingot: 'M3.5 6.5c1.1-1.8 2.6-2.7 4.5-2.7s3.4.9 4.5 2.7h2c-.6 3.5-2.5 5.7-6.5 5.7S2.1 10 1.5 6.5h2zm2.2 0h4.6c-.5-.8-1.3-1.2-2.3-1.2s-1.8.4-2.3 1.2z',
  chalice: 'M3 2.5h10v2.8c0 2.5-1.6 4.4-4 4.9V12h2.8v1.8H4.2V12H7v-1.8c-2.4-.5-4-2.4-4-4.9V2.5zm2 1.6v1.2c0 1.5 1.2 2.7 3 2.7s3-1.2 3-2.7V4.1H5z',
  cauldron: 'M4.5 2.5h7v1.6h-7V2.5zM3 5.2h10c.5 1 .7 2.2.4 3.4-.4 1.6-1.6 2.8-3.2 3.3l.8 2.1H9.3l-.6-1.7H7.3L6.7 14H5l.8-2.1c-1.6-.5-2.8-1.7-3.2-3.3-.3-1.2-.1-2.4.4-3.4z',
  paw: 'M4.2 7.5a1.5 1.5 0 1 1 0-3 1.5 1.5 0 0 1 0 3zm2.6-2.2a1.4 1.4 0 1 1 0-2.8 1.4 1.4 0 0 1 0 2.8zm2.4 0a1.4 1.4 0 1 1 0-2.8 1.4 1.4 0 0 1 0 2.8zm2.6 2.2a1.5 1.5 0 1 1 0-3 1.5 1.5 0 0 1 0 3zM8 8.2c2.2 0 3.8 1.8 3.8 3.4 0 1.2-.9 2-2.2 2-.8 0-1.2-.3-1.6-.3s-.8.3-1.6.3c-1.3 0-2.2-.8-2.2-2 0-1.6 1.6-3.4 3.8-3.4z',
  vortex: 'M8 1.5a6.5 6.5 0 1 1-4.9 10.8l1.3-1.1a4.8 4.8 0 1 0 3.6-8V5A3 3 0 1 1 5.3 9.4l1.2-.9A1.5 1.5 0 1 0 8 6.5v-5z',
  crystal: 'M8 1.2l4.6 4.2L10.8 14H5.2L3.4 5.4 8 1.2zm0 2.3L5.4 5.9l1.1 6.3h3l1.1-6.3L8 3.5z',
  relic_gem: 'M4.2 2.2h7.6L14.5 6 8 14.2 1.5 6l2.7-3.8zm1.1 1.6L3.6 6h8.8l-1.7-2.2H5.3z',
  spark_star: 'M8 1.2l1.8 4.9 4.9 1.9-4.9 1.8L8 14.8l-1.8-5-4.9-1.8 4.9-1.9L8 1.2z',
  pagoda: 'M8 1.5l4.2 2.8h-1.4v1.5h2.4l-1.4 1.8H11v1.8h2.6l-1.6 2H11V14H5v-2.6H4l-1.6-2H5V7.6h-.8L2.8 5.8h2.4V4.3H3.8L8 1.5z',
  compass: 'M8 1.5a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13zm0 1.6a4.9 4.9 0 1 1 0 9.8 4.9 4.9 0 0 1 0-9.8zm2.8 2.1L6.6 6.6 5.2 10.8l4.2-1.4 1.4-4.2z',
  knot: 'M8 1.8l2.2 2.2 2.8-.8-.8 2.8L14.4 8l-2.2 2 .8 2.8-2.8-.8L8 14.2 5.8 12l-2.8.8.8-2.8L1.6 8l2.2-2-.8-2.8 2.8.8L8 1.8zm0 3.7L5.5 8 8 10.5 10.5 8 8 5.5z',
  waves: 'M1.5 5.8c1.4-1.4 2.8-1.4 4.2 0s2.8 1.4 4.2 0 2.8-1.4 4.6 0v1.9c-1.8-1.4-3.2-1.4-4.6 0s-2.8 1.4-4.2 0-2.8-1.4-4.2 0V5.8zm0 4c1.4-1.4 2.8-1.4 4.2 0s2.8 1.4 4.2 0 2.8-1.4 4.6 0v1.9c-1.8-1.4-3.2-1.4-4.6 0s-2.8 1.4-4.2 0-2.8-1.4-4.2 0V9.8z',
  anvil_blade: 'M2 4.5h12v2.4c-1.4.2-2.4 1.2-2.7 2.6h2.2v2.2H2.5V9.5h2.2C4.4 8.1 3.4 7.1 2 6.9V4.5z',
  lotus: 'M8 2c1.6 2 2.2 4.2 1.8 6.2 1.3-.9 2.7-1.1 4-.5-.6 2.5-2.1 4.4-4.4 5.2H6.6C4.3 12.1 2.8 10.2 2.2 7.7c1.3-.6 2.7-.4 4 .5C5.8 6.2 6.4 4 8 2z',
  scroll: 'M3.5 2h9a1.5 1.5 0 0 1 1.5 1.5V5h-1.5v7.5a1.5 1.5 0 0 1-1.5 1.5H3.5A1.5 1.5 0 0 1 2 12.5V11h1.5V3.5A1.5 1.5 0 0 1 3.5 2zm1.5 3v7h6V5H5z',
  hex_seal: 'M8 1.5l5.6 3.2v6.6L8 14.5l-5.6-3.2V4.7L8 1.5zm0 2.2L4.2 5.9v4.2L8 12.3l3.8-2.2V5.9L8 3.7z',
  lightning: 'M9.2 1.2L3.5 8.8h4L6.8 14.8l5.7-7.6h-4l.7-6z',
  hourglass: 'M3.5 2h9v1.8h-1c0 2-1.2 3.4-2.5 4.2 1.3.8 2.5 2.2 2.5 4.2h1V14h-9v-1.8h1c0-2 1.2-3.4 2.5-4.2-1.3-.8-2.5-2.2-2.5-4.2h-1V2z',
  eye: 'M8 3.5C4.2 3.5 1.6 6.7 1.2 8c.4 1.3 3 4.5 6.8 4.5s6.4-3.2 6.8-4.5c-.4-1.3-3-4.5-6.8-4.5zm0 7a2.5 2.5 0 1 1 0-5 2.5 2.5 0 0 1 0 5z',
  leaf: 'M13.5 2.5C8 2.5 3.8 5.2 2.8 10.6l-.8 2.9 1.6.5.9-2.4c1.2.5 2.6.6 4 .2 3.4-1 5.4-4.5 5-9.3z',
};

const REALM_ICON_KEYS = [
  'hex_seal', 'waves', 'pagoda', 'relic_gem', 'lotus',
  'sun_flame', 'vortex', 'knot', 'spark_star', 'crown',
];

function stripViAccents(str) {
  return String(str || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[đĐ]/g, 'd')
    .toLowerCase();
}

function resolveBadgeIconKey(badge) {
  const id = stripViAccents(badge?.id || '');
  const group = stripViAccents(badge?.group || '');
  const text = stripViAccents(normalizeBadgeText(badge?.text || ''));
  const variant = String(badge?.variant || '').toLowerCase();

  // Map cụ thể theo id / từ khóa nổi bật (đã khử dấu tiếng Việt) để 22+ huy hiệu không trùng icon
  if (id.includes('diet_mon') || id.includes('ma_dao') || id.includes('ma_tu') || text.includes('ma dau') || text.includes('ma dao')) return 'demon_horns';
  if (id.includes('cong_dich') || text.includes('cong dich') || text.includes('ac danh') || text.includes('huyet ma')) return 'skull';
  if (id.includes('cuu_dich') || text.includes('cuu dich') || text.includes('sat than')) return 'halberd';
  if (id.includes('thien_hoa') || text.includes('thien hoa') || text.includes('phan thien')) return 'sun_flame';
  if (id.includes('di_hoa') || group.includes('fire') || text.includes('di hoa') || text.includes('hoa')) return 'flame';
  if (id.includes('nhat_toc') || id.includes('tong_chu') || id.includes('minh_chu') || id.includes('de_nhat') || text.includes('chi chu') || text.includes('minh chu') || text.includes('de nhat')) return 'crown';
  if (id.includes('phu_dich') || text.includes('phu dich') || text.includes('cu phu') || text.includes('tai phu')) return 'ingot';
  if (id.includes('tu_bao') || text.includes('tu bao') || text.includes('gian thuong') || text.includes('thuong')) return 'chalice';
  if (id.includes('than_bao') || text.includes('than bao') || text.includes('phap bao') || text.includes('co bao')) return 'relic_gem';
  if (id.includes('doc_co') || text.includes('doc co') || text.includes('kiem thanh') || text.includes('kiem tien')) return 'sword';
  if (id.includes('kiem_cot') || text.includes('kiem cot') || text.includes('kiem')) return 'crossed_swords';
  if (id.includes('canh_kim') || text.includes('canh kim') || text.includes('luyen khi') || text.includes('khi su')) return 'anvil_blade';
  if (id.includes('ky_tai') || text.includes('ky tai') || text.includes('thien kieu') || text.includes('ngo tinh')) return 'spark_star';
  if (id.includes('truong_lao') || id.includes('tong_mon') || text.includes('truong lao') || text.includes('tong mon')) return 'pagoda';
  if (id.includes('van_thu') || id.includes('ngu_linh') || group.includes('pet') || text.includes('van thu') || text.includes('ngu linh')) return 'paw';
  if (id.includes('luan_hoi') || id.includes('dong_chu') || text.includes('luan hoi') || text.includes('dong chu') || text.includes('dong phu')) return 'vortex';
  if (id.includes('linh_can') || text.includes('linh can')) return 'crystal';
  if (id.includes('sa_truong') || id.includes('chien_tuong') || text.includes('sa truong') || text.includes('chien tuong') || text.includes('ho phap')) return 'shield';
  if (id.includes('tri_ky') || id.includes('dao_lu') || text.includes('tri ky') || text.includes('dao lu') || text.includes('hong nhan')) return 'knot';
  if (id.includes('dan_') || text.includes('dan phuong') || text.includes('luyen dan') || text.includes('dan su') || text.includes('duoc')) return 'cauldron';
  if (id.includes('lang_khach') || text.includes('lang khach') || text.includes('du lich') || text.includes('tieu dao')) return 'compass';
  if (id.includes('giao_du') || id.includes('tu_hai') || text.includes('giao du') || text.includes('tu hai') || text.includes('thuy')) return 'waves';
  if (id.includes('tran') || id.includes('phu_luc') || text.includes('tran phap') || text.includes('phu luc')) return 'hex_seal';
  if (id.includes('loi') || id.includes('do_kiep') || text.includes('loi kiep') || text.includes('do kiep')) return 'lightning';
  if (id.includes('tho_') || id.includes('truong_sinh') || id.includes('chuyen_the') || text.includes('truong sinh') || text.includes('chuyen the')) return 'hourglass';
  if (id.includes('thien_co') || id.includes('than_thuc') || text.includes('thien co') || text.includes('than thuc')) return 'eye';
  if (id.includes('cong_phap') || text.includes('cong phap') || text.includes('thu hoa')) return 'scroll';
  if (id.includes('chinh_dao') || id.includes('tien_') || text.includes('chinh dao') || text.includes('dao tam') || text.includes('tien gioi')) return 'lotus';
  if (text.includes('moc') || text.includes('thao')) return 'leaf';

  // Fallback theo variant
  if (variant === 'demon_supreme') return 'demon_horns';
  if (variant === 'righteous_supreme') return 'lotus';
  if (variant === 'imperial_gold' || variant === 'celestial_gold') return 'crown';
  if (variant === 'flame_ruby') return 'flame';
  if (variant === 'blood_crimson') return 'crossed_swords';
  if (variant === 'bronze_flame') return 'shield';
  if (variant === 'craft_teal') return 'cauldron';
  if (variant === 'rose_silk') return 'knot';
  if (variant === 'azure_frost') return 'compass';
  if (variant === 'starlight_violet') return 'spark_star';
  if (variant === 'ink_jade') return 'pagoda';
  return 'relic_gem';
}

function resolveBadgeStyleArchetype(badge) {
  const id = stripViAccents(badge?.id || '');
  const group = stripViAccents(badge?.group || '');
  const text = stripViAccents(normalizeBadgeText(badge?.text || ''));
  const v = String(badge?.variant || '').toLowerCase();

  // 14 dòng hiệu ứng VFX + Khung viền phẩm chất + Shader riêng biệt (không còn dùng chung 1 kiểu!)
  // 1. Luân Hồi / Động Chủ / Cổ Tu — Khung viên nang + vòng hào quang xoay
  if (id.includes('luan_hoi') || id.includes('dong_phu') || id.includes('ngu_the') || text.includes('luan hoi') || text.includes('dong chu')) {
    return { fx: 'fx-vortex', frame: 'frame-orbital' };
  }
  // 2. Thần Bảo / Pháp Bảo / Cổ Bảo — Khung vát ngọc + ánh sắc cầu vồng bảo khí
  if (id.includes('than_bao') || id.includes('co_bao') || group === 'gear' || text.includes('than bao') || text.includes('phap bao')) {
    return { fx: 'fx-relic', frame: 'frame-prism' };
  }
  // 3. Lôi / Độ Kiếp / Phá Cảnh — Khung điện hồ + chớp thiên lôi
  if (id.includes('loi_') || id.includes('thien_kiep') || id.includes('pha_canh') || text.includes('loi linh') || text.includes('do kiep')) {
    return { fx: 'fx-thunder', frame: 'frame-arc' };
  }
  // 4. Kiếm Đạo / Độc Cô / Kiếm Cốt — Khung vát lưỡi kiếm + hàn quang lóe sắc
  if (id.includes('doc_co') || id.includes('co_doc') || id.includes('kiem') || text.includes('doc co') || text.includes('kiem')) {
    return { fx: 'fx-sword', frame: 'frame-blade' };
  }
  // 5. Canh Kim / Luyện Khí / Kim Thân — Khung kim khí vát góc + ánh thép vàng
  if (id.includes('canh_kim') || id.includes('kim_linh') || id.includes('kim_than') || id.includes('luyen_khi') || text.includes('canh kim') || text.includes('kim than')) {
    return { fx: 'fx-metal', frame: 'frame-blade' };
  }
  // 6. Ma Đầu / Ma Đạo Chí Tôn — Khung sắc cạnh ma vực + sương ma đỏ tím
  if (v === 'demon_supreme' || id.includes('diet_mon') || id.includes('ma_dao') || id.includes('ma_tu') || text.includes('ma dau') || text.includes('ma dao')) {
    return { fx: 'fx-demon', frame: 'frame-jagged' };
  }
  // 7. Công Địch / Cừu Địch / Huyết Sát — Khung răng cưa huyết sắc + xung huyết quang
  if (v === 'blood_crimson' || v === 'crimson_rank' || id.includes('cong_dich') || id.includes('cuu_dich') || text.includes('cong dich') || text.includes('cuu dich') || text.includes('huyet')) {
    return { fx: 'fx-blood', frame: 'frame-jagged' };
  }
  // 8. Dị Hỏa / Thiên Hỏa — Khung viền dung nham + tàn lửa bốc lên
  if (v === 'flame_ruby' || group === 'fire' || text.includes('di hoa') || text.includes('thien hoa') || text.includes('phan thien') || text.includes('ly hoa')) {
    return { fx: 'fx-flame', frame: 'frame-ember' };
  }
  // 9. Phú Địch / Tụ Bảo / Cự Phú / Gian Thương — Khung kim nguyên bảo + kim tuyến lấp lánh
  if (group === 'wealth' || id.includes('phu_dich') || id.includes('cu_phu') || id.includes('tu_bao') || text.includes('phu dich') || text.includes('tu bao') || text.includes('tai phu')) {
    return { fx: 'fx-wealth', frame: 'frame-coin' };
  }
  // 10. Vạn Thú / Ngự Linh / Sa Trường / Chiến Tướng — Khung đồng đúc chiến giáp + xung chiến ý
  if (v === 'bronze_flame' || group === 'pet' || id.includes('van_thu') || id.includes('ngu_linh') || id.includes('sa_truong') || id.includes('yeu_vuong') || text.includes('van thu') || text.includes('ngu linh') || text.includes('sa truong') || text.includes('chien tuong')) {
    return { fx: 'fx-beast', frame: 'frame-forged' };
  }
  // 11. Thiên Linh Căn / Băng / Thủy / Lãng Khách — Khung tinh thể băng + sương hàn trôi
  if (v === 'azure_frost' || v === 'righteous_supreme' || id.includes('linh_can') || id.includes('bang_') || id.includes('lang_khach') || text.includes('linh can') || text.includes('lang khach') || text.includes('bang phach')) {
    return { fx: 'fx-frost', frame: 'frame-crystal' };
  }
  // 12. Tri Kỷ / Đạo Lữ / Hồng Nhan — Khung dải lụa bo tròn + cánh hoa hồng quang
  if (v === 'rose_silk' || text.includes('tri ky') || text.includes('dao lu') || text.includes('hong nhan')) {
    return { fx: 'fx-silk', frame: 'frame-ribbon' };
  }
  // 13. Kỳ Tài / Thiên Kiêu / Tinh Vân — Khung sao đêm + chùm sao nhấp nháy đa tầng
  if (v === 'starlight_violet' || text.includes('ky tai') || text.includes('thien kieu') || text.includes('bien di')) {
    return { fx: 'fx-starlight', frame: 'frame-star' };
  }
  // 14. Tông Chủ / Gia Chủ / Chí Tôn / Đế Vương — Khung vương ấn 4 góc + hoàng kim lưu quang
  if (v === 'imperial_gold' || v === 'celestial_gold' || v === 'sect_gold' || text.includes('chi chu') || text.includes('chi ton') || text.includes('minh chu') || text.includes('de nhat')) {
    return { fx: 'fx-imperial', frame: 'frame-crest' };
  }
  // 15. Mặc định: Bích Ngọc Linh Khí (Tông Môn / Trưởng Lão / Đan / Tứ Hải) — Khung ngọc bài chạm khắc
  return { fx: 'fx-jade', frame: 'frame-plaque' };
}

function createBadgeSvgIcon(iconKey) {
  const pathD = BADGE_SVG_PATHS[iconKey] || BADGE_SVG_PATHS.spark_star;
  const wrap = document.createElement('span');
  wrap.className = 'qlth-pill-icon';
  wrap.setAttribute('aria-hidden', 'true');
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('viewBox', '0 0 16 16');
  svg.setAttribute('width', '13');
  svg.setAttribute('height', '13');
  svg.setAttribute('fill', 'currentColor');
  svg.setAttribute('focusable', 'false');
  const path = document.createElementNS(SVG_NS, 'path');
  path.setAttribute('d', pathD);
  svg.appendChild(path);
  wrap.appendChild(svg);
  return wrap;
}

function resolveBadgeTier(badge) {
  const p = Number(badge?.priority) || 0;
  const v = String(badge?.variant || '');
  if (p >= 880 || v === 'demon_supreme' || v === 'celestial_gold' || v === 'imperial_gold' || v === 'righteous_supreme' || v === 'crimson_rank' || v === 'flame_ruby') {
    return 'tier-mythic';
  }
  if (p >= 680 || v === 'starlight_violet' || v === 'sect_gold' || v === 'blood_crimson' || v === 'jade_rank') {
    return 'tier-epic';
  }
  return 'tier-rare';
}

function splitBadgeIconAndText(raw) {
  const str = String(raw || '').trim();
  const m = str.match(/^([^\p{L}\p{N}\s]{1,3})\s+(.+)$/u);
  if (m) return { icon: m[1], text: m[2].replace(/\s*[✦✧]+$/u, '').trim() };
  return { icon: '✦', text: str };
}

export function createTitlePillElement(tp, { index = 0 } = {}) {
  const tier = resolveBadgeTier(tp);
  const { fx, frame: frameCls } = resolveBadgeStyleArchetype(tp);
  const el = document.createElement('span');
  el.className = `qlth-title-pill is-${tp.variant || 'jade_rank'} ${tier} ${fx} ${frameCls}`;
  el.style.setProperty('--qlth-delay', `${((index % 9) * 0.43).toFixed(2)}s`);
  if (tp.reason) el.title = tp.reason;

  const frame = document.createElement('span');
  frame.className = 'qlth-pill-frame';
  frame.setAttribute('aria-hidden', 'true');

  const shine = document.createElement('span');
  shine.className = 'qlth-pill-shine';
  shine.setAttribute('aria-hidden', 'true');

  const spark = document.createElement('span');
  spark.className = 'qlth-pill-spark';
  spark.setAttribute('aria-hidden', 'true');

  const parts = splitBadgeIconAndText(tp.text);
  const iconEl = createBadgeSvgIcon(resolveBadgeIconKey(tp));
  const label = document.createElement('span');
  label.className = 'qlth-pill-label';
  label.textContent = parts.text;

  el.append(frame, shine, spark, iconEl, label);
  return el;
}

export function renderBadgeNode(badgeData, { animated = true, skipRealmPill = false, externalNormTexts = null, maxTitles = 2, pinnedIds = null } = {}) {
  const wrap = document.createElement('div');
  wrap.className = `qlth-badge-stack${animated ? ' is-anim' : ''}`;

  if (!skipRealmPill && badgeData?.realmPill) {
    const rp = document.createElement('span');
    rp.className = 'qlth-realm-pill tier-mythic fx-imperial frame-realm';
    rp.style.background = badgeData.realmPill.style.bg;
    rp.style.borderColor = badgeData.realmPill.style.border;
    rp.style.color = badgeData.realmPill.style.text;
    if (badgeData.realmPill.style.icon) rp.style.setProperty('--qlth-icon', badgeData.realmPill.style.icon);
    if (badgeData.realmPill.style.border) rp.style.setProperty('--qlth-glow', badgeData.realmPill.style.border);
    rp.style.setProperty('--qlth-delay', '0s');
    if (badgeData.realmPill.reason) rp.title = badgeData.realmPill.reason;

    const realmFrame = document.createElement('span');
    realmFrame.className = 'qlth-pill-frame';
    realmFrame.setAttribute('aria-hidden', 'true');

    const realmShine = document.createElement('span');
    realmShine.className = 'qlth-pill-shine';
    realmShine.setAttribute('aria-hidden', 'true');

    const realmSpark = document.createElement('span');
    realmSpark.className = 'qlth-pill-spark';
    realmSpark.setAttribute('aria-hidden', 'true');

    const parts = splitBadgeIconAndText(badgeData.realmPill.text);
    const rIdx = Math.max(0, Math.min(REALM_ICON_KEYS.length - 1, Number(badgeData.realmPill.style?.key?.replace('r', '')) || 4));
    const realmIcon = createBadgeSvgIcon(REALM_ICON_KEYS[rIdx]);
    const realmLabel = document.createElement('span');
    realmLabel.className = 'qlth-pill-label';
    realmLabel.textContent = parts.text;

    rp.append(realmFrame, realmShine, realmSpark, realmIcon, realmLabel);
    wrap.append(rp);
  }

  // Lọc trùng danh hiệu với mod ngoài (Hồng Trần Tiên, Thiên Đạo Hành, QCBH...) và ưu tiên các huy hiệu đã ghim của nhân vật chính
  const pool = Array.isArray(badgeData?.allUnlocked) && badgeData.allUnlocked.length
    ? badgeData.allUnlocked
    : (badgeData?.titlePills || []);
  const chosen = [];
  const usedGroups = new Set();
  const usedIds = new Set();

  if (badgeData?.isMain && Array.isArray(pinnedIds) && pinnedIds.length > 0) {
    for (const pid of pinnedIds) {
      if (chosen.length >= maxTitles) break;
      const found = pool.find((tp) => tp && tp.id === pid);
      if (!found || usedIds.has(found.id)) continue;
      if (isNormDuplicate(found.text, externalNormTexts)) continue;
      usedIds.add(found.id);
      if (found.group) usedGroups.add(found.group);
      chosen.push(found);
    }
  }

  for (const tp of pool) {
    if (chosen.length >= maxTitles) break;
    if (!tp || !tp.text) continue;
    if (tp.id && usedIds.has(tp.id)) continue;
    if (tp.group && usedGroups.has(tp.group)) continue;
    if (isNormDuplicate(tp.text, externalNormTexts)) continue;
    if (tp.id) usedIds.add(tp.id);
    if (tp.group) usedGroups.add(tp.group);
    chosen.push(tp);
  }

  chosen.forEach((tp, idx) => {
    wrap.append(createTitlePillElement(tp, { index: idx + 1 }));
  });
  return wrap;
}

const PREVIEW_HINT_CTX = Object.freeze({
  rankPos: 1,
  rankTotal: 100,
  age: 100,
  congHien: 5000,
  highFameFactions: 3,
  razedCount: 2,
  wins: 50,
  atkStat: 600,
  hpStat: 5000,
  defStat: 400,
  beastKills: 25,
  craftsAt3Plus: 3,
  familiarCount: 3,
  wealth: 100000,
  mythicItemCount: 3,
  bagDistinctCount: 80,
  meridianCount: 8,
  recipeCount: 25,
  relicCount: 5,
  spouseCount: 2,
  discipleOrChildCount: 3,
  closeFriendCount: 5,
  knownNpcCount: 30,
  enemyNpcCount: 5,
  mortalRealmsDone: 3,
  placesVisited: 30,
  ascendedCount: 1,
  kiep: 5,
  achievementCount: 15,
  nativeTitleCount: 5,
  constitutionName: 'Tiên Thiên Đạo Thể',
  constitution: 'tien_thien',
});

/** Trả về danh sách các huy hiệu chưa đạt trong tổng 100 huy hiệu kèm điều kiện mở khóa. */
export function getLockedBadgeCatalog(allUnlocked = []) {
  const unlockedIds = new Set((Array.isArray(allUnlocked) ? allUnlocked : []).map((b) => b?.id).filter(Boolean));
  const locked = [];
  for (const def of BADGE_CATALOG) {
    if (!def || unlockedIds.has(def.id)) continue;
    let text = def.id;
    let reason = 'Đạt mốc thành tựu đặc biệt trong kiếp tu tiên';
    try { text = String(def.label(PREVIEW_HINT_CTX) || def.id); } catch {}
    try { reason = String(def.reason(PREVIEW_HINT_CTX) || reason); } catch {}
    // Dọn cụm "Hạng 1/100 · " cho tiêu đề gọn khi hiển thị mục tiêu chưa mở
    text = text.replace(/Hạng\s+\d+\/\d+\s*·\s*/i, '');
    locked.push({
      id: def.id,
      group: def.group,
      priority: def.priority,
      variant: def.variant,
      text,
      reason,
    });
  }
  locked.sort((a, b) => b.priority - a.priority);
  return locked;
}
