// Lõi tổng hợp Gia Phả, cảnh báo sinh tử & xuất Biên Niên Sử (.md / .html)

export const MOD_ID = 'gia_toc_bien_nien';
const KEY_CHRON = `mod:${MOD_ID}:chronicle`;

export const CANH_GIOI = ['Phàm Nhân', 'Luyện Khí', 'Trúc Cơ', 'Kết Đan', 'Nguyên Anh', 'Hóa Thần', 'Luyện Hư', 'Hợp Thể', 'Đại Thừa'];
export const GRADE_LABEL = {
  ha: 'Hạ phẩm',
  trung: 'Trung phẩm',
  thuong: 'Thượng phẩm',
  hoan_my: 'Hoàn mỹ',
};
export const ROLE_LABEL = {
  father: 'Phụ thân',
  mother: 'Mẫu thân',
  grandfather: 'Tổ phụ',
  mentor: 'Sư phụ',
  elder_sibling: 'Huynh / Tỷ',
  younger_sibling: 'Đệ / Muội',
  dao_lu: 'Đạo lữ',
  concubine: 'Thiếp thất',
  su_phu: 'Sư phụ',
  do_de: 'Đồ đệ',
  con: 'Con cái',
  tri_ky: 'Tri kỷ',
  ket_nghia: 'Kết nghĩa',
  bang_huu: 'Bằng hữu',
};

export function resolveKinRole(run, npcId) {
  if (!run || !npcId) return '';
  if (run.birth?.father?.id === npcId) return 'Phụ thân';
  if (run.birth?.mother?.id === npcId) return 'Mẫu thân';
  if (run.birth?.grandfather?.id === npcId) return 'Tổ phụ';
  if (run.birth?.mentor?.id === npcId) return 'Sư phụ';
  if (run.mainConsort === npcId) return 'Chính thất Đạo lữ';
  if ((run.family?.members || []).includes(npcId)) return 'Con cái';
  const n = run.npc?.[npcId];
  if (n?.danhPhan && ROLE_LABEL[n.danhPhan]) return ROLE_LABEL[n.danhPhan];
  if ((run.birth?.siblings || []).includes(npcId)) return 'Huynh đệ';
  return '';
}

function estimateNpcMaxAge(tt, npc) {
  const realmsMod = tt.core?.['kernel/realms'];
  let base = 70;
  try {
    if (realmsMod?.canhGioi) base = realmsMod.canhGioi(npc.canhGioi || 0)?.thoNguyen ?? base;
  } catch {
    const fallback = [70, 120, 240, 500, 1000, 2000, 4000, 9000, 20000];
    base = fallback[npc.canhGioi || 0] || 70;
  }
  if (npc.mortalLifespan && (npc.canhGioi || 0) === 0) base = npc.mortalLifespan;
  return Math.max(1, Math.round(base + (npc.extraLifespan || 0) - (npc.lifespanLost || 0)));
}

/**
 * Quét toàn bộ người thân, đạo lữ, con cái, sư phụ, đồ đệ, tri kỷ và tính tuổi còn lại + mức cảnh báo.
 */
