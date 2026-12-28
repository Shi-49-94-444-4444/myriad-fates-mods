// Dữ liệu tiếng Việt chuẩn tu tiên, chú giải Cẩm Nang & Bộ cấu hình mẫu cho Tạo Hóa Thiên Sinh

export const HE_NGU_HANH = [
  { id: 'kim', ten: 'Kim', goiY: 'Sắc bén, phá giáp, hợp Kiếm tu & Trọng binh.' },
  { id: 'moc', ten: 'Mộc', goiY: 'Trường sinh, hồi phục, độc đạo, hợp Đan sư & Mộc pháp.' },
  { id: 'thuy', ten: 'Thủy', goiY: 'Linh hoạt, tích Thủy thế rồi xả bạo phát, hợp khống chế.' },
  { id: 'hoa', ten: 'Hỏa', goiY: 'Thiêu đốt mạnh, hợp Đan sư & luyện hóa Dị hỏa.' },
  { id: 'tho', ten: 'Thổ', goiY: 'Hộ thể dày, tích Thổ thế phản đòn, hợp Thể tu & Trận sư.' },
];

export const HE_BIEN_DI = [
  { id: 'loi', ten: 'Lôi', goc: 'moc', goiY: 'Hệ gốc Mộc · Bạo phát cực mạnh, khắc tà vật & tâm ma.' },
  { id: 'bang', ten: 'Băng', goc: 'thuy', goiY: 'Hệ gốc Thủy · Chồng tầng Hàn khí đóng băng địch, Hàn bạo sát thương lớn.' },
  { id: 'phong', ten: 'Phong', goc: 'moc', goiY: 'Hệ gốc Mộc · Thân pháp & tốc độ ra chiêu vượt trội.' },
  { id: 'am', ten: 'Ám', goc: 'thuy', goiY: 'Hệ gốc Thủy · Hủ thực, rút khí huyết, hợp Tà tu / Quỷ đạo / Ám khí.' },
];

export const TEN_HE = {
  kim: 'Kim', moc: 'Mộc', thuy: 'Thủy', hoa: 'Hỏa', tho: 'Thổ',
  loi: 'Lôi', bang: 'Băng', phong: 'Phong', am: 'Ám', vo_sac: 'Vô sắc',
};

export const CHI_SO_LIST = [
  { key: 'can_cot', ten: 'Căn cốt', goiY: 'Tăng khí huyết gốc, hộ thể và thể lực khi luyện thể.' },
  { key: 'than_phap', ten: 'Thân pháp', goiY: 'Tăng tốc độ ra đòn, né tránh và cước lực đi đường.' },
  { key: 'than_thuc', ten: 'Thần thức', goiY: 'Tăng giới hạn ngự linh, phòng thủ khống chế và nhìn hàng thật/giả.' },
  { key: 'ngo_tinh', ten: 'Ngộ tính', goiY: 'Tăng tốc độ lĩnh ngộ công pháp, luyện chế và vượt đạo chướng.' },
  { key: 'khi_van', ten: 'Khí vận', goiY: 'Tăng tỉ lệ kỳ ngộ, rút thêm lượt rơi đồ và gặp vật hiếm.' },
  { key: 'dao_tam', ten: 'Đạo tâm', goiY: 'Giảm tỉ lệ sinh tâm ma và tăng khả năng chống chịu khi đột phá.' },
];

export const CANH_GIOI_TEN = [
  'Phàm Nhân', 'Luyện Khí', 'Trúc Cơ', 'Kết Đan', 'Nguyên Anh', 'Hóa Thần',
];

export function getRealmNames(tt) {
  if (typeof window !== 'undefined' && typeof window.__tddtGetDynamicRealms === 'function') {
    const dyn = window.__tddtGetDynamicRealms(tt);
    if (Array.isArray(dyn) && dyn.length >= 6) return dyn.map((r) => r.ten);
  }
  const list = tt?.core?.['kernel/realms']?.CANH_GIOI;
  if (Array.isArray(list) && list.length >= 6) {
    return list.map((r, i) => (typeof r?.ten === 'string' && r.ten) || CANH_GIOI_TEN[i] || `Cảnh giới ${i}`);
  }
  return CANH_GIOI_TEN;
}

