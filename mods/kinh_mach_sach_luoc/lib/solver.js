// Lõi tính điểm & so sánh Kinh Mạch dùng CHÍNH công thức của engine (tinhKinhMach + taoBenTa + validPlacements)

export const MOD_ID = 'kinh_mach_sach_luoc';
const KEY_LOADOUTS = `mod:${MOD_ID}:loadouts`;

export const GOALS = [
  { value: 'cong', label: 'Chuyên Công Kích', hint: 'Ưu tiên sát thương chiêu cao nhất, pháp lực thực sau nén Đan điền, hạn chế điểm nghịch.' },
  { value: 'tu_luyen', label: 'Chuyên Tu Luyện', hint: 'Ưu tiên tốc độ tu luyện/năm và linh lực mỗi hiệp, giữ tối thiểu 1 chiêu công tự vệ.' },
  { value: 'thu', label: 'Phòng Thủ & Bền Bỉ', hint: 'Ưu tiên khí huyết tối đa, hộ thể, chiêu hộ thuẫn / hồi phục và không điểm nghịch.' },
  { value: 'can_bang', label: 'Cân Bằng Thực Chiến', hint: 'Hài hòa giữa công kích, khí huyết, hộ thể, tốc độ tu và độ thông suốt của lưới.' },
];

function cloneNvWithManh(nv, manh) {
  return {
    ...nv,
    kinhMach: {
      ...nv.kinhMach,
      manh: manh.map((m) => ({ ...m })),
    },
  };
}

/**
 * Đánh giá chính xác 1 cấu hình lưới bằng chính hàm engine thật (tinhKinhMach + taoBenTa).
 */
export function evaluateLayout(tt, nv, manh) {
  const content = tt.content;
  const kmMod = tt.core?.['character/kinh_mach'];
  const combatMod = tt.core?.['combat/setup'];
  const statsMod = tt.core?.['character/stats'];
  if (!kmMod?.tinhKinhMach) return null;

  const simNv = cloneNvWithManh(nv, manh);
  const kq = kmMod.tinhKinhMach(simNv, content, 'player');
  let benTa = null;
  try {
    if (combatMod?.taoBenTa) benTa = combatMod.taoBenTa(simNv, content);
  } catch {}

  const chieuList = benTa?.chieu || kq.chieu || [];
  const atkSkills = chieuList.filter((c) => !c.dang || c.dang === 'cong' || c.dang === 'khong_che');
  const defSkills = chieuList.filter((c) => c.dang === 'thu' || c.dang === 'hoi_phuc');

  const maxAtk = atkSkills.reduce((mx, c) => Math.max(mx, Number(c.uy) || 0), 0);
  const sumTopAtk = [...atkSkills]
    .sort((a, b) => (b.uy || 0) - (a.uy || 0))
    .slice(0, 3)
    .reduce((s, c) => s + (Number(c.uy) || 0), 0);

  const spellRaw = Number(kq.biDong?.phap_luc) || 0;
  let spellCap = 0;
  try {
    if (statsMod?.spellCapacityOf) spellCap = statsMod.spellCapacityOf(nv.canhGioi || 0, nv.tieuCanhGioi || 0);
  } catch {}

  const connectedCount = (kq.manh || []).filter((m) => m && m.thong).length;
  const totalCount = manh.length;

  return {
    maxHp: Math.round(benTa?.khiHuyetToiDa || 0),
    spellPower: Math.round(benTa?.spellPower || spellRaw),
    spellRaw: Math.round(spellRaw),
    spellCap: Math.round(spellCap),
    hoThe: Math.round((benTa?.hoThe || kq.biDong?.ho_the || 0) * 1000) / 10, // %
    tocDoTu: Math.round((kq.biDong?.toc_do || 0) * 1000) / 10, // %
    dotPha: Math.round((kq.biDong?.dot_pha || 0) * 1000) / 10, // %
    linhLuc: Math.round((benTa?.linhLucMoiLuot || kq.linhLuc || 0) * 10) / 10,
    maxAtk: Math.round(maxAtk),
    sumTopAtk: Math.round(sumTopAtk),
    defSkillCount: defSkills.length,
    diemNghich: kq.diemNghich || 0,
    connectedCount,
    brokenCount: Math.max(0, totalCount - connectedCount),
    totalCount,
    perksCount: (kq.perks || []).length,
  };
}

