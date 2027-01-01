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
  const dp = tt.core?.['progress/breakthrough'] || tt.core?.['progress/dot_pha'];
  const realms = tt.core?.['kernel/realms']?.CANH_GIOI || [];
  const nextRealm = (nv.canhGioi || 0) + 1;
  if (nextRealm >= realms.length || !dp) {
    return { available: false, reason: 'Đã đạt cảnh giới cao nhất hiện có.' };
  }

  const nextRealmName = realms[nextRealm]?.ten || `Cảnh giới ${nextRealm}`;
  let blockReason = '';
  const prepare = typeof dp.prepareBreakthrough === 'function'
    ? (options) => dp.prepareBreakthrough(ctx, options)
    : null;
  let basePrep = null;
  try { basePrep = prepare?.({ dan: [], thieuDot: 0, siteRent: false, biQuay: false }) || null; } catch {}
  try {
    const blk = basePrep?.chan || dp.breakthroughBlock?.(ctx) || dp.lyDoChan?.(ctx);
    if (typeof blk === 'string') blockReason = blk;
  } catch {}

  const baseOpt = { dan: [], thieuDot: 0, siteRent: false, biQuay: false };
  let baseSources = [];
  let basePct = basePrep ? roundPct(basePrep.tiLe) : 0;
  let baseGrades = basePrep?.gradeOdds ? normalizeGradeOdds(basePrep.gradeOdds) : null;
  try {
    const sources = basePrep?.nguon || dp.chanceSources?.(ctx, baseOpt) || dp.nguonTiLe?.(ctx, baseOpt) || [];
    baseSources = sources.map((s) => ({
      key: s.ma,
      label: s.ten,
      pct: Math.round((Number(s.gt) || 0) * 100),
    }));
    if (!basePrep) {
      basePct = roundPct(dp.breakthroughChance?.(ctx, baseOpt) ?? dp.tiLeDotPha?.(ctx, baseOpt));
      baseGrades = readGradeOdds(dp, ctx, baseOpt);
    }
  } catch {}

  // Tự chọn tối đa 2 loại đan trợ đột phá tốt nhất đang có sẵn trong túi (không bị chặn)
  const ownedPills = [];
  try {
    if (typeof dp.breakthroughPills === 'function') {
      for (const id of dp.breakthroughPills(ctx, 2) || []) {
        const it = tt.content?.items?.get?.(id);
        if (it) ownedPills.push({ id, name: it.ten || id, bonus: 0 });
      }
    } else {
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
      const prep = prepare?.(pillOpt);
      withPillsPct = roundPct(prep?.tiLe ?? dp.breakthroughChance?.(ctx, pillOpt) ?? dp.tiLeDotPha?.(ctx, pillOpt));
      withPillsGrades = prep?.gradeOdds ? normalizeGradeOdds(prep.gradeOdds) : readGradeOdds(dp, ctx, pillOpt) || baseGrades;
    } catch {}
  }

  // Giả lập thêm mượn linh mạch nếu có lợi
  let withSiteRentPct = withPillsPct;
  try {
    const siteOpt = { ...baseOpt, dan: bestDan, siteRent: true };
    const prep = prepare?.(siteOpt);
    withSiteRentPct = roundPct(prep?.tiLe ?? dp.breakthroughChance?.(ctx, siteOpt) ?? dp.tiLeDotPha?.(ctx, siteOpt));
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

const PROF_UP_HINTS = {
  luyen_dan: 'Vào Đan phòng sơn môn hoặc Công hội luyện đan tại Kinh đô để khảo hạch. Luyện đủ số mẻ hạng Thượng bậc hiện tại sẽ chắc đỗ 100%.',
  che_phu: 'Cày kinh nghiệm bằng phù phẩm ngang cảnh giới rồi tới Công hội / Tông môn thi. Đạt thành tích hạng Thượng để miễn rủi ro rớt thi.',
  luyen_bao: 'Tới Khí phòng sơn môn hoặc Công hội Luyện khí tại Kinh đô khảo hạch Khí sư. Tế luyện / nâng cấp pháp khí và luyện đủ mẻ hạng Thượng giúp chắc đỗ.',
  tran_phap: 'Mua trận đồ và khắc trận bàn ngang bậc để đầy kinh nghiệm, sau đó tới Công hội Trận pháp / Tông môn thi lên Trận sư; đủ mẻ hạng Thượng sẽ chắc đỗ.',
};

/**
 * Tính điều kiện, lệ phí, thành tích chắc đỗ và % đỗ khảo hạch thăng bậc cho đủ 4 nghề (Đan · Phù · Khí · Trận).
 */
export function calcCraftExamView(tt) {
  const ctx = makeCtx(tt);
  if (!ctx?.run?.nhanVat) return { available: false, rows: [] };
  const nv = ctx.run.nhanVat;
  const examMod = tt.core?.['progress/craft_exam'];
  const insightMod = tt.core?.['progress/craft_insight'];
  if (!examMod) return { available: false, rows: [] };

  const rows = [];
  for (const p of CRAFT_PROFS) {
    const st = nv.nghe?.[p.id];
    const rank = typeof st?.bac === 'number' ? st.bac : -1;
    const rankName = rank >= 0 ? (PROF_RANK_NAMES[p.id]?.[rank] || `Bậc ${rank + 1}`) : 'Chưa vào nghề';
    const nextRankName = rank >= 0 ? (PROF_RANK_NAMES[p.id]?.[rank + 1] || 'Tối đa') : (PROF_RANK_NAMES[p.id]?.[0] || 'Nhập môn');
    const isMax = rank >= 4;

    let blockers = [];
    let feeLt = 0;
    let feeCh = 0;
    let feat = null;
    let batches = 1;
    let keepsPace = true;
    const oddsByFire = [];

    if (rank >= 0 && !isMax) {
      try { blockers = examMod.examBlockers?.(ctx, p.id) || []; } catch {}
      try { feeLt = Number(examMod.examFee?.(ctx, p.id, 'linh_thach')) || 0; } catch {}
      try { feeCh = Number(examMod.examFee?.(ctx, p.id, 'cong_hien')) || 0; } catch {}
      try { feat = examMod.examFeat?.(ctx, p.id) || null; } catch {}
      try { batches = Number(examMod.examBatches?.(rank + 1)) || 1; } catch {}
      try {
        if (insightMod?.keepsPace && st) keepsPace = !!insightMod.keepsPace(st, nv.canhGioi || 0);
      } catch {}

      for (let i = 0; i < FIRE_KEYS.length; i++) {
        const fk = FIRE_KEYS[i];
        try {
          const eo = examMod.examOdds?.(ctx, p.id, fk);
          if (eo && typeof eo.pass === 'number') {
            oddsByFire.push({
              fireKey: fk,
              label: p.fires[i] || fk,
              passPct: feat?.done ? 100 : roundPct(eo.pass),
              heavyFailPct: roundPct(eo.odds?.hong_nang),
              batches: Number(eo.batches) || batches,
            });
          }
        } catch {}
      }
    }

    rows.push({
      id: p.id,
      name: p.name,
      rank,
      rankName,
      nextRankName,
      isMax,
      exp: Math.floor(Number(st?.kinhNghiem) || 0),
      insights: Array.isArray(st?.insights) ? st.insights.length : 0,
      keepsPace,
      feeLt,
      feeCh,
      batches,
      feat,
      blockers,
      oddsByFire,
      hint: PROF_UP_HINTS[p.id] || '',
    });
  }

  return { available: true, rows };
}

/**
 * Tính tỉ lệ nâng cấp / tế luyện (Hạ -> Trung -> Thượng, mở ô túi trữ vật) cho đồ hiện có trong túi.
 */
export function calcItemUpgradeView(tt) {
  const ctx = makeCtx(tt);
  if (!ctx?.run?.nhanVat) return { available: false, items: [] };
  const upMod = tt.core?.['progress/item_upgrade'];
  const crafting = tt.core?.['progress/crafting'];
  if (!upMod?.upgradeTargets || !upMod?.previewUpgrade) return { available: false, items: [] };

  let venue = { ten: 'Tự luyện', diem: 0 };
  try {
    const v = crafting?.venueOf?.(ctx);
    if (v && typeof v === 'object') venue = v;
  } catch {}

  let targets = [];
  try { targets = upMod.upgradeTargets(ctx) || []; } catch {}

  const out = [];
  for (const tg of targets.slice(0, 12)) {
    const it = tt.content?.items?.get?.(tg.id);
    if (!it) continue;
    let pvSelf = null;
    let pvSmith = null;
    try { pvSelf = upMod.previewUpgrade(ctx, { item: tg.id, way: 'self', put: {} }, venue); } catch {}
    try { pvSmith = upMod.previewUpgrade(ctx, { item: tg.id, way: 'smith', put: {} }, venue); } catch {}
    const pv = pvSelf || pvSmith;
    if (!pv) continue;

    const chance = typeof pv.chance === 'number' ? roundPct(pv.chance) : (typeof pv.tiLe === 'number' ? roundPct(pv.tiLe) : 100);
    const stepLabel = tg.kind === 'bag'
      ? 'Mở thêm ô trữ vật'
      : (pv.step?.to === 'high' ? 'Lên hạng Thượng' : 'Lên hạng Trung');
    const matNeed = Math.round(Number(pv.need ?? pv.matCost ?? pv.valueNeed ?? 0));
    const smithFee = Math.round(Number(pvSmith?.fee ?? pvSmith?.smithFee ?? pv.smithFee ?? 0));

    out.push({
      id: tg.id,
      name: it.ten || tg.id,
      kind: tg.kind,
      stepLabel,
      chancePct: chance,
      matNeed,
      smithFee,
      selfBlock: typeof pvSelf?.selfBlock === 'string' ? pvSelf.selfBlock : '',
    });
  }
  return { available: true, items: out };
}

/**
 * Tính tỉ lệ ra tư chất cao & thời gian cho các nghi thức Ngự linh (Luyện khôi, Ấp trứng, Luyện thi, Phục chế bản vẽ) sẵn nguyên liệu.
 */
export function calcFamiliarRitualView(tt) {
  const ctx = makeCtx(tt);
  if (!ctx?.run?.nhanVat || !tt.content?.rituals) return { available: false, items: [] };
  const nv = ctx.run.nhanVat;
  const ritMod = tt.core?.['familiar/ritual'];
  if (!ritMod?.ritualMains || !ritMod?.ritualAptitudeOdds) return { available: false, items: [] };

  const out = [];
  const rituals = typeof tt.content.rituals.values === 'function'
    ? [...tt.content.rituals.values()]
    : Object.values(tt.content.rituals);

  for (const r of rituals) {
    if (!r?.id) continue;
    let mainsMap = null;
    try { mainsMap = ritMod.ritualMains(tt.content, r); } catch {}
    if (!mainsMap || typeof mainsMap !== 'object') continue;

    const ownedMains = Object.keys(mainsMap).filter((id) => (Number(nv.tuiDo?.[id]) || 0) > 0);
    if (!ownedMains.length) continue;

    for (const mainId of ownedMains.slice(0, 3)) {
      const mainIt = tt.content.items?.get?.(mainId);
      let topPct = null;
      let years = null;
      let cost = null;
      let outName = '';
      try {
        if (r.output === 'blueprint') {
          outName = ritMod.ritualOutputName?.(tt.content, r, mainId) || 'Bản vẽ khôi lỗi';
        } else {
          outName = ritMod.ritualOutputName?.(tt.content, r, mainId) || mainIt?.ten || mainId;
          const odds = ritMod.ritualAptitudeOdds(tt.content, r, mainId, []);
          if (Array.isArray(odds) && odds.length) {
            const topTail = odds.slice(-2).reduce((s, v) => s + (Number(v) || 0), 0);
            topPct = roundPct(topTail);
          }
        }
        years = ritMod.ritualYears?.(tt.content, r, mainId, []);
        cost = ritMod.ritualCost?.(tt.content, r, mainId);
      } catch {}

      out.push({
        ritualName: r.ten || r.id,
        mainName: mainIt?.ten || mainId,
        outName,
        isBlueprint: r.output === 'blueprint',
        topPct,
        years: typeof years === 'number' ? Math.round(years * 10) / 10 : null,
        cost: typeof cost === 'number' ? Math.round(cost) : null,
      });
    }
  }
  return { available: true, items: out.slice(0, 12) };
}
