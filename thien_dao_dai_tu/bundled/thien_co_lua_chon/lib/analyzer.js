// Phân tích ChoicePreview chính thức của game: phân loại Rủi ro & Bẫy, giải mã 30+ hiệu ứng & nhánh thắng/thua
import { stripRichMarkers } from './glossary.js';

export const MOD_ID = 'thien_co_lua_chon';
const KEY_CFG = `mod:${MOD_ID}:cfg`;

export function loadCfg() {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY_CFG) || 'null');
    const migrated = raw?.catOverlayMigration === '2027-01-01';
    return {
      enabled: raw?.enabled !== false,
      showChainHint: raw?.showChainHint !== false,
      showEnemyDropsOnHover: raw?.showEnemyDropsOnHover !== false,
      autoHideWhenMeoReveal: migrated ? raw?.autoHideWhenMeoReveal === true : false,
    };
  } catch {
    return { enabled: true, showChainHint: true, showEnemyDropsOnHover: true, autoHideWhenMeoReveal: false };
  }
}

export function saveCfg(cfg) {
  try {
    localStorage.setItem(KEY_CFG, JSON.stringify({ ...cfg, catOverlayMigration: '2027-01-01' }));
  } catch {}
}

const STAT_LABEL = {
  can_cot: 'Căn cốt',
  than_phap: 'Thân pháp',
  than_thuc: 'Thần thức',
  ngo_tinh: 'Ngộ tính',
  khi_van: 'Khí vận',
  dao_tam: 'Đạo tâm',
  tam_ma: 'Tâm ma',
};

const PROF_LABEL = {
  luyen_dan: 'Luyện đan',
  che_phu: 'Chế phù',
  luyen_bao: 'Luyện bảo',
  tran_phap: 'Trận pháp',
  tay_nghe: 'Tay nghề',
};

const LOI_CHOI_LABEL = {
  dieu_tra: 'Mở điều tra phá án',
  thuong_luong: 'Mở thương lượng',
  ban_bac: 'Mở bàn bạc',
  dau_tri: 'Mở đấu trí',
  truy_duoi: 'Mở truy đuổi',
  pha_tran: 'Mở phá trận',
};

const DANH_PHAN_LABEL = {
  bang_huu: 'Bằng hữu',
  su_phu: 'Sư phụ',
  de_tu: 'Đệ tử',
  dao_lu: 'Đạo lữ',
  ke_thu: 'Kẻ thù',
};

const EFFECT_META_KEYS = new Set([
  'if', 'log', 'say', 'loi', 'ten', 'text', 'muc', 'kem', 'co_luat', 'khong_gay_thu', 'xu_tri', 'tu_chien',
  // Các khóa kỹ thuật nội bộ / điều kiện / trùng lặp với summary của game 0.3.7c -> ẩn khỏi dòng gợi ý
  'flag', 'unflag', 'node_flag', 'noi_flag', 'meta_flag', 'not_flag', 'not_node_flag', 'not_noi_flag',
  'ghi_nam', 'repeat_choices', 'set_var', 'var', 'dem_gan', 'bat_buoc', 'time', 'pick_one', 'weight', 'id',
  'all', 'any', 'not', 'co_bien', 'khong_bien', 'ngau_nhien', 'cach_nam', 'ngay', 'nam', 'thang', 'so', 'bac', 'nhan', 'tddt_leave_portable_cave',
]);

const HANDLED_EFFECT_KEYS = new Set([
  'combat', 'add_item', 'remove_item', 'roi_quy', 'roi_toc', 'roi_ho', 'mua', 'doi', 'linh_ngo',
  'thach_dau', 'sect_spar', 'goto_encounter', 'goto_scene', 'loi_choi', 'luyen_thu',
  'tu_luyen', 'kinh_nghiem_nghe', 'truyen_don_phuong', 'y_canh', 'break_obstacle',
  'treo_thuong_xong', 'ket_thuc_the_cuc', 'phuc_phan', 'danh_vong_lap', 'hung_thinh',
  'hung_thinh_doi_phuong', 'nhan_khach_khanh', 'lore', 'npc_danh_phan', 'mortal_stat',
  'chi_so_quan_ly', 'cong_pha_phu_de', 'plant_seed', 'roi_mon_phai', 'npc_truc_xuat',
  'ghi_thu', 'fail_chain', 'tam_ma', 'chi_so', 'thuong_the', 'injury', 'tho_nguyen',
  'burn_lifespan', 'truy_na', 'wanted', 'mat_do', 'goto', 'scene', 'start_chain',
  'advance_chain', 'qua_cua', 'seed_karma',
  // Game summary đã hiển thị sẵn số liệu đã quy đổi theo cảnh giới cho các khóa này (tránh hiện trùng dạng thô như Tu vi -40 · Tu vi: -4)
  'linh_thach', 'npc_relation', 'tu_vi', 'stage_cultivation', 'dao_tam', 'danh_vong', 'nghiep', 'cong_hien', 'khi_van', 'time',
]);

const HALL_LABEL = {
  law: 'Đường Chấp pháp',
  chap_phap: 'Đường Chấp pháp',
  pill: 'Đan đường',
  dan: 'Đan đường',
  craft: 'Khí đường',
  khi: 'Khí đường',
  talisman: 'Phù đường',
  phu: 'Phù đường',
  array: 'Trận đường',
  tran: 'Trận đường',
  war: 'Chiến đường',
  treasury: 'Bảo khố',
  mission: 'Nhiệm vụ đường',
};

