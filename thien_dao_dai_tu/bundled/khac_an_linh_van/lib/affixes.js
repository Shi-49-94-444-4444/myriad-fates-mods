// Kho 106 Linh Vận thuộc 10 bậc (thứ tự tăng dần sức mạnh & độ hiếm):
// Linh Ấn (×1.25) < Huyền Văn (×1.5) < Đạo Vận (×2) < Thái Cổ (×2.5) < Chí Cao (×3)
// < Thiên Đạo (×4) < Hỗn Độn (×5) < Hồng Mông (×6) < Chung Yên (×8) < Đạo Bảo (×10)
// Phủ toàn bộ chỉ số thật của game 0.3.7e & mod mở rộng (Hồng Trần Tiên): 7 bị động, 4 Uy lực binh khí, 6 chỉ số nhân vật, Phương tiện & Trữ vật.
// Giữ nguyên 100% ID của toàn bộ dòng & bậc cũ để tương thích tuyệt đối với save đang chơi.

export const MOD_ID = 'khac_an_linh_van';

export const TIERS = {
  linh: {
    id: 'linh',
    label: 'Linh Ấn',
    suffix: '· Linh Ấn',
    color: '#10b981',
    weight: 34,
    priceMult: 1.25,
    lore: 'Linh khí sơn lâm sơ tụ thành ấn trên nền ngọc bích thanh u; tuy chỉ là một tia gia trì sơ khai nhưng thuần tịnh như sương sớm, giúp pháp vật thông linh dưỡng mạch.',
  },
  huyen: {
    id: 'huyen',
    label: 'Huyền Văn',
    suffix: '· Huyền Văn',
    color: '#3b82f6',
    weight: 23,
    priceMult: 1.5,
    lore: 'Huyền văn cổ xưa khắc sâu vào khí mạch như sao trời in bóng mặt hồ đêm; từng đường phù lục lam ngân lưu chuyển, khiến linh tính pháp vật hiển lộ rõ rệt theo kinh lạc.',
  },
  dao: {
    id: 'dao',
    label: 'Đạo Vận',
    suffix: '· Đạo Vận',
    color: '#06b6d4',
    weight: 16,
    priceMult: 2,
    lore: 'Âm dương tuần hoàn, thanh quang tụ thành Thái Cực đạo đồ giữa biển mây; ẩn chứa một luồng Đại Đạo chân ý, kẻ hữu duyên nắm giữ liền cảm ứng thiên cơ.',
  },
  thai_co: {
    id: 'thai_co',
    label: 'Thái Cổ',
    suffix: '· Thái Cổ',
    legacyLabels: ['Thái Cổ Ấn'],
    color: '#e11d48',
    weight: 10,
    priceMult: 2.5,
    lore: 'Di vận từ thuở Thái Cổ Man Hoang nơi cổ bi rạn nứt giữa sương mù huyết sắc; khí tức cổ lão uy nghiêm như tiếng gầm cự thú, trấn nhiếp quần hùng.',
  },
  chi_cao: {
    id: 'chi_cao',
    label: 'Chí Cao',
    suffix: '· Chí Cao',
    legacyLabels: ['Chí Cao Ấn'],
    color: '#d946ef',
    weight: 6,
    priceMult: 3,
    lore: 'Tử quang ngút trời, tiên cung lơ lửng trên chín tầng mây; ghi khắc một góc Chí Cao Pháp Tắc, siêu thoát tam giới lục đạo, độc tôn vạn pháp.',
  },
  thien_dao: {
    id: 'thien_dao',
    label: 'Thiên Đạo',
    suffix: '· Thiên Đạo',
    legacyLabels: ['Thiên Đạo Công Nhận', 'Thiên Đạo Ấn'],
    color: '#eab308',
    weight: 4.5,
    priceMult: 4,
    lore: 'Kim quang thiên chiếu phá mây giáng chỉ, nhật nguyệt đồng huy chứng giám giữa khung trời vạn trượng; tinh hoa trời đất hội tụ, khắc ấn vĩnh hằng.',
  },
  hon_don: {
    id: 'hon_don',
    label: 'Hỗn Độn',
    suffix: '· Hỗn Độn',
    legacyLabels: ['Hỗn Độn Ấn'],
    color: '#7c3aed',
    weight: 3,
    priceMult: 5,
    lore: 'Hỗn độn sơ phân, thanh trọc chưa định, tinh vân tím thẫm xoáy tròn giữa hư vô thái sơ; vạn pháp từ đây sinh ra rồi lại quy về một mối nguyên thủy.',
  },
  hong_mong: {
    id: 'hong_mong',
    label: 'Hồng Mông',
    suffix: '· Hồng Mông',
    legacyLabels: ['Hồng Mông Ấn'],
    color: '#3b0764',
    weight: 2,
    priceMult: 6,
    lore: 'Thiên địa sơ khai, Hồng Mông tử khí đông lai vắt ngang cửu thiên như sông ngân bất tận; khí vận sơ nguyên nuôi dưỡng linh căn và vạn vật hữu linh.',
  },
  chung_yen: {
    id: 'chung_yen',
    label: 'Chung Yên',
    suffix: '· Chung Yên',
    legacyLabels: ['Chung Yên Ấn'],
    color: '#ef4444',
    weight: 1,
    priceMult: 8,
    lore: 'Thiên khung rạn vỡ giữa màn nhật thực đỏ rực, tro tàn kỷ nguyên rơi xuống như mưa lửa; ngưng tụ dư uy hạo kiếp chung yên, phá diệt vạn cổ, lấy sát chứng đạo.',
  },
  dao_bao: {
    id: 'dao_bao',
    label: 'Đạo Bảo',
    suffix: '· Đạo Bảo',
    legacyLabels: ['Đạo Bảo Ấn'],
    color: '#facc15',
    weight: 0.5,
    priceMult: 10,
    lore: 'Cực cảnh tối thượng của vạn vật hữu linh — hoa sen vàng nở giữa ánh đạo kim huyền, Đạo Bảo thành hình, nhật nguyệt cộng hưởng, chư thiên cúi đầu.',
  },
};

