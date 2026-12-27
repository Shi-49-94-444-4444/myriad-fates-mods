// Bộ máy tính % thực tế đọc thẳng công thức 0.3.5i (Đột phá · Luyện chế 4 nghề · Dị hỏa · Ngự linh)
// 100% chỉ đọc, không đổi luật, không khóa Tỉ thí.

export const CRAFT_PROFS = [
  { id: 'luyen_dan', name: 'Luyện đan', fires: ['Văn hỏa', 'Trung hỏa', 'Vũ hỏa'] },
  { id: 'che_phu', name: 'Chế phù', fires: ['Chậm bút', 'Thường bút', 'Một hơi'] },
  { id: 'luyen_bao', name: 'Luyện bảo', fires: ['Nung lâu', 'Tôi rèn', 'Huyết luyện'] },
  { id: 'tran_phap', name: 'Trận pháp', fires: ['Khắc chậm', 'Khắc đều', 'Khắc gấp'] },
];

const PROF_RANK_NAMES = {
  luyen_dan: ['Đan đồ', 'Đan sư', 'Đại đan sư', 'Đan tông', 'Đan thánh'],
  che_phu: ['Phù đồ', 'Phù sư', 'Đại phù sư', 'Phù tông', 'Phù thánh'],
  luyen_bao: ['Khí đồ', 'Khí sư', 'Đại khí sư', 'Khí tông', 'Khí thánh'],
  tran_phap: ['Trận đồ', 'Trận sư', 'Đại trận sư', 'Trận tông', 'Trận thánh'],
};

function makeCtx(tt) {
  const run = tt?.state?.()?.run;
  const env = tt?.game?.env;
  if (!run || !env) return null;
  return { ...env, run };
}

function roundPct(v) {
  const n = Number(v);
  if (!Number.isFinite(n)) return 0;
  return Math.max(0, Math.min(100, Math.round(n * 100)));
}

function normalizeGradeOdds(raw) {
  if (Array.isArray(raw)) {
    const out = { ha: 0, trung: 0, thuong: 0, hoan_my: 0 };
    for (const row of raw) {
      if (row && typeof row.grade === 'string' && row.grade in out) {
        out[row.grade] = roundPct(row.chance);
      }
    }
    return out;
  }
  if (!raw || typeof raw !== 'object') return null;
  return {
    ha: roundPct(raw.ha),
    trung: roundPct(raw.trung),
    thuong: roundPct(raw.thuong),
    hoan_my: roundPct(raw.hoan_my),
  };
}

function readGradeOdds(dp, ctx, opt) {
  try {
    if (typeof dp.chuanBiDotPha === 'function') {
      const prep = dp.chuanBiDotPha(ctx, opt);
      if (prep?.gradeOdds) return normalizeGradeOdds(prep.gradeOdds);
    }
  } catch {}
  try {
    const legacy = dp.gradeOdds?.(ctx, opt);
    if (legacy && typeof legacy === 'object' && !Array.isArray(legacy) && 'ha' in legacy) {
      return normalizeGradeOdds(legacy);
    }
  } catch {}
  return null;
}

/**
 * Tính tỉ lệ đột phá cảnh giới tiếp theo cho nhân vật hiện tại (trần vs có dùng đan tốt nhất trong túi).
 */
