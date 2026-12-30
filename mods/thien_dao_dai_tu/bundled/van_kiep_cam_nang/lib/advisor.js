// Lõi phân tích kiếp hiện tại & phát hiện các tình huống dễ hớ (100% chỉ đọc, không đổi luật)

export const MOD_ID = 'van_kiep_cam_nang';
const KEY_CFG = `mod:${MOD_ID}:cfg`;

export const DEFAULT_ALERT_CFG = {
  dot_pha: true,
  kinh_mach: true,
  di_hoa: true,
  ngu_linh: true,
  tam_ma_tong: true,
};

export function loadAlertCfg() {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY_CFG) || 'null');
    if (raw && typeof raw === 'object') return { ...DEFAULT_ALERT_CFG, ...raw };
  } catch {}
  return { ...DEFAULT_ALERT_CFG };
}

export function saveAlertCfg(cfg) {
  try {
    localStorage.setItem(KEY_CFG, JSON.stringify(cfg));
  } catch {}
}

export const TEN_HE = {
  kim: 'Kim', moc: 'Mộc', thuy: 'Thủy', hoa: 'Hỏa', tho: 'Thổ',
  loi: 'Lôi', bang: 'Băng', phong: 'Phong', am: 'Ám', vo_sac: 'Vô sắc',
};
export const CANH_GIOI = ['Phàm Nhân', 'Luyện Khí', 'Trúc Cơ', 'Kết Đan', 'Nguyên Anh', 'Hóa Thần'];

// Gợi ý lối chơi theo hệ chính (rút từ #hd-he-vu-khi & #goi-y-build)
const BUILD_BY_HE = {
  kim: 'Hợp Kiếm tu hoặc Trọng binh. Gom công pháp mang nhãn kiếm để tích Kiếm thế (4 chiêu xả 1 đòn miễn phí); nên tìm Canh Kim hoặc Kiếm Cốt.',
  moc: 'Hợp Đan sư, Độc đạo hoặc Mộc pháp hồi phục. Luyện đan sớm cho ra đan đột phá hạng Thượng (+tỉ lệ nâng phẩm) và bán dư lấy linh thạch.',
  thuy: 'Hợp lối tích Thủy thế rồi xả bạo phát, hoặc Băng/Khống chế. Khi có bí kíp Thủy thế, giữ nhịp tích tầng trước khi tung chiêu diện rộng.',
  hoa: 'Hợp luyện đan và Dị hỏa. Sớm chuẩn bị đan khắc Hỏa (Hàn Tủy Đan / Băng Tâm Đan) để luyện hóa Dị hỏa bớt rủi ro cháy kinh mạch.',
  tho: 'Hợp Thể tu, Hộ thể dày và Trận sư. Lối Thổ thế đánh lì đòn rất khỏe khi leo bí cảnh và đấu boss có bạo phát cao.',
  loi: 'Ô Lôi nhận luôn mảnh Mộc như cùng màu. Thiên về bạo phát và khắc tà vật/tâm ma; cực mạnh khi đi cùng Dị hỏa hệ Lôi.',
  bang: 'Ô Băng nhận luôn mảnh Thủy như cùng màu. Chồng tầng Hàn khí làm chậm/đóng băng rồi dùng chiêu Hàn bạo kích nổ sát thương lớn.',
  phong: 'Ô Phong nhận luôn mảnh Mộc như cùng màu. Tốc độ ra tay đứng đầu, hợp Ám khí gây hiệu ứng hoặc Kiếm pháp đánh nhanh.',
  am: 'Ô Ám nhận luôn mảnh Thủy như cùng màu. Chồng Hủ thực (Hủ bạo) hoặc đi đường Quỷ/Thi/Huyết; chú ý giữ Tâm ma trong tầm kiểm soát.',
};

