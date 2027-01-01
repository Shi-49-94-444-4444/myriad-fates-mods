// Xử lý ký tự mã hóa phẩm cấp của game (\uE000-\uE01F) và tra cứu giải thích trực tiếp khi rê chuột
import { resolveItemArt, computeEnemyDropProfile, assessEnemyRisk } from './enemy_loot.js';

const PUA_RE = /[\uE000-\uE01F]/g;
const RICH_ITEM_RE = /\uE000([\uE010-\uE01F])([^\uE001]+)\uE001/g;

// Bảng màu theo bậc phẩm của game (đồng bộ với hệ màu phẩm cấp và Thái Hư Đăng Tiên)
const GRADE_COLORS = {
  1: '#5c5549', // Phàm phẩm
  2: '#3c6e47', // Hoàng phẩm
  3: '#2e5d88', // Huyền phẩm
  4: '#6e3f8c', // Địa phẩm
  5: '#b85c14', // Thiên phẩm
  6: '#b53a86', // Tiên phẩm
  7: '#a62626', // Thần phẩm
  8: '#8a4fc0', // Nghịch Thiên
  10: '#b87d00', // Thánh phẩm (Kim sắc)
  11: '#d91656', // Chí Bảo (Xích sắc)
  12: '#0d7c8c', // Đạo Bảo (Vô sắc ngũ thái)
};

const ITEM_KIND_LABEL = {
  cong_phap: 'Công pháp',
  phap_khi: 'Pháp khí',
  dan_duoc: 'Đan dược',
  phu_luc: 'Phù lục',
  nguyen_lieu: 'Nguyên liệu',
  linh_duoc: 'Linh dược',
  yeu_tai: 'Yêu tài',
  don_phuong: 'Bí phương',
  tru_vat: 'Trữ vật',
  phuong_tien: 'Phương tiện',
  dung_cu: 'Dụng cụ',
  di_hoa: 'Dị hỏa',
  trung_thu: 'Trứng thú',
  tran_ban: 'Trận bàn',
  tran_van: 'Trận văn',
  puppet_part: 'Bộ phận khôi lỗi',
  lenh_bai: 'Lệnh bài',
  dac_san: 'Hàng buôn',
  khac: 'Vật phẩm',
};

const ELEM_LABEL = {
  kim: 'Kim',
  moc: 'Mộc',
  thuy: 'Thủy',
  hoa: 'Hỏa',
  tho: 'Thổ',
  loi: 'Lôi',
  bang: 'Băng',
  phong: 'Phong',
  am: 'Ám',
  quang: 'Quang',
  vo_sac: 'Vô sắc',
};