export const NGHE_LIST = [
  { id: 'luyen_dan', moKhoa: 'mo_khoa.dan_tam', ten: 'Luyện đan', goiY: 'Luyện đan phục hồi, tăng tu vi & đan đột phá hạng Thượng.' },
  { id: 'che_phu', moKhoa: 'mo_khoa.phu_tam', ten: 'Chế phù', goiY: 'Vẽ phù công kích, hộ thuẫn, độn thổ & khống chế boss.' },
  { id: 'luyen_bao', moKhoa: 'mo_khoa.khi_tam', ten: 'Luyện bảo', goiY: 'Rèn pháp khí, nâng cấp túi trữ vật & luyện hóa Bản mệnh pháp bảo.' },
  { id: 'tran_phap', moKhoa: 'mo_khoa.tran_tam', ten: 'Trận pháp', goiY: 'Khắc trận bàn bày trận trong chiến đấu & trấn thủ động phủ.' },
];

export const DUONG_TU_LIST = [
  { value: '', label: 'Mặc định (theo xuất thân)' },
  { value: 'chinh', label: 'Chính đạo' },
  { value: 'trung', label: 'Trung đạo' },
  { value: 'ta', label: 'Tà đạo' },
];

export const KINH_MACH_CHE_DO = [
  { value: 'mac_dinh', label: 'Mặc định của game', hint: 'Giữ nguyên tỉ lệ ô xám, ô tắc và huyệt tự nhiên.' },
  { value: 'it_xam', label: 'Khai khiếu (bỏ ô xám & ô tắc vùng mở)', hint: 'Tô lại toàn bộ ô xám thành màu hệ linh căn, thông sạch ô tắc ở vùng đã mở.' },
  { value: 'thong_suot', label: 'Kinh mạch thông suốt (+3 Huyệt linh khí)', hint: 'Bỏ toàn bộ ô xám, thông sạch ô tắc và khắc thêm 3 huyệt linh khí ở vùng đầu.' },
  { value: 'hoan_my', label: 'Tiên Thiên Thánh Mạch (mở toàn lưới +6 Huyệt)', hint: 'Mở khóa sẵn toàn bộ các vùng kinh mạch, không ô xám, thêm 6 huyệt linh khí.' },
];

export const GIA_PHA_CHE_DO = [
  { value: 'mac_dinh', label: 'Theo mặc định xuất thân', hint: 'Cha mẹ, anh chị em và sư phụ sinh theo đúng luật gốc.' },
  { value: 'truong_tho', label: 'Người thân trường thọ (+120 năm thọ, hảo cảm +25)', hint: 'Giữ nguyên cảnh giới gốc nhưng kéo dài thọ nguyên để người thân không mất sớm sinh tâm ma.' },
  { value: 'the_gia', label: 'Thế gia Tu tiên (Cha mẹ Trúc Cơ · Sư phụ Kết Đan)', hint: 'Nâng cảnh giới người thân lên Trúc Cơ/Kết Đan, thêm thọ và sẵn hảo cảm cao.' },
  { value: 'tong_mon', label: 'Danh môn Hộ đạo (Cha mẹ Kết Đan · Sư phụ Nguyên Anh)', hint: 'Người thân đạt Kết Đan, Sư phụ đạt Nguyên Anh, thọ dày, có chỗ dựa cực vững.' },
  { value: 'tu_chinh', label: 'Tự đặt cảnh giới & thọ nguyên người thân', hint: 'Tự chọn riêng cảnh giới, số năm thọ thêm và mức hảo cảm khởi đầu.' },
];

// Chú giải chiến thuật rút gọn từ Vạn Kiếp Cẩm Nang cho từng Linh căn / Thể chất
export const CAM_NANG_LINH_CAN = {
  'linh_can.vo': 'Không có hệ ngũ hành: muốn bước vào Luyện Khí cần công pháp dẫn khí hoặc dựa vào Thể tu / Khôi lỗi.',
  'linh_can.phe': 'Thử thách khổ tu: tốc độ tu chỉ ×0,3 và đột phá −20%, cần chuẩn bị kỹ đan dược và đạo tâm.',
  'linh_can.tap': '3–4 hệ lẫn lộn nên dễ tốn lượt tẩy tủy; nên sớm gom công pháp về 1–2 hệ chủ lực.',
  'linh_can.song': 'Cân bằng nhất khi chơi thường: 2 hệ tương sinh dễ ghép bộ đồ và xếp lưới kinh mạch đẹp.',
  'linh_can.thien': 'Lưới gần như 1 màu duy nhất, tốc độ tu ×1,3 và +1 bậc phẩm đột phá — dễ đạt Thượng/Hoàn Mỹ.',
  'linh_can.bien_di': 'Mạnh ngang Thiên linh căn; ô biến dị nhận luôn mảnh hệ gốc như cùng màu (Mộc với Lôi/Phong, Thủy với Băng/Ám).',
  'linh_can.ngu_hanh': 'Đủ 5 hệ, mảnh đặt lệch hệ không bao giờ sinh điểm nghịch; cực kỳ linh hoạt cho lối chơi đa hệ & Ngũ Hành Ý cảnh.',
};