// Mốc cảnh giới & mục tiêu thực tế của từng giai đoạn (rút từ #hd-khoi-dau, #hd-dot-pha, #hd-bi-canh)
const STAGE_ROADMAP = [
  {
    mucTieu: 'Bước vào Luyện Khí sớm nhất có thể, tránh tiêu tốn tuổi thọ phàm nhân.',
    viecNenLam: [
      'Ghé thôn/trấn làm việc vặt, nhận bảng treo thưởng nhẹ để gom vài chục linh thạch mua công pháp dẫn khí đầu tiên.',
      'Đặt công pháp chạm trực tiếp ô Đan điền ở tâm lưới thì mạch mới thông.',
      'Nếu là Vô linh căn hoặc Phế linh căn, bắt buộc có công pháp hoặc cơ duyên mới bước sang Luyện Khí được.',
    ],
  },
  {
    mucTieu: 'Vào Tông môn lấy bổng lộc & công pháp, phá ải đỉnh Luyện Khí, chuẩn bị lên Trúc Cơ phẩm cao.',
    viecNenLam: [
      'Còn kẹt ở Luyện Khí Viên mãn thì kiểm tra xem đã phá ải đỉnh Luyện Khí chưa (dùng Trúc Cơ Đan hoặc bế quan/cơ duyên phá ải).',
      'Trước khi xung kích Trúc Cơ: gom đan đột phá hạng Thượng (cộng tỉ lệ nhảy phẩm) và vật nâng phẩm để tránh ra Hạ phẩm.',
      'Bắt đầu luyện 1 nghề (Đan hoặc Phù rất lời ở đầu game) và tập nuôi Ý cảnh theo đúng hệ/vũ khí muốn chốt.',
    ],
  },
  {
    mucTieu: 'Tích lũy bộ đồ Trúc Cơ, nuôi Ý cảnh, mở Động phủ và chuẩn bị vật nâng phẩm lên Kim Đan.',
    viecNenLam: [
      'Lên Kết Đan phẩm Thượng trở lên sẽ có tên Kim Đan riêng nếu mang thể chất đặc biệt.',
      'Chỉ đi bí cảnh khi đã kiểm 4 thứ: đủ đan hồi khí huyết/giải thương, có phù độn thổ dự phòng, còn đủ tuổi thọ và sức đánh ngang tầng.',
      'Tích điểm Ý cảnh đều đặn qua các trận thắng; tránh đánh tản mạn quá nhiều hệ sẽ loãng điểm.',
    ],
  },
  {
    mucTieu: 'Chốt Ý cảnh trước khi lên Nguyên Anh (để sinh Dị Anh), kiểm soát Tâm ma và nâng Bản mệnh.',
    viecNenLam: [
      'Cực kỳ dễ hớ: phải chốt Ý cảnh chủ đạo và đủ điểm trước khi bấm Xung kích Nguyên Anh mới ra được Dị Anh.',
      'Trận Tâm ma lúc lên Nguyên Anh rất gắt: hạ Tâm ma xuống thấp trước khi xung kích, mang đủ đan hồi và phù hộ thuẫn.',
      'Nếu nuôi Linh thú: từ Kết Đan lên Nguyên Anh thú phải qua Lôi Kiếp Hóa Hình riêng, không tiến hóa thường được.',
    ],
  },
  {
    mucTieu: 'Mở nhánh Ý cảnh (từ Nguyên Anh + Ý cảnh Đại thành), săn Dị bảo/Dị hỏa, xây dựng thế lực hoặc tiến Hóa Thần.',
    viecNenLam: [
      'Kiểm tra sức chứa Đan điền (bảng Giải thích nhân vật): cộng quá nhiều pháp lực đồ sẽ bị nén mạnh, nên chuyển bớt sang Bộ đồ, Nét món và Văn Bản mệnh.',
      'Khi nuôi Dị hỏa, nhớ giải Hỏa độc bằng Băng Tâm Đan / Hàn Tủy Đan (không bị tính kháng dược theo cảnh giới).',
      'Lên Hóa Thần cần chuẩn bị kỹ cả Đạo chướng lẫn trận Tâm ma.',
    ],
  },
  {
    mucTieu: 'Đỉnh phong Hóa Thần: hoàn thiện Bản mệnh, thu thập Dị bảo cho Bảo lục, tích lũy Ý cảnh Viên mãn (nếu mở rộng Hậu Hóa Thần) hoặc tối ưu điểm Luân hồi.',
    viecNenLam: [
      'Các món có nhãn Bất diệt / Bảo vật theo hồn sẽ đi cùng sang kiếp sau trong Bảo lục.',
      'Nếu cài mod mở rộng cảnh giới sau Hóa Thần, cần rèn Ý cảnh lên bậc Viên mãn (tầng 4) và săn Phá Hư Đan trước khi xung kích Luyện Hư.',
      'Hoàn thành thành tựu, kỷ lục độ khó và danh hiệu để tối đa điểm Luân hồi cho Bến Vong Xuyên.',
    ],
  },
  {
    mucTieu: 'Luyện Hư (Phản Hư): luyện hóa Nguyên Thần quy hư, cảm ngộ Pháp Tắc sơ khởi và chuẩn bị cho Pháp Tướng Hợp Thể.',
    viecNenLam: [
      'Tận dụng uy lực Ý cảnh + Pháp Tắc Hư Không để săn yêu thú tầng 6 và vào Mật cảnh Thái Hư.',
      'Tích lũy công pháp Thánh phẩm và Hợp Đạo Đan trước khi xung kích Hợp Thể.',
    ],
  },
  {
    mucTieu: 'Hợp Thể: Nhục thân và Nguyên Thần hợp nhất, kích hoạt Pháp Tướng Thiên Địa, chinh phục hiểm địa tầng 7.',
    viecNenLam: [
      'Ưu tiên gom trọn Bộ trang bị Chí Bảo và nuôi linh thú/khôi lỗi đồng hành theo kịp tầng 7.',
      'Chuẩn bị Đại Thừa Tiên Đan và hàng phòng ngự thật dày cho Lôi Kiếp Đại Thừa.',
    ],
  },
  {
    mucTieu: 'Đại Thừa: Pháp tắc đại thành, uy áp nhất giới, độ Đại Thiên Kiếp và lưu danh sử sách.',
    viecNenLam: [
      'Hoàn thiện bộ trang bị Đạo Bảo và khiêu chiến thủ lĩnh tầng 8 trong Mật cảnh Thái Hư.',
      'Giữ đường lui an toàn, gom đủ Bảo lục và danh hiệu trước khi khép lại kiếp đại thành.',
    ],
  },
];