// Giải thích các chỉ số, thương thế và cơ chế cốt lõi của game
const STAT_GLOSSARY = [
  {
    key: 'dao_tam',
    names: ['Đạo tâm'],
    title: 'Đạo tâm',
    kind: 'Chỉ số nhân vật',
    desc: 'Giữ tâm cảnh vững trước ảo cảnh, ma chướng và đột phá lớn. Đạo tâm cao giúp tăng tỉ lệ đột phá (chính đạo), giảm nguy cơ sinh tâm ma và vượt các lựa chọn thử ý chí.',
    readVal: (run) => run?.nhanVat?.chiSo?.dao_tam,
  },
  {
    key: 'than_phap',
    names: ['Thân pháp'],
    title: 'Thân pháp',
    kind: 'Chỉ số nhân vật',
    desc: 'Quyết định ai ra tay trước trong giao đấu, tăng khả năng né đòn và rút lui. Ngoài trận dùng cho các pha leo trèo, tránh bẫy hoặc truy đuổi.',
    readVal: (run) => run?.nhanVat?.chiSo?.than_phap,
  },
  {
    key: 'than_thuc',
    names: ['Thần thức'],
    title: 'Thần thức',
    kind: 'Chỉ số nhân vật',
    desc: 'Mở rộng tầm nhìn phá sương, phát hiện vật ẩn hoặc trận pháp. Là chỉ số chính cho luyện chế và quyết định số linh thú, khôi lỗi hay cổ trùng điều khiển cùng lúc.',
    readVal: (run) => run?.nhanVat?.chiSo?.than_thuc,
  },
  {
    key: 'can_cot',
    names: ['Căn cốt'],
    title: 'Căn cốt',
    kind: 'Chỉ số nhân vật',
    desc: 'Quyết định sức bền thân thể, khí huyết tối đa và sức chịu đòn. Căn cốt cao giúp trụ tốt trước đòn vật lý và giảm chấn thương khi gặp nạn.',
    readVal: (run) => run?.nhanVat?.chiSo?.can_cot,
  },
  {
    key: 'ngo_tinh',
    names: ['Ngộ tính'],
    title: 'Ngộ tính',
    kind: 'Chỉ số nhân vật',
    desc: 'Tăng tốc độ lĩnh ngộ công pháp, học bí phương, giảm tỉ lệ hỏng khi luyện đan và giúp dễ ngộ Ý cảnh hay giải bia đá cổ trong sự kiện.',
    readVal: (run) => run?.nhanVat?.chiSo?.ngo_tinh,
  },
  {
    key: 'khi_van',
    names: ['Khí vận'],
    title: 'Khí vận',
    kind: 'Chỉ số nhân vật',
    desc: 'Ảnh hưởng trực tiếp đến vận may khi rút thưởng, gặp kỳ ngộ, nhặt đồ hiếm và các lựa chọn trông vào may rủi.',
    readVal: (run) => run?.nhanVat?.chiSo?.khi_van,
  },
  {
    key: 'tam_ma',
    names: ['Tâm ma'],
    title: 'Tâm ma',
    kind: 'Cảnh báo',
    desc: 'Tích tụ khi làm việc trái đạo hoặc gặp biến cố nặng. Tâm ma cao trừ thẳng tỉ lệ đột phá và khiến trận Tâm ma lúc lên Nguyên Anh, Hóa Thần khó hơn nhiều.',
    readVal: (run) => run?.nhanVat?.chiSo?.tam_ma,
  },
  {
    key: 'hao_cam',
    names: ['Hảo cảm', 'Thiện cảm', 'Thân thiết'],
    title: 'Hảo cảm',
    kind: 'Nhân mạch',
    desc: 'Chỉ số quan hệ với nhân vật (game gọi là Hảo cảm, các mức là Có thiện cảm / Thân thiết; Trợ Lý Mèo ghi là Thiện cảm — đều là một; trên Linh thú thì chỉ số gắn bó gọi là Thân thiết). Cao sẽ dễ xin chỉ điểm, mượn bảo vật, rủ trợ chiến hoặc kết đạo lữ.',
  },
  {
    key: 'linh_thach',
    names: ['Linh thạch'],
    title: 'Linh thạch',
    kind: 'Tiền tệ',
    desc: 'Dùng mua bán ở phường thị, đấu giá, đóng phí vào thành và làm phụ liệu khi luyện đan, luyện bảo, chế phù, bày trận.',
    readVal: (run) => run?.nhanVat?.linhThach,
  },
  {
    key: 'tu_vi',
    names: ['Tu vi'],
    title: 'Tu vi',
    kind: 'Tiến độ cảnh giới',
    desc: 'Linh lực tích lũy để lên tiểu cảnh giới và đủ điều kiện xung kích đột phá cảnh giới kế tiếp.',
    readVal: (run) => (run?.nhanVat ? Math.round(run.nhanVat.tuVi || 0) : undefined),
  },
  {
    key: 'lich_luyen',
    names: ['Lịch luyện'],
    title: 'Lịch luyện',
    kind: 'Kinh nghiệm hành tẩu',
    desc: 'Tích lũy khi đi đây đó, xử lý biến cố và giao đấu. Lịch luyện giúp nới lỏng bình cảnh và mở điều kiện đột phá mượt hơn.',
    readVal: (run) => (run?.nhanVat ? Math.round(run.nhanVat.lichLuyen || 0) : undefined),
  },
  {
    key: 'tho_nguyen',
    names: ['Thọ nguyên', 'năm thọ'],
    title: 'Thọ nguyên',
    kind: 'Tuổi thọ',
    desc: 'Tuổi thọ tối đa ở cảnh giới hiện tại. Hết thọ mà chưa kịp đột phá lên bậc tiếp theo thì kiếp tu kết thúc.',
    readVal: (run) => (run?.nhanVat ? `${Math.floor(run.nhanVat.tuoi || 0)} tuổi` : undefined),
  },
  {
    key: 'cong_hien',
    names: ['Cống hiến'],
    title: 'Cống hiến tông môn',
    kind: 'Tài nguyên sơn môn',
    desc: 'Điểm tích lũy trong tông môn, dùng đổi công pháp tại Tàng Kinh Các, đổi đan dược ở Bảo khố hoặc thăng cấp đệ tử.',
    readVal: (run) => run?.nhanVat?.congHien,
  },
  {
    key: 'danh_vong',
    names: ['Danh vọng', 'Tiếng tăm'],
    title: 'Danh vọng',
    kind: 'Thanh danh',
    desc: 'Mức độ uy tín của bạn ở vùng đất hoặc thế lực. Danh vọng cao giúp vào cửa dễ hơn, được giảm giá hoặc mở thêm cơ duyên.',
  },
  {
    key: 'thuong_nhe',
    names: ['Thương nhẹ'],
    title: 'Thương nhẹ',
    kind: 'Thương thế (nấc 1 / 3)',
    desc: 'Giảm một phần khí huyết tối đa và sức đánh. Dễ hồi lại bằng nghỉ ngơi, bế quan ngắn hoặc uống đan trị thương.',
  },
  {
    key: 'thuong_nang',
    names: ['Thương nặng'],
    title: 'Thương nặng',
    kind: 'Thương thế (nấc 2 / 3)',
    desc: 'Giảm rõ khí huyết tối đa và uy lực chiêu thức. Nên uống đan trị thương hoặc dưỡng thương trước khi đánh trận khó.',
  },
  {
    key: 'trong_thuong',
    names: ['Trọng thương', 'Bị thương', 'Chữa thương', 'Thương thế'],
    title: 'Thương thế / Trọng thương',
    kind: 'Thương thế (nấc 3 / 3)',
    desc: 'Thương thế trong game gồm 3 mức: Thương nhẹ, Thương nặng và Trọng thương. Ở mức Trọng thương sẽ bị chặn luyện chế và xung kích đột phá cho tới khi chữa lành.',
  },
  {
    key: 'tau_hoa',
    names: ['Tẩu hỏa'],
    title: 'Tẩu hỏa nhập ma',
    kind: 'Hậu quả nặng',
    desc: 'Tổn thương nặng tới đạo cơ, kinh mạch và có thể tụt tu vi hoặc tăng mạnh Tâm ma. Cần chữa lành đạo cơ trước khi thử đột phá lại.',
  },
  {
    key: 'binh_canh',
    names: ['Bình cảnh', 'Lỏng bình cảnh'],
    title: 'Bình cảnh',
    kind: 'Cửa ải đột phá',
    desc: 'Rào cản cuối mỗi đại cảnh giới. Chưa phá bình cảnh khi xung kích sẽ bị trừ tới 20% tỉ lệ thành công và -1 bậc phẩm chất.',
  },
  {
    key: 'dao_chuong',
    names: ['Đạo chướng', 'Tâm chướng'],
    title: 'Đạo chướng',
    kind: 'Chướng ngại đột phá',
    desc: 'Khúc mắc riêng chặn đường lên đại cảnh giới. Cần ra ngoài hành tẩu tìm sự kiện hợp chướng để hóa giải, ngồi bế quan mãi không hết được.',
  },
  {
    key: 'khang_duoc',
    names: ['Kháng dược'],
    title: 'Kháng dược',
    kind: 'Giới hạn đan dược',
    desc: 'Uống nhiều đan tu luyện hoặc đan tăng chỉ số cùng cảnh giới sẽ giảm dần hiệu quả. Đan giải hỏa độc và đan trị thương không bị tính kháng dược.',
  },
  {
    key: 'hoa_doc',
    names: ['Hỏa độc'],
    title: 'Hỏa độc',
    kind: 'Trạng thái Dị hỏa',
    desc: 'Tích tụ khi nuôi hoặc nuốt Dị hỏa. Hỏa độc cao dễ phản phệ; giải bằng Băng Tâm Đan hoặc Hàn Tủy Đan.',
    readVal: (run) => (run?.nhanVat?.fireToxin ? Math.round(run.nhanVat.fireToxin) : undefined),
  },
  {
    key: 'y_canh',
    names: ['Ý cảnh'],
    title: 'Ý cảnh',
    kind: 'Cảm ngộ chiến đấu',
    desc: 'Tích điểm qua giao đấu cùng hệ hoặc vũ khí để tăng sát thương theo tầng. Chốt Ý cảnh trước khi đột phá Nguyên Anh mới sinh được Dị Anh.',
  },
  {
    key: 'tam_dac',
    names: ['Tâm đắc'],
    title: 'Tâm đắc nghề',
    kind: 'Kỹ nghệ luyện chế',
    desc: 'Chỉ nhận được khi đột phá đại cảnh giới trong lúc bậc nghề đã theo kịp. Số tâm đắc quyết định bạn luyện ra được đồ hạng Thượng tới phẩm nào.',
  },
  {
    key: 'ma_khi',
    names: ['Ma khí'],
    title: 'Ma khí',
    kind: 'Đường tu',
    desc: 'Khí tức của đường tà đạo. Ma khí cao dễ bị tu sĩ chính đạo phát giác khi đi qua đất chính phái nếu chưa thu liễm khí tức.',
  },
  {
    key: 'chinh_khi',
    names: ['Chính khí', 'Công đức'],
    title: 'Chính khí / Công đức',
    kind: 'Đường tu',
    desc: 'Khí tức thiện lành tích lũy qua việc nghĩa. Giúp dễ được chính đạo đón tiếp và giảm bớt nghiệp lực.',
  },
  {
    key: 'toi_trang',
    names: ['Tội', 'Môn quy', 'Phản tông', 'Tội trạng'],
    title: 'Tội trạng / Môn quy',
    kind: 'Cảnh báo thế lực',
    desc: 'Vi phạm quy củ tông môn hoặc gây án sẽ bị ghi tội, nặng thì bị chấp pháp đường phạt, trục xuất hoặc phái người truy nã.',
  },
  {
    key: 'nghiep',
    names: ['Nghiệp'],
    title: 'Nhân quả / Nghiệp lực',
    kind: 'Nhân quả',
    desc: 'Ghi dấu việc thiện ác đã làm. Nghiệp nặng dễ khiến thiên kiếp gắt hơn hoặc gặp tu sĩ chính đạo truy xét về sau.',
  },
  {
    key: 'di_hoa',
    names: ['Dị hỏa'],
    title: 'Dị hỏa',
    kind: 'Thiên địa linh hỏa',
    desc: 'Ngọn lửa hiếm hỗ trợ luyện chế và tăng sát thương chiến đấu. Chỉ đeo ở ô trang bị mới phụ luyện chế, phải luyện hóa xong mới phát uy trong trận.',
  },
  {
    key: 'linh_khi',
    names: ['Linh khí'],
    title: 'Linh khí',
    kind: 'Môi trường tu luyện',
    desc: 'Độ đậm đặc linh khí tại nơi đứng, ảnh hưởng trực tiếp tới tốc độ bế quan tu luyện và tỉ lệ thành công khi xung kích đột phá.',
  },
  {
    key: 'thoi_gian',
    names: ['Mất '],
    matchRe: /^Mất\s+\d+\s*(ngày|tháng|năm)/i,
    title: 'Thời gian tiêu tốn',
    kind: 'Tuổi tác',
    desc: 'Khoảng thời gian trôi qua khi chọn phương án này. Thời gian tính thẳng vào tuổi thọ của bạn và nhịp biến động thế cục xung quanh.',
  },
];