export const CAM_NANG_THE_CHAT = {
  'the_chat.pham_the': 'Khuôn kinh mạch cân đối, +5% khí huyết & +5% tốc độ tu — an toàn cho mọi lối chơi.',
  'the_chat.kiem_cot': 'Trấn phái Kiếm tu: tăng 25% uy lực kiếm chiêu và nới trần kinh lộ lên 7.',
  'the_chat.hoang_co': 'Thể chất Thánh thể siêu trâu: +50% khí huyết, mỗi cảnh giới Hoàn Mỹ cộng thêm 5% khí huyết, giảm nửa phản phệ.',
  'the_chat.thiet_cot': 'Chuyên Thể tu: +30% khí huyết, +15% uy lực thể chiêu và tăng hộ thể.',
  'the_chat.bach_thao': 'Thiên mệnh Đan sư: +6 điểm luyện đan, tăng hiệu quả đan trong trận và giảm kháng dược.',
  'the_chat.cuu_am': 'Cực mạnh đường Băng (+18% uy lực, +20% tốc độ tu) nhưng thọ phàm nhân gốc chỉ 30 — cần sớm bước vào Luyện Khí!',
  'the_chat.liet_duong': 'Thiên hướng Hỏa & Dị hỏa: tăng uy lực hệ Hỏa, kháng Hỏa tốt, dễ hòa hợp Dị hỏa.',
  'the_chat.van_doc': 'Trùm Độc đạo: tăng tầng độc, uy lực độc và hồi phục từ độc, nhưng giảm hiệu quả đan thường.',
  'the_chat.cuu_u': 'Thiên hướng Ám & Tà đạo: +25% uy lực Ám, đoạt sinh hồi khí huyết cực mạnh.',
  'the_chat.huyen_vu': 'Phòng thủ đỉnh cao: tăng mạnh hộ thể, trần hộ thể và kháng hiệu ứng, đổi lại tốc độ tu chậm hơn 15%.',
  'the_chat.thu_tam': 'Chuyên Ngự linh: giảm 20% tiêu hao ngự lực cho Thú và Trùng, dễ nuôi đàn linh thú mạnh.',
  'the_chat.tu_loi': 'Chuyên hệ Lôi: +25% uy lực Lôi, hợp với Biến dị Lôi linh căn và Dị hỏa hệ Lôi.',
  'the_chat.thanh_phong': 'Chuyên hệ Phong: nới trần kinh lộ lên 6, ra chiêu nhanh, hợp ám khí & kiếm pháp nhanh.',
  'the_chat.nhuoc_thuy': 'Chuyên hệ Thủy: kháng Hỏa, tăng hiệu quả đan trận, hợp Dị hỏa hệ Thủy.',
  'the_chat.truong_sinh': 'Chuyên hệ Mộc: giảm kháng dược, kháng độc tốt, tu bền bỉ qua nhiều trăm năm.',
  'the_chat.canh_kim': 'Chuyên hệ Kim & Khí sư: +6 điểm luyện bảo, tăng hộ thể.',
  'the_chat.hau_tho': 'Chuyên hệ Thổ: tăng hộ thể và ngưỡng hộ thể, đánh lì đòn.',
  'the_chat.phat_cot': 'Hợp Phật tu: tăng ngưỡng hộ thể, tâm tính vững vàng chống tâm ma.',
  'the_chat.am_hon': 'Hợp Quỷ đạo & Hồn tu: có nét chiến đấu riêng cho lối chơi gọi hồn.',
  'the_chat.benh_the': 'Thể chất thử thách: giảm 30% thọ nguyên và tăng kháng dược.',
};