const EFFECT_LABELS = {
  linh_thach: 'Linh thạch',
  time: 'Thời gian',
  flag: 'Cờ sự kiện',
  unflag: 'Xóa cờ',
  repeat_choices: 'Lặp lựa chọn',
  npc_relation: 'Quan hệ NPC',
  tu_vi: 'Tu vi',
  dao_tam: 'Đạo tâm',
  danh_vong: 'Danh vọng',
  nghiep: 'Nghiệp',
  cong_hien: 'Cống hiến',
  mortal_mark: 'Dấu đời phàm',
  stage_cultivation: 'Tu vi tiểu cảnh',
  self_defense: 'Tự vệ',
  stat: 'Chỉ số',
  khi_van: 'Khí vận',
  nhan_vat_chi: 'Chỉ số nhân vật',
  gate_lock: 'Khóa cửa',
  quan_he_the_luc: 'Quan hệ thế lực',
  nghia_vu_dem: 'Đếm nghĩa vụ',
  npc_menh_do: 'Mệnh đồ NPC',
  lap_cong: 'Lập công',
  proxy_errand: 'Sai vặt thay',
  worn: 'Đã mặc',
  nghe_tin: 'Nghe tin',
  keo_be: 'Kéo bè',
  uu_tien: 'Ưu tiên',
  uu_the: 'Ưu thế',
  bo_tron: 'Bỏ trốn',
  nhan_toi: 'Nhận tội',
  npc: 'NPC',
  heal: 'Chữa trị',
  chi_diem_xong: 'Chỉ điểm xong',
  npc_chet: 'NPC chết',
  tranh_co_duyen: 'Tranh cơ duyên',
  tin_tong: 'Tin tông',
  tribe_pledge: 'Khế tộc',
  giai_thu: 'Giải thù',
  ket_cuc_trieu_dinh: 'Kết cục triều đình',
  heaven_chosen: 'Người được trời chọn',
  viec_rieng: 'Việc riêng',
  thanh_tuu: 'Thành tựu',
  nhan: 'Nhận',
  dem_gan: 'Đếm gần',
  pham_quy: 'Phẩm quý',
  gia_nhap_mon_phai: 'Gia nhập môn phái',
  lam_ngo_khach_khanh: 'Làm khách khanh',
  thuong_toi_da: 'Thưởng tối đa',
  mortal_reveal: 'Lộ thân phàm',
  ban_loai: 'Bán theo loại',
  san_nghiep_dung: 'Dựng sản nghiệp',
  npc_dong_hanh: 'NPC đồng hành',
  ban: 'Bán',
  mat_dac_san: 'Mất đặc sản',
  danh_nghe: 'Danh nghề',
  npc_giet: 'NPC bị giết',
  vao_bi_canh: 'Vào bí cảnh',
  cuop_nop: 'Cướp nộp',
  luan_dao_moi: 'Mời luận đạo',
  npc_trong_thuong: 'NPC trọng thương',
  tao_thien_tai: 'Tạo thiên tai',
  roi_toc: 'Rời tộc',
  roi_ho: 'Rời gia tộc',
  luyen_che: 'Luyện chế',
  ket_cuc_dai_chien: 'Kết cục đại chiến',
  npc_tinh_y: 'NPC tình ý',
  caravan_reclaim: 'Đòi thương đội',
  dau_chuyen: 'Đầu chuyện',
  nghi_su_xong: 'Nghị sự xong',
  phe_ung_vien: 'Phê ứng viên',
  tin_vat_toc: 'Tin vật tộc',
  gate_ending: 'Kết cục cửa',
  mortal_family: 'Gia đình phàm',
  day_sang_khu_ke: 'Đẩy sang khu kế',
  ho_son: 'Hộ sơn',
  gui_con_nhap_tong: 'Gửi con nhập tông',
  tribe_gift: 'Quà tộc',
  ta_gay_su: 'Phe ta gây sự',
  truyen_cong: 'Truyền công',
  bat_buoc: 'Bắt buộc',
  san_nghiep_thu: 'Thu sản nghiệp',
  npc_phe: 'Phế tu vi NPC',
  vuot_bien: 'Vượt biển',
  overlord: 'Chúa tể',
  be_quan: 'Bế quan',
  dinh_phai: 'Định phái',
  do_ghen: 'Dò ghen',
  npc_dau_hieu: 'Dấu hiệu NPC',
  chien_su_xong: 'Chiến sự xong',
  lap_the_luc: 'Lập thế lực',
  cau_vien: 'Cầu viện',
  gate_settle: 'An cư cửa',
  revive_sect: 'Phục tông',
  ket_qua: 'Kết quả',
  contest_enter: 'Vào thi',
  npc_tang: 'NPC tặng',
  caravan_exposed: 'Thương đội bại lộ',
  hop_muu: 'Họp mưu',
  khach_khanh_tong: 'Khách khanh tông',
  lo_toi_kin: 'Lộ tội kín',
  tra_do_tinh_that: 'Trả đồ tĩnh thất',
  xet_an: 'Xét án',
  tranh_co_duyen_ket: 'Kết thúc tranh cơ duyên',
  clouds: 'Biến động thiên tượng',
  faction_prosperity: 'Thịnh thế lực',
  awe_spare: 'Tha mạng',
  mo_quan_ly: 'Mở quản lý',
  y_canh_tay: 'Lĩnh ngộ ý cảnh',
  giu_nui: 'Giữ núi',
  lo_ta_phai: 'Lộ tà phái',
  gui_con_vao_tong: 'Gửi con vào tông',
  nhan_ho_toc: 'Nhận hộ tộc',
  to_the_death: 'Tử chiến tới chết',
  npc_depart: 'NPC rời đi',
  set_var: 'Đặt biến',
  mo_loi_tat: 'Mở lối tắt',
  awe_pardon: 'Tha tội',
  moi_phai_xong: 'Mời phái xong',
  adopt_child: 'Nhận con',
  trung_ket: 'Chung kết',
  hen_tai: 'Hẹn tái ngộ',
  npc_coach: 'NPC chỉ điểm',
  mo_truyen_tong: 'Mở trận truyền tống',
  lap_the_luc_ta: 'Khai sơn lập phái',
  giu_phu: 'Giữ phủ',
  len_tong_chu: 'Lên tông chủ',
  san_nghiep_phi: 'Sản nghiệp phí',
  ban_dac_san: 'Bán đặc sản',
  tu_thu: 'Tự thú',
  lose_stones: 'Mất linh thạch',
  be_quan_thap: 'Bế quan thấp',
  nuoc_ve: 'Nước về',
  ra_tay_chay: 'Ra tay chạy',
  reveal: 'Lộ',
  contest_watch: 'Xem thi',
  dai_hoi_nhan_thuong: 'Đại hội nhận thưởng',
  kho_tu_sam_hoi: 'Khổ tu sám hối',
  lap_dong_phu: 'Lập động phủ',
  npc_change: 'NPC đổi',
  doi_ten_con: 'Đổi tên con',
  ho_phap: 'Hộ pháp',
  nghe_bang: 'Nghe bang',
  ghi_thi_tuyen: 'Ghi thi tuyển',
  mat_kho: 'Mất kho',
  npc_ghi_nho: 'NPC ghi nhớ',
  nhap_gia: 'Nhập gia',
  tuyen_gia_chu: 'Tuyển gia chủ',
  poach_claim: 'Tranh quyền',
  join_faction: 'Gia nhập phe',
  loai_ung_cu: 'Loại ứng cử',
  sect_spar: 'Luận bàn tông',
  sect_realm_contest: 'Thi cương vực',
  chuoc_toi: 'Chuộc tội',
  nang_an: 'Nâng án',
  grid_damage: 'Hỏng ô',
  ghe_noi_con: 'Ghé nơi con',
  hoc_don_phuong: 'Học đan phương',
  gate_step_through: 'Bước qua cửa',
  pha_luat_hiep: 'Phá luật hiệp ước',
  pha_luat_loi: 'Phá luật lỗi',
  ti_thi_thang: 'Tỉ thí thắng',
  tru_ma_ransom: 'Trừ ma chuộc tội',
  tieu_canh_gioi: 'Tiểu cảnh giới',
  dai_hoi_ket_qua: 'Kết quả đại hội',
  tram_tam_ma: 'Trảm tâm ma',
  be_quan_tiep: 'Bế quan tiếp',
  be_quan_thoi: 'Dừng bế quan',
  di_hoa: 'Dị hỏa',
  cho_mua_thuoc: 'Chợ mua thuốc',
  npc_muon: 'NPC mượn',
  song_tu: 'Song tu',
  cau_tu: 'Cầu tu',
  ap_che_tam_ma: 'Áp chế tâm ma',
  bo_dong_phu: 'Bỏ động phủ',
  chien_dich_ket: 'Kết thúc chiến dịch',
  festival_guest_join: 'Khách hội vào',
  festival_guest_leave: 'Khách hội rời',
  phan_gia: 'Phân gia',
  bong_khach_khanh: 'Bổng khách khanh',
  phieu_khach: 'Phiếu khách',
  phe_tong_chu: 'Phế tông chủ',
  move_manor: 'Dời phủ',
  len_lao_to: 'Lên lão tổ',
  ask_consort: 'Hỏi đạo lữ',
  do_duong: 'Đỡ đường',
  ky_uc_kiep_truoc: 'Ký ức kiếp trước',
  ve_su_mon: 'Về sư môn',
  nghe_chuyen_cu: 'Nghe chuyện cũ',
  linh_bong_loc: 'Linh bổng lộc',
  thanh_tich: 'Thành tích',
  doi_nghia_vu: 'Đổi nghĩa vụ',
  be_quan_linh_mach: 'Bế quan linh mạch',
  dai_bi_ket_qua: 'Kết quả đại tỉ',
  mo_nhan_su: 'Mở nhân sự',
  mo_tinh_that: 'Mở tĩnh thất',
  heal_cell: 'Chữa ô',
  thu_do_de: 'Thu đồ đệ',
  send_concubine_home: 'Đưa thiếp về nhà',
  nhan_hau_can: 'Nhận làm hầu cận',
  tien_cu: 'Tiến cử nội môn',
  chon_chuc_duong: 'Nhận chức đường',
  // Toàn bộ khóa hành động / màn hình / sự kiện bổ sung từ dữ liệu thật 0.3.7c
  dot_pha: 'Xung kích đột phá',
  mo_kho: 'Mở kho đồ',
  linh_dien: 'Mở linh điền & sơn trang',
  tran_nhan: 'Mở trận nhãn',
  truyen_tong: 'Mở trận truyền tống',
  nang_kho: 'Nâng cấp kho đồ',
  nang_linh_dien: 'Khai thêm luống linh điền',
  khai_phu: 'Khai lập động phủ',
  bo_phu: 'Bỏ động phủ',
  mo_cua_hang: 'Mở cửa hàng',
  mo_luyen_che: 'Mở luyện chế',
  mo_dot_pha: 'Mở đột phá',
  mo_ngu_linh: 'Mở ngự linh',
  mo_di_hoa: 'Mở dị hỏa',
  mo_ban_menh: 'Mở bản mệnh pháp bảo',
  mo_kinh_mach: 'Mở kinh mạch',
  san_yeu: 'Săn yêu thú',
  treo_thuong: 'Mở bảng treo thưởng',
  demand_board: 'Mở bảng thu mua',
  training_room: 'Vào tĩnh thất tu luyện',
  workshop: 'Mở xưởng luyện chế',
  barter: 'Trao đổi vật phẩm',
  give_pill: 'Tặng đan dược',
  abyss_rest: 'Nghỉ ngơi hồi phục',
  blood_rite: 'Huyết tế',
  beast_union: 'Khế ước linh thú',
  become_heir: 'Lập làm người thừa kế',
  border_feud: 'Tranh chấp biên cảnh',
  brushwork: 'Luyện thư họa',
  cultivation_share: 'Truyền thụ tu vi',
  dai_hoi_dang_ky: 'Đăng ký đại hội',
  defeat_wild_master: 'Đánh bại cao thủ',
  diet_the_luc: 'Diệt thế lực',
  elder_enter: 'Tiến vào trưởng lão viện',
  gate_crack: 'Phá khe cổng',
  gate_herb: 'Hái dược tại cổng',
  hire_gate_brew: 'Thuê ủ rượu/trà',
  khao_hach: 'Khảo hạch',
  lap_tru: 'Lập trụ sở',
  livelihood: 'Sinh kế phàm trần',
  long_task: 'Nhận nhiệm vụ dài hạn',
  lost_souls: 'Hồn phách lạc lối',
  mortal_life_start: 'Khởi đầu kiếp phàm',
  mortal_plot_end: 'Khép lại tuyến phàm trần',
  mortal_turn: 'Trải qua năm tháng phàm trần',
  mortal_work: 'Làm việc phàm trần',
  move_sect: 'Dời tông môn',
  nhan_quoc_su: 'Nhận chức Quốc sư',
  npc_gap: 'Gặp gỡ NPC',
  npc_thua: 'NPC chịu thua',
  npc_tra_no: 'NPC trả nợ',
  pha_linh_dien: 'Phá linh điền',
  pha_tron: 'Phá trận',
  raid: 'Đột kích',
  release: 'Thả đi',
  robbed: 'Bị cướp',
  san_nghiep: 'Quản lý sản nghiệp',
  seated_elder: 'Ngồi ghế trưởng lão',
  settle: 'An cư',
  spare: 'Tha mạng',
  strike_mortal: 'Ra tay với phàm nhân',
  tang_dich_chien: 'Tăng chiến lực địch',
  tang_doi_phuong: 'Tăng lực phe địch',
  tang_the_luc: 'Tăng thực lực thế lực',
  tang_the_luc_ta: 'Tăng thực lực phe ta',
  thoi_lam_nguoi_nha: 'Thôi làm người nhà',
  tortoise_heir: 'Kế thừa Huyền Quy',
  tortoise_lifespan: 'Tăng thọ nguyên Huyền Quy',
  tra_lenh_bai: 'Trả lệnh bài',
  tranh_minh_chu: 'Tranh ngôi Minh chủ',
  tu_choi_honor: 'Từ chối vinh danh',
  tu_choi_quoc_su: 'Từ chối chức Quốc sư',
  unlock_cell: 'Mở ô kinh mạch',
  uy_danh: 'Uy danh',
  van_bao: 'Vạn Bảo Các',
  vuot_canh_gioi: 'Vượt cảnh giới',
  yeu_trieu: 'Yêu triều',
  dong_cua: 'Đóng màn hình',
  ket_thuc: 'Kết thúc sự kiện',
  tddt_open_ban_menh: 'Mở Kho Bản Mệnh Pháp Bảo',
};