// Kiểm tra mọi tình huống dễ hớ của kiếp hiện tại
export function collectAlerts(tt, cfg = DEFAULT_ALERT_CFG) {
  const st = tt.state?.();
  const run = st?.run;
  const content = tt.content;
  if (!run?.nhanVat || !content) return [];

  const nv = run.nhanVat;
  const alerts = [];
  const cg = nv.canhGioi || 0;
  const realmsMod = tt.core?.['kernel/realms'];
  const kmMod = tt.core?.['character/meridians'] || tt.core?.['character/kinh_mach'];
  const statsMod = tt.core?.['character/stats'];

  // 1. Nhắc hớ Đột phá
  if (cfg.dot_pha && cg >= 1 && cg < 5) {
    let tuViNeed = 0;
    try { tuViNeed = realmsMod?.tuViCan ? realmsMod.tuViCan(cg, nv.tieuCanhGioi || 0) : 0; } catch {}
    const nearBreak = (nv.tieuCanhGioi >= 3 && tuViNeed > 0 && nv.tuVi >= tuViNeed * 0.8) || (nv.binhCanh || 0) > 0;

    if (nearBreak) {
      if (cg === 3 && !nv.chosenIntent && !nv.mainIntent) {
        alerts.push({
          cat: 'dot_pha',
          tone: 'red',
          article: 'hd-y-canh',
          title: 'Sắp lên Nguyên Anh nhưng chưa chốt Ý cảnh',
          text: 'Chốt Ý cảnh chủ đạo trước khi Xung kích Nguyên Anh mới tạo được Dị Anh. Vào bảng Nhân vật chọn Ý cảnh trước đã.',
        });
      }
      if (cg >= 3 && (nv.chiSo?.tam_ma || 0) >= 20) {
        alerts.push({
          cat: 'dot_pha',
          tone: 'red',
          article: 'hd-tam-ma',
          title: `Tâm ma đang ở mức ${nv.chiSo.tam_ma} trước cửa ải lớn`,
          text: 'Đột phá lên Nguyên Anh / Hóa Thần sẽ gặp trận Tâm ma. Nên gỡ Tâm ma ở chùa/đạo quán hoặc dùng đan thanh tâm trước khi Xung kích.',
        });
      }
      // Kiểm tra túi có đan đột phá hoặc vật nâng phẩm chưa
      const hasDpPill = Object.entries(nv.tuiDo || {}).some(([id, cnt]) => {
        if (cnt <= 0) return false;
        const it = content.items?.get?.(id);
        return it?.dot_pha && (it.dot_pha.ti_le || it.dot_pha.pham || it.dot_pha.grade_up);
      });
      if (!hasDpPill) {
        alerts.push({
          cat: 'dot_pha',
          tone: 'gold',
          article: 'hd-dot-pha',
          title: 'Chưa thấy đan đột phá / vật nâng phẩm trong túi',
          text: 'Tỉ lệ thành 100% vẫn có thể ra Hạ phẩm vì phẩm tính riêng. Chuẩn bị thêm đan đột phá hạng Thượng (có cộng nhảy phẩm) trước khi bấm Xung kích.',
        });
      }
    }
    if (nv.obstacle?.id) {
      const obsDef = content.obstacles?.get?.(nv.obstacle.id);
      alerts.push({
        cat: 'dot_pha',
        tone: 'gold',
        article: 'tam-chuong',
        title: `Đang mang Đạo chướng: ${obsDef?.ten || nv.obstacle.id}`,
        text: 'Đạo chướng cản đột phá đại cảnh giới. Đi ra ngoài hành tẩu gặp sự kiện hợp chướng để giải thay vì chỉ ngồi bế quan.',
      });
    }
  }

  // 2. Nhắc hớ Kinh mạch & Trần nén Đan điền
  const computeMeridians = kmMod?.computeMeridianEffects || kmMod?.tinhKinhMach;
  if (cfg.kinh_mach && computeMeridians) {
    try {
      const kq = computeMeridians.call(kmMod, nv, content, 'player');
      if (kq.diemNghich > 0) {
        alerts.push({
          cat: 'kinh_mach',
          tone: 'red',
          article: 'kinh-mach',
          title: `Kinh mạch đang có ${kq.diemNghich} điểm nghịch`,
          text: 'Mảnh đặt đè ô khắc hệ hoặc nằm cạnh mảnh khắc hệ sẽ sinh điểm nghịch, giảm uy lực và tăng rủi ro. Xoay hoặc dời mảnh cho hết khắc.',
        });
      }
      const brokenCount = (kq.manh || []).filter((m) => m && !m.thong).length;
      if (brokenCount > 0) {
        alerts.push({
          cat: 'kinh_mach',
          tone: 'gold',
          article: 'kinh-mach',
          title: `Có ${brokenCount} mảnh trên lưới đang bị đứt mạch`,
          text: 'Mảnh bị đứt mạch không phát huy tác dụng. Nhớ nối mạch từ Đan điền qua Công pháp (Pháp khí và Bảo vật không dẫn mạch tiếp được).',
        });
      }
      // Kiểm tra trần nén pháp lực Đan điền
      if (statsMod?.spellCapacityOf && kq.biDong?.phap_luc > 0) {
        const cap = statsMod.spellCapacityOf(nv.canhGioi, nv.tieuCanhGioi || 0);
        if (cap > 0 && kq.biDong.phap_luc > cap * 1.35) {
          alerts.push({
            cat: 'kinh_mach',
            tone: 'gold',
            article: 'suc-manh',
            title: 'Pháp lực đồ đang vượt sâu ngưỡng nén Đan điền',
            text: `Tổng pháp lực từ đồ (${Math.round(kq.biDong.phap_luc)}) vượt xa sức chứa Đan điền (${Math.round(cap)}) nên phần dư bị nén mạnh. Nên ưu tiên kích Bộ đồ, Nét món và Văn Bản mệnh thay vì nhồi thêm pháp lực thô.`,
          });
        }
      }
    } catch {}
  }

  // 3. Nhắc hớ Dị hỏa
  if (cfg.di_hoa) {
    const equippedFire = nv.trangBi?.di_hoa;
    if (equippedFire && (!nv.fire || !nv.fire.refined)) {
      alerts.push({
        cat: 'di_hoa',
        tone: 'gold',
        article: 'hd-di-hoa',
        title: 'Đang đeo Dị hỏa nhưng chưa Luyện hóa',
        text: 'Dị hỏa chỉ đeo ở ô trang bị thì mới trợ lực chế tạo, vào trận chưa có sát thương hay hiệu ứng. Chuẩn bị đan khắc hệ lửa rồi mở màn Dị hỏa để đánh Hỏa linh.',
      });
    }
    if ((nv.fireToxin || 0) >= 35) {
      alerts.push({
        cat: 'di_hoa',
        tone: 'red',
        article: 'hd-di-hoa',
        title: `Hỏa độc đang cao (${Math.round(nv.fireToxin)})`,
        text: 'Hỏa độc tích tụ khi nuốt hoặc nuôi Dị hỏa. Dùng Băng Tâm Đan / Hàn Tủy Đan để giải — các đan giải hỏa độc không bị tính kháng dược theo cảnh giới.',
      });
    }
  }

  // 4. Nhắc hớ Ngự linh
  if (cfg.ngu_linh && Array.isArray(nv.familiars) && nv.familiars.length) {
    const readyTransform = nv.familiars.find((f) => f.kind === 'linh_thu' && f.realm === 3 && f.stage >= 3 && !f.transformed);
    if (readyTransform) {
      const fName = readyTransform.name || content.enemies?.get?.(readyTransform.template)?.ten || 'Linh thú';
      alerts.push({
        cat: 'ngu_linh',
        tone: 'gold',
        article: 'hd-ngu-linh',
        title: `${fName} sắp chạm mốc Hóa Hình Nguyên Anh`,
        text: 'Từ Kết Đan lên Nguyên Anh linh thú phải qua Lôi Kiếp Hóa Hình (về đúng cố hương & đánh solo Lôi linh), không dùng tiến hóa thường được.',
      });
    }
    const lowSwarm = nv.familiars.find((f) => f.kind === 'trung' && typeof f.swarm === 'number' && f.swarm < 30);
    if (lowSwarm) {
      alerts.push({
        cat: 'ngu_linh',
        tone: 'gold',
        article: 'hd-ngu-linh',
        title: 'Đàn Cổ trùng sắp xuống dưới ngưỡng ra trận (20%)',
        text: 'Cổ trùng dưới 20% độ no sẽ không ra sân chiến đấu. Cho ăn đúng loại đồ ăn dòng trùng trước khi đánh trận khó.',
      });
    }
  }

  // 5. Nhắc hớ Tâm ma / Phản tông
  if (cfg.tam_ma_tong) {
    if ((nv.chiSo?.tam_ma || 0) >= 45) {
      alerts.push({
        cat: 'tam_ma_tong',
        tone: 'red',
        article: 'hd-tam-ma',
        title: `Tâm ma cao (${nv.chiSo.tam_ma}) — dễ sinh biến cố xấu`,
        text: 'Tâm ma cao làm giảm tỉ lệ đột phá và kích hoạt sự kiện tẩu hỏa. Nên tìm chùa chiền / đạo quán tĩnh tâm hoặc dùng đan an thần.',
      });
    }
    if (nv.path === 'chinh' && run.tongMon && Object.values(run.heirloomOwner || {}).includes('nguoi_choi')) {
      alerts.push({
        cat: 'tam_ma_tong',
        tone: 'gold',
        article: 'hd-tong-mon',
        title: 'Đang giữ bảo vật mượn của Tông môn',
        text: 'Từ bản 0.3.5, rời tông hoặc chuyển tông khi đang giữ bảo vật mượn sẽ bị tính tội Bội nghĩa rất nặng. Nhớ trả trước nếu định rời tông.',
      });
    }
  }

  return alerts;
}