export const AFFIXES = [
  // ═══ NHÓM 1: CÔNG PHÁP & PHÁP KHÍ (46 dòng) ═══
  // Bậc 1: Linh Ấn (7 dòng)
  {
    id: 'tinh_hoa',
    kind: 'gear',
    tier: 'linh',
    name: 'Tinh Hoa',
    summary: 'Pháp lực +4%, Ngộ tính +1',
    lore: 'Gom nhặt tinh hoa thảo mộc linh tuyền, giúp kinh mạch vận chuyển linh lực trơn tru hơn.',
    biDong: { phap_luc: 0.04, chi_so: { ngo_tinh: 1 } },
  },
  {
    id: 'kien_co',
    kind: 'gear',
    tier: 'linh',
    name: 'Kiên Cố',
    summary: 'Khí huyết +5%, Hộ thể +2%',
    lore: 'Khắc ấn thạch văn hộ thân, khí huyết bền bỉ như núi đá không lay.',
    biDong: { khi_huyet: 0.05, ho_the: 0.02 },
  },
  {
    id: 'thong_tue',
    kind: 'gear',
    tier: 'linh',
    name: 'Thông Tuệ',
    summary: 'Ngộ tính +2, Thần thức +1',
    lore: 'Thanh linh quán đỉnh, soi sáng thức hải, lĩnh hội công pháp dễ như trở bàn tay.',
    biDong: { chi_so: { ngo_tinh: 2, than_thuc: 1 } },
  },
  {
    id: 'phi_van',
    kind: 'gear',
    tier: 'linh',
    name: 'Phi Vân',
    summary: 'Thân pháp +2, Khí vận +1',
    lore: 'Nhẹ tựa mây bay ngang đỉnh núi, thân hình linh hoạt, gặp hung hóa cát.',
    biDong: { chi_so: { than_phap: 2, khi_van: 1 } },
  },
  {
    id: 'thanh_tam',
    kind: 'gear',
    tier: 'linh',
    name: 'Thanh Tâm',
    summary: 'Đạo tâm +2, Kháng tâm ma +4%',
    lore: 'Như mặt hồ thu phẳng lặng, giữ vững bản tâm trước mọi vọng niệm tâm ma.',
    biDong: { khang_tam_ma: 0.04, chi_so: { dao_tam: 2 } },
  },
  {
    id: 'tu_linh',
    kind: 'gear',
    tier: 'linh',
    name: 'Tụ Linh',
    summary: 'Tu luyện +4%, Ngộ tính +1',
    lore: 'Khắc trận tụ linh thu nhỏ ngay trên pháp vật, tự hút linh khí xung quanh khi tọa thiền.',
    biDong: { toc_do: 0.04, chi_so: { ngo_tinh: 1 } },
  },
  {
    id: 'loi_nhan',
    kind: 'gear',
    tier: 'linh',
    name: 'Lợi Nhẫn',
    summary: 'Uy lực Kiếm +4%, Uy lực Đao +4%',
    lore: 'Tôi luyện phong mang bằng hàn thiết linh khí, mũi kiếm lưỡi đao sắc bén bội phần.',
    biDong: { vu_khi_uy: { kiem: 0.04, dao: 0.04 } },
  },

  // Bậc 2: Huyền Văn (8 dòng)
  {
    id: 'kiem_tam',
    kind: 'gear',
    tier: 'huyen',
    name: 'Kiếm Tâm',
    summary: 'Uy lực Kiếm +8%, Thần thức +2, Thân pháp +1',
    lore: 'Nhất niệm thành kiếm, kiếm ý thanh minh khắc sâu vào thần thức tu sĩ.',
    biDong: { vu_khi_uy: { kiem: 0.08 }, chi_so: { than_thuc: 2, than_phap: 1 } },
  },
  {
    id: 'ba_dao',
    kind: 'gear',
    tier: 'huyen',
    name: 'Bá Đao',
    summary: 'Uy lực Đao +8%, Khí huyết +5%, Căn cốt +2',
    lore: 'Khí thế bá đạo cuồn cuộn như cuồng phong, chém đâu vỡ đó.',
    biDong: { vu_khi_uy: { dao: 0.08 }, khi_huyet: 0.05, chi_so: { can_cot: 2 } },
  },
  {
    id: 'pha_quan',
    kind: 'gear',
    tier: 'huyen',
    name: 'Phá Quân',
    summary: 'Uy lực Trọng binh +8%, Hộ thể +3%, Căn cốt +2',
    lore: 'Sức nặng ngàn cân giáng xuống, phá vỡ trận hình kẻ địch như chẻ tre.',
    biDong: { vu_khi_uy: { trong_binh: 0.08 }, ho_the: 0.03, chi_so: { can_cot: 2 } },
  },
  {
    id: 'am_anh',
    kind: 'gear',
    tier: 'huyen',
    name: 'Ám Ảnh',
    summary: 'Uy lực Ám khí +8%, Liễm tức +12, Thân pháp +2',
    lore: 'Ẩn mình trong bóng tối, phóng ám khí vô thanh vô tức, địch chưa kịp trở tay.',
    biDong: { vu_khi_uy: { am_khi: 0.08 }, an_tuc: 12, chi_so: { than_phap: 2 } },
  },
  {
    id: 'tinh_tu',
    kind: 'gear',
    tier: 'huyen',
    name: 'Tĩnh Tu',
    summary: 'Tu luyện +7%, Kháng tâm ma +5%, Đạo tâm +2',
    lore: 'Tâm tĩnh như cổ tỉnh bất ba, bế quan một ngày bằng người thường tu mười ngày.',
    biDong: { toc_do: 0.07, khang_tam_ma: 0.05, chi_so: { dao_tam: 2 } },
  },
  {
    id: 'linh_tuyen',
    kind: 'gear',
    tier: 'huyen',
    name: 'Linh Tuyền',
    summary: 'Pháp lực +6%, Tu luyện +5%, Ngộ tính +2',
    lore: 'Suối linh tuyền ngầm chảy trong pháp vật, bồi đắp đan điền không ngừng nghỉ.',
    biDong: { phap_luc: 0.06, toc_do: 0.05, chi_so: { ngo_tinh: 2 } },
  },
  {
    id: 'cuu_khieu',
    kind: 'gear',
    tier: 'huyen',
    name: 'Cửu Khiếu',
    summary: 'Ngộ tính +3, Thần thức +2, Khí vận +2',
    lore: 'Khai thông cửu khiếu linh lung, đọc một hiểu mười, cảm ứng cơ duyên bốn phương.',
    biDong: { chi_so: { ngo_tinh: 3, than_thuc: 2, khi_van: 2 } },
  },
  {
    id: 'bat_dong',
    kind: 'gear',
    tier: 'huyen',
    name: 'Bất Động',
    summary: 'Khí huyết +7%, Hộ thể +4%, Đạo tâm +2',
    lore: 'Bất động như sơn nhạc, mặc phong ba bão táp vẫn sừng sững không lay.',
    biDong: { khi_huyet: 0.07, ho_the: 0.04, chi_so: { dao_tam: 2 } },
  },

  // Bậc 3: Đạo Vận (6 dòng)
  {
    id: 'phap_nguyen',
    kind: 'gear',
    tier: 'dao',
    name: 'Pháp Nguyên',
    summary: 'Pháp lực +9%, Thần thức +3, Ngộ tính +2',
    lore: 'Chạm tới cội nguồn linh pháp, mỗi đạo pháp quyết thi triển đều dày đặc đạo vận.',
    biDong: { phap_luc: 0.09, chi_so: { than_thuc: 3, ngo_tinh: 2 } },
  },
  {
    id: 'huyen_giap',
    kind: 'gear',
    tier: 'dao',
    name: 'Huyền Giáp',
    summary: 'Khí huyết +10%, Hộ thể +5%, Căn cốt +3',
    lore: 'Linh khí hóa thành huyền giáp vô hình bao bọc toàn thân, đỡ trọn đòn hiểm.',
    biDong: { khi_huyet: 0.1, ho_the: 0.05, chi_so: { can_cot: 3 } },
  },
  {
    id: 'pha_canh',
    kind: 'gear',
    tier: 'dao',
    name: 'Phá Cảnh',
    summary: 'Đột phá +4%, Kháng tâm ma +7%, Đạo tâm +3',
    lore: 'Tụ đạo vận xung kích bình cảnh, mở lối thông suốt mỗi khi vượt đại cảnh giới.',
    biDong: { dot_pha: 0.04, khang_tam_ma: 0.07, chi_so: { dao_tam: 3 } },
  },
  {
    id: 'thien_co',
    kind: 'gear',
    tier: 'dao',
    name: 'Thiên Cơ',
    summary: 'Khí vận +4, Thần thức +3, Thân pháp +3',
    lore: 'Thấu tỏ một góc thiên cơ, bước đi nào cũng thuận theo cát vận trời đất.',
    biDong: { chi_so: { khi_van: 4, than_thuc: 3, than_phap: 3 } },
  },
  {
    id: 'an_tuc',
    kind: 'gear',
    tier: 'dao',
    name: 'Ẩn Tức',
    summary: 'Liễm tức +20, Thân pháp +3, Hộ thể +4%',
    lore: 'Thu liễm toàn bộ linh áp vào sâu trong cốt tủy, ngay cả đại năng cũng khó dò.',
    biDong: { an_tuc: 20, ho_the: 0.04, chi_so: { than_phap: 3 } },
  },
  {
    id: 'van_binh',
    kind: 'gear',
    tier: 'dao',
    name: 'Vạn Binh',
    summary: 'Uy lực 4 binh khí +7%, Pháp lực +5%',
    lore: 'Vạn binh quy phục, cầm bất kỳ binh khí nào trên tay đều phát huy trọn vẹn uy năng.',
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
    lore: 'Ngưng tụ một sợi linh mạch từ kỷ nguyên Thái Cổ, linh khí cuồn cuộn không bao giờ cạn.',
    biDong: { phap_luc: 0.12, toc_do: 0.09, khi_huyet: 0.08, chi_so: { ngo_tinh: 3, than_thuc: 3 } },
  },
  {
    id: 'hong_hoang_dao',
    kind: 'gear',
    tier: 'thai_co',
    name: 'Hồng Hoang Đạo Vận',
    summary: 'Khí huyết +11%, Hộ thể +6%, Đột phá +5%, Kháng tâm ma +8%, Căn cốt +3, Đạo tâm +3',
    lore: 'Khí tức Hồng Hoang thô sơ mà hùng vĩ, rèn thân thể và đạo tâm bền bỉ qua năm tháng.',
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
    lore: 'Kiếm ý vô song lưu truyền từ cổ kiếm tiên, vung tay là tinh quang xé toạc thương khung.',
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
    lore: 'Ấn ký từ U Minh cổ giới, giấu mình giữa lằn ranh sinh tử, ra chiêu đoạt mệnh.',
    biDong: {
      an_tuc: 32,
      ho_the: 0.05,
      vu_khi_uy: { am_khi: 0.12 },
      chi_so: { than_phap: 4, khi_van: 3 },
    },
  },

  // Bậc 5: Chí Cao Ấn (6 dòng · ×3)
  {
    id: 'chi_cao_phap_tac',
    kind: 'gear',
    tier: 'chi_cao',
    name: 'Chí Cao Pháp Tắc',
    summary: 'Pháp lực +15%, Tu luyện +12%, Đột phá +6%, Hộ thể +7%, Ngộ tính +4, Thần thức +4',
    lore: 'Ghi khắc một góc Chí Cao Pháp Tắc giữa thương khung, nhất ngôn nhất hành đều hợp đạo lý.',
    biDong: {
      phap_luc: 0.15,
      toc_do: 0.12,
      dot_pha: 0.06,
      ho_the: 0.07,
      chi_so: { ngo_tinh: 4, than_thuc: 4 },
    },
  },
  {
    id: 'vo_luong_dao_qua',
    kind: 'gear',
    tier: 'chi_cao',
    name: 'Vô Lượng Đạo Quả',
    summary: 'Khí huyết +15%, Tu luyện +11%, Đột phá +6%, Kháng tâm ma +12%, Đạo tâm +5, Căn cốt +4',
    lore: 'Đạo quả vô lượng viên mãn bất khuyết, phá cảnh như chẻ tre, vạn ma thấy bóng tự tan.',
    biDong: {
      khi_huyet: 0.15,
      toc_do: 0.11,
      dot_pha: 0.06,
      khang_tam_ma: 0.12,
      chi_so: { dao_tam: 5, can_cot: 4 },
    },
  },
  {
    id: 'hong_hoang_de_ton',
    kind: 'gear',
    tier: 'chi_cao',
    name: 'Hồng Hoang Đế Tôn',
    summary: 'Uy lực 4 binh khí +14%, Pháp lực +12%, Khí huyết +13%, Hộ thể +6%, Căn cốt +4, Thân pháp +4',
    lore: 'Uy thế Đế Tôn thuở Hồng Hoang còn vương trên pháp vật, nhất kích khai sơn đoạn hải.',
    biDong: {
      phap_luc: 0.12,
      khi_huyet: 0.13,
      ho_the: 0.06,
      vu_khi_uy: { kiem: 0.14, dao: 0.14, trong_binh: 0.14, am_khi: 0.14 },
      chi_so: { can_cot: 4, than_phap: 4 },
    },
  },
  {
    id: 'thai_at_chan_y',
    kind: 'gear',
    tier: 'chi_cao',
    name: 'Thái Ất Chân Ý',
    summary: 'Pháp lực +16%, Kháng tâm ma +14%, Ngộ tính +5, Đạo tâm +4, Khí vận +4',
    lore: 'Chân ý Thái Ất ẩn tàng trong ấn văn, giúp tu sĩ thấu suốt huyền cơ giữa chốn mê đồ.',
    biDong: {
      phap_luc: 0.16,
      khang_tam_ma: 0.14,
      chi_so: { ngo_tinh: 5, dao_tam: 4, khi_van: 4 },
    },
  },
  {
    id: 'cuu_thien_de_uy',
    kind: 'gear',
    tier: 'chi_cao',
    name: 'Cửu Thiên Đế Uy',
    summary: 'Uy lực Kiếm +16%, Đao +15%, Khí huyết +14%, Hộ thể +7%, Thần thức +5',
    lore: 'Đế uy cửu thiên phủ xuống pháp vật, quần ma trông thấy liền chùn bước khiếp sợ.',
    biDong: {
      khi_huyet: 0.14,
      ho_the: 0.07,
      vu_khi_uy: { kiem: 0.16, dao: 0.15 },
      chi_so: { than_thuc: 5 },
    },
  },
  {
    id: 'bat_hoang_doc_hanh',
    kind: 'gear',
    tier: 'chi_cao',
    name: 'Bát Hoang Độc Hành',
    summary: 'Liễm tức +36, Uy lực Ám khí +16%, Hộ thể +7%, Thân pháp +5, Khí vận +4',
    lore: 'Độc bước bát hoang chẳng màng thế sự, thân ảnh như mây khói khó ai lần ra dấu vết.',
    biDong: {
      an_tuc: 36,
      ho_the: 0.07,
      vu_khi_uy: { am_khi: 0.16 },
      chi_so: { than_phap: 5, khi_van: 4 },
    },
  },

  // Bậc 6: Thiên Đạo Công Nhận (6 dòng · ×4)
  {
    id: 'thien_dao_sac_phong',
    kind: 'gear',
    tier: 'thien_dao',
    name: 'Thiên Đạo Sắc Phong',
    summary: 'Pháp lực +18%, Tu luyện +15%, Khí huyết +15%, Đột phá +8%, Hộ thể +8%, Toàn chỉ số +4',
    lore: 'Được Thiên Đạo đích thân giáng chỉ sắc phong, tinh hoa nhật nguyệt hội tụ, vạn pháp gia thân.',
    biDong: {
      phap_luc: 0.18,
      toc_do: 0.15,
      khi_huyet: 0.15,
      dot_pha: 0.08,
      ho_the: 0.08,
      chi_so: { can_cot: 4, ngo_tinh: 4, than_thuc: 4, than_phap: 4, dao_tam: 4, khi_van: 4 },
    },
  },
  {
    id: 'khai_thien_lap_dia',
    kind: 'gear',
    tier: 'thien_dao',
    name: 'Khai Thiên Lập Địa',
    summary: 'Uy lực 4 binh khí +17%, Pháp lực +15%, Khí huyết +16%, Hộ thể +8%, Căn cốt +5, Thần thức +5',
    lore: 'Mang theo dư uy khai thiên lập địa thuở hồng hoang, phá tan mọi gông cùm cảnh giới.',
    biDong: {
      phap_luc: 0.15,
      khi_huyet: 0.16,
      ho_the: 0.08,
      vu_khi_uy: { kiem: 0.17, dao: 0.17, trong_binh: 0.17, am_khi: 0.17 },
      chi_so: { can_cot: 5, than_thuc: 5 },
    },
  },
  {
    id: 'van_co_doc_ton',
    kind: 'gear',
    tier: 'thien_dao',
    name: 'Vạn Cổ Độc Tôn',
    summary: 'Pháp lực +17%, Khí huyết +18%, Hộ thể +9%, Kháng tâm ma +16%, Liễm tức +40, Đạo tâm +6, Khí vận +5',
    lore: 'Độc bước vạn cổ trường hà, Thiên Đạo chứng giám, chư thiên vạn giới không kẻ sánh bằng.',
    biDong: {
      phap_luc: 0.17,
      khi_huyet: 0.18,
      ho_the: 0.09,
      khang_tam_ma: 0.16,
      an_tuc: 40,
      chi_so: { dao_tam: 6, khi_van: 5 },
    },
  },
  {
    id: 'thien_menh_gia_than',
    kind: 'gear',
    tier: 'thien_dao',
    name: 'Thiên Mệnh Gia Thân',
    summary: 'Tu luyện +17%, Đột phá +9%, Kháng tâm ma +15%, Khí vận +7, Ngộ tính +5',
    lore: 'Thiên Mệnh chiếu cố, phúc duyên tự tìm tới cửa, bế quan độ kiếp đều gặp dữ hóa lành.',
    biDong: {
      toc_do: 0.17,
      dot_pha: 0.09,
      khang_tam_ma: 0.15,
      chi_so: { khi_van: 7, ngo_tinh: 5 },
    },
  },
  {
    id: 'cuu_tieu_loi_sac',
    kind: 'gear',
    tier: 'thien_dao',
    name: 'Cửu Tiêu Lôi Sắc',
    summary: 'Uy lực Kiếm +19%, Trọng binh +17%, Pháp lực +16%, Thần thức +6, Thân pháp +5',
    lore: 'Sắc lệnh thiên lôi cửu tiêu giáng xuống thân khí, mỗi chiêu xuất ra sấm rền vang trời.',
    biDong: {
      phap_luc: 0.16,
      vu_khi_uy: { kiem: 0.19, trong_binh: 0.17 },
      chi_so: { than_thuc: 6, than_phap: 5 },
    },
  },
  {
    id: 'nhat_nguyet_chung_dao',
    kind: 'gear',
    tier: 'thien_dao',
    name: 'Nhật Nguyệt Chứng Đạo',
    summary: 'Pháp lực +17%, Khí huyết +17%, Tu luyện +14%, Đạo tâm +5, Ngộ tính +5, Căn cốt +5',
    lore: 'Nhật nguyệt cùng soi sáng đạo đồ, âm dương điều hòa khiến công lực tăng tiến không ngừng.',
    biDong: {
      phap_luc: 0.17,
      khi_huyet: 0.17,
      toc_do: 0.14,
      chi_so: { dao_tam: 5, ngo_tinh: 5, can_cot: 5 },
    },
  },

  // Bậc 7: Hỗn Độn Ấn (6 dòng · ×5)
  {
    id: 'hon_don_nguyen',
    kind: 'gear',
    tier: 'hon_don',
    name: 'Hỗn Độn Đạo Nguyên',
    summary: 'Pháp lực +21%, Tu luyện +18%, Khí huyết +18%, Hộ thể +10%, Đột phá +9%, Ngộ tính +6, Khí vận +6',
    lore: 'Khởi nguồn từ biển Hỗn Độn nguyên sơ, dung hợp ngũ hành âm dương thành đạo nguyên thuần khiết.',
    biDong: {
      phap_luc: 0.21,
      toc_do: 0.18,
      khi_huyet: 0.18,
      ho_the: 0.1,
      dot_pha: 0.09,
      chi_so: { ngo_tinh: 6, khi_van: 6 },
    },
  },
  {
    id: 'thai_so_chien',
    kind: 'gear',
    tier: 'hon_don',
    name: 'Thái Sơ Chiến Hồn',
    summary: 'Uy lực 4 binh khí +20%, Pháp lực +18%, Khí huyết +19%, Hộ thể +10%, Căn cốt +6, Thần thức +6',
    lore: 'Chiến hồn bất khuất từ thuở Thái Sơ thức tỉnh trong pháp vật, càng đánh càng mạnh.',
    biDong: {
      phap_luc: 0.18,
      khi_huyet: 0.19,
      ho_the: 0.1,
      vu_khi_uy: { kiem: 0.2, dao: 0.2, trong_binh: 0.2, am_khi: 0.2 },
      chi_so: { can_cot: 6, than_thuc: 6 },
    },
  },
  {
    id: 'van_kiep_bat_diet',
    kind: 'gear',
    tier: 'hon_don',
    name: 'Vạn Kiếp Bất Diệt',
    summary: 'Khí huyết +22%, Hộ thể +12%, Kháng tâm ma +18%, Đột phá +9%, Liễm tức +45, Đạo tâm +7, Căn cốt +6',
    lore: 'Trải qua vạn kiếp luân hồi mà ấn văn chẳng phai, bảo hộ chân linh trường tồn.',
    biDong: {
      khi_huyet: 0.22,
      ho_the: 0.12,
      khang_tam_ma: 0.18,
      dot_pha: 0.09,
      an_tuc: 45,
      chi_so: { dao_tam: 7, can_cot: 6 },
    },
  },
  {
    id: 'hon_nguyen_so_khai',
    kind: 'gear',
    tier: 'hon_don',
    name: 'Hỗn Nguyên Sơ Khai',
    summary: 'Pháp lực +22%, Tu luyện +19%, Đột phá +10%, Ngộ tính +7, Thần thức +6',
    lore: 'Hỗn Nguyên sơ khai vạn tượng thành hình, linh lực vận chuyển tựa sông lớn đổ ra biển.',
    biDong: {
      phap_luc: 0.22,
      toc_do: 0.19,
      dot_pha: 0.1,
      chi_so: { ngo_tinh: 7, than_thuc: 6 },
    },
  },
  {
    id: 'hu_vo_diet_the',
    kind: 'gear',
    tier: 'hon_don',
    name: 'Hư Vô Diệt Thế',
    summary: 'Uy lực Kiếm +22%, Ám khí +22%, Pháp lực +18%, Liễm tức +48, Thân pháp +7, Khí vận +5',
    lore: 'Ẩn hiện giữa hư vô hỗn độn, một kích chém tan phòng ngự khiến đối thủ không kịp trở tay.',
    biDong: {
      phap_luc: 0.18,
      an_tuc: 48,
      vu_khi_uy: { kiem: 0.22, am_khi: 0.22 },
      chi_so: { than_phap: 7, khi_van: 5 },
    },
  },
  {
    id: 'thai_so_dao_kiep',
    kind: 'gear',
    tier: 'hon_don',
    name: 'Thái Sơ Đạo Kiếp',
    summary: 'Khí huyết +20%, Pháp lực +20%, Hộ thể +11%, Kháng tâm ma +19%, Đạo tâm +7, Thần thức +6',
    lore: 'Tôi luyện trong kiếp lôi Thái Sơ, đạo vận kiên cố chẳng gì lay chuyển nổi.',
    biDong: {
      khi_huyet: 0.2,
      phap_luc: 0.2,
      ho_the: 0.11,
      khang_tam_ma: 0.19,
      chi_so: { dao_tam: 7, than_thuc: 6 },
    },
  },

  // Bậc 8: Hồng Mông Ấn (7 dòng · ×6)
  {
    id: 'hong_mong_so_khai',
    kind: 'gear',
    tier: 'hong_mong',
    name: 'Hồng Mông Sơ Khai',
    summary: 'Pháp lực +25%, Tu luyện +22%, Đột phá +11%, Hộ thể +11%, Ngộ tính +7, Khí vận +7',
    lore: 'Thiên địa sơ khai, một luồng Hồng Mông tử khí hóa sinh vạn vật, tẩy tủy khai trí cho người hữu duyên.',
    biDong: {
      phap_luc: 0.25,
      toc_do: 0.22,
      dot_pha: 0.11,
      ho_the: 0.11,
      chi_so: { ngo_tinh: 7, khi_van: 7 },
    },
  },
  {
    id: 'nhat_nguyet_tinh_hoa',
    kind: 'gear',
    tier: 'hong_mong',
    name: 'Nhật Nguyệt Tinh Hoa',
    summary: 'Pháp lực +24%, Khí huyết +24%, Tu luyện +20%, Kháng tâm ma +20%, Thần thức +7, Đạo tâm +7',
    lore: 'Hấp thu tinh hoa nhật nguyệt trăm vạn năm, âm dương giao thái, linh lực cuồn cuộn bất tuyệt.',
    biDong: {
      phap_luc: 0.24,
      khi_huyet: 0.24,
      toc_do: 0.2,
      khang_tam_ma: 0.2,
      chi_so: { than_thuc: 7, dao_tam: 7 },
    },
  },
  {
    id: 'tinh_ha_luyen_the',
    kind: 'gear',
    tier: 'hong_mong',
    name: 'Tinh Hà Luyện Thể',
    summary: 'Khí huyết +26%, Hộ thể +14%, Uy lực Trọng binh +25%, Đao +22%, Căn cốt +8, Thân pháp +6',
    lore: 'Dẫn ánh tinh hà cửu thiên rèn cốt đúc thân, nhục thân cứng cỏi sánh ngang linh bảo.',
    biDong: {
      khi_huyet: 0.26,
      ho_the: 0.14,
      vu_khi_uy: { trong_binh: 0.25, dao: 0.22 },
      chi_so: { can_cot: 8, than_phap: 6 },
    },
  },
  {
    id: 'thai_hu_kiem_y',
    kind: 'gear',
    tier: 'hong_mong',
    name: 'Thái Hư Kiếm Ý',
    summary: 'Uy lực Kiếm +26%, Đao +22%, Pháp lực +22%, Hộ thể +10%, Thần thức +7, Thân pháp +7',
    lore: 'Một kiếm chém rách thái hư, kiếm khí xuyên thấu cổ kim, vạn pháp gặp phải đều tự vỡ.',
    biDong: {
      phap_luc: 0.22,
      ho_the: 0.1,
      vu_khi_uy: { kiem: 0.26, dao: 0.22 },
      chi_so: { than_thuc: 7, than_phap: 7 },
    },
  },
  {
    id: 'nguyen_thuy_tao_hoa',
    kind: 'gear',
    tier: 'hong_mong',
    name: 'Nguyên Thủy Tạo Hóa',
    summary: 'Tu luyện +24%, Đột phá +12%, Pháp lực +23%, Khí huyết +22%, Toàn chỉ số +6',
    lore: 'Một tia tạo hóa Nguyên Thủy giáng lâm, chuyển hóa phàm cốt thành tiên thai.',
    biDong: {
      toc_do: 0.24,
      dot_pha: 0.12,
      phap_luc: 0.23,
      khi_huyet: 0.22,
      chi_so: { can_cot: 6, ngo_tinh: 6, than_thuc: 6, than_phap: 6, dao_tam: 6, khi_van: 6 },
    },
  },
  {
    id: 'tu_tieu_than_loi',
    kind: 'gear',
    tier: 'hong_mong',
    name: 'Tử Tiêu Thần Lôi',
    summary: 'Uy lực 4 binh khí +24%, Pháp lực +24%, Kháng tâm ma +20%, Thần thức +8, Căn cốt +6',
    lore: 'Hồng Mông Tử Tiêu Thần Lôi ẩn chứa uy năng phạt ác tru tà, chấn động tam giới.',
    biDong: {
      phap_luc: 0.24,
      khang_tam_ma: 0.2,
      vu_khi_uy: { kiem: 0.24, dao: 0.24, trong_binh: 0.24, am_khi: 0.24 },
      chi_so: { than_thuc: 8, can_cot: 6 },
    },
  },
  {
    id: 'van_vat_so_sinh',
    kind: 'gear',
    tier: 'hong_mong',
    name: 'Vạn Vật Sơ Sinh',
    summary: 'Khí huyết +26%, Tu luyện +21%, Hộ thể +13%, Đạo tâm +8, Khí vận +8',
    lore: 'Sinh cơ mênh mông của buổi sơ khai, thương thế nặng đến đâu cũng tự khép lành trong nháy mắt.',
    biDong: {
      khi_huyet: 0.26,
      toc_do: 0.21,
      ho_the: 0.13,
      chi_so: { dao_tam: 8, khi_van: 8 },
    },
  },

  // Bậc 9: Chung Yên Ấn (7 dòng · ×8)
  {
    id: 'chung_yen_hao_kiep',
    kind: 'gear',
    tier: 'chung_yen',
    name: 'Chung Yên Hạo Kiếp',
    summary: 'Uy lực 4 binh khí +30%, Pháp lực +28%, Khí huyết +28%, Hộ thể +14%, Căn cốt +9, Thần thức +9',
    lore: 'Khí tức hạo kiếp chung yên hội tụ trong ấn văn, mỗi đòn đánh mang theo sức nặng hủy thiên diệt địa.',
    biDong: {
      phap_luc: 0.28,
      khi_huyet: 0.28,
      ho_the: 0.14,
      vu_khi_uy: { kiem: 0.3, dao: 0.3, trong_binh: 0.3, am_khi: 0.3 },
      chi_so: { can_cot: 9, than_thuc: 9 },
    },
  },
  {
    id: 'vo_luong_kiep_hoa',
    kind: 'gear',
    tier: 'chung_yen',
    name: 'Vô Lượng Kiếp Hỏa',
    summary: 'Pháp lực +32%, Tu luyện +25%, Đột phá +14%, Kháng tâm ma +25%, Ngộ tính +9, Đạo tâm +9',
    lore: 'Ngọn lửa Vô Lượng Lượng Kiếp thiêu rụi tạp niệm tâm ma, tôi luyện đạo tâm bất hoại.',
    biDong: {
      phap_luc: 0.32,
      toc_do: 0.25,
      dot_pha: 0.14,
      khang_tam_ma: 0.25,
      chi_so: { ngo_tinh: 9, dao_tam: 9 },
    },
  },
  {
    id: 'cuu_u_luan_hoi',
    kind: 'gear',
    tier: 'chung_yen',
    name: 'Cửu U Luân Hồi',
    summary: 'Liễm tức +65, Uy lực Ám khí +32%, Kiếm +28%, Hộ thể +15%, Thân pháp +10, Khí vận +8',
    lore: 'Khí tức Cửu U ẩn hiện giữa vòng luân hồi, hành tung quỷ mị, một kích đoạt hồn.',
    biDong: {
      an_tuc: 65,
      ho_the: 0.15,
      vu_khi_uy: { am_khi: 0.32, kiem: 0.28 },
      chi_so: { than_phap: 10, khi_van: 8 },
    },
  },
  {
    id: 'nghich_luu_truong_ha',
    kind: 'gear',
    tier: 'chung_yen',
    name: 'Nghịch Lưu Trường Hà',
    summary: 'Tu luyện +28%, Đột phá +15%, Pháp lực +28%, Khí huyết +26%, Ngộ tính +10, Khí vận +8',
    lore: 'Nghịch chuyển trường hà tuế nguyệt, rút ngắn trăm năm khổ tu vào trong chớp mắt.',
    biDong: {
      toc_do: 0.28,
      dot_pha: 0.15,
      phap_luc: 0.28,
      khi_huyet: 0.26,
      chi_so: { ngo_tinh: 10, khi_van: 8 },
    },
  },
  {
    id: 'quy_khu_tich_diet',
    kind: 'gear',
    tier: 'chung_yen',
    name: 'Quy Khư Tịch Diệt',
    summary: 'Uy lực 4 binh khí +32%, Pháp lực +30%, Liễm tức +55, Thần thức +10, Thân pháp +9',
    lore: 'Vạn vật rồi cũng quy về Quy Khư tịch diệt, sát ý đóng băng cả trường hà thời gian.',
    biDong: {
      phap_luc: 0.3,
      an_tuc: 55,
      vu_khi_uy: { kiem: 0.32, dao: 0.32, trong_binh: 0.32, am_khi: 0.32 },
      chi_so: { than_thuc: 10, than_phap: 9 },
    },
  },
  {
    id: 'ky_nguyen_chung_ket',
    kind: 'gear',
    tier: 'chung_yen',
    name: 'Kỷ Nguyên Chung Kết',
    summary: 'Khí huyết +32%, Pháp lực +28%, Hộ thể +16%, Kháng tâm ma +26%, Đột phá +13%, Toàn chỉ số +8',
    lore: 'Chứng kiến trăm ngàn kỷ nguyên hưng thịnh rồi tàn lụi, mang sức nặng kết thúc một thời đại.',
    biDong: {
      khi_huyet: 0.32,
      phap_luc: 0.28,
      ho_the: 0.16,
      khang_tam_ma: 0.26,
      dot_pha: 0.13,
      chi_so: { can_cot: 8, ngo_tinh: 8, than_thuc: 8, than_phap: 8, dao_tam: 8, khi_van: 8 },
    },
  },
  {
    id: 'hao_kiep_bat_hu',
    kind: 'gear',
    tier: 'chung_yen',
    name: 'Hạo Kiếp Bất Hủ',
    summary: 'Khí huyết +34%, Hộ thể +17%, Kháng tâm ma +28%, Căn cốt +10, Đạo tâm +10',
    lore: 'Giữa biển lửa hạo kiếp vẫn sừng sững bất hủ, vạn pháp bất xâm, chân thân trường tồn.',
    biDong: {
      khi_huyet: 0.34,
      ho_the: 0.17,
      khang_tam_ma: 0.28,
      chi_so: { can_cot: 10, dao_tam: 10 },
    },
  },

  // Bậc 10: Đạo Bảo Ấn (8 dòng tối thượng · ×10 — siêu hiếm 0.5%)
  {
    id: 'tien_dao_chi_bao',
    kind: 'gear',
    tier: 'dao_bao',
    name: 'Tiên Đạo Chí Bảo',
    summary: 'Pháp lực +38%, Tu luyện +34%, Khí huyết +36%, Hộ thể +20%, Đột phá +18%, Kháng tâm ma +32%, Toàn chỉ số +11',
    lore: 'Pháp vật ngưng tụ thành Tiên Đạo Chí Bảo tối thượng, hào quang lưu ly hộ chủ, chư thiên cúi đầu.',
    biDong: {
      phap_luc: 0.38,
      toc_do: 0.34,
      khi_huyet: 0.36,
      ho_the: 0.2,
      dot_pha: 0.18,
      khang_tam_ma: 0.32,
      chi_so: { can_cot: 11, ngo_tinh: 11, than_thuc: 11, than_phap: 11, dao_tam: 11, khi_van: 11 },
    },
  },
  {
    id: 'chu_thien_tinh_dau',
    kind: 'gear',
    tier: 'dao_bao',
    name: 'Chu Thiên Tinh Đẩu',
    summary: 'Pháp lực +40%, Tu luyện +36%, Đột phá +18%, Hộ thể +18%, Thần thức +14, Ngộ tính +13, Khí vận +12',
    lore: 'Ứng chiếu ba trăm sáu mươi lăm ngôi sao Chu Thiên, thần thức bao trùm chư thiên vạn giới.',
    biDong: {
      phap_luc: 0.4,
      toc_do: 0.36,
      dot_pha: 0.18,
      ho_the: 0.18,
      chi_so: { than_thuc: 14, ngo_tinh: 13, khi_van: 12 },
    },
  },
  {
    id: 'bat_hoang_chien_de',
    kind: 'gear',
    tier: 'dao_bao',
    name: 'Bát Hoang Chiến Đế',
    summary: 'Uy lực 4 binh khí +40%, Pháp lực +34%, Khí huyết +38%, Hộ thể +19%, Đột phá +15%, Căn cốt +14, Thần thức +12',
    lore: 'Chiến ý trấn áp bát hoang lục hợp, nhất kiếm nhất đao đều mang khí tượng Đạo Tổ chiến đế.',
    biDong: {
      phap_luc: 0.34,
      khi_huyet: 0.38,
      ho_the: 0.19,
      dot_pha: 0.15,
      vu_khi_uy: { kiem: 0.4, dao: 0.4, trong_binh: 0.4, am_khi: 0.4 },
      chi_so: { can_cot: 14, than_thuc: 12, than_phap: 10 },
    },
  },
  {
    id: 'vinh_hang_dao_the',
    kind: 'gear',
    tier: 'dao_bao',
    name: 'Vĩnh Hằng Đạo Thể',
    summary: 'Khí huyết +42%, Hộ thể +22%, Kháng tâm ma +35%, Liễm tức +80, Căn cốt +14, Đạo tâm +14, Khí vận +11',
    lore: 'Thân hợp đại đạo, khí huyết mênh mông như biển cả, trải ngàn vạn kỷ nguyên bất diệt.',
    biDong: {
      khi_huyet: 0.42,
      ho_the: 0.22,
      khang_tam_ma: 0.35,
      an_tuc: 80,
      chi_so: { can_cot: 14, dao_tam: 14, khi_van: 11 },
    },
  },
  {
    id: 'sang_the_dao_to',
    kind: 'gear',
    tier: 'dao_bao',
    name: 'Sáng Thế Đạo Tổ',
    summary: 'Pháp lực +42%, Tu luyện +38%, Đột phá +20%, Kháng tâm ma +32%, Toàn chỉ số +12',
    lore: 'Chứa đựng đạo ấn Sáng Thế của bậc Đạo Tổ, nhất niệm khai thiên, vạn giới sinh thành.',
    biDong: {
      phap_luc: 0.42,
      toc_do: 0.38,
      dot_pha: 0.2,
      khang_tam_ma: 0.32,
      chi_so: { can_cot: 12, ngo_tinh: 12, than_thuc: 12, than_phap: 12, dao_tam: 12, khi_van: 12 },
    },
  },
  {
    id: 'chu_thien_chi_bao',
    kind: 'gear',
    tier: 'dao_bao',
    name: 'Chư Thiên Chí Bảo',
    summary: 'Uy lực 4 binh khí +38%, Pháp lực +38%, Khí huyết +38%, Hộ thể +20%, Liễm tức +75, Toàn chỉ số +10',
    lore: 'Đứng đầu bảng Chí Bảo chư thiên vạn giới, tập hợp tinh hoa của vạn đạo linh bảo.',
    biDong: {
      phap_luc: 0.38,
      khi_huyet: 0.38,
      ho_the: 0.2,
      an_tuc: 75,
      vu_khi_uy: { kiem: 0.38, dao: 0.38, trong_binh: 0.38, am_khi: 0.38 },
      chi_so: { can_cot: 10, ngo_tinh: 10, than_thuc: 10, than_phap: 10, dao_tam: 10, khi_van: 10 },
    },
  },
  {
    id: 'thai_cuc_vo_cuc',
    kind: 'gear',
    tier: 'dao_bao',
    name: 'Thái Cực Vô Cực',
    summary: 'Pháp lực +38%, Khí huyết +38%, Tu luyện +35%, Đột phá +19%, Hộ thể +21%, Đạo tâm +14, Ngộ tính +14',
    lore: 'Vô cực sinh thái cực, âm dương luân chuyển vô tận, công thủ viên mãn không kẽ hở.',
    biDong: {
      phap_luc: 0.38,
      khi_huyet: 0.38,
      toc_do: 0.35,
      dot_pha: 0.19,
      ho_the: 0.21,
      chi_so: { dao_tam: 14, ngo_tinh: 14, khi_van: 12 },
    },
  },
  {
    id: 'van_dao_quy_tong',
    kind: 'gear',
    tier: 'dao_bao',
    name: 'Vạn Đạo Quy Tông',
    summary: 'Uy lực 4 binh khí +42%, Tu luyện +32%, Kháng tâm ma +34%, Liễm tức +85, Thần thức +14, Thân pháp +14',
    lore: 'Ba ngàn đại đạo cuối cùng đều quy về một mối, nắm giữ chí bảo này liền làm chủ vạn pháp.',
    biDong: {
      toc_do: 0.32,
      khang_tam_ma: 0.34,
      an_tuc: 85,
      vu_khi_uy: { kiem: 0.42, dao: 0.42, trong_binh: 0.42, am_khi: 0.42 },
      chi_so: { than_thuc: 14, than_phap: 14, can_cot: 11 },
    },
  },

  // ═══ NHÓM 2: PHƯƠNG TIỆN / TỌA KỴ (16 dòng — phủ trọn 10 bậc) ═══
  {
    id: 'truy_phong',
    kind: 'mount',
    tier: 'linh',
    name: 'Truy Phong',
    summary: 'Tốc độ đi lại +10%, Bỏ chạy +6%, Hành trang +2 ô',
    lore: 'Đuổi theo ngọn gió sớm, rút ngắn chặng đường bôn ba chốn hồng trần.',
    mount: { di_lai_mult: 0.1, bo_chay: 0.06, tui: 2 },
  },
  {
    id: 'khinh_phong',
    kind: 'mount',
    tier: 'linh',
    name: 'Khinh Phong',
    summary: 'Tốc độ đi lại +12%, Thân pháp +4%, Hành trang +2 ô',
    lore: 'Gió nhẹ nâng gót, hành tẩu nhẹ nhàng tựa cánh chim yến.',
    mount: { di_lai_mult: 0.12, than_phap: 0.04, tui: 2 },
  },
  {
    id: 'dap_tuyet',
    kind: 'mount',
    tier: 'huyen',
    name: 'Đạp Tuyết',
    summary: 'Tốc độ đi lại +15%, Truy đuổi +8%, Thân pháp +6%, Hành trang +4 ô',
    lore: 'Đạp tuyết vô ngân, đi qua rừng sâu núi tuyết không lưu dấu vết.',
    mount: { di_lai_mult: 0.15, duoi_theo: 0.08, than_phap: 0.06, tui: 4 },
  },
  {
    id: 'lang_ba',
    kind: 'mount',
    tier: 'huyen',
    name: 'Lăng Ba',
    summary: 'Tốc độ đi lại +16%, Bỏ chạy +8%, Phục kích +6%, Hành trang +4 ô',
    lore: 'Lướt sóng đạp mây, xoay chuyển linh hoạt giữa biển cả mênh mông.',
    mount: { di_lai_mult: 0.16, bo_chay: 0.08, phuc_kich: 0.06, tui: 4 },
  },
  {
    id: 'ngu_hu',
    kind: 'mount',
    tier: 'dao',
    name: 'Ngự Hư',
    summary: 'Tốc độ đi lại +22%, Bỏ chạy +10%, Phục kích +8%, Hành trang +6 ô',
    lore: 'Ngự phong giữa hư không, không còn bị địa hình hiểm trở ràng buộc.',
    mount: { di_lai_mult: 0.22, bo_chay: 0.1, phuc_kich: 0.08, tui: 6 },
  },
  {
    id: 'luu_quang',
    kind: 'mount',
    tier: 'dao',
    name: 'Lưu Quang',
    summary: 'Tốc độ đi lại +24%, Tầm đi +10%, Truy đuổi +10%, Hành trang +6 ô',
    lore: 'Hóa thành một vệt lưu quang xé gió, chớp mắt đã vượt trăm dặm sơn hà.',
    mount: { di_lai_mult: 0.24, tam_mult: 0.1, duoi_theo: 0.1, tui: 6 },
  },
  {
    id: 'suc_dia',
    kind: 'mount',
    tier: 'thai_co',
    name: 'Súc Địa',
    summary: 'Tốc độ đi lại +30%, Tầm đi +15%, Bỏ chạy +14%, Truy đuổi +12%, Hành trang +8 ô',
    lore: 'Phép Súc Địa Thành Thốn thuở Thái Cổ, thu ngắn ngàn dặm thành một bước chân.',
    mount: { di_lai_mult: 0.3, tam_mult: 0.15, bo_chay: 0.14, duoi_theo: 0.12, tui: 8 },
  },
  {
    id: 'thien_khu',
    kind: 'mount',
    tier: 'thai_co',
    name: 'Thiên Khu',
    summary: 'Tốc độ đi lại +32%, Tầm đi +16%, Phục kích +12%, Thân pháp +9%, Hành trang +9 ô',
    lore: 'Mượn ánh sao Thiên Khu dẫn lối giữa đêm đen, vượt núi băng sông không biết mệt.',
    mount: { di_lai_mult: 0.32, tam_mult: 0.16, phuc_kich: 0.12, than_phap: 0.09, tui: 9 },
  },
  {
    id: 'vo_luong_do',
    kind: 'mount',
    tier: 'chi_cao',
    name: 'Vô Lượng Độ',
    summary: 'Tốc độ đi lại +38%, Tầm đi +20%, Bỏ chạy +16%, Truy đuổi +15%, Thân pháp +12%, Hành trang +12 ô',
    lore: 'Khoảng cách hóa vô lượng, một niệm khởi lên đã đặt chân tới chân trời góc bể.',
    mount: { di_lai_mult: 0.38, tam_mult: 0.2, bo_chay: 0.16, duoi_theo: 0.15, than_phap: 0.12, tui: 12 },
  },
  {
    id: 'cuu_tieu_ngu',
    kind: 'mount',
    tier: 'chi_cao',
    name: 'Cửu Tiêu Ngự',
    summary: 'Tốc độ đi lại +36%, Tầm đi +22%, Phục kích +15%, Bỏ chạy +15%, Thân pháp +13%, Hành trang +11 ô',
    lore: 'Ngự phong trên chín tầng mây Cửu Tiêu, vạn thú sơn lâm cúi đầu nhường lối.',
    mount: { di_lai_mult: 0.36, tam_mult: 0.22, phuc_kich: 0.15, bo_chay: 0.15, than_phap: 0.13, tui: 11 },
  },
  {
    id: 'thien_dao_tung',
    kind: 'mount',
    tier: 'thien_dao',
    name: 'Thiên Đạo Tung',
    summary: 'Tốc độ đi lại +46%, Tầm đi +25%, Bỏ chạy +20%, Truy đuổi +18%, Thân pháp +15%, Hành trang +15 ô',
    lore: 'Thiên Đạo mở lối, nhất bộ xuyên thiên địa, trong tam giới không nơi nào không tới được.',
    mount: { di_lai_mult: 0.46, tam_mult: 0.25, bo_chay: 0.2, duoi_theo: 0.18, than_phap: 0.15, tui: 15 },
  },
  {
    id: 'thien_lo_luu_quang',
    kind: 'mount',
    tier: 'thien_dao',
    name: 'Thiên Lộ Lưu Quang',
    summary: 'Tốc độ đi lại +48%, Tầm đi +26%, Phục kích +18%, Truy đuổi +19%, Hành trang +16 ô',
    lore: 'Hóa thành cầu vồng thiên lộ xé mây, thoắt cái đã vượt qua chín châu bốn biển.',
    mount: { di_lai_mult: 0.48, tam_mult: 0.26, phuc_kich: 0.18, duoi_theo: 0.19, tui: 16 },
  },
  {
    id: 'pha_khong',
    kind: 'mount',
    tier: 'hon_don',
    name: 'Phá Không',
    summary: 'Tốc độ đi lại +56%, Tầm đi +30%, Bỏ chạy +22%, Truy đuổi +22%, Thân pháp +18%, Hành trang +19 ô',
    lore: 'Xé rách màn không gian hỗn độn, thoắt ẩn thoắt hiện giữa vạn dặm sơn xuyên.',
    mount: { di_lai_mult: 0.56, tam_mult: 0.3, bo_chay: 0.22, duoi_theo: 0.22, than_phap: 0.18, tui: 19 },
  },
  {
    id: 'thai_hu_bo',
    kind: 'mount',
    tier: 'hon_don',
    name: 'Thái Hư Bộ',
    summary: 'Tốc độ đi lại +54%, Tầm đi +32%, Bỏ chạy +21%, Phục kích +20%, Hành trang +20 ô',
    lore: 'Một bước đặt vào Thái Hư, kẻ địch còn chưa thấy bóng đã mất dấu.',
    mount: { di_lai_mult: 0.54, tam_mult: 0.32, bo_chay: 0.21, phuc_kich: 0.2, tui: 20 },
  },
  {
    id: 'hon_don_toai_hu',
    kind: 'mount',
    tier: 'hon_don',
    name: 'Hỗn Độn Toái Hư',
    summary: 'Tốc độ đi lại +58%, Tầm đi +30%, Truy đuổi +24%, Thân pháp +19%, Hành trang +18 ô',
    lore: 'Đạp vỡ hư không hỗn độn mà đi, gió mây phía sau tự tan thành mảnh vỡ.',
    mount: { di_lai_mult: 0.58, tam_mult: 0.3, duoi_theo: 0.24, than_phap: 0.19, tui: 18 },
  },
  {
    id: 'hong_mong_do',
    kind: 'mount',
    tier: 'hong_mong',
    name: 'Hồng Mông Độ',
    summary: 'Tốc độ đi lại +68%, Tầm đi +36%, Bỏ chạy +26%, Truy đuổi +25%, Thân pháp +22%, Hành trang +24 ô',
    lore: 'Cưỡi luồng tử khí Hồng Mông vượt biển mây, nhanh hơn cả lôi điện cửu thiên.',
    mount: { di_lai_mult: 0.68, tam_mult: 0.36, bo_chay: 0.26, duoi_theo: 0.25, than_phap: 0.22, tui: 24 },
  },
  {
    id: 'tu_khi_dong_lai',
    kind: 'mount',
    tier: 'hong_mong',
    name: 'Tử Khí Đông Lai',
    summary: 'Tốc độ đi lại +66%, Tầm đi +38%, Phục kích +24%, Bỏ chạy +26%, Hành trang +26 ô',
    lore: 'Tử khí đông lai ba vạn dặm, đi tới đâu tường vân tụ lại nâng bước tới đó.',
    mount: { di_lai_mult: 0.66, tam_mult: 0.38, phuc_kich: 0.24, bo_chay: 0.26, tui: 26 },
  },
  {
    id: 'hao_kiep_hanh',
    kind: 'mount',
    tier: 'chung_yen',
    name: 'Hạo Kiếp Hành',
    summary: 'Tốc độ đi lại +82%, Tầm đi +45%, Truy đuổi +30%, Phục kích +28%, Thân pháp +26%, Hành trang +30 ô',
    lore: 'Lướt thẳng qua bão táp hạo kiếp, sát khí bức người, truy kích chẳng ai thoát nổi.',
    mount: { di_lai_mult: 0.82, tam_mult: 0.45, duoi_theo: 0.3, phuc_kich: 0.28, than_phap: 0.26, tui: 30 },
  },
  {
    id: 'tich_diet_luu_tinh',
    kind: 'mount',
    tier: 'chung_yen',
    name: 'Tịch Diệt Lưu Tinh',
    summary: 'Tốc độ đi lại +85%, Tầm đi +44%, Bỏ chạy +32%, Truy đuổi +30%, Hành trang +28 ô',
    lore: 'Xẹt ngang bầu trời tựa sao băng tịch diệt, bỏ lại mọi hiểm họa phía sau.',
    mount: { di_lai_mult: 0.85, tam_mult: 0.44, bo_chay: 0.32, duoi_theo: 0.3, tui: 28 },
  },
  {
    id: 'tinh_ha_chu',
    kind: 'mount',
    tier: 'dao_bao',
    name: 'Tinh Hà Chu',
    summary: 'Tốc độ đi lại +105%, Tầm đi +60%, Bỏ chạy +38%, Truy đuổi +36%, Phục kích +32%, Thân pháp +30%, Hành trang +42 ô',
    lore: 'Bảo thuyền tối thượng lướt trên dải Tinh Hà mênh mông, khoang chứa rộng tựa một tòa động thiên.',
    mount: { di_lai_mult: 1.05, tam_mult: 0.6, bo_chay: 0.38, duoi_theo: 0.36, phuc_kich: 0.32, than_phap: 0.3, tui: 42 },
  },
  {
    id: 'sang_the_than_chu',
    kind: 'mount',
    tier: 'dao_bao',
    name: 'Sáng Thế Thần Chu',
    summary: 'Tốc độ đi lại +110%, Tầm đi +62%, Bỏ chạy +40%, Truy đuổi +38%, Thân pháp +32%, Hành trang +45 ô',
    lore: 'Thần chu Sáng Thế vượt qua biển sao chư thiên, chỉ trong chớp mắt đã tới bờ bên kia vũ trụ.',
    mount: { di_lai_mult: 1.1, tam_mult: 0.62, bo_chay: 0.4, duoi_theo: 0.38, than_phap: 0.32, tui: 45 },
  },

  // ═══ NHÓM 3: TÚI / NHẪN TRỮ VẬT (14 dòng — phủ trọn 10 bậc) ═══
  {
    id: 'nap_vat',
    kind: 'bag',
    tier: 'linh',
    name: 'Nạp Vật',
    summary: 'Sức chứa túi trữ vật +6 ô',
    lore: 'Khắc linh ấn mở rộng vách không gian, cất thêm nhiều linh thảo bảo vật.',
    bag: { tru_vat: 6 },
  },
  {
    id: 'tu_linh_nang',
    kind: 'bag',
    tier: 'linh',
    name: 'Tụ Linh Nang',
    summary: 'Sức chứa túi trữ vật +8 ô',
    lore: 'Túi nhỏ tụ linh khí giữ đồ tươi mới, nới rộng khoang chứa gọn gàng.',
    bag: { tru_vat: 8 },
  },
  {
    id: 'huyen_khong',
    kind: 'bag',
    tier: 'huyen',
    name: 'Huyền Không',
    summary: 'Sức chứa túi trữ vật +11 ô',
    lore: 'Khắc huyền văn gấp nếp không gian, chứa nặng ngàn cân vẫn nhẹ tựa lông hồng.',
    bag: { tru_vat: 11 },
  },
  {
    id: 'tang_bao',
    kind: 'bag',
    tier: 'huyen',
    name: 'Tàng Bảo',
    summary: 'Sức chứa túi trữ vật +13 ô',
    lore: 'Mở thêm tầng ngăn bí mật bên trong nhẫn ngọc để cất giữ kỳ trân dị bảo.',
    bag: { tru_vat: 13 },
  },
  {
    id: 'tu_di',
    kind: 'bag',
    tier: 'dao',
    name: 'Tu Di',
    summary: 'Sức chứa túi trữ vật +14 ô',
    lore: 'Hạt cải nạp Tu Di, một tia đạo vận không gian mở ra kho chứa rộng lớn.',
    bag: { tru_vat: 14 },
  },
  {
    id: 'tu_bao_bon',
    kind: 'bag',
    tier: 'dao',
    name: 'Tụ Bảo Bồn',
    summary: 'Sức chứa túi trữ vật +18 ô',
    lore: 'Ẩn chứa đạo vận tụ bảo, càng chứa nhiều linh vật càng vượng khí vận.',
    bag: { tru_vat: 18 },
  },
  {
    id: 'son_ha_gioi',
    kind: 'bag',
    tier: 'thai_co',
    name: 'Sơn Hà Giới',
    summary: 'Sức chứa túi trữ vật +22 ô',
    lore: 'Thu gọn một góc sơn hà Thái Cổ vào trong lòng bàn tay.',
    bag: { tru_vat: 22 },
  },
  {
    id: 'thai_co_kho',
    kind: 'bag',
    tier: 'thai_co',
    name: 'Thái Cổ Khố',
    summary: 'Sức chứa túi trữ vật +25 ô',
    lore: 'Mở thông tới một gian cổ khố từ thuở Thái Cổ, rộng lớn tựa động thiên nhỏ.',
    bag: { tru_vat: 25 },
  },
  {
    id: 'hon_nguyen_vu_tru',
    kind: 'bag',
    tier: 'chi_cao',
    name: 'Hỗn Nguyên Vũ Trụ',
    summary: 'Sức chứa túi trữ vật +28 ô',
    lore: 'Trong một hạt bụi ẩn tàng tiểu vũ trụ Hỗn Nguyên, cất trọn kỳ trân dị bảo.',
    bag: { tru_vat: 28 },
  },
  {
    id: 'chi_cao_bao_hap',
    kind: 'bag',
    tier: 'chi_cao',
    name: 'Chí Cao Bảo Hạp',
    summary: 'Sức chứa túi trữ vật +32 ô',
    lore: 'Bảo hạp khắc Chí Cao pháp tắc, mở ra ngàn tầng ngăn chứa tinh xảo.',
    bag: { tru_vat: 32 },
  },
  {
    id: 'thien_dao_bao_kho',
    kind: 'bag',
    tier: 'thien_dao',
    name: 'Thiên Đạo Bảo Khố',
    summary: 'Sức chứa túi trữ vật +38 ô',
    lore: 'Kho báu được Thiên Đạo chứng giám, nạp tận kỳ trân, trường tồn bất hủ.',
    bag: { tru_vat: 38 },
  },
  {
    id: 'thien_co_nap_gioi',
    kind: 'bag',
    tier: 'thien_dao',
    name: 'Thiên Cơ Nạp Giới',
    summary: 'Sức chứa túi trữ vật +42 ô',
    lore: 'Ẩn tàng thiên cơ không gian, linh vật đặt vào tự phân loại ngăn nắp.',
    bag: { tru_vat: 42 },
  },
  {
    id: 'can_khon',
    kind: 'bag',
    tier: 'hon_don',
    name: 'Càn Khôn',
    summary: 'Sức chứa túi trữ vật +48 ô',
    lore: 'Trong tay áo chứa trọn Càn Khôn, thu nạp vạn vật giữa chốn hỗn độn.',
    bag: { tru_vat: 48 },
  },
  {
    id: 'hon_don_dong_phu',
    kind: 'bag',
    tier: 'hon_don',
    name: 'Hỗn Độn Động Phủ',
    summary: 'Sức chứa túi trữ vật +52 ô',
    lore: 'Thu nhỏ cả một tòa Hỗn Độn Động Phủ vào lòng nhẫn ngọc.',
    bag: { tru_vat: 52 },
  },
  {
    id: 'hong_mong_gioi',
    kind: 'bag',
    tier: 'hong_mong',
    name: 'Hồng Mông Giới',
    summary: 'Sức chứa túi trữ vật +60 ô',
    lore: 'Tự thành một mảnh Hồng Mông tiểu giới, sương tím mịt mờ, vô biên vô hạn.',
    bag: { tru_vat: 60 },
  },
  {
    id: 'tao_hoa_tien_phu',
    kind: 'bag',
    tier: 'hong_mong',
    name: 'Tạo Hóa Tiên Phủ',
    summary: 'Sức chứa túi trữ vật +66 ô',
    lore: 'Tiên phủ Tạo Hóa tự sinh linh khí, giữ trọn dược tính vạn năm không giảm.',
    bag: { tru_vat: 66 },
  },
  {
    id: 'vo_luong_hai',
    kind: 'bag',
    tier: 'chung_yen',
    name: 'Vô Lượng Hải',
    summary: 'Sức chứa túi trữ vật +78 ô',
    lore: 'Rộng sâu tựa biển Vô Lượng, nuốt trọn kho báu của cả trăm tòa tông môn.',
    bag: { tru_vat: 78 },
  },
  {
    id: 'quy_khu_u_uyen',
    kind: 'bag',
    tier: 'chung_yen',
    name: 'Quy Khư U Uyên',
    summary: 'Sức chứa túi trữ vật +84 ô',
    lore: 'Vực sâu Quy Khư chẳng thấy đáy, chứa vạn bảo kỷ nguyên vẫn còn rộng thênh thang.',
    bag: { tru_vat: 84 },
  },
  {
    id: 'dao_bao_dong_thien',
    kind: 'bag',
    tier: 'dao_bao',
    name: 'Đạo Bảo Động Thiên',
    summary: 'Sức chứa túi trữ vật +100 ô',
    lore: 'Một tòa Động Thiên Đạo Bảo thực thụ thu nhỏ trong nhẫn ngọc, nhật nguyệt tự chuyển xoay.',
    bag: { tru_vat: 100 },
  },
  {
    id: 'chu_thien_dao_kho',
    kind: 'bag',
    tier: 'dao_bao',
    name: 'Chư Thiên Đạo Khố',
    summary: 'Sức chứa túi trữ vật +120 ô',
    lore: 'Kho tàng tối thượng của chư thiên vạn giới, thu nạp cả tinh hà sơn hải vào trong tấc vuông.',
    bag: { tru_vat: 120 },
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

const STRING_GRADE_MAP = {
  pham: 1,
  hoang: 2,
  huyen: 3,
  dia: 4,
  thien: 5,
  tien: 6,
  than: 7,
  nghich_thien: 8,
  thanh: 8,
  chan_tien: 10,
  tien_vuong: 11,
  tien_de: 12,
  hong_tran: 12,
};

export function normalizeItemGrade(phamCap) {
  if (typeof phamCap === 'number' && Number.isFinite(phamCap)) return phamCap;
  if (typeof phamCap === 'string') {
    const trimmed = phamCap.trim().toLowerCase();
    if (STRING_GRADE_MAP[trimmed]) return STRING_GRADE_MAP[trimmed];
    const asNum = Number(trimmed);
    if (Number.isFinite(asNum)) return asNum;
  }
  return NaN;
}

export function isUniqueSacredItem(baseItem) {
  if (!baseItem || typeof baseItem !== 'object') return false;
  if (normalizeItemGrade(baseItem.pham_cap) === 8) return true;
  const tags = [
    ...(Array.isArray(baseItem.tag) ? baseItem.tag : []),
    ...(Array.isArray(baseItem.tags) ? baseItem.tags : []),
  ];
  return tags.includes('di_bao') || Boolean(baseItem.doc_nhat);
}

/**
 * Xác định bậc phẩm đồ ở runtime (1..8, 10..12) — phủ cả 8 phẩm game 0.3.7e (tới Nghịch Thiên)
 * lẫn 3 phẩm mở rộng của mod Hồng Trần Tiên (Chân Tiên 10, Tiên Vương 11, Tiên Đế 12).
 */
export function resolveItemGradeRank(baseItem) {
  if (!baseItem) return 3;
  const pc = normalizeItemGrade(baseItem.pham_cap);
  if (Number.isFinite(pc) && pc >= 1) {
    const rounded = Math.round(pc);
    if (rounded >= 12) return 12;
    if (rounded === 11) return 11;
    if (rounded === 10) return 10;
    if (rounded >= 8) return 8;
    return Math.max(1, rounded);
  }
  // Fallback cho vật phẩm không khai báo pham_cap (tọa kỵ, túi trữ vật, vật phẩm tùy biến) dựa theo cảnh giới hoặc giá
  const cg = Number(baseItem.canh_gioi);
  if (Number.isFinite(cg) && cg >= 0) {
    const r = Math.round(cg);
    if (r >= 10) return 12;
    if (r === 9) return 11;
    if (r === 8) return 10;
    if (r === 7) return 8;
    return Math.max(1, Math.min(7, r + 2));
  }
  const gia = Number(baseItem.gia) || 0;
  if (gia >= 12000) return 7;
  if (gia >= 4000) return 6;
  if (gia >= 1200) return 5;
  if (gia >= 400) return 4;
  if (gia >= 120) return 3;
  if (gia >= 30) return 2;
  return 1;
}

/**
 * Ánh xạ cảnh giới kẻ địch (unit.realm) sang bậc phẩm tương ứng (phủ cả cảnh giới Hồng Trần Tiên).
 */
export function resolveEnemyGradeRank(realm) {
  const r = Number(realm);
  if (!Number.isFinite(r) || r <= 0) return 1;
  if (r === 1) return 2;
  if (r === 2) return 3;
  if (r === 3) return 4;
  if (r === 4) return 5;
  if (r === 5) return 6;
  if (r === 6) return 7;
  if (r === 7) return 8;
  if (r === 8) return 10;
  if (r === 9) return 11;
  return 12;
}

/**
 * Trọng số 10 bậc Khắc Ấn theo Phẩm Cấp Đồ (tổng mỗi hàng = 100%):
 * - 1..7: Phàm -> Thần (game gốc 0.3.7e)
 * - 8: Nghịch Thiên (bỏ hẳn Linh/Huyền)
 * - 10..12: Chân Tiên -> Tiên Vương -> Tiên Đế (mod Hồng Trần Tiên, đẩy dần trọng tâm lên Hồng Mông / Chung Yên / Đạo Bảo)
 */
export const GRADE_TIER_WEIGHTS = {
  1:  { linh: 70, huyen: 25, dao: 5 },
  2:  { linh: 56, huyen: 31, dao: 11, thai_co: 2 },
  3:  { linh: 36, huyen: 32, dao: 20, thai_co: 10, chi_cao: 2 },
  4:  { linh: 20, huyen: 26, dao: 25, thai_co: 17, chi_cao: 9, thien_dao: 3 },
  5:  { linh: 8,  huyen: 16, dao: 23, thai_co: 22, chi_cao: 16, thien_dao: 10, hon_don: 4, hong_mong: 1 },
  6:  { linh: 3,  huyen: 8,  dao: 15, thai_co: 20, chi_cao: 19, thien_dao: 15, hon_don: 11, hong_mong: 6.5, chung_yen: 2, dao_bao: 0.5 },
  7:  { linh: 1,  huyen: 4,  dao: 10, thai_co: 15, chi_cao: 18, thien_dao: 17, hon_don: 15, hong_mong: 11, chung_yen: 6.5, dao_bao: 2.5 },
  8:  { dao: 4,   thai_co: 10, chi_cao: 16, thien_dao: 20, hon_don: 19, hong_mong: 15, chung_yen: 10.5, dao_bao: 5.5 },
  10: { thai_co: 4, chi_cao: 11, thien_dao: 18, hon_don: 22, hong_mong: 20, chung_yen: 16, dao_bao: 9 },
  11: { chi_cao: 4, thien_dao: 12, hon_don: 21, hong_mong: 24, chung_yen: 23, dao_bao: 16 },
  12: { thien_dao: 5, hon_don: 15, hong_mong: 24, chung_yen: 28, dao_bao: 28 },
};

/**
 * Hệ số chiến đấu toàn diện khi đối thủ / yêu thú mang Khắc Ấn trong trận (áp lên toàn bộ chỉ số thật của unit trong core/combat/setup):
 * - hpMult:          Khí huyết tối đa (khiHuyetToiDa) — +20% → trần +500%
 * - powerMult:       Pháp lực, Thể lực & Uy chiêu (spellPower/bodyPower/chieu.uy) — +15% → +330%
 * - spiritMult:      Linh lực / Chân nguyên tối đa (linhLucToiDa) — +15% → +300%
 * - spiritRegen:     Hồi linh lực mỗi lượt (linhLucMoiLuot) — +10% → +140%
 * - guardAdd:        Hộ thể (hoThe, cộng thẳng, khóa trần 0.80 tránh đánh về 0) — +2% → +28%
 * - speedMult:       Tốc độ (toc) — +3% → +30%
 * - senseAdd:        Ẩn tức / Thần thức trong trận (anTuc) — +3 → +40
 * - takenMult:       Giảm sát thương nhận trực tiếp (beforeDamage, trần −30%) — −3% → −30%
 * - shieldPct:       Hộ thuẫn khai trận (% trên Khí huyết tối đa ĐÃ SCALE) — 6% → 34% HP
 * - effectResistAdd: Kháng hiệu ứng / khống chế (effectResist, tối đa 85%) — +3% → +36%
 * - dmgMult:         Hệ số sát thương dự phòng nếu unit xuất hiện giữa trận (không đi qua buildEnemies)
 */
const COMBAT_SEAL_SCALE_RAW = {
  linh:      { hpMult: 1.20, powerMult: 1.15, spiritMult: 1.15, spiritRegen: 1.10, guardAdd: 0.02, speedMult: 1.03, senseAdd: 3,  takenMult: 0.97, shieldPct: 0.06, effectResistAdd: 0.03 },
  huyen:     { hpMult: 1.45, powerMult: 1.35, spiritMult: 1.35, spiritRegen: 1.20, guardAdd: 0.04, speedMult: 1.06, senseAdd: 6,  takenMult: 0.94, shieldPct: 0.09, effectResistAdd: 0.06 },
  dao:       { hpMult: 1.75, powerMult: 1.60, spiritMult: 1.55, spiritRegen: 1.30, guardAdd: 0.07, speedMult: 1.09, senseAdd: 10, takenMult: 0.91, shieldPct: 0.12, effectResistAdd: 0.09 },
  thai_co:   { hpMult: 2.15, powerMult: 1.90, spiritMult: 1.80, spiritRegen: 1.42, guardAdd: 0.10, speedMult: 1.12, senseAdd: 14, takenMult: 0.88, shieldPct: 0.15, effectResistAdd: 0.12 },
  chi_cao:   { hpMult: 2.65, powerMult: 2.25, spiritMult: 2.10, spiritRegen: 1.55, guardAdd: 0.13, speedMult: 1.15, senseAdd: 18, takenMult: 0.85, shieldPct: 0.18, effectResistAdd: 0.16 },
  thien_dao: { hpMult: 3.25, powerMult: 2.65, spiritMult: 2.40, spiritRegen: 1.70, guardAdd: 0.16, speedMult: 1.18, senseAdd: 22, takenMult: 0.82, shieldPct: 0.21, effectResistAdd: 0.20 },
  hon_don:   { hpMult: 3.90, powerMult: 3.05, spiritMult: 2.75, spiritRegen: 1.85, guardAdd: 0.19, speedMult: 1.21, senseAdd: 26, takenMult: 0.79, shieldPct: 0.24, effectResistAdd: 0.24 },
  hong_mong: { hpMult: 4.55, powerMult: 3.45, spiritMult: 3.10, spiritRegen: 2.00, guardAdd: 0.22, speedMult: 1.24, senseAdd: 30, takenMult: 0.76, shieldPct: 0.27, effectResistAdd: 0.28 },
  chung_yen: { hpMult: 5.25, powerMult: 3.85, spiritMult: 3.50, spiritRegen: 2.20, guardAdd: 0.25, speedMult: 1.27, senseAdd: 35, takenMult: 0.73, shieldPct: 0.30, effectResistAdd: 0.32 },
  dao_bao:   { hpMult: 6.00, powerMult: 4.30, spiritMult: 4.00, spiritRegen: 2.40, guardAdd: 0.28, speedMult: 1.30, senseAdd: 40, takenMult: 0.70, shieldPct: 0.34, effectResistAdd: 0.36 },
};

export const COMBAT_SEAL_SCALE = Object.fromEntries(
  Object.values(TIERS).map((t) => {
    const base = COMBAT_SEAL_SCALE_RAW[t.id] || COMBAT_SEAL_SCALE_RAW.linh;
    return [t.id, { ...base, dmgMult: base.powerMult }];
  }),
);

const WEAPON_TAG_MAP = {
  kiem: 'kiem',
  dao: 'dao',
  blade: 'dao',
  trong_binh: 'trong_binh',
  heavy_weapon: 'trong_binh',
  am_khi: 'am_khi',
  hidden_weapon: 'am_khi',
  am_sat: 'am_khi',
};

// Toàn bộ tag lưu phái không dùng binh khí đã đối chiếu 100% với content-L-Q4ygFn.json (0.3.7e) + fallback cho mod ngoài
const NON_WEAPON_SCHOOL_TAGS = new Set([
  'ngu_linh',
  'khoi_loi',
  'ngu_thu',
  'dan',
  'nho',
  'tran',
  'phu',
  'the',
  'phat',
  'co',
  'doc',
  'ma',
  'hop_hoan',
  'huyet',
  'curse',
  'linh_cam',
  'am',
  'quy',
  'thi',
  'trung_quy',
  'hoa_phap',
  'chi_luyen',
  'dan_tu',
  'nho_tu',
  'tran_tu',
  'phu_tu',
  'the_tu',
]);

/**
 * Kiểm tra dòng Khắc Ấn có hợp logic với binh khí / lưu phái của vật phẩm không
 * (tránh đồ Khôi Lỗi Sư / Đan / Trận / Phù / Nho / Cổ / Thể / Ngự Thú ra dòng Kiếm Đạo, hay Kiếm ra dòng Bá Đao / Ám Khí).
 */
export function isAffixCompatibleWithItem(affix, item) {
  if (!affix || !item || typeof item !== 'object') return true;
  const vku = affix.biDong?.vu_khi_uy;
  const affixWeapons = vku && typeof vku === 'object'
    ? Object.keys(vku).filter((k) => Number(vku[k]) > 0)
    : [];
  if (!affixWeapons.length) return true;

  const itemWeapons = new Set();
  if (typeof item.vu_khi === 'string' && WEAPON_TAG_MAP[item.vu_khi]) {
    itemWeapons.add(WEAPON_TAG_MAP[item.vu_khi]);
  }
  const tags = [
    ...(Array.isArray(item.tag) ? item.tag : []),
    ...(Array.isArray(item.tags) ? item.tags : []),
  ];
  for (const rawTag of tags) {
    const t = String(rawTag || '').toLowerCase();
    if (WEAPON_TAG_MAP[t]) itemWeapons.add(WEAPON_TAG_MAP[t]);
  }
  const baseVku = item.bi_dong?.vu_khi_uy;
  if (baseVku && typeof baseVku === 'object') {
    for (const [k, v] of Object.entries(baseVku)) {
      if (WEAPON_TAG_MAP[k] && Number(v) > 0) itemWeapons.add(WEAPON_TAG_MAP[k]);
    }
  }

  // Nếu vật phẩm có binh khí rõ ràng -> chỉ nhận dòng cộng đúng binh khí đó
  if (itemWeapons.size > 0) {
    return affixWeapons.some((w) => itemWeapons.has(w));
  }

  // Các tag vai trò / thuộc tính chung (không phải lưu phái chuyên biệt) để nhận diện an toàn cả tag lưu phái lạ từ bản cập nhật game hoặc mod mở rộng (Hồng Trần Tiên...)
  const GENERIC_NON_SCHOOL_TAGS = new Set([
    'chung', 'do_chung', 'common', 'general', 'cong', 'thu', 'ho_tro', 'hoi_phuc', 'khong_che',
    'kim', 'moc', 'thuy', 'hoa', 'tho', 'loi', 'phong', 'bang', 'am', 'quang', 'vo_sac',
    'chinh', 'ta', 'trung_lap', 'boss', 'event', 'quest', 'unique', 'rare', 'legendary',
  ]);
  const hasUnknownCustomSchoolTag = tags.some((rawTag) => {
    const t = String(rawTag || '').toLowerCase().trim();
    return Boolean(t) && !WEAPON_TAG_MAP[t] && !GENERIC_NON_SCHOOL_TAGS.has(t);
  });

  // Vật phẩm thuộc lưu phái chuyên biệt không dùng binh khí (cả tag chuẩn 0.3.7e lẫn tag lưu phái mới từ update/mod ngoài) -> cấm toàn bộ dòng binh khí
  const hasNguLinh = Boolean(
    item.ngu_linh && (
      typeof item.ngu_linh === 'string' ||
      (typeof item.ngu_linh === 'object' && (item.ngu_linh.loai || Object.keys(item.ngu_linh).length > 0))
    )
  );
  const isNonWeaponSchool =
    hasNguLinh ||
    tags.some((rawTag) => NON_WEAPON_SCHOOL_TAGS.has(String(rawTag || '').toLowerCase())) ||
    hasUnknownCustomSchoolTag;
  if (isNonWeaponSchool) return false;

  // Đồ chung không thuộc binh khí cụ thể -> chỉ cho phép dòng toàn binh khí (cả 4 loại như Vạn Binh / Khai Thiên Lập Địa)
  return affixWeapons.length >= 4;
}

/**
 * Chọn ngẫu nhiên một Linh Vận theo loại vật phẩm, phẩm cấp đồ (scale động ở runtime),
 * tương thích binh khí/lưu phái, hoặc khóa đúng ấn đối thủ cầm.
 */
export function rollAffix(randFn, kind = 'gear', opts = null) {
  const baseKindPool = AFFIXES.filter((a) => a.kind === kind);
  if (!baseKindPool.length) return AFFIXES[0];

  const compatPool = opts?.item
    ? baseKindPool.filter((a) => isAffixCompatibleWithItem(a, opts.item))
    : baseKindPool;
  const kindPool = compatPool.length ? compatPool : baseKindPool;

  // 1. Nếu có chỉ định đúng dòng ấn (vd: đối thủ cầm ấn nào thắng trận lụm đúng ấn đó)
  if (opts?.forcedAffixId) {
    const exact = kindPool.find((a) => a.id === opts.forcedAffixId);
    if (exact) return exact;
  }

  // 2. Nếu có chỉ định đúng bậc ấn (vd: đối thủ cầm ấn bậc X nhưng rớt món khác lưu phái/loại -> giữ nguyên bậc X & chọn dòng hợp lý)
  if (opts?.forcedTierId) {
    const sameTier = kindPool.filter((a) => a.tier === opts.forcedTierId);
    if (sameTier.length) {
      const idx = Math.floor(Math.max(0, Math.min(0.999999, Number(randFn()) || 0)) * sameTier.length);
      return sameTier[idx] || sameTier[0];
    }
  }

  const gradeWeights = opts?.gradeRank ? GRADE_TIER_WEIGHTS[opts.gradeRank] : null;
  const availableTiers = Object.values(TIERS)
    .map((t) => ({
      id: t.id,
      weight: gradeWeights ? (Number(gradeWeights[t.id]) || 0) : t.weight,
    }))
    .filter((t) => t.weight > 0 && kindPool.some((a) => a.tier === t.id));

  const activeTiers = availableTiers.length
    ? availableTiers
    : Object.values(TIERS).filter((t) => kindPool.some((a) => a.tier === t.id));

  const totalW = activeTiers.reduce((s, t) => s + t.weight, 0);
  const r = Math.max(0, Math.min(0.999999, Number(randFn()) || 0)) * totalW;

  let acc = 0;
  let chosenTier = activeTiers[0].id;
  for (const tier of activeTiers) {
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
  const loreLine = affix.lore ? `「${affix.lore}」` : '';
  const noteLine = `[${tier.label} · ${affix.name}] ${affix.summary}.${loreLine ? `\n${loreLine}` : ''}`;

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

const TIER_LABEL_PATTERN = Object.values(TIERS)
  .flatMap((t) => [t.label, ...(t.legacyLabels || [])])
  .sort((a, b) => b.length - a.length)
  .map((s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
  .join('|');
const VARIANT_DESC_RE = new RegExp(`\\[(${TIER_LABEL_PATTERN}) · ([^\\]]+)\\]\\s*([^\\n]+)`);

/**
 * Nhận diện bậc Linh Vận của một vật phẩm biến thể do mod tạo ra (từ tên hoặc mô tả đã lưu theo save).
 */
export function formatAffixSummary(affix) {
  if (!affix || typeof affix !== 'object') return '';
  return String(affix.summary || '').trim();
}

export function detectVariantMeta(item) {
  if (!item || typeof item !== 'object') return null;
  if (item.__kalvRelicMeta && item.__kalvRelicMeta.tier) {
    return item.__kalvRelicMeta;
  }
  if (typeof item.ten !== 'string') return null;
  for (const tier of Object.values(TIERS)) {
    const suffixes = [tier.suffix, ...(tier.legacyLabels || []).map((l) => `· ${l}`)];
    if (suffixes.some((sf) => item.ten.endsWith(sf))) {
      const desc = String(item.mo_ta || '');
      const match = desc.match(VARIANT_DESC_RE);
      return {
        tier,
        affixName: match ? match[2] : tier.label,
        summary: match ? match[3].replace(/\.$/, '') : '',
      };
    }
  }
  return null;
}