export function calcBreakthroughView(tt) {
  const ctx = makeCtx(tt);
  if (!ctx?.run?.nhanVat) return { available: false, reason: 'Chưa vào kiếp.' };
  const nv = ctx.run.nhanVat;
  const dp = tt.core?.['progress/dot_pha'];
  const realms = tt.core?.['kernel/realms']?.CANH_GIOI || [];
  const nextRealm = (nv.canhGioi || 0) + 1;
  if (nextRealm >= realms.length || !dp) {
    return { available: false, reason: 'Đã đạt cảnh giới cao nhất hiện có.' };
  }

  const nextRealmName = realms[nextRealm]?.ten || `Cảnh giới ${nextRealm}`;
  let blockReason = '';
  try {
    const blk = dp.lyDoChan?.(ctx);
    if (typeof blk === 'string') blockReason = blk;
  } catch {}

  const baseOpt = { dan: [], thieuDot: 0, siteRent: false, biQuay: false };
  let baseSources = [];
  let basePct = 0;
  let baseGrades = null;
  try {
    baseSources = (dp.nguonTiLe?.(ctx, baseOpt) || []).map((s) => ({
      key: s.ma,
      label: s.ten,
      pct: Math.round((Number(s.gt) || 0) * 100),
    }));
    basePct = roundPct(dp.tiLeDotPha?.(ctx, baseOpt));
    baseGrades = readGradeOdds(dp, ctx, baseOpt);
  } catch {}

  // Tự chọn tối đa 2 loại đan trợ đột phá tốt nhất đang có sẵn trong túi (không bị chặn)
  const ownedPills = [];
  try {
    const opts = dp.breakthroughPillOptions?.(ctx, nextRealm) || [];
    for (const o of opts) {
      if (!o || o.block || o.reason) continue;
      const id = o.id || o.itemId;
      if (!id) continue;
      const cnt = Number(nv.tuiDo?.[id]) || 0;
      if (cnt <= 0) continue;
      const it = tt.content?.items?.get?.(id);
      const bonus = (it?.dot_pha?.ti_le || 0) + (it?.dot_pha?.pham || 0) * 0.25 + (it?.dot_pha?.grade_up || 0) * 0.2;
      ownedPills.push({ id, name: o.ten || it?.ten || id, bonus });
    }
  } catch {}
  ownedPills.sort((a, b) => b.bonus - a.bonus);
  const bestDan = ownedPills.slice(0, 2).map((p) => p.id);

  let withPillsPct = basePct;
  let withPillsGrades = baseGrades;
  let withPillsNames = ownedPills.slice(0, 2).map((p) => p.name);
  if (bestDan.length) {
    const pillOpt = { ...baseOpt, dan: bestDan };
    try {
      withPillsPct = roundPct(dp.tiLeDotPha?.(ctx, pillOpt));
      withPillsGrades = readGradeOdds(dp, ctx, pillOpt) || baseGrades;
    } catch {}
  }

  // Giả lập thêm mượn linh mạch nếu có lợi
  let withSiteRentPct = withPillsPct;
  try {
    withSiteRentPct = roundPct(dp.tiLeDotPha?.(ctx, { ...baseOpt, dan: bestDan, siteRent: true }));
  } catch {}

  return {
    available: true,
    currentRealm: nv.canhGioi || 0,
    nextRealm,
    nextRealmName,
    blockReason,
    basePct,
    baseSources,
    baseGrades,
    withPillsPct,
    withPillsGrades,
    withPillsNames,
    withSiteRentPct,
    ownedPillCount: ownedPills.length,
  };
}

const FIRE_KEYS = ['on', 'thuong', 'lieu'];

function stripTransientVenueFields(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const { lastBatch, lastItem, view, lastMade, history, ...venue } = raw;
  return venue;
}

function resolveCraftingVenue(tt, ctx, crafting, venueMode) {
  const waiting = tt?.state?.()?.active?.waiting;
  const activeVenue = waiting?.kind === 'luyen_che' ? stripTransientVenueFields(waiting.data) : null;

  if (venueMode === 'dan_phong' || venueMode === 'khi_phong') {
    try {
      const v = crafting.venueOf?.(ctx, venueMode);
      if (v && typeof v === 'object') return { venue: v, source: venueMode };
    } catch {}
  }

  if (venueMode === 'auto' && activeVenue && activeVenue.ten) {
    return { venue: activeVenue, source: 'open' };
  }

  try {
    const v = crafting.venueOf?.(ctx);
    if (v && typeof v === 'object') return { venue: v, source: venueMode === 'self' ? 'self' : 'place' };
  } catch {}
  return { venue: { ten: 'Tự luyện', diem: 0 }, source: 'place' };
}

/**
 * Tính tỉ lệ thành công, hỏng nặng và Hạ/Trung/Thượng cho từng bí phương đã học qua 3 mức lửa.
 * Hỗ trợ tự nhận lò đang mở (Động phủ / Đan phòng / Khí phòng / Lò thuê) hoặc chuyển nhanh venueMode.
 */