function resolveIdName(tt, raw) {
  const s = resolveTemplateRef(tt, raw);
  if (!s || typeof s !== 'string') return '';
  if (s.includes('{')) return s;
  if (s.startsWith('enemy.')) return tt?.content?.enemies?.get?.(s)?.ten || s;
  if (s.startsWith('npc.')) {
    const liveNpc = tt?.state?.()?.run?.npc?.[s];
    if (liveNpc?.ten || liveNpc?.name) return liveNpc.ten || liveNpc.name;
    const npc = tt?.content?.npcs?.get?.(s);
    const fallback = tt?.content?.npc?.get?.(s);
    return npc?.ten || npc?.name || fallback?.ten || fallback?.name || 'NPC';
  }
  if (s.startsWith('item.')) return tt?.content?.items?.get?.(s)?.ten || s;
  if (s.startsWith('enc.')) return tt?.content?.encounters?.get?.(s)?.ten || s;
  if (s.startsWith('toc.')) return tt?.content?.tocYeu?.get?.(s)?.ten || s;
  return s;
}

const RAW_CODE_RE = /^[a-z0-9]+(?:[._][a-z0-9]+)+$/i;
const EFFECT_VALUE_LABELS = {
  dang_theo: 'ý cảnh đang theo',
  ta: 'Phe ta',
  dich: 'Phe địch',
  ngau_nhien: 'Ngẫu nhiên',
  thang: 'Thắng',
  thua: 'Thua',
  cao: 'Cao',
  vua: 'Vừa',
  thap: 'Thấp',
  cave: 'Động phủ',
  manor: 'Thế gia',
  sect: 'Tông môn',
  linh_mach: 'Linh mạch',
  tong_mon: 'Tông môn',
  the_gia: 'Thế gia',
  dong_phu: 'Động phủ',
  tinh_anh: 'Tinh anh',
  boss: 'Thủ lĩnh',
};