export function collectKinStatus(tt) {
  const run = tt.state?.()?.run;
  if (!run?.npc) return [];
  const world = tt.game?.env?.world;
  const now = run.nam || 0;
  const rolesById = new Map();

  const tag = (id, label) => {
    if (!id || !run.npc[id]) return;
    if (!rolesById.has(id)) rolesById.set(id, label);
  };

  // 1. Gia phả khởi đầu (run.birth)
  const b = run.birth;
  if (b) {
    if (b.father?.id) tag(b.father.id, 'Phụ thân');
    if (b.mother?.id) tag(b.mother.id, 'Mẫu thân');
    if (b.grandfather?.id) tag(b.grandfather.id, 'Tổ phụ');
    if (b.mentor?.id) tag(b.mentor.id, 'Sư phụ');
    for (const sid of b.siblings || []) {
      const sn = run.npc[sid];
      tag(sid, ROLE_LABEL[sn?.danhPhan] || 'Huynh đệ');
    }
  }

  // 2. Con cái & Gia đình (run.family)
  if (run.mainConsort) tag(run.mainConsort, 'Chính thất Đạo lữ');
  for (const fid of run.family?.members || []) {
    tag(fid, 'Con cái');
  }

  // 3. Các NPC có danh phận thân cận trong run.npc
  const closeRoles = new Set([
    'father', 'mother', 'grandfather', 'elder_sibling', 'younger_sibling',
    'dao_lu', 'concubine', 'su_phu', 'do_de', 'con', 'tri_ky', 'ket_nghia',
  ]);
  const harmedByMap = new Map();
  for (const [id, n] of Object.entries(run.npc)) {
    if (n?.danhPhan && closeRoles.has(n.danhPhan)) {
      tag(id, ROLE_LABEL[n.danhPhan] || n.danhPhan);
    }
    if (n?.harmedKin) {
      harmedByMap.set(n.harmedKin, n.ten || id);
    }
  }

  const DEATH_CAUSE_LABEL = {
    het_tho: 'hết thọ nguyên',
    tu_nan: 'tử nạn khi du lịch',
    dot_pha: 'thất bại khi đột phá',
    npc: 'bị cường địch sát hại',
  };

function resolvePlace(world, candidates) {
  if (!world) return { slot: '', name: 'Không rõ hành tung' };
  const slots = Array.isArray(world.slots) ? world.slots : [];
  for (const raw of candidates) {
    if (!raw || typeof raw !== 'string') continue;
    try {
      if (typeof world.hasSlot === 'function' ? world.hasSlot(raw) : false) {
        const info = world.info?.(raw);
        return { slot: raw, name: info?.ten || info?.diaDanh?.ten || raw };
      }
      const matched = slots.find((s) => s && typeof s === 'object' && (s.dia_danh === raw || s.diaDanh === raw || s.id === raw));
      if (matched?.id) {
        const valid = typeof world.hasSlot === 'function' ? world.hasSlot(matched.id) : true;
        if (valid) {
          const info = world.info?.(matched.id);
          return { slot: matched.id, name: info?.ten || info?.diaDanh?.ten || world.diaDanh?.(raw)?.ten || raw };
        }
      }
      const dd = world.diaDanh?.(raw);
      if (dd?.ten) return { slot: '', name: dd.ten };
      // Trường hợp world giả lập trong kiểm thử không có hasSlot
      if (typeof world.hasSlot !== 'function' && typeof world.info === 'function') {
        const info = world.info(raw);
        if (info?.ten) return { slot: raw, name: info.ten };
      }
    } catch {}
  }
  return { slot: '', name: 'Không rõ hành tung' };
}

  const list = [];
  for (const [id, role] of rolesById.entries()) {
    const n = run.npc[id];
    if (!n) continue;
    const age = Math.max(0, Math.floor((n.song ? now : (n.namMat ?? now)) - (n.namSinh ?? now)));
    const maxAge = estimateNpcMaxAge(tt, n);
    const left = Math.max(0, maxAge - age);
    const injured = !!(n.injuredUntil && n.injuredUntil > now);
    const onTrip = !!(n.trip && n.trip.to && n.trip.until > now);
    const resolved = resolvePlace(
      world,
      onTrip ? [n.trip.to] : [n.home, n.theLuc, n.que, n.noiGap],
    );
    const slot = resolved.slot;
    const rawPlace = resolved.name;
    const placeName = onTrip ? `${rawPlace} (đang đi tới năm ${n.trip.until})` : rawPlace;

    const alerts = [];
    let severity = 0; // 0 ổn · 1 chú ý · 2 báo động đỏ · -1 đã mất
    if (!n.song) {
      severity = -1;
      const killerName = n.killedBy && run.npc[n.killedBy]?.ten ? ` bởi ${run.npc[n.killedBy].ten}` : '';
      const causeText = n.biGiet
        ? 'mất dưới tay nhân vật chính'
        : (DEATH_CAUSE_LABEL[n.deathCause] ? `${DEATH_CAUSE_LABEL[n.deathCause]}${killerName}` : '');
      alerts.push(`Đã qua đời năm ${n.namMat ?? '?'}${causeText ? ` (${causeText})` : ''}`);
    } else {
      if (left <= 15) {
        severity = 2;
        alerts.push(`Sắp hết thọ (còn ~${left} năm)`);
      } else if (left <= 30) {
        severity = Math.max(severity, 1);
        alerts.push(`Tuổi cao (còn ~${left} năm thọ)`);
      }
      if (injured) {
        severity = 2;
        alerts.push(`Đang trọng thương tới năm ${n.injuredUntil}`);
      }
      if (harmedByMap.has(id)) {
        severity = Math.max(severity, 1);
        alerts.push(`Từng bị ${harmedByMap.get(id)} đả thương`);
      }
    }

    list.push({
      id,
      name: n.ten || id,
      role,
      alive: !!n.song,
      realm: n.canhGioi || 0,
      realmName: CANH_GIOI[n.canhGioi || 0] || `Cảnh giới ${n.canhGioi}`,
      age,
      maxAge,
      left,
      affinity: n.haoCam ?? 0,
      slot,
      placeName,
      severity,
      alerts,
    });
  }

  // Xếp người báo động đỏ lên đầu, sau đó tới người còn sống, rồi người đã mất
  return list.sort((a, b) => b.severity - a.severity || b.realm - a.realm || a.left - b.left);
}