export function stripRichMarkers(text) {
  return String(text || '').replace(PUA_RE, '');
}

let cachedItemIndex = null;
let cachedItemListDesc = null;
let cachedItemContentRef = null;
let cachedRecipesByItem = null;
let cachedRecipesRef = null;

function ensureItemCaches(content) {
  const map = content?.items;
  if (!map || typeof map.values !== 'function') return { byName: new Map(), sorted: [] };
  // Chỉ lập chỉ mục 1 lần theo tham chiếu content.items gốc (không sắp xếp lại hàng nghìn món mỗi khi sinh thêm biến thể!)
  if (cachedItemIndex && cachedItemContentRef === map) {
    return { byName: cachedItemIndex, sorted: cachedItemListDesc };
  }
  const idx = new Map();
  const list = [];
  for (const it of map.values()) {
    if (!it?.ten || it.goc) continue;
    if (!idx.has(it.ten)) {
      idx.set(it.ten, it);
      if (it.ten.length >= 4) list.push(it);
    }
  }
  // Ưu tiên tên dài trước để tránh khớp nhầm từ ngắn nằm trong tên dài
  list.sort((a, b) => b.ten.length - a.ten.length);
  cachedItemIndex = idx;
  cachedItemListDesc = list;
  cachedItemContentRef = map;
  return { byName: idx, sorted: list };
}