// Tạo bản Cẩm Nang Cá Nhân Hóa theo đúng Linh căn, Thể chất, Cảnh giới hiện tại
export function buildPersonalBrief(tt) {
  const run = tt.state?.()?.run;
  const content = tt.content;
  if (!run?.nhanVat || !content) return null;
  const nv = run.nhanVat;
  const lcDef = content.linhCan?.get?.(`linh_can.${nv.linhCan?.pham}`);
  const kmMod = tt.core?.['character/meridians'] || tt.core?.['character/kinh_mach'];
  const getConstitution = kmMod?.constitutionOf || kmMod?.theChatCua;
  const tcDef = getConstitution
    ? getConstitution.call(kmMod, content, nv)
    : content.theChat?.get?.(nv.theChat);
  const mainHe = nv.linhCan?.he?.[0];
  const realmsMod = tt.core?.['kernel/realms'];
  const cg = Math.max(0, nv.canhGioi || 0);
  const realmName = realmsMod?.canhGioi?.(cg)?.ten || CANH_GIOI[cg] || `Cảnh giới ${cg}`;

  return {
    ten: nv.ten,
    canhGioi: realmName,
    linhCan: lcDef?.ten || nv.linhCan?.pham || '—',
    heText: (nv.linhCan?.he || []).map((h) => TEN_HE[h] || h).join(' · ') || 'Không hệ',
    theChat: tcDef?.ten || nv.theChat || '—',
    buildHint: mainHe ? BUILD_BY_HE[mainHe] : 'Không có hệ linh căn: ưu tiên Thể tu, Khôi lỗi hoặc sớm kiếm công pháp dẫn khí.',
    roadmap: STAGE_ROADMAP[Math.min(cg, STAGE_ROADMAP.length - 1)] || STAGE_ROADMAP[0],
  };
}

