// Xử lý ký tự mã hóa phẩm cấp của game (\uE000-\uE01F) và tra cứu giải thích trực tiếp khi rê chuột

const PUA_RE = /[\uE000-\uE01F]/g;
const RICH_ITEM_RE = /\uE000([\uE010-\uE01F])([^\uE001]+)\uE001/g;

// Bảng màu theo bậc phẩm của game (đồng bộ với hệ màu phẩm cấp)
const GRADE_COLORS = {
  1: '#5c5549', // Phàm phẩm
  2: '#3c6e47', // Hoàng phẩm
  3: '#2e5d88', // Huyền phẩm
  4: '#6e3f8c', // Địa phẩm
  5: '#a86910', // Thiên phẩm
  6: '#a62626', // Tiên phẩm
  7: '#8f1d4e', // Thần phẩm
  8: '#8c5308', // Nghịch Thiên
  10: '#4e7fa8', // Hư phẩm
  11: '#7c5295', // Hợp phẩm
  12: '#b07a14', // Thừa phẩm
};

const ITEM_KIND_LABEL = {
  cong_phap: 'Công pháp',
  phap_khi: 'Pháp khí',
  dan_duoc: 'Đan dược',
  phu_luc: 'Phù lục',
  nguyen_lieu: 'Nguyên liệu',
  linh_duoc: 'Linh dược',
  yeu_tai: 'Yêu tài',
  don_phuong: 'Đan phương / Đồ phổ',
  tru_vat: 'Trữ vật',
  phuong_tien: 'Phương tiện',
  dung_cu: 'Dụng cụ nghề',
  di_hoa: 'Dị hỏa',
  trung_thu: 'Trứng linh thú',
  tran_ban: 'Trận bàn',
  tran_van: 'Trận văn',
  puppet_part: 'Linh kiện khôi lỗi',
  lenh_bai: 'Lệnh bài',
  dac_san: 'Đặc sản',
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

// Giải thích các chỉ số và khái niệm quen thuộc bằng văn tiếng Việt ngắn gọn, rõ ý
const STAT_GLOSSARY = [
  {
    key: 'dao_tam',
    names: ['Đạo tâm'],
    title: 'Đạo tâm',
    kind: 'Chỉ số nhân vật',
    desc: 'Giữ tâm cảnh vững khi gặp ảo cảnh, ma chướng hay biến cố lớn. Đạo tâm cao giúp giảm mạnh nguy cơ sinh tâm ma lúc đột phá và dễ vượt các lựa chọn thử thách ý chí.',
    readVal: (run) => run?.nhanVat?.chiSo?.dao_tam,
  },
  {
    key: 'than_phap',
    names: ['Thân pháp'],
    title: 'Thân pháp',
    kind: 'Chỉ số nhân vật',
    desc: 'Quyết định ai ra đòn trước trong giao đấu, tăng khả năng né đòn và tỉ lệ rút lui khi gặp địch mạnh. Ngoài trận dùng để vượt các thử thách cần nhanh nhẹn như leo trèo, né bẫy.',
    readVal: (run) => run?.nhanVat?.chiSo?.than_phap,
  },
  {
    key: 'than_thuc',
    names: ['Thần thức'],
    title: 'Thần thức',
    kind: 'Chỉ số nhân vật',
    desc: 'Tăng tầm dò xét bí cảnh và sức cảm ứng khi gặp trận pháp, vật ẩn hay bẫy giấu. Cũng là ngưỡng quyết định số linh thú, khôi lỗi hay cổ trùng bạn điều khiển cùng lúc.',
    readVal: (run) => run?.nhanVat?.chiSo?.than_thuc,
  },
  {
    key: 'can_cot',
    names: ['Căn cốt'],
    title: 'Căn cốt',
    kind: 'Chỉ số nhân vật',
    desc: 'Quyết định sức bền thân thể, lượng khí huyết và độ chịu đòn trong giao chiến. Căn cốt cao giúp chịu tốt đòn vật lý, vượt ải thể lực và giảm chấn thương khi gặp nạn.',
    readVal: (run) => run?.nhanVat?.chiSo?.can_cot,
  },
  {
    key: 'ngo_tinh',
    names: ['Ngộ tính'],
    title: 'Ngộ tính',
    kind: 'Chỉ số nhân vật',
    desc: 'Tăng tốc độ lĩnh ngộ công pháp, học bí phương và tích lũy tâm đắc nghề. Ngộ tính cao cũng giúp dễ ngộ ra Ý cảnh và giải các thế cờ, bia đá cổ trong sự kiện.',
    readVal: (run) => run?.nhanVat?.chiSo?.ngo_tinh,
  },
  {
    key: 'khi_van',
    names: ['Khí vận'],
    title: 'Khí vận',
    kind: 'Chỉ số nhân vật',
    desc: 'Ảnh hưởng trực tiếp tới vận may khi rút thưởng, gặp kỳ ngộ, nhặt đồ hiếm và các lựa chọn trông vào may rủi.',
    readVal: (run) => run?.nhanVat?.chiSo?.khi_van,
  },
  {
    key: 'tam_ma',
    names: ['Tâm ma'],
    title: 'Tâm ma',
    kind: 'Cảnh báo',
    desc: 'Tích tụ khi làm việc trái đạo tâm hoặc gặp biến cố nặng. Tâm ma càng cao thì lúc đột phá càng dễ thất bại nặng, thậm chí tẩu hỏa nhập ma nếu không giải trừ trước.',
    readVal: (run) => run?.nhanVat?.chiSo?.tam_ma,
  },
  {
    key: 'hao_cam',
    names: ['Hảo cảm', 'Thiện cảm'],
    title: 'Hảo cảm',
    kind: 'Quan hệ nhân mạch',
    desc: 'Mức độ quý mến của người đối diện với bạn. Hảo cảm cao dễ xin chỉ điểm, mượn bảo vật, nhờ trợ chiến, kết nghĩa hoặc tiến tới đạo lữ.',
  },
  {
    key: 'linh_thach',
    names: ['Linh thạch'],
    title: 'Linh thạch',
    kind: 'Tiền tệ tu tiên',
    desc: 'Tiền dùng mua bán tại phường thị, đấu giá, đóng lệ phí vào thành và làm phụ liệu khi luyện đan, luyện khí, bày trận.',
    readVal: (run) => run?.nhanVat?.linhThach,
  },
  {
    key: 'tu_vi',
    names: ['Tu vi'],
    title: 'Tu vi',
    kind: 'Tiến độ cảnh giới',
    desc: 'Linh lực tích lũy để lên tiểu cảnh giới và đạt đủ điều kiện xung kích đột phá cảnh giới mới.',
    readVal: (run) => (run?.nhanVat ? Math.round(run.nhanVat.tuVi || 0) : undefined),
  },
  {
    key: 'tho_nguyen',
    names: ['Thọ nguyên', 'năm thọ'],
    title: 'Thọ nguyên',
    kind: 'Tuổi thọ',
    desc: 'Giới hạn tuổi sống ở cảnh giới hiện tại. Hết thọ nguyên mà chưa đột phá kịp lên bậc kế tiếp thì kiếp tu kết thúc.',
    readVal: (run) => (run?.nhanVat ? `${Math.floor(run.nhanVat.tuoi || 0)} tuổi` : undefined),
  },
  {
    key: 'cong_hien',
    names: ['Cống hiến'],
    title: 'Cống hiến tông môn',
    kind: 'Tài nguyên sơn môn',
    desc: 'Điểm tích lũy trong tông môn, dùng đổi công pháp tại Tàng Kinh Các, đổi đan dược ở Bảo khố hoặc xin thăng cấp bậc nội môn, chân truyền.',
    readVal: (run) => run?.nhanVat?.congHien,
  },
  {
    key: 'danh_vong',
    names: ['Danh vọng'],
    title: 'Danh vọng',
    kind: 'Tiếng tăm',
    desc: 'Độ uy tín của bạn ở vùng đất hoặc thế lực hiện tại. Danh vọng cao giúp vào cửa thuận lợi, được giảm giá hoặc mở các sự kiện riêng.',
  },
  {
    key: 'nghiep',
    names: ['Nghiệp'],
    title: 'Nhân quả / Nghiệp lực',
    kind: 'Nhân quả',
    desc: 'Ghi dấu việc thiện ác đã làm. Nghiệp nặng dễ dẫn tới thiên kiếp gắt hơn hoặc gặp tu sĩ chính đạo truy xét về sau.',
  },
  {
    key: 'thuong_the',
    names: ['Bị thương', 'Thương nặng', 'Trọng thương', 'Chữa thương'],
    title: 'Thương thế',
    kind: 'Trạng thái thân thể',
    desc: 'Khi bị thương, khí huyết tối đa và sức chiến đấu bị tụt đáng kể cho tới khi uống đan trị thương hoặc dưỡng thương lành hẳn.',
  },
  {
    key: 'binh_canh',
    names: ['Lỏng bình cảnh'],
    title: 'Lỏng bình cảnh',
    kind: 'Cơ duyên đột phá',
    desc: 'Bình cảnh ngăn cản giữa các cảnh giới nới lỏng ra, giúp lần xung kích đột phá sắp tới dễ thành công hơn.',
  },
  {
    key: 'thoi_gian',
    names: ['Mất '],
    matchRe: /^Mất\s+\d+\s*(ngày|tháng|năm)/i,
    title: 'Thời gian tiêu tốn',
    kind: 'Tuổi tác',
    desc: 'Khoảng thời gian trôi qua khi thực hiện lựa chọn này. Thời gian trôi sẽ tính thẳng vào tuổi thọ của nhân vật và tiến độ thế cục xung quanh.',
  },
];

export function stripRichMarkers(text) {
  return String(text || '').replace(PUA_RE, '');
}

let cachedItemIndex = null;
let cachedItemSize = -1;

function getItemNameIndex(content) {
  const map = content?.items;
  if (!map || typeof map.values !== 'function') return new Map();
  if (cachedItemIndex && cachedItemSize === map.size) return cachedItemIndex;
  const idx = new Map();
  for (const it of map.values()) {
    if (it?.ten && !idx.has(it.ten)) idx.set(it.ten, it);
  }
  cachedItemIndex = idx;
  cachedItemSize = map.size;
  return idx;
}

function getGradeLabel(tt, item) {
  if (!item?.pham_cap) return '';
  try {
    const pham = tt?.core?.['character/pham'];
    if (pham?.tenPham) return pham.tenPham(item.pham_cap);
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
    hu_pham: 'Hư phẩm',
    hop_pham: 'Hợp phẩm',
    thua_pham: 'Thừa phẩm',
  };
  return fallback[item.pham_cap] || `Phẩm ${item.pham_cap}`;
}

function findRecipesUsingItem(content, itemId) {
  const dps = content?.donPhuong;
  if (!dps || typeof dps.values !== 'function') return [];
  const used = [];
  for (const dp of dps.values()) {
    if (!dp) continue;
    const inChu = Array.isArray(dp.chu) && dp.chu.some((c) => c?.id === itemId);
    if (inChu) {
      const outItem = dp.ra ? content.items?.get?.(dp.ra) : null;
      used.push(outItem?.ten || dp.ten || dp.id);
    }
    if (used.length >= 4) break;
  }
  return used;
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
    extras.push(`Tăng linh lực hồi mỗi lượt: +${item.linh_luc}`);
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
  if (owned > 0) extras.push(`Đang có sẵn trong túi: ${owned}`);

  return {
    title: item.ten || item.id,
    meta: metaParts.join(' · '),
    desc: (item.mo_ta || '').trim() || 'Vật phẩm dùng trong quá trình tu luyện hoặc trao đổi.',
    extra: extras.join(' · '),
  };
}

export function buildEnemyTooltip(tt, enemy) {
  if (!enemy) return null;
  const realms = tt?.core?.['kernel/realms']?.CANH_GIOI || [];
  const rName = realms[enemy.canh_gioi]?.ten || `Cảnh giới ${enemy.canh_gioi ?? 0}`;
  const mucLabel = enemy.muc === 'boss' ? 'Thủ lĩnh' : enemy.muc === 'tinh_anh' ? 'Tinh anh' : 'Thường';
  const he = Array.isArray(enemy.he) && enemy.he.length
    ? ` · Hệ ${enemy.he.map((h) => ELEM_LABEL[h] || h).join('/')}`
    : '';
  return {
    title: enemy.ten || enemy.id,
    meta: `Đối thủ giao đấu · ${rName} · ${mucLabel}${he}`,
    desc: (enemy.mo_ta || '').trim() || 'Cần chuẩn bị khí huyết và công pháp trước khi chạm trán.',
    extra: '',
  };
}

function findStatEntry(cleanText) {
  const t = String(cleanText || '').trim();
  for (const entry of STAT_GLOSSARY) {
    if (entry.matchRe && entry.matchRe.test(t)) return entry;
    if (entry.names.some((nm) => t.toLowerCase().includes(nm.toLowerCase()))) return entry;
  }
  return null;
}

/**
 * Tách một câu tóm tắt (có thể chứa mã màu vật phẩm \uE000..\uE001) thành các đoạn có thể gắn hover tooltip.
 */
export function resolveSummaryToken(rawLine, tt, branchItemIds = []) {
  const raw = String(rawLine || '');
  const clean = stripRichMarkers(raw).trim();
  if (!clean) return null;

  // 1. Kiểm tra nếu câu có chứa mã vật phẩm gốc (\uE000<grade><tên>\uE001)
  RICH_ITEM_RE.lastIndex = 0;
  const m = RICH_ITEM_RE.exec(raw);
  if (m) {
    const gradeCode = m[1].charCodeAt(0) - 57360;
    const itemName = m[2].trim();
    const byBranch = branchItemIds
      .map((id) => tt?.content?.items?.get?.(id))
      .find((it) => it && it.ten === itemName);
    const item = byBranch || getItemNameIndex(tt?.content).get(itemName) || null;
    return {
      text: clean,
      color: GRADE_COLORS[gradeCode] || '',
      tip: item ? buildItemTooltip(tt, item) : null,
    };
  }

  // 2. Đối chiếu trực tiếp theo danh sách vật phẩm lấy từ nhánh effects (phòng trường hợp không có mã PUA)
  for (const id of branchItemIds) {
    const it = tt?.content?.items?.get?.(id);
    if (it?.ten && clean.includes(it.ten)) {
      return {
        text: clean,
        color: GRADE_COLORS[it.pham_cap] || '',
        tip: buildItemTooltip(tt, it),
      };
    }
  }

  // 3. Đối chiếu bảng chỉ số & cơ chế (Đạo tâm, Thân pháp, Thần thức, Khí vận, Linh thạch, Hảo cảm...)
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

  return { text: clean, color: '', tip: null };
}

export function buildStatCheckTooltip(tt, check) {
  if (!check) return null;
  const entry = STAT_GLOSSARY.find((s) => s.key === check.stat);
  const pS = Math.round((check.p || 0) * 100);
  const pF = Math.round((check.pFailure || 0) * 100);
  return {
    title: entry ? `Kiểm tra ${entry.title}` : `Kiểm tra chỉ số`,
    meta: `Chỉ số của bạn: ${Math.round(check.value || 0)} · Độ khó: ${Math.round(check.difficulty || 0)} · Thành công ${pS}%`,
    desc: entry ? entry.desc : 'So sánh chỉ số hiện tại với độ khó sự kiện để quyết định thành bại.',
    extra: pF > 0 ? `Tỉ lệ thất bại: ${pF}%` : '',
  };
}