// Giải nghĩa human-readable cho các khóa trong `the_chat.dac_tinh`
const DAC_TINH_LABEL = {
  khi_huyet: (v) => `Khí huyết ${fmtPct(v)}`,
  hoan_my_khi_huyet: (v) => `Mỗi cảnh giới Hoàn Mỹ: Khí huyết ${fmtPct(v)}`,
  toc_do: (v) => `Tốc độ tu luyện ${fmtPct(v)}`,
  ho_the: (v) => `Hộ thể ${fmtPct(v)}`,
  ho_the_nguong: (v) => `Ngưỡng hộ thể ${fmtPct(v)}`,
  ho_the_tran: (v) => `Trần hộ thể ${fmtPct(v)}`,
  kiem_uy_luc: (v) => `Uy lực kiếm chiêu ${fmtPct(v)}`,
  the_uy_luc: (v) => `Uy lực thể chiêu ${fmtPct(v)}`,
  kinh_lo_toi_da: (v) => `Trần kinh lộ tối đa: ${v}`,
  khang_hieu_ung: (v) => `Kháng hiệu ứng ${fmtPct(v)}`,
  khang_hoa: (v) => `Kháng Hỏa ${fmtPct(v)}`,
  khang_bang: (v) => `Kháng Băng ${fmtPct(v)}`,
  khang_doc: (v) => `Kháng Độc ${fmtPct(v)}`,
  duoc_khang: (v) => `Giảm kháng dược ${fmtPct(v)}`,
  dan_tran: (v) => `Hiệu quả đan trong trận ${fmtPct(v)}`,
  doc_uy_luc: (v) => `Uy lực Độc ${fmtPct(v)}`,
  doc_tang: (v) => `Tầng Độc cộng thêm: +${v}`,
  doc_duong: (v) => `Độc dưỡng hồi huyết ${fmtPct(v)}`,
  doat_sinh: (v) => `Đoạt sinh ${fmtPct(v)}`,
  ep_am: (v) => `Ép ô Ám trên lưới ${fmtPct(v)}`,
  ep_bang: (v) => `Ép ô Băng trên lưới ${fmtPct(v)}`,
  than_am: () => 'Thân mang âm khí',
  phan_phe: (v) => `Hệ số phản phệ ×${v}`,
  tho_nhan: (v) => `Thọ nguyên ${fmtPct(v)}`,
  tho_pham_nhan: (v) => `Thọ phàm nhân cố định: ${v} tuổi`,
  uy_luc_he: (obj) =>
    Object.entries(obj)
      .map(([h, v]) => `Uy lực ${TEN_HE[h] ?? h} ${fmtPct(v)}`)
      .join(' · '),
  craft_points: (obj) => {
    const map = { luyen_dan: 'Luyện đan', che_phu: 'Chế phù', luyen_bao: 'Luyện bảo', tran_phap: 'Trận pháp' };
    return Object.entries(obj)
      .map(([k, v]) => `Điểm ${map[k] ?? k} +${v}`)
      .join(' · ');
  },
  giam_ngu_luc: (obj) => {
    const map = { thu: 'Yêu thú', linh_thu: 'Linh thú', trung: 'Cổ trùng', khoi_loi: 'Khôi lỗi', thi: 'Thi khôi', hon: 'Quỷ hồn' };
    return Object.entries(obj)
      .map(([k, v]) => `Giảm ngự lực ${map[k] ?? k} ${Math.round(v * 100)}%`)
      .join(' · ');
  },
};

function fmtPct(v) {
  const n = Math.round(Number(v) * 100);
  return `${n >= 0 ? '+' : ''}${n}%`;
}

export function describeTheChatStats(def) {
  if (!def) return '';
  const parts = [];
  const dt = def.dac_tinh || {};
  for (const [k, v] of Object.entries(dt)) {
    const fn = DAC_TINH_LABEL[k];
    if (fn) parts.push(fn(v));
  }
  if (def.golden_core) parts.push(`Kim đan riêng: «${def.golden_core}»`);
  if (Array.isArray(def.net) && def.net.length) parts.push(`Có ${def.net.length} nét chiến đấu đặc hữu`);
  return parts.join(' · ');
}

export function describeLinhCanStats(def) {
  if (!def) return '';
  const parts = [];
  if (def.toc_do != null) parts.push(`Tốc độ tu ×${def.toc_do}`);
  if (def.dot_pha) parts.push(`Đột phá ${fmtPct(def.dot_pha)}`);
  if (def.bac_dot_pha) parts.push(`Bậc phẩm đột phá ${def.bac_dot_pha > 0 ? '+' : ''}${def.bac_dot_pha}`);
  if (def.xam != null) parts.push(`Tỉ lệ ô xám ${Math.round(def.xam * 100)}%`);
  if (def.tong_mon) parts.push(`Tuyển tông môn ${def.tong_mon > 0 ? '+' : ''}${def.tong_mon}`);
  return parts.join(' · ');
}