// Các bảng tra cứu nhanh cô đọng (lấy từ Vạn Kiếp Cẩm Nang, không cần mở web)
export const QUICK_SHEETS = [
  {
    title: 'Hướng dẫn thăng bậc 4 nghề (Đan sư · Phù sư · Khí sư · Trận sư)',
    headers: ['Nghề', 'Cách nhập môn & cày kinh nghiệm', 'Khảo hạch & Mẹo chắc đỗ 100%'],
    rows: [
      ['Đan sư (Luyện đan)', 'Học đan phương ở phường thị/tông môn, luyện đan ngang bậc tại Đan phòng hoặc Động phủ để lên kinh nghiệm nhanh.', 'Thi tại Công hội Luyện đan ở Kinh đô hoặc Đan phòng tông môn. Luyện đủ số mẻ hạng Thượng bậc hiện tại (xem ở thẻ Tính %) để chắc đỗ 100%.'],
      ['Phù sư (Chế phù)', 'Mua phù phương và vẽ phù ngang bậc; phù tiêu thụ nhanh và dễ bán xoay vòng vốn khi mới nhập môn.', 'Thi tại Công hội / Tông môn khi đầy kinh nghiệm và đủ cảnh giới. Nhớ lên bậc trước khi đột phá đại cảnh giới để nhận đủ Tâm đắc nghề.'],
      ['Khí sư (Luyện bảo)', 'Mua đồ phổ pháp khí / dụng cụ tại phường thị hoặc Khí phòng; có thể kết hợp tế luyện nâng hạng pháp khí nhặt được từ Hạ lên Trung/Thượng.', 'Thi Khí sư tại Khí phòng tông môn hoặc Công hội Luyện khí ở Kinh đô. Đốt lửa vừa hoặc đạt đủ mẻ hạng Thượng trước để tránh rớt mất thời gian chờ thi lại.'],
      ['Trận sư (Trận pháp)', 'Sưu tầm trận đồ và khắc trận bàn ngang bậc (trận công/thủ/tụ linh đều cho kinh nghiệm). Dùng trận bút phẩm cao và Động phủ giúp giảm mạnh tỉ lệ hỏng.', 'Thi Trận sư tại Công hội Trận pháp ở Kinh đô hoặc Tông môn. Kiểm tra chính xác lệ phí, số mẻ cần đỗ và % đỗ 3 mức khắc ngay ở thẻ Tính %.'],
    ],
  },
  {
    title: 'Luật 4 nghề Luyện chế (Đan · Phù · Bảo · Trận)',
    headers: ['Điểm cần nhớ', 'Quy tắc thực tế', 'Mẹo tránh hớ'],
    rows: [
      ['3 hạng đồ tự luyện', 'Hạ / Trung / Thượng. Tiệm nhỏ chỉ bán Hạ & Trung, muốn có đồ Thượng đều thì phải tự luyện.', 'Đan đột phá hạng Thượng cộng thêm tỉ lệ nhảy 1 bậc phẩm chất khi xung kích.'],
      ['3 mức lửa / nét', 'Lửa nhỏ không bao giờ hỏng nặng. Lửa lớn tăng tỉ lệ hạng Thượng nhưng rủi ro hỏng nặng mất hết nguyên liệu.', 'Chế phù, luyện bảo, trận bàn lửa lớn có thể đốt thọ để tránh hỏng nặng (luyện đan không có).'],
      ['Tâm đắc nghề', 'Chỉ nhận được khi đột phá đại cảnh giới lúc bậc nghề đã theo kịp. Bỏ lỡ là mất hẳn suất đó.', 'Luôn thi lên bậc nghề trước khi bấm Xung kích đột phá để không hụt Tâm đắc.'],
      ['Kiếm linh thạch sớm', 'Chế phù và luyện đan có lãi ngay từ đầu; luyện bảo và trận pháp lúc đầu dễ hòa vốn hoặc lỗ nhẹ.', 'Mới vào nghề cần tiền thì ưu tiên Phù hoặc Đan; đồ nhặt hạng Hạ có thể thuê thợ nâng lên Trung.'],
    ],
  },
  {
    title: 'Đan khắc chế khi Luyện hóa Dị hỏa',
    headers: ['Hệ Dị hỏa', 'Đan khắc chế ưu tiên', 'Tác dụng'],
    rows: [
      ['Hỏa / Thuần Hỏa', 'Băng Tâm Đan · Hàn Tủy Đan', 'Hạ sức Hỏa linh, giảm rủi ro cháy kinh mạch & giải Hỏa độc'],
      ['Băng / Hàn Diễm', 'Hỏa Dương Đan · Chích Dương Đan', 'Khắc hàn khí khi luyện hóa lửa hệ Băng'],
      ['Độc / Âm / Ám', 'Thanh Tâm Đan · Tịnh Hồn Đan', 'Giảm tâm ma và độc sát thương lúc tranh đoạt'],
    ],
  },
  {
    title: 'Mốc cảnh giới nên vào các Bí cảnh & Vô Nhai Uyên',
    headers: ['Cảnh giới hiện tại', 'Nên ưu tiên', 'Lưu ý tránh mất mạng'],
    rows: [
      ['Luyện Khí Hậu kỳ – Viên mãn', 'Bí cảnh cấp thấp (Cổ Tu Động Phủ / Vạn Dược Viên tầng ngoài)', 'Luôn mang sẵn Phù Độn Thổ và 3+ đan hồi huyết'],
      ['Trúc Cơ – Kết Đan', 'Hàn Băng Động · Huyết Trì · Vạn Thú Cốc · Thiên Lôi Trì', 'Kiểm tra hạn năm trước khi đi sâu, hết hạn chưa ra sẽ bị phạt nặng'],
      ['Nguyên Anh+', 'Thượng Hải Thiên Cung · Triều Khư · Vô Nhai Uyên (từ tầng 40 có thủ quan)', 'Chuẩn bị kỹ kháng khống chế, bài trận & linh thú đã Hóa hình'],
    ],
  },
  {
    title: 'Thứ tự đầu tư Điểm Luân Hồi ở Bến Vong Xuyên',
    headers: ['Giai đoạn điểm', 'Nên mua trước', 'Lý do'],
    rows: [
      ['50–150 điểm đầu', 'Linh căn (nấc 1–2) · Thiên tư (nấc 1–2) · Túc tuệ (nấc 1)', 'Loại Vô linh căn, tăng mạnh tốc độ vào Luyện Khí ở mọi kiếp sau'],
      ['150–400 điểm', 'Đan tâm / Phù tâm · Thọ · Bảo vật theo hồn (nấc 1–2)', 'Vào kiếp có sẵn nghề kiếm linh thạch và mang theo Dị bảo'],
      ['Trên 500 điểm', 'Túc tuệ cao · Dị thể · Thiên mệnh (Định hệ / Chọn thể chất)', 'Chủ động dựng build đúng ý cho các kiếp chinh phục độ khó cao'],
    ],
  },
];