function sanitizeDisplayVal(str) {
  const s = String(str || '').trim();
  if (!s) return '';
  if (s.includes('{') && s.includes('}')) return '';
  if (EFFECT_VALUE_LABELS[s]) return EFFECT_VALUE_LABELS[s];
  if (RAW_CODE_RE.test(s) || s.includes('_')) return '';
  return s;
}

function formatEffectValue(value, tt = null) {
  if (value === undefined || value === null || value === '') return '';
  if (typeof value === 'number') return Number.isFinite(value) ? (value > 0 ? `+${value}` : String(value)) : '';
  if (typeof value === 'boolean') return value ? 'Bật' : 'Tắt';
  if (typeof value === 'string') return sanitizeDisplayVal(resolveIdName(tt, value));
  if (Array.isArray(value)) return value.slice(0, 3).map((x) => formatEffectValue(x, tt)).filter(Boolean).join(', ');
  if (typeof value === 'object') {
    const named = sanitizeDisplayVal(value.ten || value.name || '');
    const resolvedTarget = !named && typeof (value.id || value.npc || value.item || value.faction) === 'string'
      ? sanitizeDisplayVal(resolveIdName(tt, value.id || value.npc || value.item || value.faction))
      : '';
    const numRaw = value.delta ?? value.so ?? value.amount ?? value.val ?? value.value;
    const numStr = typeof numRaw === 'number' && Number.isFinite(numRaw)
      ? (numRaw > 0 ? `+${numRaw}` : String(numRaw))
      : '';
    const labelPart = named || resolvedTarget;
    if (labelPart && numStr) return `${labelPart} ${numStr}`;
    return labelPart || numStr || '';
  }
  return '';
}

const ITEM_KIND_LABELS = {
  dan_duoc: 'Đan dược',
  phu_luc: 'Phù lục',
  phap_khi: 'Pháp khí',
  cong_phap: 'Công pháp',
  nguyen_lieu: 'Nguyên liệu',
  duoc_lieu: 'Dược liệu',
  linh_duoc: 'Linh dược',
  khoang_thach: 'Khoáng thạch',
  yeu_dan: 'Yêu đan',
  dac_san: 'Đặc sản',
  khoi_loi: 'Khôi lỗi',
  tran_ban: 'Trận bàn',
  tui_tru_vat: 'Túi trữ vật',
  phuong_tien: 'Phương tiện',
  linh_thu: 'Linh thú',
  hat_giong: 'Hạt giống',
  bi_tich: 'Bí tịch',
  bao_vat: 'Bảo vật',
  tap_vat: 'Tạp vật',
};