function scoreMetrics(m, goal) {
  if (!m) return -1e9;
  const discordPenalty = m.diemNghich * 220;
  const brokenPenalty = m.brokenCount * 150;

  if (goal === 'cong') {
    return m.maxAtk * 2.2 + m.sumTopAtk * 1.1 + m.spellPower * 1.6 + m.linhLuc * 25 + m.perksCount * 30 - discordPenalty - brokenPenalty;
  }
  if (goal === 'tu_luyen') {
    const selfDef = m.maxAtk > 0 ? 120 : -300;
    return m.tocDoTu * 45 + m.dotPha * 30 + m.linhLuc * 20 + m.maxHp * 0.15 + selfDef - discordPenalty - brokenPenalty;
  }
  if (goal === 'thu') {
    return m.maxHp * 1.3 + m.hoThe * 38 + m.defSkillCount * 140 + m.maxAtk * 0.5 + m.linhLuc * 18 - discordPenalty - brokenPenalty;
  }
  // Cân bằng thực chiến
  return (
    m.maxAtk * 1.3 +
    m.sumTopAtk * 0.6 +
    m.spellPower * 1.0 +
    m.maxHp * 0.55 +
    m.hoThe * 18 +
    m.tocDoTu * 18 +
    m.linhLuc * 22 +
    m.perksCount * 20 -
    discordPenalty -
    brokenPenalty
  );
}

/**
 * Tìm gợi ý bày trận tối ưu (tôn trọng tuyệt đối các mảnh đã khóa giữ nguyên).
 * KHÔNG sửa lưới thật — chỉ trả về { manh, metrics, before, added, removed, moved }.
 */