export function createDefaultConfig() {
  return {
    enabled: false,
    // Căn cơ & Linh căn
    linhCanPham: '', // '' = để game bốc tự nhiên
    linhCanHe: [], // mảng hệ đích danh nếu chọn phẩm
    statMode: 'mac_dinh', // 'mac_dinh' | 'tu_dat'
    chiSo: {
      can_cot: 12,
      than_phap: 12,
      than_thuc: 12,
      ngo_tinh: 12,
      khi_van: 12,
      dao_tam: 12,
    },
    kinhMachMode: 'mac_dinh',
    tucTueBonus: 0, // +0% .. +500%
    thoThem: 0, // +năm thọ nguyên
    dotPhaBonus: 0, // +0% .. +50%
    tuoiKhoiDau: 0, // 0 = mặc định
    canhGioiKhoiDau: 0, // 0 = Phàm nhân
    // Thể chất & Huyết mạch
    theChat: '', // '' = tự nhiên
    daTheChat: false,
    extraTheChat: [], // id các thể chất phụ / huyết mạch
    customKhuon: '', // '' = dùng khuôn của Thể chất chính
    // Thân thế & Gia phả
    xuatThan: '',
    gioiTinh: '', // '' | 'nam' | 'nu'
    ten: '',
    quocGia: '',
    slotKhoiDau: '',
    duongTu: '',
    noGateFees: false,
    giaPhaMode: 'mac_dinh',
    giaPhaCustom: { canhGioi: 2, thoThem: 120, haoCamThem: 30 },
    // Phá giới hạn Bến Vong Xuyên & Hành trang
    freeThienMenh: true,
    keepRandomBonus: true,
    unlimitedRelicCarry: true,
    ngheKhoiDau: [], // ['luyen_dan', 'che_phu', 'luyen_bao', 'tran_phap']
    linhThachThem: 0,
    hanhTrang: [], // [{ id, qty }]
  };
}