function getGradeLabel(tt, item) {
  if (!item?.pham_cap) return '';
  try {
    const pham = tt?.core?.['character/grades'] || tt?.core?.['character/pham'];
    if (pham?.tenPham) return pham.tenPham(item.pham_cap);
    if (pham?.pham) {
      const d = pham.pham(item.pham_cap);
      if (d?.ten) return d.ten;
    }
    const grade = pham?.gradeAt?.(Number(item.pham_cap));
    if (grade?.ten) return grade.ten;
  } catch {}
  const fallback = {
    1: 'Phàm phẩm',
    2: 'Hoàng phẩm',
    3: 'Huyền phẩm',
    4: 'Địa phẩm',
    5: 'Thiên phẩm',
    6: 'Tiên phẩm',
    7: 'Thần phẩm',
    8: 'Nghịch Thiên',
    10: 'Thánh phẩm',
    11: 'Chí Bảo',
    12: 'Đạo Bảo',
    hu_pham: 'Thánh phẩm',
    hop_pham: 'Chí Bảo',
    thua_pham: 'Đạo Bảo',
  };
  return fallback[item.pham_cap] || `Phẩm ${item.pham_cap}`;
}

function findRecipesUsingItem(content, itemId) {
  const dps = content?.donPhuong;
  if (!dps || typeof dps.values !== 'function') return [];
  if (!cachedRecipesByItem || cachedRecipesRef !== dps) {
    const map = new Map();
    for (const dp of dps.values()) {
      if (!dp || !Array.isArray(dp.chu)) continue;
      const outItem = dp.ra ? content.items?.get?.(dp.ra) : null;
      const label = outItem?.ten || dp.ten || dp.id;
      for (const c of dp.chu) {
        if (!c?.id) continue;
        let arr = map.get(c.id);
        if (!arr) {
          arr = [];
          map.set(c.id, arr);
        }
        if (arr.length < 4 && !arr.includes(label)) arr.push(label);
      }
    }
    cachedRecipesByItem = map;
    cachedRecipesRef = dps;
  }
  return cachedRecipesByItem.get(itemId) || [];
}