// =========================================================================
// BIÊN NIÊN SỬ — GHI NHẬN SỰ KIỆN & HỢP NHẤT VỚI run.bienNien
// =========================================================================
function loadAllChronicles() {
  try {
    const obj = JSON.parse(localStorage.getItem(KEY_CHRON) || '{}');
    return obj && typeof obj === 'object' ? obj : {};
  } catch {
    return {};
  }
}

export function appendChronicle(seed, entry) {
  if (!seed || !entry?.text) return;
  const all = loadAllChronicles();
  const list = Array.isArray(all[seed]) ? all[seed] : [];
  // Chống trùng dòng cùng năm + cùng chữ
  if (list.some((x) => x.year === entry.year && x.text === entry.text)) return;
  list.push(entry);
  all[seed] = list.slice(-300);
  const keys = Object.keys(all);
  if (keys.length > 10) {
    for (const old of keys.slice(0, keys.length - 10)) delete all[old];
  }
  try {
    localStorage.setItem(KEY_CHRON, JSON.stringify(all));
  } catch {}
}

export function buildFullChronicle(tt) {
  const run = tt.state?.()?.run;
  if (!run) return [];
  const startYear = run.namBatDau || 1000;
  const startAge = Math.max(0, Math.floor((run.nhanVat?.tuoi || 12) - ((run.nam || startYear) - startYear)));
  const entries = [];
  const seen = new Set();

  const push = (year, age, text, major = false) => {
    const clean = String(text || '').trim();
    if (!clean) return;
    const key = `${year}|${clean}`;
    if (seen.has(key)) return;
    seen.add(key);
    entries.push({ year, age: Math.max(0, Math.floor(age)), text: clean, major });
  };

  // 1. Lấy từ run.bienNien.dauMoc (dấu mốc gốc của game, chuẩn hóa các mục không có trường ten)
  const DAU_MOC_LOAI = {
    khoi_dau: 'Khởi đầu kiếp tu',
    vao_dat: 'Đặt chân vào địa giới',
    bai_nhap: 'Bái nhập sơn môn',
    vao_tong: 'Bái nhập sơn môn',
    roi_tong: 'Rời khỏi tông môn',
    dot_pha: 'Đột phá cảnh giới',
    bi_canh: 'Thám hiểm bí cảnh',
    dao_lu: 'Kết thành đạo lữ',
    ket_nghia: 'Kết nghĩa',
    sinh_con: 'Đón thêm hậu duệ',
    chet: 'Kết thúc kiếp tu',
    ky_luc: 'Lập kỷ lục mới',
    di_bao: 'Thu được dị bảo',
    chien_thang: 'Thắng trận trọng đại',
  };
  for (const m of run.bienNien?.dauMoc || []) {
    const age = m.tuoi ?? startAge;
    const yr = startYear + Math.max(0, Math.floor(age - startAge));
    const title = (typeof m.ten === 'string' && m.ten.trim())
      ? m.ten.trim()
      : (DAU_MOC_LOAI[m.loai] || '');
    const place = (typeof m.noi === 'string' && m.noi.trim()) ? m.noi.trim() : '';
    const txt = title && place ? `${title}: ${place}` : (title || place);
    if (!txt) continue;
    push(yr, age, txt, (m.muc || 0) >= 2);
  }

  // 2. Lấy thêm từ bộ ghi riêng của mod (nghe tuTien.on)
  const extra = loadAllChronicles()[run.seed] || [];
  for (const e of extra) {
    push(e.year, e.age, e.text, !!e.major);
  }

  // 3. Nếu còn ít mốc quá, rút các dòng quan trọng từ run.log
  if (entries.length < 8) {
    for (const lg of run.log || []) {
      const txt = lg?.text || '';
      if (!txt) continue;
      if (/Đột phá|Kiếp thứ|bái nhập|Kết Đan|Nguyên Anh|Hóa Thần|qua đời|đạo lữ|Dị bảo|chiến thắng/i.test(txt)) {
        const yr = lg.nam || startYear;
        push(yr, startAge + (yr - startYear), txt, /Đột phá|Kiếp thứ|qua đời|Dị bảo/i.test(txt));
      }
    }
  }

  return entries.sort((a, b) => a.year - b.year || a.age - b.age);
}

