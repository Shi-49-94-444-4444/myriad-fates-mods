// Trợ Lý Toàn Năng 1-Click (Động phủ / Sơn trang + Tông môn / Gia tộc)
// & Gợi Ý Theo Ngữ Cảnh Đúng Cảnh Giới Hiện Tại (kèm nút Tìm)

import { getDynamicRealms, realmNameOf } from './runtime_bus.js';

/**
 * Chọn phương án Nghị sự tối ưu nhất theo mục tiêu ưu tiên (`phat_trien`, `linh_thach`, `an_toan`).
 */
export function chooseBestCouncilOption(choices, focus = 'phat_trien') {
  if (!Array.isArray(choices) || !choices.length) return 0;
  const weights = focus === 'linh_thach'
    ? { gia_san: 3.0, nhan_dinh: 0.8, phong_ho: 0.7, danh_vong: 1.0 }
    : focus === 'an_toan'
      ? { phong_ho: 3.0, nhan_dinh: 1.4, danh_vong: 1.0, gia_san: 0.8 }
      : { gia_san: 1.5, nhan_dinh: 1.6, phong_ho: 1.4, danh_vong: 1.5 };

  let bestIdx = 0;
  let bestScore = -1e9;
  choices.forEach((c, idx) => {
    const st = c?.stats || c?.hieu_qua || {};
    let score = 0;
    for (const [k, w] of Object.entries(weights)) {
      score += (Number(st[k]) || 0) * w;
    }
    if (c?.disabled || c?.blocked) score -= 9999;
    if (score > bestScore) {
      bestScore = score;
      bestIdx = idx;
    }
  });
  return bestIdx;
}

/**
 * 1-Click tối ưu Động phủ & Sơn trang tại vị trí đang đứng (hoặc động phủ gần nhất):
 * Thu hoạch luống linh điền chín, thu sản vật ao cá / chuồng chim, lấy rượu / trà đã ủ xong.
 */
export function runOneClickDongPhu(tt) {
  const run = tt?.state?.()?.run;
  const nv = run?.nhanVat;
  if (!run || !nv) return { ok: false, actions: [], msg: 'Chưa vào kiếp chơi.' };

  const dpMod = tt.core?.['progress/dong_phu'] || tt.core?.['core/progress/dong_phu'];
  const estMod = tt.core?.['progress/estate'] || tt.core?.['core/progress/estate'];
  const ctx = tt.game?.readCtx?.({ live: true }) || { run, content: tt.content, world: tt.game?.env?.world };

  const curSlot = run.viTri;
  const dp = dpMod?.dongPhuTai ? dpMod.dongPhuTai(ctx, curSlot) : run.noiChon?.[curSlot]?.dongPhu;
  if (!dp) {
    return { ok: false, actions: [], msg: 'Bạn đang không đứng tại Động phủ / Trụ sở của mình.' };
  }

  const actions = [];
  const nowYear = Number(run.nam) || 1000;

  // 1. Thu hoạch toàn bộ luống linh điền đã chín
  const beds = Array.isArray(dp.linhDien) ? dp.linhDien : [];
  beds.forEach((bed, idx) => {
    if (!bed || !bed.item) return;
    const isRipe = estMod?.bedStage ? estMod.bedStage(ctx, curSlot, bed) >= 3 : Number(bed.namChin) <= nowYear;
    if (!isRipe) return;
    try {
      if (typeof tt.game?.thuHoach === 'function') {
        tt.game.thuHoach(curSlot, idx);
        actions.push(`Thu hoạch luống #${idx + 1}`);
      } else if (typeof dpMod?.thuHoach === 'function') {
        dpMod.thuHoach(ctx, curSlot, idx);
        actions.push(`Thu hoạch luống #${idx + 1}`);
      }
    } catch {}
  });

  // 2. Thu sản vật Ao cá / Chuồng chim / Vò rượu / Chảo trà (0.3.5n estate API)
  for (const fnName of ['collectPond', 'collectCoop', 'collectBrew', 'collectAllEstate']) {
    try {
      if (typeof tt.game?.[fnName] === 'function') {
        const res = tt.game[fnName](curSlot);
        if (res !== false) actions.push(`Thu khu ${fnName}`);
      }
    } catch {}
  }

  try { tt.game?.store?.setState?.((s) => ({ ...s })); } catch {}

  if (!actions.length) {
    return { ok: true, actions, msg: 'Động phủ hiện không có luống chín hay sản vật chờ thu.' };
  }
  return { ok: true, actions, msg: `Đã xử lý nhanh Động phủ: ${actions.join(', ')}.` };
}

/**
 * 1-Click tối ưu quản trị Tông Môn / Gia Tộc qua API chuẩn `core/admin/*` của 0.3.5n.
 */