export function buildItemTooltip(tt, item) {
  if (!item) return null;
  const kind = ITEM_KIND_LABEL[item.loai] || item.loai || 'Vật phẩm';
  const grade = getGradeLabel(tt, item);
  const metaParts = [kind];
  if (grade) metaParts.push(grade);
  if (item.gia) metaParts.push(`Giá gốc ${Number(item.gia).toLocaleString('vi-VN')} LT`);
  if (Array.isArray(item.he) && item.he.length) {
    metaParts.push(`Hệ ${item.he.map((h) => ELEM_LABEL[h] || h).join('/')}`);
  }

  const extras = [];
  if (item.dot_pha?.ti_le) {
    extras.push(`Trợ đột phá tầng ${item.dot_pha.canh_gioi}: +${Math.round(item.dot_pha.ti_le * 100)}%`);
  }
  if (item.tran?.khi_huyet) {
    extras.push(`Dùng trong trận: hồi ${Math.round(item.tran.khi_huyet * 100)}% khí huyết`);
  }
  if (item.luyen_hoa?.nam) {
    extras.push(`Luyện hóa (tầng ${item.luyen_hoa.canh_gioi}): +${item.luyen_hoa.nam} năm tu vi`);
  }
  if (item.chieu?.ten) {
    extras.push(`Chiêu thức: ${item.chieu.ten} (uy lực ${item.chieu.uy ?? '?'}, hao ${item.chieu.phi ?? '?'} linh lực)`);
  }
  if (item.linh_luc) {
    extras.push(`Hồi linh lực mỗi lượt: +${item.linh_luc}`);
  }
  if (item.tru_vat) {
    extras.push(`Mở thêm ${item.tru_vat} ô túi đồ`);
  }
  if (item.loai === 'linh_duoc' || item.loai === 'yeu_tai' || item.loai === 'nguyen_lieu') {
    const recipes = findRecipesUsingItem(tt?.content, item.id);
    if (recipes.length) {
      extras.push(`Dùng luyện chế: ${recipes.join(', ')}`);
    }
  }

  const owned = Number(tt?.state?.()?.run?.nhanVat?.tuiDo?.[item.id]) || 0;
  if (owned > 0) extras.push(`Trong túi đang có: ${owned}`);

  return {
    title: item.ten || item.id,
    meta: metaParts.join(' · '),
    desc: (item.mo_ta || '').trim() || 'Vật phẩm dùng trong tu luyện hoặc trao đổi.',
    extra: extras.join(' · '),
    art: resolveItemArt(tt, item),
  };
}