// Xuất ra file .md hoặc .html (trình bày kiểu sách cổ giấy ngà, tải trực tiếp)
export function exportChronicleFile(tt, format = 'md') {
  const run = tt.state?.()?.run;
  if (!run?.nhanVat) return false;
  const nv = run.nhanVat;
  const content = tt.content;
  const lc = content.linhCan?.get?.(`linh_can.${nv.linhCan?.pham}`)?.ten || nv.linhCan?.pham || '';
  const tc = content.theChat?.get?.(nv.theChat)?.ten || nv.theChat || '';
  const cg = CANH_GIOI[nv.canhGioi || 0] || `Cảnh giới ${nv.canhGioi}`;
  const timeline = buildFullChronicle(tt);
  const kin = collectKinStatus(tt);

  const safeFile = (nv.ten || 'tu-si').replace(/[\\/:*?"<>|]+/g, '_');

  let blob;
  let filename;

  if (format === 'html') {
    const esc = (s) => String(s || '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    const rowsHtml = timeline
      .map((e) => `<div class="ev${e.major ? ' major' : ''}"><span class="yr">Năm ${e.year} (${e.age} tuổi)</span><span class="tx">${esc(e.text)}</span></div>`)
      .join('\n');
    const kinHtml = kin
      .map((k) => `<li><strong>${esc(k.name)}</strong> (${esc(k.role)}) — ${esc(k.realmName)}, ${k.alive ? `${k.age}/${k.maxAge} tuổi` : 'đã mất'}</li>`)
      .join('\n');
    const html = `<!DOCTYPE html>
<html lang="vi"><head><meta charset="utf-8"><title>Biên Niên Sử — ${esc(nv.ten)}</title>
<style>
body{margin:0;padding:32px 18px;background:#f7f1e1;color:#2b2b2b;font:16px/1.65 "Noto Serif",Georgia,serif}
main{max-width:780px;margin:0 auto;padding:28px 32px;background:#fcf8ec;border:1px solid #cbb994;box-shadow:0 2px 12px rgba(43,43,43,.08)}
h1{margin:0 0 6px;color:#7a1f1a;font-size:28px;border-bottom:2px solid #7a1f1a;padding-bottom:8px}
h2{margin:24px 0 10px;color:#7a1f1a;font-size:19px}
.meta{color:#6b6558;font-size:14px;margin-bottom:18px}
.ev{display:grid;grid-template-columns:150px 1fr;gap:12px;padding:7px 10px;border-left:2px solid #cbb994;margin-bottom:6px;background:#f7f1e1}
.ev.major{border-left:3px solid #7a1f1a;background:#f5ead6;font-weight:600}
.yr{color:#7a1f1a;font-size:13.5px;font-weight:700}
ul{padding-left:20px}
</style></head><body><main>
<h1>Biên Niên Sử — ${esc(nv.ten)}</h1>
<div class="meta">Kiếp thứ ${run.kiep} · Cảnh giới: ${esc(cg)} · ${Math.floor(nv.tuoi)} tuổi · ${esc(lc)} · ${esc(tc)}</div>
<h2>Hành trình tu đạo (${timeline.length} dấu mốc)</h2>
${rowsHtml || '<p>Chưa ghi nhận dấu mốc nào.</p>'}
<h2>Gia tộc & Người thân (${kin.length})</h2>
<ul>${kinHtml || '<li>Độc hành trên đường tu.</li>'}</ul>
</main></body></html>`;
    blob = new Blob([html], { type: 'text/html;charset=utf-8' });
    filename = `bien-nien-su-${safeFile}-kiep-${run.kiep}.html`;
  } else {
    const lines = [
      `# Biên Niên Sử — ${nv.ten} (Kiếp thứ ${run.kiep})`,
      '',
      `- **Cảnh giới:** ${cg} (${Math.floor(nv.tuoi)} tuổi)`,
      `- **Linh căn:** ${lc}`,
      `- **Thể chất:** ${tc}`,
      '',
      `## Hành trình tu đạo (${timeline.length} dấu mốc)`,
      '',
      ...timeline.map((e) => `- **Năm ${e.year} (${e.age} tuổi):** ${e.text}`),
      '',
      `## Gia tộc & Người thân (${kin.length})`,
      '',
      ...(kin.length ? kin.map((k) => `- **${k.name}** (${k.role}): ${k.realmName}, ${k.alive ? `${k.age}/${k.maxAge} tuổi` : 'đã qua đời'}`) : ['- Độc hành.']),
      '',
    ];
    blob = new Blob([lines.join('\n')], { type: 'text/markdown;charset=utf-8' });
    filename = `bien-nien-su-${safeFile}-kiep-${run.kiep}.md`;
  }

  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  setTimeout(() => {
    a.remove();
    URL.revokeObjectURL(url);
  }, 1500);
  return true;
}