export function computeSuggestion(tt, nv, goal, lockedIndices = new Set()) {
  const content = tt.content;
  const kmMod = tt.core?.['character/kinh_mach'];
  if (!kmMod?.validPlacements || !kmMod?.laManh) return null;

  const curManh = nv.kinhMach?.manh || [];
  const before = evaluateLayout(tt, nv, curManh);

  // Gom toàn bộ mảnh ứng viên: mảnh đang trên lưới (trừ mảnh đã khóa) + mảnh hợp lệ trong túi
  const lockedManh = [];
  const availCounts = new Map();

  curManh.forEach((m, idx) => {
    if (lockedIndices.has(idx)) {
      lockedManh.push({ ...m });
    } else if (m?.item) {
      availCounts.set(m.item, (availCounts.get(m.item) || 0) + 1);
    }
  });

  // Cộng thêm mảnh đang nằm trong túi (chỉ tính phần chưa đặt lên lưới)
  const placedCounts = new Map();
  for (const m of curManh) {
    if (m?.item) placedCounts.set(m.item, (placedCounts.get(m.item) || 0) + 1);
  }
  for (const [id, qty] of Object.entries(nv.tuiDo || {})) {
    const free = qty - (placedCounts.get(id) || 0);
    if (free <= 0) continue;
    const it = content.items?.get?.(id);
    if (!it || !kmMod.laManh(it)) continue;
    // Bỏ qua mảnh vượt cảnh giới người chơi
    if ((it.canh_gioi ?? 0) > (nv.canhGioi ?? 0)) continue;
    availCounts.set(id, (availCounts.get(id) || 0) + free);
  }

  // Xây danh sách ứng viên (ưu tiên công pháp dẫn mạch trước, rồi xếp bậc phẩm đúng theo gradeRank)
  const phamMod = tt.core?.['character/pham'];
  const rankOfGrade = (g) => {
    const num = Number(g) || 1;
    if (phamMod?.gradeRank) {
      try { return Number(phamMod.gradeRank(num)) || num; } catch {}
    }
    return num === 8 ? 100 : num;
  };
  const candidates = [];
  for (const [id, cnt] of availCounts.entries()) {
    const it = content.items?.get?.(id);
    if (!it) continue;
    const isCongPhap = it.loai === 'cong_phap' ? 1 : 0;
    const grade = rankOfGrade(it.pham_cap);
    // Mỗi loại tối đa xét 2 bản (thừa không cần lặp lại vô ích)
    const take = Math.min(cnt, 2);
    for (let k = 0; k < take; k++) {
      candidates.push({ id, isCongPhap, grade, gia: it.gia || 0 });
    }
  }

  // Sắp xếp 2 thứ tự thử khác nhau để tránh kẹt cực trị địa phương
  const orderA = [...candidates].sort((a, b) => b.isCongPhap - a.isCongPhap || b.grade - a.grade || b.gia - a.gia).slice(0, 26);
  const orderB = [...candidates].sort((a, b) => b.grade - a.grade || b.isCongPhap - a.isCongPhap || b.gia - a.gia).slice(0, 26);

  const runGreedy = (order) => {
    const placed = lockedManh.map((m) => ({ ...m }));
    let curMetrics = evaluateLayout(tt, nv, placed);
    let curScore = scoreMetrics(curMetrics, goal);

    // Chạy 2 vòng (vòng 1 ưu tiên mảnh nối từ Đan điền, vòng 2 lắp tiếp mảnh mới mở đường)
    const remaining = [...order];
    for (let pass = 0; pass < 2; pass++) {
      for (let i = 0; i < remaining.length; i++) {
        const cand = remaining[i];
        if (!cand) continue;
        const simNv = cloneNvWithManh(nv, placed);
        let spots = [];
        try {
          spots = kmMod.validPlacements(simNv, content, cand.id, [0, 1, 2, 3]);
        } catch {
          spots = [];
        }
        if (!spots.length) continue;

        // Giới hạn số điểm thử mỗi mảnh để luôn phản hồi tức thì (<30ms)
        const sample = spots.length > 36 ? spots.filter((_, idx) => idx % Math.ceil(spots.length / 36) === 0) : spots;
        let bestSpot = null;
        let bestScore = curScore;
        let bestMet = curMetrics;

        for (const spot of sample) {
          const next = [...placed, spot];
          const met = evaluateLayout(tt, nv, next);
          // Vòng 1 chỉ nhận nếu mảnh thực sự nối thông hoặc giữ được thông suốt
          if (pass === 0 && met.brokenCount > curMetrics.brokenCount && cand.isCongPhap === 0) continue;
          const sc = scoreMetrics(met, goal);
          if (sc > bestScore) {
            bestScore = sc;
            bestSpot = spot;
            bestMet = met;
          }
        }

        if (bestSpot) {
          placed.push(bestSpot);
          curScore = bestScore;
          curMetrics = bestMet;
          remaining[i] = null;
        }
      }
    }
    return { manh: placed, metrics: curMetrics, score: curScore };
  };

  const resA = runGreedy(orderA);
  const resB = runGreedy(orderB);
  const best = resB.score > resA.score ? resB : resA;

  // Tính danh sách chênh lệch mảnh so với lưới hiện tại
  const countBy = (arr) => {
    const m = new Map();
    for (const x of arr) m.set(x.item, (m.get(x.item) || 0) + 1);
    return m;
  };
  const oldC = countBy(curManh);
  const newC = countBy(best.manh);
  const added = [];
  const removed = [];
  for (const [id, c] of newC.entries()) {
    const diff = c - (oldC.get(id) || 0);
    if (diff > 0) added.push({ id, count: diff });
  }
  for (const [id, c] of oldC.entries()) {
    const diff = c - (newC.get(id) || 0);
    if (diff > 0) removed.push({ id, count: diff });
  }

  return {
    goal,
    manh: best.manh,
    before,
    after: best.metrics,
    beforeScore: scoreMetrics(before, goal),
    afterScore: best.score,
    added,
    removed,
  };
}