const STAGE_LABELS = ['Sơ kỳ', 'Trung kỳ', 'Hậu kỳ', 'Đại viên mãn'];
const DEFAULT_REALM_NAMES = ['Phàm Nhân', 'Luyện Khí', 'Trúc Cơ', 'Kết Đan', 'Nguyên Anh', 'Hóa Thần', 'Luyện Hư', 'Hợp Thể', 'Đại Thừa'];

/**
 * Giải mã chuỗi NPC ảo chuẩn 0.3.5k: "@ao|slot|seat|name|title|gender|realm|stage"
 */
export function parseVirtualNpcRef(raw) {
  if (typeof raw !== 'string' || !raw.startsWith('@ao|')) return null;
  const parts = raw.slice(4).split('|');
  if (parts.length < 7) return null;
  const [slot, seat, name, title, gender, realmStr, stageStr] = parts;
  return {
    slot: slot || '',
    seat: seat || '',
    name: name || 'Tu sĩ',
    title: title || '',
    gender: gender === 'nu' ? 'nu' : 'nam',
    realm: Number.isFinite(Number(realmStr)) ? Number(realmStr) : 0,
    stage: Number.isFinite(Number(stageStr)) ? Number(stageStr) : 0,
  };
}

function formatRealmStage(tt, realmIdx, stageIdx) {
  const realms = tt?.core?.['kernel/realms']?.CANH_GIOI || [];
  const rName = realms[realmIdx]?.ten || DEFAULT_REALM_NAMES[realmIdx] || `Cảnh giới ${realmIdx ?? 0}`;
  if (!realmIdx || realmIdx <= 0) return rName;
  const st = STAGE_LABELS[Math.max(0, Math.min(STAGE_LABELS.length - 1, Math.floor(stageIdx || 0)))];
  return st ? `${rName} ${st}` : rName;
}

function buildCombatRuleSummary(meta = {}) {
  const notes = [];
  if (meta.tuChien) notes.push('Tử chiến (thua có nguy cơ bỏ mạng)');
  else if (meta.coLuat && meta.khongGayThu) notes.push('Đấu có luật, không gây thù');
  else if (meta.coLuat) notes.push('Đấu có luật');
  else if (meta.khongGayThu) notes.push('Không gây thù');
  if (meta.xuTri === false && !meta.tuChien) notes.push('không bị xử trí nếu thua');
  if (Array.isArray(meta.allies) && meta.allies.length) {
    const extraCount = meta.allies.reduce((sum, a) => sum + (Number(a?.so) || 1), 0);
    if (extraCount > 0) notes.push(`kèm ${extraCount} đồng bọn`);
  }
  return notes.join(' · ');
}

export function buildEnemyTooltip(tt, enemy, meta = {}) {
  if (!enemy) return null;
  const realms = tt?.core?.['kernel/realms']?.CANH_GIOI || [];
  const rName = realms[enemy.canh_gioi]?.ten || DEFAULT_REALM_NAMES[enemy.canh_gioi] || `Cảnh giới ${enemy.canh_gioi ?? 0}`;
  const mucVal = meta.muc || enemy.muc || 'thuong';
  const mucLabel = mucVal === 'boss' ? 'Thủ lĩnh' : mucVal === 'tinh_anh' ? 'Tinh anh' : 'Thường';
  const he = Array.isArray(enemy.he) && enemy.he.length
    ? ` · Hệ ${enemy.he.map((h) => ELEM_LABEL[h] || h).join('/')}`
    : '';
  const drops = computeEnemyDropProfile(tt, enemy.id, { rank: mucVal });
  const risk = meta.risk || assessEnemyRisk(tt, enemy.id, mucVal);
  return {
    title: enemy.ten || enemy.id,
    meta: `${rName} · ${mucLabel}${he}`,
    desc: (enemy.mo_ta || '').trim() || '',
    extra: buildCombatRuleSummary(meta),
    portraitUrl: drops?.portraitUrl || '',
    risk,
    drops,
  };
}

/**
 * Nhận diện mọi dạng đối thủ giao đấu trong 0.3.5k:
 * 1) NPC ảo "@ao|slot|seat|name|title|gender|realm|stage"
 * 2) NPC sống trong run.npc[id]
 * 3) Mẫu kẻ địch trong content.enemies.get(id)
 */