export const BUILTIN_PRESETS = [
  {
    id: 'kiem_tu_thien_kieu',
    ten: 'Kiếm Tu Thiên Kiêu',
    moTa: 'Thiên linh căn hệ Kim · Kiếm Cốt · chỉ số thiên tư 15 · Kinh mạch khai khiếu · Gia tộc tu tiên.',
    patch: {
      enabled: true,
      linhCanPham: 'thien',
      linhCanHe: ['kim'],
      theChat: 'the_chat.kiem_cot',
      daTheChat: false,
      extraTheChat: [],
      customKhuon: '',
      xuatThan: 'hau_boi_tong_mon',
      statMode: 'tu_dat',
      chiSo: { can_cot: 14, than_phap: 16, than_thuc: 14, ngo_tinh: 16, khi_van: 14, dao_tam: 15 },
      kinhMachMode: 'it_xam',
      giaPhaMode: 'the_gia',
      freeThienMenh: true,
      keepRandomBonus: true,
      unlimitedRelicCarry: true,
      linhThachThem: 300,
    },
  },
  {
    id: 'dan_su_truong_sinh',
    ten: 'Đan Sư Trường Sinh',
    moTa: 'Song linh căn Mộc–Hỏa · Bách Thảo thể + Trường Sinh thể · sẵn Luyện đan · người thân trường thọ.',
    patch: {
      enabled: true,
      linhCanPham: 'song',
      linhCanHe: ['moc', 'hoa'],
      theChat: 'the_chat.bach_thao',
      daTheChat: true,
      extraTheChat: ['the_chat.truong_sinh'],
      customKhuon: '',
      xuatThan: 'hoc_do_dan_phong',
      statMode: 'tu_dat',
      chiSo: { can_cot: 13, than_phap: 12, than_thuc: 15, ngo_tinh: 18, khi_van: 16, dao_tam: 15 },
      kinhMachMode: 'it_xam',
      giaPhaMode: 'truong_tho',
      ngheKhoiDau: ['luyen_dan'],
      thoThem: 40,
      freeThienMenh: true,
      keepRandomBonus: true,
      unlimitedRelicCarry: true,
      linhThachThem: 500,
    },
  },
  {
    id: 'loi_dao_hoang_co',
    ten: 'Hoang Cổ Lôi Tôn (Đa Thể Chất)',
    moTa: 'Biến dị Lôi linh căn · Hoang Cổ Thánh Thể kiêm Tử Lôi Thể & Thiết Cốt · Tiên Thiên Thánh Mạch.',
    patch: {
      enabled: true,
      linhCanPham: 'bien_di',
      linhCanHe: ['loi'],
      theChat: 'the_chat.hoang_co',
      daTheChat: true,
      extraTheChat: ['the_chat.tu_loi', 'the_chat.thiet_cot'],
      customKhuon: '',
      xuatThan: 'chuyen_the',
      statMode: 'tu_dat',
      chiSo: { can_cot: 20, than_phap: 18, than_thuc: 18, ngo_tinh: 18, khi_van: 18, dao_tam: 18 },
      kinhMachMode: 'thong_suot',
      giaPhaMode: 'tong_mon',
      tucTueBonus: 50,
      freeThienMenh: true,
      keepRandomBonus: true,
      unlimitedRelicCarry: true,
      linhThachThem: 1000,
    },
  },
  {
    id: 'yeu_huyet_chi_ton',
    ten: 'Yêu Huyết Chí Tôn',
    moTa: 'Biến dị Băng linh căn · Giao Huyết kiêm Thú Tâm Thể · sẵn ngự thú mạnh, đánh đàn áp đảo.',
    patch: {
      enabled: true,
      linhCanPham: 'bien_di',
      linhCanHe: ['bang'],
      theChat: 'the_chat.huyet_giao',
      daTheChat: true,
      extraTheChat: ['the_chat.thu_tam'],
      customKhuon: '',
      xuatThan: 'tan_tu',
      statMode: 'tu_dat',
      chiSo: { can_cot: 17, than_phap: 15, than_thuc: 18, ngo_tinh: 14, khi_van: 16, dao_tam: 14 },
      kinhMachMode: 'it_xam',
      giaPhaMode: 'truong_tho',
      freeThienMenh: true,
      keepRandomBonus: true,
      unlimitedRelicCarry: true,
      linhThachThem: 400,
    },
  },
  {
    id: 'ngu_hanh_toan_tai',
    ten: 'Ngũ Hành Toàn Tài (Tứ Nghệ)',
    moTa: 'Ngũ hành linh căn không sinh điểm nghịch · mở đủ 4 nghề Đan–Phù–Khí–Trận · không lo lệ phí thành.',
    patch: {
      enabled: true,
      linhCanPham: 'ngu_hanh',
      linhCanHe: ['kim', 'moc', 'thuy', 'hoa', 'tho'],
      theChat: 'the_chat.pham_the',
      daTheChat: true,
      extraTheChat: ['the_chat.bach_thao', 'the_chat.canh_kim'],
      customKhuon: '',
      xuatThan: 'the_gia',
      statMode: 'tu_dat',
      chiSo: { can_cot: 15, than_phap: 15, than_thuc: 16, ngo_tinh: 18, khi_van: 16, dao_tam: 16 },
      kinhMachMode: 'thong_suot',
      giaPhaMode: 'the_gia',
      ngheKhoiDau: ['luyen_dan', 'che_phu', 'luyen_bao', 'tran_phap'],
      noGateFees: true,
      freeThienMenh: true,
      keepRandomBonus: true,
      unlimitedRelicCarry: true,
      linhThachThem: 800,
    },
  },
  {
    id: 'pham_nhan_nghich_thien',
    ten: 'Phàm Nhân Nghịch Thiên',
    moTa: 'Trải nghiệm leo từ chân đất: Tạp linh căn, Phàm thể, xuất thân nhà nông nhưng Khí vận & Ngộ tính đỉnh cao, gia đình trường thọ.',
    patch: {
      enabled: true,
      linhCanPham: 'tap',
      linhCanHe: ['moc', 'thuy', 'hoa'],
      theChat: 'the_chat.pham_the',
      daTheChat: false,
      extraTheChat: [],
      customKhuon: '',
      xuatThan: 'nong_dan',
      statMode: 'tu_dat',
      chiSo: { can_cot: 11, than_phap: 11, than_thuc: 12, ngo_tinh: 18, khi_van: 20, dao_tam: 18 },
      kinhMachMode: 'mac_dinh',
      giaPhaMode: 'truong_tho',
      freeThienMenh: true,
      keepRandomBonus: true,
      unlimitedRelicCarry: true,
      linhThachThem: 50,
    },
  },
];
