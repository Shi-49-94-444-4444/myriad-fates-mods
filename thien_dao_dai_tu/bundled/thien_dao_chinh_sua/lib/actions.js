// Đăng ký các hook luật chơi, patch túi đồ 5 nguồn & toàn bộ giao dịch (mod.addAction) an toàn cho save
import {
  MOD_ID,
  runtime,
  captureBaseBalance,
  applyLiveBalance,
  computeBagParts,
} from './settings.js';
import {
  isSafeShopStackItem,
  isSafeDropScaleItem,
  computeStackedPool,
  scaleEffectList,
  scaleShopFundsBase,
} from './economy_hooks.js';

export function installBoot(tt, mod) {
  captureBaseBalance(tt);
  applyLiveBalance(tt, runtime.cfg);

  // =========================================================================
  // 1. HOOKS STABLE LAYER (ĐỘNG 100%, ĐỔI LÀ ĂN NGAY)
  // =========================================================================

  // Cước lực & Dịch chuyển 0 năm
  mod.modify('travelDistance', ({ value }) => {
    if (runtime.cfg.zeroYearTravel) return 0;
    const m = Math.max(1, Number(runtime.cfg.travelMult) || 1);
    return value / m;
  });

  // Cơ duyên phẩm chất đồ hiếm
  mod.modify('dropChance', ({ value }) => {
    const m = Math.max(1, Number(runtime.cfg.lootQualMult) || 1);
    return Math.min(1, value * m);
  });

  // Đột phá 100%
  mod.modify('breakthroughChance', ({ value }) => (runtime.cfg.breakthrough100 ? 1 : value));

  // Chế tạo 100% Thượng phẩm
  mod.modify('craftDistribution', ({ value }) =>
    runtime.cfg.craftTop100 ? { hong_nang: 0, hong: 0, ha: 0, trung: 0, thuong: 1, cuc: 0 } : value,
  );

  // Bất tử & Nhân sát thương
  mod.modify('damage', ({ attacker, target, value }) => {
    if (runtime.cfg.godMode && target?.ma === 'ta') return 0;
    if (attacker?.ma === 'ta' && (runtime.cfg.dmgMult || 1) > 1) {
      return value * runtime.cfg.dmgMult;
    }
    return value;
  });

  // Mở toàn bộ sương mù bản đồ
  mod.modify('fogRadius', ({ value }) => (runtime.cfg.fullFog ? 99999 : value));

  // =========================================================================
  // 2. PATCH NHẸ CHO SỨC CHỨA TÚI 3 NGUỒN (TÚI GỐC · NHẪN TRỮ VẬT · PHƯƠNG TIỆN) & KHÔNG KHÁNG DƯỢC
  // =========================================================================
  try {
    const bagApi = tt.core?.['character/bag'];
    const bagPath = bagApi ? 'core/character/bag' : 'core/character/tui_do';
    mod.patch(bagPath, bagApi ? 'bagCapacity' : 'sucChua', (goc) => (nv, content) => {
      const cfg = runtime.cfg;
      if ((cfg.bagBaseMult || 1) === 1 && (cfg.bagRingMult || 1) === 1 && (cfg.bagVehicleMult || 1) === 1) {
        return goc(nv, content);
      }
      return computeBagParts(nv, content, cfg).total;
    }, bagApi ? { expect: '10c3428c' } : undefined);

    mod.patch(bagPath, bagApi ? 'bagZones' : 'vungTui', (goc) => (nv, content) => {
      const cfg = runtime.cfg;
      if ((cfg.bagBaseMult || 1) === 1 && (cfg.bagRingMult || 1) === 1 && (cfg.bagVehicleMult || 1) === 1) {
        return goc(nv, content);
      }
      const p = computeBagParts(nv, content, cfg);
      const list = [{ nguon: 'goc', tu: 0, so: p.baseSlots }];
      const push = (nguon, so) => {
        if (so > 0) list.push({ nguon, tu: list[list.length - 1].tu + list[list.length - 1].so, so });
      };
      push('luan_hoi', p.rebirthSlots);
      if (nv?.trangBi?.tru_vat && p.ringSlots > 0) push(nv.trangBi.tru_vat, p.ringSlots);
      if (nv?.trangBi?.phuong_tien && p.vehSlots > 0) push(nv.trangBi.phuong_tien, p.vehSlots);
      return list;
    }, bagApi ? { expect: 'd1853b1e' } : undefined);
  } catch (e) {
    mod.log('Không patch được sucChua/vungTui:', e?.message);
  }

  // Không kháng dược & không bị giới hạn số đan/cảnh giới khi bật công tắc
  try {
    mod.patch('core/character/character', 'pillResistanceFactor', (goc) => (...args) =>
      runtime.cfg.noDrugResist ? 1 : goc(...args),
    { expect: 'a5ee3c82' });
  } catch (e) {
    mod.log('Không patch được pillResistanceFactor:', e?.message);
  }
  try {
    mod.patch('core/character/character', 'drugCapped', (goc) => (...args) =>
      runtime.cfg.noDrugResist ? false : goc(...args),
    { expect: '92380fe7' });
    mod.patch('core/character/character', 'drugUseFactor', (goc) => (...args) =>
      runtime.cfg.noDrugResist ? 1 : goc(...args),
    { expect: 'f09e5fcd' });
  } catch {}

  // =========================================================================
  // 2B. HÀNG TIỆM: NHÂN SỐ LƯỢNG BÁN AN TOÀN (x2..x10) & CỘNG DỒN VÔ HẠN QUA CÁC ĐỢT NHẬP
  // =========================================================================
  try {
    const stockMetaCache = new Map();
    const getBaseYear = (run) => run?.modData?.[MOD_ID]?.stackSinceYear ?? run?.namBatDau ?? 1000;
    const getBaseItemId = (id) => {
      const iv = tt.core?.['kernel/item_variant'];
      return iv?.baseItemId ? iv.baseItemId(id) : String(id || '').split('~')[0].split('::')[0];
    };

    let rawBaseStockFn = null;

    mod.patch('core/world/market_rules', 'baseStock', (goc) => {
      rawBaseStockFn = goc;
      return (ctx, itemId, slot, choice) => {
        const orig = goc(ctx, itemId, slot, choice);
        const mult = Math.max(1, Number(runtime.cfg.shopStockMult) || 1);
        const stackOn = !!runtime.cfg.shopStockStack;
        if (mult <= 1 && !stackOn) return orig;

        const rules = tt.core?.['world/market_rules'];
        const item = ctx?.content?.items?.get?.(itemId);
        if (!isSafeShopStackItem(item, choice, rules?.requiresUnique)) return orig;

        const baseId = getBaseItemId(itemId);
        const encId = ctx?.run?.active?.id || choice?.__encId || '';
        const seed = ctx?.run?.seed || 0;
        const meta = { orig, period: choice?.hoi_nam };
        if (stockMetaCache.size > 500) stockMetaCache.clear();
        if (encId) stockMetaCache.set(`${seed}|${slot}|${encId}|${baseId}`, meta);
        stockMetaCache.set(`${seed}|${slot}|${baseId}`, meta);

        let totalBought = 0;
        if (stackOn && slot) {
          const nc = ctx?.run?.noiChon?.[slot];
          const stackMap = nc?.daMuaStack;
          if (encId && stackMap && `${encId}|${baseId}` in stackMap) {
            totalBought = Number(stackMap[`${encId}|${baseId}`]) || 0;
          } else if (stackMap) {
            const suffix = `|${baseId}`;
            for (const [k, v] of Object.entries(stackMap)) {
              if (k.endsWith(suffix)) {
                totalBought = Number(v) || 0;
                break;
              }
            }
          }
        }

        const pool = computeStackedPool({
          origStock: orig,
          mult,
          stackEnabled: stackOn,
          refillPerYearFn: rules?.refillPerYear,
          period: choice?.hoi_nam,
          currentYear: ctx?.run?.nam ?? 1000,
          baseYear: getBaseYear(ctx?.run),
          totalBought,
        });
        return pool.effectiveBase;
      };
    }, { expect: '5e649bff' });

    mod.patch('core/world/market_rules', 'boughtAt', (goc) => (ctx, slot, key, ton) => {
      if (!runtime.cfg.shopStockStack) return goc(ctx, slot, key, ton);
      const parts = String(key || '').split('|');
      // Bỏ qua khóa đồ giả (`enc|item|gia`)
      if (parts.length >= 3 && parts[2] === 'gia') return goc(ctx, slot, key, ton);
      const baseId = parts[1] || '';
      const item = ctx?.content?.items?.get?.(baseId);
      if (!isSafeShopStackItem(item)) return goc(ctx, slot, key, ton);

      const rules = tt.core?.['world/market_rules'];
      const seed = ctx?.run?.seed || 0;
      const encId = parts[0] || '';
      const cached =
        (encId && stockMetaCache.get(`${seed}|${slot}|${encId}|${baseId}`)) ||
        stockMetaCache.get(`${seed}|${slot}|${baseId}`);
      const orig = cached?.orig ?? (rawBaseStockFn ? rawBaseStockFn(ctx, baseId, slot) : ton);
      const nc = ctx?.run?.noiChon?.[slot];
      const totalBought = Number(nc?.daMuaStack?.[key]) || 0;

      const pool = computeStackedPool({
        origStock: orig,
        mult: Math.max(1, Number(runtime.cfg.shopStockMult) || 1),
        stackEnabled: true,
        refillPerYearFn: rules?.refillPerYear,
        period: cached?.period,
        currentYear: ctx?.run?.nam ?? 1000,
        baseYear: getBaseYear(ctx?.run),
        totalBought,
      });
      return pool.effectiveBought ?? 0;
    }, { expect: '59b4b8ba' });

    mod.patch('core/encounter/shop/market', 'recordPurchase', (goc) => (ctx, slot, encId, itemId, qty, ton, period) => {
      const res = goc(ctx, slot, encId, itemId, qty, ton, period);
      try {
        const item = ctx?.content?.items?.get?.(itemId);
        if (slot && isSafeShopStackItem(item)) {
          const rules = tt.core?.['world/market_rules'];
          const key = rules?.stockKey ? rules.stockKey(encId, itemId) : `${encId}|${getBaseItemId(itemId)}`;
          const nc = (ctx.run.noiChon[slot] ??= {});
          const stackMap = (nc.daMuaStack ??= {});
          stackMap[key] = (Number(stackMap[key]) || 0) + (Number(qty) || 0);
        }
      } catch {}
      return res;
    }, { expect: 'e46c3641' });
  } catch (e) {
    mod.log('Không patch được tồn kho tiệm:', e?.message);
  }

  // Nhân vốn thu mua của mọi cửa hàng (trấn/thành/phường thị/kinh đô) theo cấu hình shopFundsMult
  try {
    mod.patch('core/encounter/shop/funds', 'shopFundsBase', (goc) => (ctx, slot, enc) => {
      const orig = goc(ctx, slot, enc);
      return scaleShopFundsBase(orig, runtime.cfg.shopFundsMult || 1);
    }, { expect: 'bcd40cd4' });
  } catch (e) {
    mod.log('Không patch được vốn tiệm:', e?.message);
  }

  // =========================================================================
  // 2C. NHÂN SỐ LƯỢNG ĐỒ RƠI THỐNG NHẤT MỌI NGUỒN (QUÁI · TU SĨ · KHÁM PHÁ · BÍ CẢNH · THU HOẠCH)
  // =========================================================================
  try {
    mod.patch('core/kernel/effects', 'applyEffects', (goc) => (effects, ctx) => {
      const mult = Math.max(1, Number(runtime.cfg.lootQtyMult) || 1);
      const curEnc = ctx?.enc?.id ? ctx?.content?.encounters?.get?.(ctx.enc.id) : null;
      if (mult <= 1 || !ctx || !Array.isArray(effects) || !effects.length || curEnc?.kind === 'cua_hang') {
        return goc(effects, ctx);
      }
      const effMod = tt.core?.['kernel/effects'];
      const { list } = scaleEffectList(effects, ctx, mult, effMod?.itemArg);
      ctx.__tdcsInEffects = (ctx.__tdcsInEffects || 0) + 1;
      try {
        return goc(list, ctx);
      } finally {
        ctx.__tdcsInEffects = Math.max(0, (ctx.__tdcsInEffects || 1) - 1);
      }
    }, { expect: '7815aa4a' });

    // receiveToBag gọi runItemGain trước khi thêm vật vào túi. Patch đúng điểm này
    // để nhân count trực tiếp, không patch receiveToBag và không xung đột Hồng Trần Tiên.
    mod.patch('core/kernel/modHooks', 'runItemGain', (goc) => (ctx, id, count, source) => {
      const pairs = goc(ctx, id, count, source);
      const mult = Math.max(1, Number(runtime.cfg.lootQtyMult) || 1);
      if (
        mult <= 1 ||
        ctx?.__tdcsInEffects ||
        (source !== 'loot' && source !== 'harvest' && source !== 'encounter') ||
        !id ||
        count <= 0 ||
        !isSafeDropScaleItem(ctx?.content?.items?.get?.(id)) ||
        !Array.isArray(pairs)
      ) {
        return pairs;
      }
      return pairs.map(([outId, outCount]) => {
        const qty = Math.max(1, Number(outCount) || 1);
        const nextQty = Math.min(999, Math.max(1, Math.round(qty * mult)));
        return [outId, nextQty];
      });
    }, { expect: '36b8cf6e' });
  } catch (e) {
    mod.log('Không patch được nhân đồ rơi toàn cục:', e?.message);
  }

  // =========================================================================
  // 3. CÁC GIAO DỊCH CHỈNH SỬA TRONG GAME (CHẠY TRONG TRANSACTION CHUẨN)
  // =========================================================================

  // Lưu cấu hình riêng của kiếp này vào save
  mod.addAction('save_run_cfg', (ctx, args, h) => {
    const prev = h.data() || {};
    h.setData({ ...prev, cfg: args?.cfg || null });
    return 'khong_tick';
  });

  // Tab 2: Nhân vật — Tu vi, Đột phá, Bình cảnh, Đạo chướng, Tâm ma, Kháng dược, Thương thế
  mod.addAction('nv_tu_vi', (ctx, args) => {
    const nv = ctx.run.nhanVat;
    const realmsMod = tt.core?.['kernel/realms'];
    const kmMod = tt.core?.['character/meridians'] || tt.core?.['character/kinh_mach'];
    const dpMod = tt.core?.['progress/breakthrough'] || tt.core?.['progress/dot_pha'];
    const getTemplate = kmMod?.templateOf || kmMod?.khuonCua;

    const tuViCan = (cg, tcg) => {
      try {
        if (realmsMod?.tuViCan) return realmsMod.tuViCan(cg, tcg);
      } catch {}
      return 100;
    };

    const op = args?.op;
    if (op === 'fill_tuvi') {
      nv.tuVi = tuViCan(nv.canhGioi, nv.tieuCanhGioi);
    } else if (op === 'clear_bottleneck') {
      nv.binhCanh = 0;
      nv.peakCleared = true;
      delete nv.obstacle;
    } else if (op === 'clear_obstacle') {
      delete nv.obstacle;
    } else if (op === 'grant_enlightenment') {
      nv.pendingEnlightenment = nv.obstacle?.id || 'sat';
    } else if (op === 'set_realm') {
      const dynRealms = typeof window !== 'undefined' && typeof window.__tddtGetDynamicRealms === 'function' ? window.__tddtGetDynamicRealms(tt) : null;
      const coreLen = (tt.core?.['kernel/realms']?.CANH_GIOI || tt.core?.['core/kernel/realms']?.CANH_GIOI || tt.core?.['character/canh_gioi']?.CANH_GIOI)?.length || 6;
      const maxCg = Math.max(5, (dynRealms?.length || coreLen) - 1);
      const cg = Math.max(0, Math.min(maxCg, Math.round(Number(args.canhGioi) || 0)));
      const tcg = cg === 0 ? 0 : Math.max(0, Math.min(3, Math.round(Number(args.tieuCanhGioi) || 0)));
      nv.canhGioi = cg;
      nv.tieuCanhGioi = tcg;
      nv.tuVi = 0;
      nv.binhCanh = 0;
      if (cg >= 2) nv.peakCleared = true;
      delete nv.obstacle;
      // Mở các vùng kinh mạch tương ứng
      if (getTemplate && nv.kinhMach?.trangThai) {
        const kh = getTemplate.call(kmMod, ctx.content, nv);
        for (let i = 0; i < kh.vung.length; i++) {
          if (kh.vung[i] <= cg && nv.kinhMach.trangThai[i] === 'an') {
            nv.kinhMach.trangThai[i] = 'thong';
          }
        }
      }
      // Đặt phẩm chất đột phá nếu chọn (từ Trúc Cơ trở lên)
      if (cg >= 2 && args.pham) {
        if (dpMod?.setBreakthroughGrade) {
          try { dpMod.setBreakthroughGrade(nv, cg, args.pham); } catch {
            nv.phamChat ??= {};
            nv.phamChat[cg] = args.pham;
          }
        } else {
          nv.phamChat ??= {};
          nv.phamChat[cg] = args.pham;
        }
      }
    } else if (op === 'set_grade') {
      const dynRealms = typeof window !== 'undefined' && typeof window.__tddtGetDynamicRealms === 'function' ? window.__tddtGetDynamicRealms(tt) : null;
      const coreLen = (tt.core?.['kernel/realms']?.CANH_GIOI || tt.core?.['core/kernel/realms']?.CANH_GIOI || tt.core?.['character/canh_gioi']?.CANH_GIOI)?.length || 6;
      const maxCg = Math.max(5, (dynRealms?.length || coreLen) - 1);
      const cg = Math.max(2, Math.min(maxCg, Math.round(Number(args.canhGioi) || nv.canhGioi)));
      nv.phamChat ??= {};
      nv.phamChat[cg] = args.pham;
    } else if (op === 'heal') {
      nv.thuongThe = 0;
    } else if (op === 'clear_demon') {
      nv.chiSo.tam_ma = 0;
      nv.karmaDemon = 0;
    } else if (op === 'clear_drugs') {
      nv.danDaUong = {};
      nv.drugResist = {};
      nv.drugIntake = {};
      nv.drugUses = {};
      delete nv.drugRealmUses;
      nv.drugCapUses = {};
      nv.calmUses = {};
      nv.fireToxin = 0;
    } else if (op === 'full_lich_luyen') {
      nv.lichLuyen = Math.max(nv.lichLuyen || 0, 200);
    }
    return 'khong_tick';
  });

  // Tab 2: Chỉ số, Thọ nguyên, Linh thạch, Cống hiến, Điểm Luân Hồi
  mod.addAction('nv_stats', (ctx, args) => {
    const nv = ctx.run.nhanVat;
    const op = args?.op;
    if (op === 'set_stat') {
      const k = args.key;
      if (k && k in nv.chiSo) {
        nv.chiSo[k] = Math.max(0, Math.min(9999, Math.round(Number(args.val) || 0)));
      }
    } else if (op === 'add_all_stats') {
      const delta = Math.round(Number(args.delta) || 0);
      for (const k of ['can_cot', 'than_phap', 'than_thuc', 'ngo_tinh', 'khi_van', 'dao_tam']) {
        nv.chiSo[k] = Math.max(1, (nv.chiSo[k] || 0) + delta);
      }
    } else if (op === 'add_lifespan') {
      nv.thoNguyenThem = (nv.thoNguyenThem || 0) + Math.round(Number(args.years) || 0);
      if (args.clearLost) nv.lifespanLost = 0;
    } else if (op === 'set_age') {
      nv.tuoi = Math.max(6, Math.round(Number(args.age) || nv.tuoi));
    } else if (op === 'set_stones') {
      nv.linhThach = Math.max(0, Math.round(Number(args.val) || 0));
    } else if (op === 'add_stones') {
      nv.linhThach = Math.max(0, (nv.linhThach || 0) + Math.round(Number(args.delta) || 0));
    } else if (op === 'set_merit') {
      const v = Math.max(0, Math.round(Number(args.val) || 0));
      nv.congHien = v;
      if (ctx.run.tongMon) ctx.run.tongMon.congTich = Math.max(ctx.run.tongMon.congTich || 0, v);
    } else if (op === 'add_rebirth') {
      if (ctx.meta) {
        ctx.meta.diemLuanHoi = Math.max(0, (ctx.meta.diemLuanHoi || 0) + Math.round(Number(args.delta) || 0));
      }
    }
    return 'khong_tick';
  });

  // Tab 2: Đổi Linh căn / Thể chất / Chỉnh Kinh mạch
  mod.addAction('nv_root_body', (ctx, args) => {
    const nv = ctx.run.nhanVat;
    const kmMod = tt.core?.['character/meridians'] || tt.core?.['character/kinh_mach'];
    const getTemplate = kmMod?.templateOf || kmMod?.khuonCua;
    const getConstitution = kmMod?.constitutionOf || kmMod?.theChatCua;
    const createMeridians = kmMod?.createMeridians || kmMod?.taoKinhMach;
    const op = args?.op;

    if (op === 'set_linh_can' && args.pham) {
      const pham = args.pham;
      const he = Array.isArray(args.he) ? args.he : [];
      nv.linhCan = { pham, he };
      if (args.recolor && nv.kinhMach && he.length) {
        for (let i = 0; i < nv.kinhMach.mau.length; i++) {
          nv.kinhMach.mau[i] = he[i % he.length];
        }
      }
    } else if (op === 'set_the_chat' && args.id && ctx.content.theChat?.has?.(args.id)) {
      const oldKm = nv.kinhMach;
      nv.theChat = args.id;
      if (args.rebuild && createMeridians && getTemplate) {
        const lcDef = ctx.content.linhCan?.get?.(`linh_can.${nv.linhCan.pham}`);
        const tcDef = getConstitution ? getConstitution.call(kmMod, ctx.content, nv) : ctx.content.theChat.get(args.id);
        if (lcDef && tcDef) {
          // Mảnh trên lưới vẫn nằm sẵn trong nv.tuiDo (soTrongTui = tuiDo - soTrenLuoi), nên bỏ lưới cũ không cần cộng lại vào tuiDo
          const rng = { int: (a, b) => a + Math.floor(Math.random() * (b - a + 1)), next: () => Math.random(), chance: (p) => Math.random() < p, pick: (arr) => arr[Math.floor(Math.random() * arr.length)] };
          const fresh = createMeridians.call(kmMod, tcDef, nv.linhCan, rng, lcDef);
          // Giữ lại danh sách công pháp đã lĩnh ngộ
          fresh.daLinhNgo = [...(oldKm?.daLinhNgo || [])];
          // Mở vùng đến cảnh giới hiện tại
          const kh = getTemplate.call(kmMod, ctx.content, nv);
          for (let i = 0; i < kh.vung.length; i++) {
            if (kh.vung[i] <= nv.canhGioi && fresh.trangThai[i] === 'an') fresh.trangThai[i] = 'thong';
          }
          nv.kinhMach = fresh;
        }
      }
    } else if (op === 'km_open_all' && nv.kinhMach) {
      for (let i = 0; i < nv.kinhMach.trangThai.length; i++) nv.kinhMach.trangThai[i] = 'thong';
    } else if (op === 'km_clear_grey' && nv.kinhMach) {
      const he = nv.linhCan?.he?.length ? nv.linhCan.he : ['kim', 'moc', 'thuy', 'hoa', 'tho'];
      for (let i = 0; i < nv.kinhMach.mau.length; i++) {
        if (nv.kinhMach.mau[i] === 'vo_sac' || !nv.kinhMach.mau[i]) {
          nv.kinhMach.mau[i] = he[i % he.length];
        }
      }
    } else if (op === 'km_unblock' && nv.kinhMach) {
      for (let i = 0; i < nv.kinhMach.trangThai.length; i++) {
        if (nv.kinhMach.trangThai[i] === 'tac' || nv.kinhMach.trangThai[i] === 'ton') {
          nv.kinhMach.trangThai[i] = 'thong';
        }
      }
    } else if (op === 'km_add_acupoint' && nv.kinhMach && getTemplate) {
      const kh = getTemplate.call(kmMod, ctx.content, nv);
      const used = new Set([...(nv.kinhMach.huyetGoc || kh.huyet || []), ...(nv.kinhMach.huyetThem || [])]);
      nv.kinhMach.huyetThem = [...(nv.kinhMach.huyetThem || [])];
      const count = Math.max(1, Math.min(10, Number(args.count) || 1));
      let added = 0;
      for (let i = 0; i < nv.kinhMach.trangThai.length && added < count; i++) {
        if (i === kh.danDien || used.has(i) || nv.kinhMach.trangThai[i] !== 'thong') continue;
        nv.kinhMach.huyetThem.push(i);
        used.add(i);
        added++;
      }
    }
    return 'khong_tick';
  });

  // Tab 3: Lấy vật phẩm (hỗ trợ hạng Hạ / Trung / Thượng của bản 0.3.5)
  mod.addAction('give_item', (ctx, args) => {
    const baseId = args?.id;
    const qty = Math.max(1, Math.min(9999, Math.round(Number(args?.qty) || 1)));
    const quality = args?.quality || ''; // '' | 'low' | 'mid' | 'high'
    const baseDef = ctx.content.items?.get?.(baseId);
    if (!baseDef) return 'khong_tick';

    let finalId = baseId;
    const iq = tt.core?.['kernel/item_quality'];
    if (quality && iq?.isGradeable && iq.isGradeable(baseDef) && iq?.gradedId) {
      try {
        const rng = { int: (a, b) => a + Math.floor(Math.random() * (b - a + 1)), next: () => Math.random() };
        const gid = iq.gradedId(baseDef, quality, rng);
        if (gid && ctx.content.items.get(gid)) finalId = gid;
      } catch {}
    }

    ctx.run.nhanVat.tuiDo[finalId] = (ctx.run.nhanVat.tuiDo[finalId] || 0) + qty;
    return 'khong_tick';
  });

  // Tab 3: Tứ đại nghề & Bí phương & Bản vẽ Khôi lỗi
  mod.addAction('craft_op', (ctx, args) => {
    const nv = ctx.run.nhanVat;
    const op = args?.op;
    const nghe = args?.nghe;
    nv.nghe ??= {};
    nv.donPhuong ??= [];

    if (op === 'set_rank' && nghe) {
      const bac = Math.round(Number(args.bac));
      if (bac < 0) {
        delete nv.nghe[nghe];
      } else {
        nv.nghe[nghe] = {
          ...(nv.nghe[nghe] || { kinhNghiem: 0, insights: [] }),
          bac: Math.max(0, Math.min(3, bac)),
        };
      }
    } else if (op === 'set_exp' && nghe) {
      nv.nghe[nghe] ??= { bac: 0, kinhNghiem: 0, insights: [] };
      nv.nghe[nghe].kinhNghiem = Math.max(0, Math.round(Number(args.exp) || 0));
    } else if (op === 'add_insight' && nghe) {
      nv.nghe[nghe] ??= { bac: 0, kinhNghiem: 0, insights: [] };
      nv.nghe[nghe].insights ??= [];
      nv.nghe[nghe].insightsOwed = (nv.nghe[nghe].insightsOwed || 0) + Math.max(1, Math.round(Number(args.count) || 1));
    } else if (op === 'learn_all_recipes') {
      const set = new Set(nv.donPhuong);
      for (const r of ctx.content.donPhuong?.values?.() || []) {
        if (!nghe || r.nghe === nghe) set.add(r.id);
      }
      nv.donPhuong = [...set];
    } else if (op === 'learn_all_blueprints') {
      const set = new Set(nv.puppetBlueprints || []);
      for (const it of ctx.content.items?.values?.() || []) {
        if (it?.loai === 'puppet_part' && it.id) set.add(it.id);
      }
      nv.puppetBlueprints = [...set];
    }
    return 'khong_tick';
  });

  // Tab 4: Ý cảnh, Bản mệnh, Dị hỏa, Ngự linh
  mod.addAction('intent_op', (ctx, args) => {
    const nv = ctx.run.nhanVat;
    nv.intentPoints ??= {};
    if (args?.op === 'set_pts' && args.key) {
      nv.intentPoints[args.key] = Math.max(0, Math.round(Number(args.val) || 0));
    } else if (args?.op === 'max_all') {
      const keys = ['kim', 'moc', 'thuy', 'hoa', 'tho', 'loi', 'bang', 'phong', 'am', 'kiem', 'the', 'sat', 'tu_bi', 'dao', 'trong', 'am_khi', 'ngu'];
      for (const k of keys) nv.intentPoints[k] = Math.max(nv.intentPoints[k] || 0, 1000);
    }
    return 'khong_tick';
  });

  mod.addAction('natal_op', (ctx, args) => {
    const nv = ctx.run.nhanVat;
    const op = args?.op;
    if (op === 'set_exp' && nv.natal) {
      nv.natal.exp = Math.max(0, Math.round(Number(args.exp) || 0));
    } else if (op === 'set_grade' && nv.natal) {
      nv.natal.grade = Math.max(nv.natal.base || 1, Math.min(8, Math.round(Number(args.grade) || nv.natal.grade)));
    } else if (op === 'mend' && nv.natal) {
      delete nv.natal.damagedUntil;
    } else if (op === 'all_runes_max') {
      const nrMod = tt.core?.['character/natalRunes'];
      const nbMod = tt.core?.['balance/natal'];
      const pool = nrMod?.RUNES || nbMod?.NATAL_RUNE_VALUE || {};
      const keys = Object.keys(pool);
      const lvl = Math.max(0, Math.min(4, Math.round(Number(args.level ?? 2))));
      nv.natalRunes ??= {};
      for (const id of keys) {
        nv.natalRunes[id] = { level: lvl, points: 0 };
      }
    }
    return 'khong_tick';
  });

  mod.addAction('fire_op', (ctx, args) => {
    const nv = ctx.run.nhanVat;
    const op = args?.op;
    if (op === 'grant_fire' && args.id && ctx.content.items?.has?.(args.id)) {
      nv.tuiDo[args.id] = Math.max(1, nv.tuiDo[args.id] || 0);
      nv.trangBi ??= {};
      nv.trangBi.di_hoa = args.id;
      const it = ctx.content.items.get(args.id);
      nv.fire = {
        id: args.id,
        refined: true,
        tier: Math.max(1, Math.min(10, Math.round(Number(args.tier) || 5))),
        exp: 0,
        grade: it?.pham_cap || 4,
      };
    } else if (op === 'upgrade_fire' && nv.fire) {
      nv.fire.refined = true;
      nv.fire.tier = Math.min(10, (nv.fire.tier || 0) + Math.max(1, Number(args.delta) || 1));
    } else if (op === 'clear_toxin') {
      nv.fireToxin = 0;
    }
    return 'khong_tick';
  });

  mod.addAction('familiar_op', (ctx, args) => {
    const nv = ctx.run.nhanVat;
    const op = args?.op;
    if (op === 'toggle_dev_slots') {
      if (args.on) nv.devOpenSlots = true;
      else delete nv.devOpenSlots;
      return 'khong_tick';
    }
    if (op === 'finish_rituals') {
      for (const r of nv.rituals || []) {
        r.doneAt = ctx.run.nam;
      }
      return 'khong_tick';
    }
    const fam = (nv.familiars || []).find((f) => f.id === args?.id);
    if (!fam) return 'khong_tick';

    if (op === 'full_exp') {
      fam.exp = Math.max(fam.exp || 0, 999999);
    } else if (op === 'set_realm') {
      const dynRealms = typeof window !== 'undefined' && typeof window.__tddtGetDynamicRealms === 'function' ? window.__tddtGetDynamicRealms(tt) : null;
      const coreLen = (tt.core?.['kernel/realms']?.CANH_GIOI || tt.core?.['core/kernel/realms']?.CANH_GIOI || tt.core?.['character/canh_gioi']?.CANH_GIOI)?.length || 6;
      const maxCg = Math.max(5, (dynRealms?.length || coreLen) - 1);
      fam.realm = Math.max(0, Math.min(maxCg, Math.round(Number(args.realm) || 0)));
      fam.stage = Math.max(0, Math.min(3, Math.round(Number(args.stage) || 0)));
    } else if (op === 'set_aptitude') {
      fam.aptitude = Math.max(1, Math.min(6, Math.round(Number(args.aptitude) || 6)));
    } else if (op === 'max_bond') {
      fam.bond = 100;
    } else if (op === 'toggle_transform') {
      fam.transformed = !fam.transformed;
    } else if (op === 'heal') {
      fam.injury = 0;
      if (fam.kind === 'trung') fam.swarm = 100;
    }
    return 'khong_tick';
  });

  // Tab 5: Tông môn, Nhân mạch (NPC), Thế giới & Bí cảnh
  mod.addAction('sect_op', (ctx, args) => {
    const run = ctx.run;
    const op = args?.op;
    if (op === 'set_rank' && run.tongMon) {
      run.tongMon.capBac = Math.max(0, Math.min(4, Math.round(Number(args.rank) || 0)));
    } else if (op === 'leave_sect') {
      delete run.flags.mon_phai;
      delete run.tongMon;
    } else if (op === 'join_sect' && args.slot) {
      run.flags.mon_phai = args.slot;
      run.tongMon = {
        slot: args.slot,
        capBac: Math.max(0, Math.min(4, Math.round(Number(args.rank) || 1))),
        congTich: run.nhanVat.congHien || 0,
        namVao: run.nam,
        namVe: run.nam,
        namBongLoc: run.nam,
      };
    } else if (op === 'clear_wanted') {
      delete run.countryWanted;
      delete run.guestBanned;
      delete run.stains;
    } else if (op === 'boost_fame') {
      const dvMod = tt.core?.['character/danh_vong'];
      const delta = Math.round(Number(args.val) ?? 60);
      const keys = new Set(Object.keys(run.danhVong || {}));
      if (dvMod?.thanhCuaNuoc) {
        try {
          const curThanh = dvMod.thanhCuaNuoc(ctx);
          if (curThanh) keys.add(curThanh);
        } catch {}
      }
      if (run.tongMon?.slot) {
        const tmInfo = tt.game?.env?.world?.info?.(run.tongMon.slot);
        if (tmInfo?.diaDanh?.id) keys.add(tmInfo.diaDanh.id);
      }
      if (dvMod?.congDanhVong) {
        for (const k of keys) {
          try { dvMod.congDanhVong(ctx, k, delta); } catch {}
        }
      }
    }
    return 'khong_tick';
  });

  mod.addAction('npc_op', (ctx, args) => {
    const npc = ctx.run.npc?.[args?.id];
    if (!npc) return 'khong_tick';
    const op = args?.op;
    if (op === 'set_affinity') {
      npc.haoCam = Math.max(-100, Math.min(100, Math.round(Number(args.val) || 0)));
    } else if (op === 'set_role') {
      npc.danhPhan = args.role;
      npc.namDanhPhan = ctx.run.nam;
    } else if (op === 'set_realm') {
      const dynRealms = typeof window !== 'undefined' && typeof window.__tddtGetDynamicRealms === 'function' ? window.__tddtGetDynamicRealms(tt) : null;
      const coreLen = (tt.core?.['kernel/realms']?.CANH_GIOI || tt.core?.['core/kernel/realms']?.CANH_GIOI || tt.core?.['character/canh_gioi']?.CANH_GIOI)?.length || 6;
      const maxCg = Math.max(5, (dynRealms?.length || coreLen) - 1);
      npc.canhGioi = Math.max(0, Math.min(maxCg, Math.round(Number(args.realm) || 0)));
      npc.tieuCanhGioi = Math.max(0, Math.min(3, Math.round(Number(args.stage) || 0)));
    } else if (op === 'add_lifespan') {
      npc.extraLifespan = (npc.extraLifespan || 0) + Math.round(Number(args.years) || 100);
    } else if (op === 'heal_revive') {
      npc.song = true;
      delete npc.namMat;
      delete npc.injuredUntil;
      delete npc.biGiet;
      delete npc.deathCause;
      npc.extraLifespan = (npc.extraLifespan || 0) + 100;
    } else if (op === 'clear_grudge') {
      if (npc.haoCam < 0) npc.haoCam = 10;
      if (['ke_thu', 'tu_thu', 'hiem_khich', 'doi_thu'].includes(npc.danhPhan)) {
        npc.danhPhan = 'quen_biet';
      }
      if (Array.isArray(ctx.run.grudges)) {
        ctx.run.grudges = ctx.run.grudges.filter((g) => g.npc !== args.id);
      }
    }
    return 'khong_tick';
  });

  mod.addAction('world_op', (ctx, args) => {
    const run = ctx.run;
    const op = args?.op;
    if (op === 'teleport' && args.slot) {
      run.viTri = args.slot;
      if (!run.daKhamPha.includes(args.slot)) run.daKhamPha.push(args.slot);
    } else if (op === 'reveal_map') {
      const world = tt.game?.env?.world;
      const all = Array.isArray(world?.slots)
        ? world.slots.map((s) => (typeof s === 'string' ? s : s?.id)).filter(Boolean)
        : [];
      run.daKhamPha = [...new Set([...(run.daKhamPha || []), ...all])];
      run.vungDaMo = [[0, 0, 99999]];
    } else if (op === 'reset_realms_cd') {
      // Xóa kỳ đã vào & hẹn mở lại của bí cảnh / nơi chốn (đúng theo NoiChonState)
      for (const nc of Object.values(run.noiChon || {})) {
        if (nc && typeof nc === 'object') {
          delete nc.enteredCycle;
          delete nc.moLai;
          delete nc.namLamMoi;
        }
      }
      if (run.history) {
        for (const h of Object.values(run.history)) {
          if (h && typeof h === 'object') h.namCuoi = -999;
        }
      }
    } else if (op === 'toggle_gate_fees') {
      run.noGateFees = !!args.on;
    } else if (op === 'set_pity' && args.group) {
      const v = Math.max(0, Math.round(Number(args.val) || 0));
      if (args.group === 'saint_egg' && ctx.meta) {
        ctx.meta.pity ??= {};
        ctx.meta.pity.saint_egg = v;
      } else {
        run.pity ??= {};
        run.pity[args.group] = v;
      }
    }
    return 'khong_tick';
  });
}