export function resolveOpponent(tt, rawId, meta = {}) {
  const id = String(rawId || '').trim();
  if (!id) return null;

  const mucLabel = meta.muc === 'boss' ? 'Thủ lĩnh' : meta.muc === 'tinh_anh' ? 'Tinh anh' : '';
  const ruleSummary = buildCombatRuleSummary(meta);

  // 1. NPC ảo @ao|...
  const ao = parseVirtualNpcRef(id);
  if (ao) {
    const realmText = formatRealmStage(tt, ao.realm, ao.stage);
    let placeName = '';
    try {
      const world = tt?.game?.env?.world;
      if (ao.slot && world?.info) placeName = world.info(ao.slot)?.ten || '';
    } catch {}
    const shortLabel = `${ao.name} (${realmText})`;
    const fullParts = [ao.name];
    if (ao.title) fullParts.push(ao.title);
    fullParts.push(realmText);
    if (placeName) fullParts.push(placeName);
    const metaParts = [ao.title || 'Tu sĩ', realmText];
    if (mucLabel) metaParts.push(mucLabel);
    if (placeName) metaParts.push(placeName);
    return {
      shortLabel,
      fullLabel: fullParts.join(' · '),
      color: meta.tuChien ? '#9b221c' : '#8c4b08',
      tip: {
        title: ao.name,
        meta: metaParts.join(' · '),
        desc: `${ao.gender === 'nu' ? 'Nữ tu' : 'Nam tu'} đại diện xuất chiến trong sự kiện này.`,
        extra: ruleSummary,
      },
    };
  }

  // 2. NPC sống trong run.npc
  const liveNpc = tt?.state?.()?.run?.npc?.[id];
  if (liveNpc && typeof liveNpc === 'object') {
    const fullName = liveNpc.ho && liveNpc.ten && !String(liveNpc.ten).startsWith(liveNpc.ho)
      ? `${liveNpc.ho} ${liveNpc.ten}`
      : (liveNpc.ten || liveNpc.ho_ten || id);
    const realmText = formatRealmStage(tt, liveNpc.canhGioi ?? liveNpc.canh_gioi ?? 0, liveNpc.tieuCanhGioi ?? liveNpc.tieu_canh_gioi ?? 0);
    const title = liveNpc.danhHieu || liveNpc.chucVu || '';
    const metaParts = ['Tu sĩ', realmText];
    if (title) metaParts.push(title);
    if (mucLabel) metaParts.push(mucLabel);
    const extras = [];
    if (typeof liveNpc.haoCam === 'number') extras.push(`Hảo cảm hiện tại: ${Math.round(liveNpc.haoCam)}`);
    if (ruleSummary) extras.push(ruleSummary);
    return {
      shortLabel: `${fullName} (${realmText})`,
      fullLabel: [fullName, title, realmText].filter(Boolean).join(' · '),
      color: meta.tuChien ? '#9b221c' : '#8c4b08',
      tip: {
        title: fullName,
        meta: metaParts.join(' · '),
        desc: (liveNpc.moTa || liveNpc.mo_ta || '').trim() || 'Nhân vật đang sinh sống trong thế giới tu tiên.',
        extra: extras.join(' · '),
      },
    };
  }

  // 3. Kẻ địch tĩnh trong content.enemies
  const foe = tt?.content?.enemies?.get?.(id);
  if (foe) {
    const realms = tt?.core?.['kernel/realms']?.CANH_GIOI || [];
    const rName = realms[foe.canh_gioi]?.ten || DEFAULT_REALM_NAMES[foe.canh_gioi] || '';
    const name = foe.ten || foe.id;
    return {
      shortLabel: rName ? `${name} (${rName})` : name,
      fullLabel: [name, rName, mucLabel].filter(Boolean).join(' · '),
      color: meta.tuChien ? '#9b221c' : '#8c4b08',
      tip: meta.lazyTip ? () => buildEnemyTooltip(tt, foe, meta) : buildEnemyTooltip(tt, foe, meta),
    };
  }

  // 4. Fallback sạch (tuyệt đối không in mã thô @ao| hay {biến})
  const cleanTen = typeof meta.ten === 'string' && !meta.ten.includes('{') && !meta.ten.startsWith('@') ? meta.ten.trim() : '';
  const fallbackName = cleanTen || (!id.startsWith('@') && !id.includes('{') ? id : 'Đối thủ sự kiện');
  return {
    shortLabel: fallbackName,
    fullLabel: [fallbackName, mucLabel].filter(Boolean).join(' · '),
    color: meta.tuChien ? '#9b221c' : '#8c4b08',
    tip: {
      title: fallbackName,
      meta: `Đối thủ giao đấu${mucLabel ? ` · ${mucLabel}` : ''}`,
      desc: 'Cảnh giới và chiêu thức chỉ lộ rõ khi vào trận.',
      extra: ruleSummary,
    },
  };
}