function describeUnknownEffect(key, value, tt = null) {
  if (key === 'ban_loai') {
    if (value && typeof value === 'object') {
      const rawTypes = Array.isArray(value.loai) ? value.loai : (value.loai ? [value.loai] : []);
      const typeNames = rawTypes
        .map((t) => ITEM_KIND_LABELS[t] || sanitizeDisplayVal(t))
        .filter(Boolean);
      const notes = [];
      if (typeof value.giu === 'number' && value.giu > 0) notes.push(`giữ lại ${value.giu}`);
      if (typeof value.he_so === 'number' && value.he_so > 0) notes.push(`giá ×${value.he_so}`);
      const head = typeNames.length ? `Bán ${typeNames.join(', ')}` : 'Bán vật phẩm theo loại';
      return notes.length ? `${head} (${notes.join(' · ')})` : head;
    }
    return 'Bán vật phẩm theo loại';
  }
  if (key === 'vao_bi_canh') {
    const khuon = typeof value === 'object' ? (value?.khuon || value?.id) : (typeof value === 'string' ? value : '');
    const bcTen = khuon ? (tt?.content?.biCanh?.get?.(khuon)?.ten || tt?.content?.realms?.get?.(khuon)?.ten || '') : '';
    return bcTen ? `Vào bí cảnh: ${bcTen}` : 'Vào bí cảnh';
  }
  if (key === 'chon_chuc_duong' && typeof value === 'string') {
    return `Nhận chức: ${HALL_LABEL[value] || sanitizeDisplayVal(value) || 'Đường chủ'}`;
  }
  // Chỉ hiển thị các khóa đã được Việt hóa chuẩn trong EFFECT_LABELS; ẩn hoàn toàn khóa nội bộ chưa định danh (không bao giờ in chuỗi thô snake_case!)
  const label = EFFECT_LABELS[key];
  if (!label) return '';
  if (value === true) return label;
  if (value === false) return '';
  let val = formatEffectValue(value, tt);
  if (key === 'uu_the' && typeof value === 'string') {
    val = value === 'dich' ? 'Địch' : value === 'ta' ? 'Ta' : val;
  } else if (key === 'lap_the_luc_ta' && typeof value === 'string') {
    const ROUTE_LABEL = { cave: 'tại động phủ', manor: 'lập thế gia', sect: 'lập tông môn', linh_mach: 'trên linh mạch' };
    val = ROUTE_LABEL[value] || val;
  } else if (key === 'y_canh_tay' && typeof value === 'string') {
    if (value === 'dang_theo') val = 'ý cảnh đang theo';
    else val = sanitizeDisplayVal(tt?.content?.yCanh?.get?.(value)?.ten || '') || val;
  }
  return val ? `${label}: ${val}` : label;
}

const TRAP_EFFECT_KEYS = new Set([
  'to_the_death', 'tieu_canh_gioi', 'tram_tam_ma',
  'pha_luat_hiep', 'pha_luat_loi', 'tru_ma_ransom', 'thua_thach_dau', 'bo_dong_phu',
  'phan_gia', 'mat_su_mon', 'mat_kho', 'mat_dac_san', 'lose_stones',
]);

function classifyIfCondition(cond) {
  if (!cond) return 'always';
  if (typeof cond === 'string') {
    if (cond === 'won' || cond === 'luyen_thuong' || cond === 'luyen_thanh') return 'won';
    if (cond === 'lost') return 'lost';
    return 'other';
  }
  if (typeof cond === 'object') {
    if (cond.node_flag === 'won') return 'won';
    if (cond.node_flag === 'lost') return 'lost';
    if (Array.isArray(cond.all)) {
      if (cond.all.some((x) => x === 'won' || x?.node_flag === 'won')) return 'won';
      if (cond.all.some((x) => x === 'lost' || x?.node_flag === 'lost')) return 'lost';
    }
  }
  return 'other';
}

function pushUnique(arr, line) {
  if (!line) return;
  if (!arr.includes(line)) arr.push(line);
}