/**
 * Áp dụng 1 danh sách ManhDat[] bằng lệnh chuẩn của game (goHetManh + datManh),
 * KHÔNG khóa Tỉ thí và tự kiểm tra món nào còn đủ trong túi.
 */
export function applyLayoutSafe(tt, targetManh) {
  const run = tt.state?.()?.run;
  if (!run?.nhanVat) return { ok: false, msg: 'Chưa có kiếp đang chạy.' };
  const backup = (run.nhanVat.kinhMach?.manh || []).map((m) => ({ ...m }));

  try {
    tt.game.goHetManh();
  } catch (e) {
    return { ok: false, msg: `Không tháo được lưới hiện tại: ${e?.message || e}` };
  }

  let placed = 0;
  const failed = [];
  // Đặt Công pháp trước để mở thông mạch, sau đó đặt Pháp khí / Bảo vật
  const sorted = [...targetManh].sort((a, b) => {
    const ia = tt.content?.items?.get?.(a.item)?.loai === 'cong_phap' ? 0 : 1;
    const ib = tt.content?.items?.get?.(b.item)?.loai === 'cong_phap' ? 0 : 1;
    return ia - ib;
  });

  // Chạy 2 lượt để mảnh phụ thuộc mảnh khác có cơ hội đặt sau khi mảnh cha đã thông
  let queue = sorted;
  for (let pass = 0; pass < 2 && queue.length; pass++) {
    const retry = [];
    for (const m of queue) {
      try {
        tt.game.datManh({ item: m.item, x: m.x, y: m.y, xoay: m.xoay });
        placed++;
      } catch {
        retry.push(m);
      }
    }
    if (retry.length === queue.length) break;
    queue = retry;
  }

  for (const m of queue) {
    failed.push(tt.content?.items?.get?.(m.item)?.ten || m.item);
  }

  if (placed === 0 && backup.length > 0 && targetManh.length > 0) {
    // Khôi phục lưới cũ nếu không đặt được mảnh nào
    for (const m of backup) {
      try { tt.game.datManh(m); } catch {}
    }
    return { ok: false, msg: 'Không đặt được mảnh nào (có thể các vật phẩm không còn trong túi); đã giữ nguyên lưới cũ.' };
  }

  return {
    ok: true,
    placed,
    failed,
    msg: failed.length
      ? `Đã đặt ${placed} mảnh (bỏ qua ${failed.length} mảnh thiếu/không hợp lệ: ${failed.slice(0, 3).join(', ')}).`
      : `Đã áp dụng xong bộ trận gồm ${placed} mảnh!`,
  };
}

// =========================================================================
// SỔ BỘ TRẬN KINH MẠCH CÁ NHÂN (LƯU RIÊNG TỪNG KIẾP THEO SEED)
// =========================================================================
function loadAllLoadouts() {
  try {
    const obj = JSON.parse(localStorage.getItem(KEY_LOADOUTS) || '{}');
    return obj && typeof obj === 'object' ? obj : {};
  } catch {
    return {};
  }
}

export function getSeedLoadouts(seed) {
  if (!seed) return [];
  const all = loadAllLoadouts();
  return Array.isArray(all[seed]) ? all[seed] : [];
}

export function saveSeedLoadouts(seed, list) {
  if (!seed) return;
  const all = loadAllLoadouts();
  all[seed] = list;
  // Giữ tối đa 15 kiếp gần nhất cho gọn bộ nhớ
  const keys = Object.keys(all);
  if (keys.length > 15) {
    for (const old of keys.slice(0, keys.length - 15)) delete all[old];
  }
  try {
    localStorage.setItem(KEY_LOADOUTS, JSON.stringify(all));
  } catch {}
}