function findStatEntry(cleanText) {
  const t = String(cleanText || '').trim();
  const lower = t.toLowerCase();
  for (const entry of STAT_GLOSSARY) {
    if (entry.matchRe && entry.matchRe.test(t)) return entry;
    if (entry.names.some((nm) => lower.includes(nm.toLowerCase()))) return entry;
  }
  return null;
}

/**
 * Tách một câu tóm tắt (có thể chứa mã màu vật phẩm \uE000..\uE001) thành đoạn có gắn hover tooltip.
 */
export function resolveSummaryToken(rawLine, tt, branchItemIds = []) {
  const raw = String(rawLine || '');
  const clean = stripRichMarkers(raw).trim();
  if (!clean) return null;

  const { byName, sorted } = ensureItemCaches(tt?.content);

  // 1. Có mã vật phẩm gốc (\uE000<grade><tên>\uE001)
  RICH_ITEM_RE.lastIndex = 0;
  const m = RICH_ITEM_RE.exec(raw);
  if (m) {
    const gradeCode = m[1].charCodeAt(0) - 57360;
    const itemName = m[2].trim();
    const byBranch = branchItemIds
      .map((id) => tt?.content?.items?.get?.(id))
      .find((it) => it && it.ten === itemName);
    const item = byBranch || byName.get(itemName) || null;
    return {
      text: clean,
      color: GRADE_COLORS[gradeCode] || GRADE_COLORS[item?.pham_cap] || '',
      tip: item ? () => buildItemTooltip(tt, item) : null,
    };
  }

  // 2. Khớp theo danh sách vật phẩm từ nhánh effects
  for (const id of branchItemIds) {
    const it = tt?.content?.items?.get?.(id);
    if (it?.ten && clean.includes(it.ten)) {
      return {
        text: clean,
        color: GRADE_COLORS[it.pham_cap] || '',
        tip: () => buildItemTooltip(tt, it),
      };
    }
  }

  // 3. Khớp chỉ số & cơ chế quen thuộc (ưu tiên trước quét tên vật phẩm chung để tránh trùng từ ngắn)
  const stat = findStatEntry(clean);
  if (stat) {
    const run = tt?.state?.()?.run;
    const curVal = typeof stat.readVal === 'function' ? stat.readVal(run) : undefined;
    return {
      text: clean,
      color: '',
      tip: {
        title: stat.title,
        meta: stat.kind,
        desc: stat.desc,
        extra: curVal !== undefined && curVal !== null ? `Hiện tại của bạn: ${curVal}` : '',
      },
    };
  }

  // 4. Quét trực tiếp kho vật phẩm của game cho các dòng văn thường không có mã PUA (chỉ tính tooltip khi rê chuột)
  if (clean.length >= 4 && sorted.length) {
    const found = sorted.find((it) => clean.includes(it.ten));
    if (found) {
      return {
        text: clean,
        color: GRADE_COLORS[found.pham_cap] || '',
        tip: () => buildItemTooltip(tt, found),
      };
    }
  }

  return { text: clean, color: '', tip: null };
}

export function buildStatCheckTooltip(tt, check) {
  if (!check) return null;
  const entry = STAT_GLOSSARY.find((s) => s.key === check.stat);
  const pS = Math.round((check.p || 0) * 100);
  const pF = Math.round((check.pFailure || 0) * 100);
  return {
    title: entry ? `Kiểm tra ${entry.title}` : 'Kiểm tra chỉ số',
    meta: `Chỉ số của bạn: ${Math.round(check.value || 0)} · Độ khó: ${Math.round(check.difficulty || 0)} · Thành công ${pS}%`,
    desc: entry ? entry.desc : 'So sánh chỉ số hiện tại với độ khó sự kiện để quyết định thành bại.',
    extra: pF > 0 ? `Tỉ lệ thất bại: ${pF}%` : '',
  };
}