export function runOneClickAdmin(tt, { focus = 'phat_trien', clan = false } = {}) {
  const run = tt?.state?.()?.run;
  if (!run) return { ok: false, actions: [], msg: 'Chưa vào kiếp chơi.' };

  const actionsMod = tt.core?.['admin/actions'] || tt.core?.['core/admin/actions'];
  const officeMod = tt.core?.['admin/office'] || tt.core?.['core/admin/office'];
  const councilMod = tt.core?.['admin/council'] || tt.core?.['core/admin/council'];
  const coreMod = tt.core?.['admin/core'] || tt.core?.['core/admin/core'];
  const ctx = tt.game?.readCtx?.({ live: true });
  if (!ctx || !coreMod) return { ok: false, actions: [], msg: 'Chưa mở hệ thống quản trị Tông môn / Gia tộc.' };

  const admin = clan ? coreMod.clanAdmin?.(ctx) : coreMod.ownAdmin?.(ctx);
  if (!admin?.key || !admin?.st) {
    return { ok: false, actions: [], msg: clan ? 'Bạn hiện chưa làm Gia Chủ.' : 'Bạn hiện chưa làm Tông Chủ.' };
  }

  const done = [];
  // 1. Tự bổ nhiệm chức vụ tối ưu cho các ghế trống
  try {
    if (officeMod?.autoAssignOffices) {
      officeMod.autoAssignOffices(ctx, admin.key, admin.st);
      done.push('Tối ưu bổ nhiệm chức vụ');
    }
  } catch {}

  // 2. Xử lý nhanh toàn bộ việc Nghị sự đang mở theo trọng số `focus`
  try {
    const matters = councilMod?.openMatters ? councilMod.openMatters(admin.st) : [];
    for (let i = 0; i < (matters?.length || 0); i++) {
      const m = matters[i];
      const def = councilMod.matterDef?.(ctx, m);
      const choices = def?.choices || def?.lua_chon || [];
      const pick = choices.length ? chooseBestCouncilOption(choices, focus) : 0;
      if (actionsMod?.doChooseMatter) {
        actionsMod.doChooseMatter(ctx, i, pick, clan);
        done.push(`Duyệt nghị sự #${i + 1}`);
      }
    }
  } catch {}

  try { tt.game?.store?.setState?.((s) => ({ ...s })); } catch {}

  return {
    ok: true,
    actions: done,
    msg: done.length ? `Đã tối ưu 1 chạm: ${done.join(', ')}.` : 'Tông môn / Gia tộc đang ổn định, không có việc tồn đọng.',
  };
}

/**
 * Gợi ý tối ưu theo ĐÚNG CẢNH GIỚI hiện tại (không hiển thị dàn trải mọi cảnh giới như trợ lý cũ),
 * kèm nút `Tìm` cho từng vật phẩm / công trình còn thiếu.
 */