export function calcCraftingView(tt, profFilter = 'all', venueMode = 'auto') {
  const ctx = makeCtx(tt);
  if (!ctx?.run?.nhanVat || !tt.content?.donPhuong) {
    return { available: false, venue: null, venueMode, venueSource: 'place', canUseSectRooms: false, profs: [], recipes: [] };
  }
  const nv = ctx.run.nhanVat;
  const crafting = tt.core?.['progress/crafting'];
  const insightMod = tt.core?.['progress/craft_insight'];
  if (!crafting?.previewCraft) {
    return { available: false, venue: null, venueMode, venueSource: 'place', canUseSectRooms: false, profs: [], recipes: [] };
  }

  const { venue, source: venueSource } = resolveCraftingVenue(tt, ctx, crafting, venueMode);
  const canUseSectRooms = Boolean(nv.tongMon);

  const profs = CRAFT_PROFS.map((p) => {
    const st = nv.nghe?.[p.id];
    const rank = typeof st?.bac === 'number' ? st.bac : -1;
    const insights = Array.isArray(st?.insights) ? st.insights.length : 0;
    let keepsPace = true;
    try {
      if (insightMod?.keepsPace && st && rank >= 0) keepsPace = !!insightMod.keepsPace(st, nv.canhGioi || 0);
    } catch {}
    return {
      id: p.id,
      name: p.name,
      rank,
      rankName: rank >= 0 ? (PROF_RANK_NAMES[p.id]?.[rank] || `Bậc ${rank + 1}`) : 'Chưa vào nghề',
      insights,
      keepsPace,
    };
  });

  const learned = Array.isArray(nv.donPhuong) ? nv.donPhuong : [];
  const recipes = [];

  for (const dpId of learned) {
    const dp = tt.content.donPhuong.get(dpId);
    if (!dp) continue;
    if (profFilter !== 'all' && dp.nghe !== profFilter) continue;
    const outItem = dp.ra ? tt.content.items?.get?.(dp.ra) : null;
    const profMeta = CRAFT_PROFS.find((p) => p.id === dp.nghe) || CRAFT_PROFS[0];

    const fires = [];
    let maxBatch = 0;
    let canHigh = false;
    let block = '';

    for (let idx = 0; idx < FIRE_KEYS.length; idx++) {
      const fireKey = FIRE_KEYS[idx];
      try {
        const pv = crafting.previewCraft(ctx, { dp: dpId, hoa: fireKey, phu: [] }, venue);
        if (!pv?.odds) continue;
        const o = pv.odds;
        const heavyFailPct = roundPct(o.hong_nang);
        const failPct = roundPct((o.hong || 0) + (o.hong_nang || 0));
        const successPct = Math.max(0, 100 - failPct);
        fires.push({
          hoa: idx,
          fireKey,
          label: profMeta.fires[idx] || fireKey,
          successPct,
          failPct,
          heavyFailPct,
          haPct: roundPct(o.ha),
          trungPct: roundPct(o.trung),
          thuongPct: roundPct(o.thuong),
        });
        if (idx === 1) {
          maxBatch = Number(pv.soMeToiDa ?? pv.maxBatch) || 0;
          canHigh = 'noHigh' in pv ? !pv.noHigh : !!pv.canHigh;
          if (typeof (pv.chan ?? pv.block) === 'string') block = pv.chan ?? pv.block;
        }
      } catch {}
    }

    if (fires.length) {
      recipes.push({
        id: dpId,
        prof: dp.nghe,
        profName: profMeta.name,
        name: outItem?.ten || dp.ten || dpId,
        grade: outItem?.pham_cap || 1,
        maxBatch,
        canHigh,
        block,
        fires,
      });
    }
  }

  // Sắp xếp món có sẵn nguyên liệu lên đầu, rồi theo phẩm cấp cao xuống thấp
  recipes.sort((a, b) => (b.maxBatch > 0 ? 1 : 0) - (a.maxBatch > 0 ? 1 : 0) || b.grade - a.grade);
  return { available: true, venue, venueMode, venueSource, canUseSectRooms, profs, recipes };
}

/**
 * Kiểm tra trạng thái Dị hỏa và sẵn sàng Hóa hình Nguyên Anh của các linh thú.
 */
export function calcFireAndFamiliarView(tt) {
  const ctx = makeCtx(tt);
  if (!ctx?.run?.nhanVat) return { available: false, fire: null, familiars: [] };
  const nv = ctx.run.nhanVat;
  const fireMod = tt.core?.['progress/fire'];
  const transMod = tt.core?.['familiar/transform'];

  let fire = null;
  let fireId = nv.trangBi?.di_hoa || null;
  let equipped = !!fireId;
  if (!fireId && nv.tuiDo && typeof nv.tuiDo === 'object') {
    for (const [id, cnt] of Object.entries(nv.tuiDo)) {
      if (Number(cnt) > 0 && tt.content?.items?.get?.(id)?.loai === 'di_hoa') {
        fireId = id;
        break;
      }
    }
  }
  if (fireId) {
    const it = tt.content?.items?.get?.(fireId);
    const fireElems = Array.isArray(it?.he) && it.he.length ? it.he : ['hoa'];
    let refineInfo = null;
    try {
      if (fireMod?.fireRefinePrep && !nv.fire?.refined) {
        refineInfo = fireMod.fireRefinePrep(ctx, fireId, {});
      }
    } catch {}
    let placeMatch = false;
    try {
      if (typeof fireMod?.placeMatchesFire === 'function') {
        placeMatch = !!fireMod.placeMatchesFire(ctx, fireElems);
      }
    } catch {}
    fire = {
      name: it?.ten || fireId,
      equipped,
      refined: !!nv.fire?.refined,
      toxin: Math.round(nv.fireToxin || 0),
      placeMatch,
      refineChancePct: typeof refineInfo?.chance === 'number' ? roundPct(refineInfo.chance) : null,
    };
  }

  const familiars = [];
  for (const f of Array.isArray(nv.familiars) ? nv.familiars : []) {
    if (!f || typeof f !== 'object') continue;
    const name = f.name || tt.content?.enemies?.get?.(f.template)?.ten || f.template || 'Linh thú';
    let needsTransform = false;
    let transformBlock = '';
    try {
      needsTransform = !!transMod?.needsTransform?.(f);
      if (needsTransform) {
        const blk = transMod?.transformBlock?.(ctx, f);
        if (typeof blk === 'string') transformBlock = blk;
      }
    } catch {}
    familiars.push({
      name,
      kind: f.kind,
      realm: f.realm || 0,
      stage: f.stage || 0,
      swarm: typeof f.swarm === 'number' ? Math.round(f.swarm) : null,
      needsTransform,
      transformBlock,
    });
  }

  return { available: true, fire, familiars };
}