function dedupeRewardLines(lines) {
  const seen = new Set();
  return lines.filter((line) => {
    const key = stripRichMarkers(String(line || ''))
      .toLowerCase()
      .replace(/[\s:,.·+×-]+/g, '')
      .trim();
    if (!key || seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

function resolveTemplateRef(tt, raw) {
  const source = Array.isArray(raw) ? raw[0] : raw;
  const s = typeof source === 'string' ? source : source?.id;
  if (!s || typeof s !== 'string') return '';
  if (!s.includes('{')) return s;
  const vars = tt?.state?.()?.run?.active?.vars;
  if (!vars || typeof vars !== 'object') return s;
  return s.replace(/\{([^}]+)\}/g, (m, k) => {
    const v = vars[k.trim()];
    return v !== undefined && v !== null ? String(v) : m;
  });
}

function resolveItemName(tt, raw) {
  const id = resolveTemplateRef(tt, raw);
  if (!id || typeof id !== 'string') return { id: '', name: '' };
  const it = tt?.content?.items?.get?.(id);
  return { id, name: it?.ten || '' };
}

function resolveEnemyName(tt, raw) {
  const id = resolveTemplateRef(tt, raw);
  if (!id || typeof id !== 'string') return { id: '', name: '' };
  const enemy = tt?.content?.enemies?.get?.(id);
  return { id, name: enemy?.ten || '' };
}

function extractItemIds(raw) {
  const list = Array.isArray(raw) ? raw : [raw];
  return list.flatMap((x) => {
    if (typeof x === 'string') return [x];
    if (x && typeof x === 'object' && typeof x.id === 'string') return [x.id];
    return [];
  });
}

function resolveEncounterName(tt, raw) {
  const firstId = Array.isArray(raw) ? raw[0] : (typeof raw === 'string' ? raw : raw?.id);
  if (!firstId || typeof firstId !== 'string') return '';
  const enc = tt?.content?.encounters?.get?.(firstId);
  if (enc?.ten) return enc.ten;
  if (firstId.includes('library') || firstId.includes('tang_kinh')) return 'Tàng Kinh Các';
  return '';
}

// Quét danh sách Effect[] của 1 nhánh để phát hiện chiến đấu, bẫy nặng, vật phẩm, 30+ hiệu ứng phụ & nhánh thắng/thua
function inspectEffects(effects = [], tt = null) {
  const flags = {
    combat: false,
    bossCombat: false,
    eliteCombat: false,
    deathCombat: false,
    combatEntries: [],
    enemyIds: [],
    itemIds: [],
    trapReasons: [],
    extraCommon: [],
    onWin: [],
    onLose: [],
    combatRuleNote: '',
    nextScene: '',
    chainHint: '',
    karmaSeed: false,
    hasNarrativeOnly: false,
    hasAnyEffect: false,
    hasConditionalEffect: false,
  };

  for (const ef of effects) {
    if (!ef || typeof ef !== 'object') continue;
    flags.hasAnyEffect = true;
    const condBucket = classifyIfCondition(ef.if);
    if (condBucket === 'other') flags.hasConditionalEffect = true;
    const addLine = (text) => {
      if (!text) return;
      if (condBucket === 'won') pushUnique(flags.onWin, text);
      else if (condBucket === 'lost') pushUnique(flags.onLose, text);
      else if (condBucket === 'always') pushUnique(flags.extraCommon, text);
    };

    if (ef.log || ef.say || ef.loi) flags.hasNarrativeOnly = true;

    for (const [key, value] of Object.entries(ef)) {
      if (
        EFFECT_META_KEYS.has(key) ||
        HANDLED_EFFECT_KEYS.has(key) ||
        key === 'if'
      ) continue;
      if (condBucket === 'always' || condBucket === 'won' || condBucket === 'lost') {
        const line = describeUnknownEffect(key, value, tt);
        if (line) addLine(line);
      }
      if (TRAP_EFFECT_KEYS.has(key)) {
        pushUnique(flags.trapReasons, `Hiệu ứng nguy hiểm: ${EFFECT_LABELS[key] || 'hiệu ứng bất lợi'}`);
      }
    }

    // 1. Chiến đấu & luật trận
    if (ef.combat) {
      flags.combat = true;
      const eid = resolveTemplateRef(tt, ef.combat);
      if (eid) flags.enemyIds.push(eid);
      if (ef.muc === 'boss') flags.bossCombat = true;
      else if (ef.muc === 'tinh_anh') flags.eliteCombat = true;
      if (ef.tu_chien) {
        flags.deathCombat = true;
        pushUnique(flags.trapReasons, 'Tử chiến (thua có nguy cơ bỏ mạng)');
      }
      flags.combatEntries.push({
        id: eid || '',
        ten: resolveTemplateRef(tt, ef.ten || ''),
        muc: ef.muc || '',
        coLuat: !!ef.co_luat,
        khongGayThu: !!ef.khong_gay_thu,
        tuChien: !!ef.tu_chien,
        xuTri: ef.xu_tri,
        allies: Array.isArray(ef.kem) ? ef.kem : [],
      });
      if (!flags.combatRuleNote) {
        if (ef.tu_chien) flags.combatRuleNote = 'Tử chiến';
        else if (ef.co_luat && ef.khong_gay_thu) flags.combatRuleNote = 'Đấu có luật · không gây thù';
        else if (ef.co_luat) flags.combatRuleNote = 'Đấu có luật';
        else if (ef.khong_gay_thu) flags.combatRuleNote = 'Không gây thù';
      }
    }

    // 2. Vật phẩm & mua/đổi/rơi bảo vật
    if (ef.add_item) {
      for (const id of extractItemIds(ef.add_item)) flags.itemIds.push(id);
    }
    if (ef.remove_item) {
      for (const id of extractItemIds(ef.remove_item)) flags.itemIds.push(id);
      pushUnique(flags.trapReasons, 'Mất vật phẩm');
    }
    if (ef.roi_quy) {
      const { id, name } = resolveItemName(tt, ef.roi_quy);
      if (id) flags.itemIds.push(id);
      addLine(name ? `Rơi bảo vật: ${name}` : 'Có cơ hội rơi bảo vật');
    }
    if (ef.roi_toc) {
      const { name } = resolveEnemyName(tt, ef.roi_toc);
      addLine(name ? `Rơi tộc: ${name}` : 'Rơi tộc (bảng rơi tộc)');
    }
    if (ef.roi_ho) {
      const { name } = resolveEnemyName(tt, ef.roi_ho);
      addLine(name ? `Rơi họ: ${name}` : 'Rơi họ (bảng rơi họ)');
    }
    if (ef.mua) {
      const { id, name } = resolveItemName(tt, ef.mua);
      if (id) flags.itemIds.push(id);
      addLine(name ? `Mua: ${name}` : 'Mua vật phẩm');
    }
    if (ef.doi) {
      const { id, name } = resolveItemName(tt, ef.doi);
      if (id) flags.itemIds.push(id);
      addLine(name ? `Đổi: ${name}` : 'Đổi vật phẩm');
    }
    if (ef.linh_ngo) {
      const { id, name } = resolveItemName(tt, ef.linh_ngo);
      if (id) flags.itemIds.push(id);
      addLine(name ? `Lĩnh ngộ: ${name}` : 'Lĩnh ngộ công pháp');
    }

    // 3. Thách đấu / Luận bàn / Tiểu trò chơi / Chuyển sự kiện
    if (ef.thach_dau !== undefined && ef.thach_dau !== 'ket') {
      if (ef.thach_dau === 'mo') {
        addLine('Đặt cược linh thạch lên đài');
        pushUnique(flags.onWin, 'Nhận vật cược của đối thủ');
        pushUnique(flags.onLose, 'Mất linh thạch đã cược');
      } else {
        const { id, name } = resolveItemName(tt, ef.thach_dau);
        if (id) flags.itemIds.push(id);
        addLine(name ? `Đặt cược ${name} lên đài` : 'Đặt cược vật phẩm lên đài');
        pushUnique(flags.onWin, 'Nhận vật cược của đối thủ');
        pushUnique(flags.onLose, 'Mất vật phẩm đã cược');
      }
    }
    if (ef.sect_spar === 'start') {
      addLine('Luận bàn tông môn');
    }
    if (ef.goto_encounter) {
      const targetName = resolveEncounterName(tt, ef.goto_encounter);
      addLine(targetName ? `Mở ${targetName}` : 'Mở sự kiện tiếp nối');
    }
    if (ef.goto_scene) {
      flags.nextScene = String(ef.goto_scene);
      if (condBucket === 'won' || condBucket === 'lost') addLine('Chuyển sang cảnh kết quả');
    }
    if (ef.loi_choi && typeof ef.loi_choi === 'object') {
      addLine(LOI_CHOI_LABEL[ef.loi_choi.kieu] || 'Mở tiểu trò chơi sự kiện');
    }
    if (ef.luyen_thu) {
      addLine('Thử tay luyện chế trên đài');
    }

    // 4. Tu luyện, nghề, ý cảnh, đạo chướng, thế lực, nhân quả
    if (ef.tu_luyen && typeof ef.tu_luyen === 'object') {
      const nam = Number(ef.tu_luyen.nam) || 0;
      const hs = Number(ef.tu_luyen.he_so) || 1;
      addLine(nam > 0 ? `Tu luyện ${nam} năm${hs > 1 ? ` (×${hs})` : ''}` : 'Hiệu quả tu luyện');
    }
    if (ef.kinh_nghiem_nghe && typeof ef.kinh_nghiem_nghe === 'object') {
      const items = Object.entries(ef.kinh_nghiem_nghe)
        .filter(([, v]) => Number(v))
        .map(([k, v]) => `${PROF_LABEL[k] || k} +${v}`);
      if (items.length) addLine(`Kinh nghiệm nghề: ${items.join(', ')}`);
    }
    if (ef.truyen_don_phuong) {
      addLine('Học bí phương mới');
    }
    if (ef.y_canh && typeof ef.y_canh === 'object') {
      const d = Number(ef.y_canh.diem) || 0;
      addLine(d > 0 ? `Ý cảnh +${d} điểm` : 'Tăng cảm ngộ Ý cảnh');
    }
    if (ef.break_obstacle) {
      addLine('Hóa giải Đạo chướng');
    }
    if (ef.treo_thuong_xong) {
      addLine('Hoàn thành nhiệm vụ treo thưởng');
    }
    if (ef.ket_thuc_the_cuc) {
      addLine('Khép lại thế cục lớn');
    }
    if (ef.phuc_phan) {
      addLine('Tích thêm phúc phần');
    }
    if (ef.danh_vong_lap && typeof ef.danh_vong_lap === 'object') {
      const total = Object.values(ef.danh_vong_lap).reduce((s, v) => s + (Number(v) || 0), 0);
      if (total) addLine(`Danh vọng ${total > 0 ? '+' : ''}${total}`);
    }
    if (typeof ef.hung_thinh === 'number' && ef.hung_thinh !== 0) {
      addLine(`Hưng thịnh thế lực ${ef.hung_thinh > 0 ? '+' : ''}${ef.hung_thinh}`);
    }
    if (typeof ef.hung_thinh_doi_phuong === 'number' && ef.hung_thinh_doi_phuong !== 0) {
      addLine(`Hưng thịnh phe địch ${ef.hung_thinh_doi_phuong > 0 ? '+' : ''}${ef.hung_thinh_doi_phuong}`);
    }
    if (ef.nhan_khach_khanh) {
      addLine('Trở thành Khách khanh');
    }
    if (ef.lore) {
      addLine('Mở ghi chép dị văn');
    }
    if (ef.npc_danh_phan && typeof ef.npc_danh_phan === 'object') {
      const lbl = DANH_PHAN_LABEL[ef.npc_danh_phan.danh_phan] || ef.npc_danh_phan.danh_phan || 'mới';
      addLine(`Kết quan hệ: ${lbl}`);
    }
    if (ef.mortal_stat || ef.chi_so_quan_ly) {
      addLine('Tác động thế tục / quản lý');
    }
    if (ef.cong_pha_phu_de) {
      addLine('Công phá phủ đệ');
    }
    if (ef.plant_seed && typeof ef.plant_seed === 'object') {
      flags.karmaSeed = true;
      if (ef.plant_seed.loai === 'thu_han') {
        pushUnique(flags.trapReasons, 'Gieo mầm thù hận');
      } else if (ef.plant_seed.loai === 'an_nghia') {
        addLine('Gieo duyên ân nghĩa');
      }
    }

    // 5. Bẫy & cảnh báo nặng
    if (ef.roi_mon_phai) pushUnique(flags.trapReasons, 'Rời tông môn (coi chừng Bội nghĩa)');
    if (ef.npc_truc_xuat) pushUnique(flags.trapReasons, 'Bị trục xuất khỏi tông môn');
    if (ef.ghi_thu) pushUnique(flags.trapReasons, 'Ghi thù thế lực');
    if (ef.fail_chain) pushUnique(flags.trapReasons, 'Đứt chuỗi duyên');
    if (typeof ef.tam_ma === 'number' && ef.tam_ma > 0) pushUnique(flags.trapReasons, `Tâm ma +${ef.tam_ma}`);
    if (ef.chi_so && typeof ef.chi_so === 'object' && Number(ef.chi_so.tam_ma) > 0) {
      pushUnique(flags.trapReasons, `Tâm ma +${ef.chi_so.tam_ma}`);
    }
    if ((typeof ef.thuong_the === 'number' && ef.thuong_the > 0) || (typeof ef.injury === 'number' && ef.injury > 0)) {
      pushUnique(flags.trapReasons, 'Bị thương');
    }
    if (typeof ef.tho_nguyen === 'number' && ef.tho_nguyen < 0) pushUnique(flags.trapReasons, `Mất ${Math.abs(ef.tho_nguyen)} năm thọ`);
    if (typeof ef.burn_lifespan === 'number' && ef.burn_lifespan > 0) pushUnique(flags.trapReasons, `Thiêu ${ef.burn_lifespan} năm thọ`);
    if (ef.truy_na || ef.wanted) pushUnique(flags.trapReasons, 'Bị truy nã');
    if (ef.mat_do) pushUnique(flags.trapReasons, 'Mất vật phẩm');
    if (ef.goto || ef.scene) flags.nextScene = String(ef.goto || ef.scene);
    if (ef.start_chain) flags.chainHint = 'Mở chuỗi duyên mới';
    if (ef.advance_chain) {
      flags.chainHint = typeof ef.advance_chain === 'object' && ef.advance_chain.end
        ? 'Kết thúc chuỗi duyên'
        : 'Đẩy tiếp chuỗi duyên';
    }
    if (ef.qua_cua || ef.seed_karma) flags.karmaSeed = true;
  }

  return flags;
}

/**
 * Phân loại 1 lựa chọn theo đúng trục Rủi ro & Bẫy (KHÔNG chấm điểm tối ưu hộ người chơi):
 * - trap  (đỏ son): có bẫy tâm ma / phản tông / mất thọ / thương nặng / truy nã / tử chiến
 * - fight (vàng đồng): có đánh trận hoặc có kiểm tra chỉ số có rủi ro
 * - safe  (xanh ngọc): an toàn, có kết quả / thưởng rõ ràng, không bẫy
 * - skip  (xám): rời đi / bỏ qua / không có hiệu ứng thấy được
 */
export function analyzeChoice(preview, tt = null) {
  if (!preview) return null;

  const b = preview.branches || {};
  const s = preview.summary || {};

  const fCommon = inspectEffects(b.common, tt);
  const fSucc = inspectEffects(b.success, tt);
  const fPart = inspectEffects(b.partial, tt);
  const fFail = inspectEffects(b.failure, tt);

  const hasCombat = fCommon.combat || fSucc.combat || fPart.combat || fFail.combat;
  const hasBoss = fCommon.bossCombat || fSucc.bossCombat || fPart.bossCombat || fFail.bossCombat;
  const hasElite = fCommon.eliteCombat || fSucc.eliteCombat || fPart.eliteCombat || fFail.eliteCombat;
  const hasDeath = fCommon.deathCombat || fSucc.deathCombat || fPart.deathCombat || fFail.deathCombat;

  const directTraps = [...new Set([...fCommon.trapReasons, ...fSucc.trapReasons])];
  const failTraps = [...new Set([...fPart.trapReasons, ...fFail.trapReasons])];
  const failProb = preview.check ? (preview.check.pFailure || 0) : 0;

  const extraCommon = [...new Set([...fCommon.extraCommon, ...fSucc.extraCommon])];
  const onWinLines = [...new Set([...fCommon.onWin, ...fSucc.onWin])];
  const onLoseLines = [...new Set([...fCommon.onLose, ...fSucc.onLose, ...fFail.onLose])];
  const combatEntries = [...fCommon.combatEntries, ...fSucc.combatEntries, ...fPart.combatEntries, ...fFail.combatEntries];
  const combatRuleNote = fCommon.combatRuleNote || fSucc.combatRuleNote || fPart.combatRuleNote || fFail.combatRuleNote || '';

  let risk = 'safe';
  let tag = 'An toàn';

  if (hasDeath) {
    risk = 'trap';
    tag = 'Tử chiến';
  } else if (directTraps.length > 0 || (failTraps.length > 0 && failProb >= 0.35)) {
    risk = 'trap';
    tag = directTraps.length > 0 ? 'Cảnh báo bẫy' : 'Rủi ro bẫy';
  } else if (hasCombat) {
    risk = 'fight';
    tag = hasBoss ? 'Đánh Thủ lĩnh' : hasElite ? 'Đánh Tinh anh' : 'Đánh trận';
  } else if (preview.check && (preview.check.p < 0.7 || failTraps.length > 0)) {
    risk = 'fight';
    tag = 'Cân nhắc rủi ro';
  } else {
    const anySummary =
      (s.common?.length || 0) +
      (s.success?.length || 0) +
      (s.partial?.length || 0) +
      (s.failure?.length || 0) +
      extraCommon.length +
      onWinLines.length;
    const anyChain = !!(fCommon.chainHint || fSucc.chainHint || fCommon.nextScene || fSucc.nextScene);
    if (!anySummary && !anyChain && !fCommon.hasAnyEffect && !fSucc.hasAnyEffect && !fPart.hasAnyEffect && !fFail.hasAnyEffect) {
      risk = 'skip';
      tag = 'Bỏ qua / Khác';
    }
  }

  const parts = [];
  if (preview.check) {
    const statName = STAT_LABEL[preview.check.stat] || preview.check.stat;
    const pct = Math.round((preview.check.p || 0) * 100);
    parts.push(`${statName} ${pct}%`);
  }

  const rawRewards = dedupeRewardLines([...(s.common || []), ...(s.success || []), ...extraCommon]).filter(Boolean);
  const cleanRewards = rawRewards.map((x) => stripRichMarkers(x)).filter(Boolean);
  if (cleanRewards.length) {
    parts.push(cleanRewards.slice(0, 3).join(' · ') + (cleanRewards.length > 3 ? ` (+${cleanRewards.length - 3})` : ''));
  }

  const trapsShown = [...new Set([...directTraps, ...(failProb > 0 ? failTraps : [])])];
  if (trapsShown.length) {
    parts.push(`Lưu ý: ${trapsShown.slice(0, 2).join(', ')}`);
  }

  const chainNote = fCommon.chainHint || fSucc.chainHint || (fCommon.nextScene || fSucc.nextScene ? 'Dẫn sang cảnh tiếp' : '');
  const karmaNote = (fCommon.karmaSeed || fSucc.karmaSeed || fFail.karmaSeed) ? 'Gieo nhân quả' : '';
  const allItemIds = [...new Set([...fCommon.itemIds, ...fSucc.itemIds, ...fPart.itemIds, ...fFail.itemIds])];
  const allEnemyIds = [...new Set([...fCommon.enemyIds, ...fSucc.enemyIds, ...fPart.enemyIds, ...fFail.enemyIds])];
  const hasNarrativeOnly = fCommon.hasNarrativeOnly || fSucc.hasNarrativeOnly;

  return {
    risk,
    tag,
    compactText: parts.join(' | ') || (chainNote || (hasNarrativeOnly ? 'Hội thoại / diễn tiến tiếp' : (fCommon.hasConditionalEffect || fSucc.hasConditionalEffect || fPart.hasConditionalEffect || fFail.hasConditionalEffect ? 'Có hiệu ứng có điều kiện' : 'Rời đi / không phát sinh thêm'))),
    rawRewards,
    onWinLines,
    onLoseLines,
    trapsShown,
    itemIds: allItemIds,
    enemyIds: allEnemyIds,
    combatEntries,
    combatRuleNote,
    chainNote,
    karmaNote,
    hasNarrativeOnly,
    check: preview.check || null,
    summary: {
      common: [...new Set([...(s.common || []), ...fCommon.extraCommon])],
      success: [...new Set([...(s.success || []), ...fSucc.extraCommon])],
      partial: s.partial || [],
      failure: s.failure || [],
    },
    traps: {
      direct: directTraps,
      onFail: failTraps,
    },
    hasCombat,
  };
}