export function getRealmRecommendations(tt) {
  const run = tt?.state?.()?.run;
  const nv = run?.nhanVat;
  if (!nv) return { realmIndex: 0, realmName: 'Phàm Nhân', sections: [] };

  const realms = getDynamicRealms(tt);
  const cg = Math.max(0, Number(nv.canhGioi) || 0);
  const nextCg = Math.min(realms.length - 1, cg + 1);
  const realmName = realms[cg]?.ten || realmNameOf(tt, cg);
  const nextRealmName = realms[nextCg]?.ten || '';
  const bag = nv.tuiDo || {};
  const allItems = [...(tt.content?.items?.values?.() || [])];

  const KIND_VI = {
    cong_phap: 'Công pháp',
    phap_khi: 'Pháp khí',
    tru_vat: 'Trữ vật',
    phuong_tien: 'Phương tiện',
    dung_cu: 'Dụng cụ',
    dan_duoc: 'Đan dược',
    phu_luc: 'Phù lục',
    nguyen_lieu: 'Nguyên liệu',
  };

  // 1. Đan đột phá & đan tu vi cho cảnh giới hiện tại / kế tiếp (tự dò theo cả field dot_pha lẫn tên & tác dụng của 0.3.5n)
  const nextSlug = String(realms[nextCg]?.id || '').toLowerCase();
  const nextWords = nextRealmName.toLowerCase();
  let pills = allItems.filter((it) => {
    if (!it) return false;
    if (Number(it.dot_pha) === nextCg) return true;
    const isDan = it.loai === 'dan_duoc' || /đan|hoàn|lộ|dịch/i.test(it.ten || '');
    if (!isDan) return false;
    const hay = `${it.id || ''} ${it.ten || ''} ${it.mo_ta || ''}`.toLowerCase();
    if (hay.includes('đột phá') && (Number(it.canh_gioi) === cg || Number(it.canh_gioi) === nextCg)) return true;
    if (nextSlug && hay.includes(nextSlug)) return true;
    if (nextWords && nextWords.length >= 4 && hay.includes(nextWords)) return true;
    if (nextCg === 3 && /kết\s*kim\s*đan|ngưng\s*kim|kết\s*đan/i.test(hay)) return true;
    if (nextCg === 2 && /trúc\s*cơ\s*đan/i.test(hay)) return true;
    if (nextCg === 4 && /nguyên\s*anh|hóa\s*anh|ngưng\s*anh/i.test(hay)) return true;
    if (nextCg === 5 && /hóa\s*thần|phá\s*cảnh|thần\s*linh/i.test(hay)) return true;
    return false;
  });
  if (!pills.length) {
    // Dự phòng: hiện top 4 đan dược bậc cảnh giới hiện tại (dùng cho cả cảnh giới mở rộng Hồng Trần Tiên)
    pills = allItems
      .filter((it) => it && it.loai === 'dan_duoc' && (Number(it.canh_gioi) === cg || Number(it.canh_gioi) === nextCg))
      .sort((a, b) => (Number(b.pham_cap) || 0) - (Number(a.pham_cap) || 0) || (Number(b.gia) || 0) - (Number(a.gia) || 0));
  }
  const pillCards = pills.slice(0, 5).map((it) => ({
    itemId: it.id,
    name: it.ten || it.id,
    owned: (Number(bag[it.id]) || 0) > 0,
    note: (Number(bag[it.id]) || 0) > 0 ? `Đã có ×${bag[it.id]}` : `Chưa có · hỗ trợ tiến cảnh ${nextRealmName}`,
  }));

  // 2. Trang bị / công pháp đầu bảng đúng cảnh giới hiện tại (bỏ qua món đã sở hữu)
  const topGear = allItems
    .filter((it) => it && Number(it.canh_gioi) === cg && ['cong_phap', 'phap_khi', 'tru_vat', 'phuong_tien', 'dung_cu'].includes(it.loai))
    .sort((a, b) => (Number(b.pham_cap) || 0) - (Number(a.pham_cap) || 0) || (Number(b.gia) || 0) - (Number(a.gia) || 0))
    .slice(0, 6)
    .map((it) => ({
      itemId: it.id,
      name: it.ten || it.id,
      owned: (Number(bag[it.id]) || 0) > 0,
      note: `${KIND_VI[it.loai] || it.loai} · Phẩm ${it.pham_cap || 1}${(Number(bag[it.id]) || 0) > 0 ? ' (đã có)' : ''}`,
    }));

  // 3. Bố trí Động phủ / Sơn trang tối ưu theo cảnh giới hiện tại
  const dongPhuTips = [];
  if (cg <= 1) {
    dongPhuTips.push({ name: 'Lập Động phủ cạnh Linh mạch cấp 1–2', note: 'Trồng linh dược chủ liệu cho Trúc Cơ Đan ngay từ Luyện Khí.' });
    dongPhuTips.push({ name: 'Mở Kho & đặt Trận pháp phòng hộ cơ bản', note: 'Tránh bị cướp và tiết kiệm ô túi đồ.' });
  } else if (cg <= 3) {
    dongPhuTips.push({ name: 'Khai Ao Linh Ngư & Chuồng Linh Cầm', note: 'Nuôi giống cá hiếm / linh cầm sinh sản thụ động mỗi năm.' });
    dongPhuTips.push({ name: 'Nâng cấp Lò Đan / Lò Khí tại Động phủ', note: 'Luyện đan đột phá Kết Đan / Nguyên Anh đỡ tốn phí thuê lò.' });
  } else {
    dongPhuTips.push({ name: 'Chuyển phủ về Linh mạch cao cấp + Truyền Tống Trận', note: 'Rút ngắn thời gian di chuyển liên quốc gia khi đi săn & buôn.' });
    dongPhuTips.push({ name: 'Tích lũy Động Phủ Luân Hồi & cất đồ Khắc Ấn', note: 'Mở rộng kho Luân Hồi và lưu Bản Mệnh Pháp Bảo chuẩn bị cho kiếp sau.' });
  }

  return {
    realmIndex: cg,
    realmName,
    nextRealmName,
    sections: [
      { id: 'breakthrough', title: `Đan đột phá & tu luyện (${nextRealmName || realmName})`, items: pillCards },
      { id: 'gear', title: `Đồ & Công pháp đầu bảng bậc ${realmName}`, items: topGear },
      { id: 'dong_phu', title: `Bố trí Động phủ tối ưu cho ${realmName}`, tips: dongPhuTips },
    ],
  };
}
