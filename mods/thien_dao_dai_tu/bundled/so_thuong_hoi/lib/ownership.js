// Mô-đun sâu kiểm tra sở hữu, đã học, đang đeo/lắp & đồ thừa trên đủ 6 kho (100% O(1), TUYỆT ĐỐI không dán nhãn lên đồ stack/nguyên liệu)
// Quét: Túi đồ + Lưới kinh mạch + Trang bị đang đeo + Chỗ cất + Tủ Tông Môn + Kho Động Phủ + Kho Trang Viên

const UNIQUE_EQUIP_SLOTS = new Set(['tru_vat', 'phuong_tien', 'dung_cu', 'di_hoa']);
const MERIDIAN_KINDS = new Set(['cong_phap', 'phap_khi']);
const STACKABLE_KINDS = new Set([
  'linh_duoc',
  'yeu_tai',
  'dac_san',
  'phu_luc',
  'tran_ban',
  'trung_thu',
  'puppet_part',
  'tran_van',
  'khac',
  'lenh_bai',
]);

function getBaseItemId(tt, itemId) {
  const s = String(itemId || '');
  try {
    const iv = tt?.core?.['kernel/item_variant'];
    if (iv?.baseItemId) {
      const b = iv.baseItemId(s);
      const col = b.indexOf('::');
      return col >= 0 ? b.slice(0, col) : b;
    }
  } catch {}
  const tilde = s.indexOf('~');
  const b = tilde >= 0 ? s.slice(0, tilde) : s;
  const col = b.indexOf('::');
  return col >= 0 ? b.slice(0, col) : b;
}

function isPuppetBlueprintOrRelic(item) {
  if (!item) return false;
  if (item.puppet_relic) return true;
  const id = String(item.id || '');
  return id.includes('do_pho_');
}

function isDinhNhanItem(item) {
  if (!item || !Array.isArray(item.dung)) return false;
  return item.dung.some((d) => d && d.dinh_nhan !== undefined);
}

/**
 * Cổng lọc nghiêm ngặt: chỉ trả về true cho đồ học tập, bản vẽ, trang bị ô đơn, công pháp/pháp khí và Định Nhan Đan.
 * Mọi nguyên liệu, linh dược, yêu tài, đan dược thường, phù lục, trứng thú, đặc sản stack -> LUÔN false!
 */
export function isUniqueOrLearnableItem(item) {
  if (!item) return false;
  if (item.loai === 'don_phuong' || Boolean(item.day)) return true;
  if (isPuppetBlueprintOrRelic(item)) return true;
  if (UNIQUE_EQUIP_SLOTS.has(item.loai)) return true;
  if (MERIDIAN_KINDS.has(item.loai)) return true;
  if (isDinhNhanItem(item)) return true;
  if (STACKABLE_KINDS.has(item.loai)) return false;
  return false;
}

function equipSlotOf(item) {
  if (!item) return '';
  if (item.tru_vat || item.loai === 'tru_vat') return 'tru_vat';
  if (item.di_hoa || item.loai === 'di_hoa') return 'di_hoa';
  if (item.di_lai || item.loai === 'phuong_tien') return 'di_lai';
  if (item.dung_cu) return item.dung_cu;
  return '';
}

function equipSlotPower(item) {
  if (!item) return 0;
  const grade = Number(item.pham_cap) || 1;
  const gradeW = grade === 8 ? 10 : grade;
  if (item.tru_vat || item.loai === 'tru_vat') {
    return (Number(item.tru_vat) || 0) * 100 + gradeW * 50 + (Number(item.gia) || 0) * 0.01;
  }
  if (item.di_lai || item.loai === 'phuong_tien') {
    return (Number(item.di_lai) || 0) * 1000 + (item.bay ? 600 : 0) + (item.vuot_bien ? 250 : 0) + (Number(item.tui) || 0) * 80 + gradeW * 40;
  }
  if (item.di_hoa || item.loai === 'di_hoa') {
    return gradeW * 1000 + (Number(item.di_hoa) || 0) * 200 + (Number(item.gia) || 0) * 0.01;
  }
  if (item.dung_cu) {
    return gradeW * 1000 + Number(item.giam_hong || item.luyen || item.diem || 0) * 400 + (Number(item.gia) || 0) * 0.01;
  }
  return gradeW * 100 + (Number(item.gia) || 0);
}

function addMapCounts(targetMap, rawObj, tt, trackBag = null) {
  if (!rawObj || typeof rawObj !== 'object') return;
  for (const [id, rawQty] of Object.entries(rawObj)) {
    const qty = Number(rawQty) || 0;
    if (qty <= 0) continue;
    const baseId = getBaseItemId(tt, id);
    targetMap.set(baseId, (targetMap.get(baseId) || 0) + qty);
    if (trackBag) trackBag.set(baseId, (trackBag.get(baseId) || 0) + qty);
  }
}

/**
 * Dựng chỉ mục sở hữu 1 lần duy nhất mỗi lượt vẽ Tiệm (< 0.2ms), quét đủ 6 kho:
 * Túi đồ + Lưới kinh mạch + Trang bị đang đeo + Chỗ cất + Tủ Tông Môn + Kho Động Phủ + Kho Trang Viên.
 */
export function buildOwnershipIndex(tt, run) {
  const nv = run?.nhanVat;
  const content = tt?.content;
  const bagCounts = new Map();
  const totalCounts = new Map();
  const storageSet = new Set();
  const equippedSet = new Set();
  const equippedBySlot = new Map();
  const meridianSet = new Set();
  const learnedRecipes = new Set(Array.isArray(nv?.donPhuong) ? nv.donPhuong : []);
  const puppetBlueprints = new Set(Array.isArray(nv?.puppetBlueprints) ? nv.puppetBlueprints : []);

  if (!nv) {
    return {
      nv: null,
      bagCounts,
      totalCounts,
      storageSet,
      equippedSet,
      equippedBySlot,
      meridianSet,
      learnedRecipes,
      puppetBlueprints,
      dinhNhanActive: false,
    };
  }

  // 1. Túi đồ & chỗ cất
  addMapCounts(totalCounts, nv.tuiDo, tt, bagCounts);
  const beforeRemote = new Map(totalCounts);
  addMapCounts(totalCounts, nv.choCat, tt);

  // 2. Tủ đồ Tông Môn
  addMapCounts(totalCounts, run.tongMon?.storage, tt);

  // 3. Kho Động Phủ & Trang Viên ở tất cả địa điểm thuộc người chơi
  if (run.noiChon && typeof run.noiChon === 'object') {
    for (const st of Object.values(run.noiChon)) {
      if (!st || typeof st !== 'object') continue;
      if (st.chuNhan === 'nguoi_choi' && st.dongPhu?.kho) {
        addMapCounts(totalCounts, st.dongPhu.kho, tt);
      }
      if (st.sonTrang?.kho) {
        addMapCounts(totalCounts, st.sonTrang.kho, tt);
      }
    }
  }
  if (run.estates && typeof run.estates === 'object') {
    for (const est of Object.values(run.estates)) {
      if (est?.kho) addMapCounts(totalCounts, est.kho, tt);
      if (est?.storage) addMapCounts(totalCounts, est.storage, tt);
    }
  }
  for (const [bid, cnt] of totalCounts.entries()) {
    if (cnt > (beforeRemote.get(bid) || 0)) storageSet.add(bid);
  }

  // 4. Lưới kinh mạch đang lắp
  for (const m of nv.kinhMach?.manh || []) {
    if (!m?.item) continue;
    const baseId = getBaseItemId(tt, m.item);
    meridianSet.add(baseId);
    if (!totalCounts.has(baseId)) totalCounts.set(baseId, 1);
  }

  // 5. Trang bị ô đơn đang đeo
  if (nv.trangBi && typeof nv.trangBi === 'object') {
    for (const [slotKey, eqId] of Object.entries(nv.trangBi)) {
      if (!eqId) continue;
      const baseId = getBaseItemId(tt, eqId);
      const it = content?.items?.get?.(eqId) || content?.items?.get?.(baseId);
      if (!it) continue;
      equippedSet.add(baseId);
      if (!totalCounts.has(baseId)) totalCounts.set(baseId, 1);
      const slot = equipSlotOf(it) || slotKey;
      equippedBySlot.set(slot, { itemId: eqId, baseId, item: it, power: equipSlotPower(it) });
    }
  }

  const curAge = Number(run.nam || 0) - Number(nv.namSinh || 0);
  const dinhNhanActive = nv.dinhNhan !== undefined && Number(nv.dinhNhan) <= curAge;

  return {
    nv,
    bagCounts,
    totalCounts,
    storageSet,
    equippedSet,
    equippedBySlot,
    meridianSet,
    learnedRecipes,
    puppetBlueprints,
    dinhNhanActive,
  };
}

/**
 * Đánh giá O(1) trạng thái tránh trùng / đã học / đồ thừa cho 1 ô vật phẩm trong Tiệm (tab Mua & tab Bán).
 * Tuyệt đối KHÔNG dán nhãn cho nguyên liệu / dược thảo / yêu tài / đan dược thường / phù lục stack!
 */
export function evaluateShopOwnership(tt, itemId, ownerIdx, { mode = 'buy', isLocked = false } = {}) {
  const empty = {
    badge: null,
    isUniqueOrLearnable: false,
    isAlreadyOwnedOrLearned: false,
    isUnownedCandidate: false,
    isSurplusToSell: false,
  };
  if (!itemId || !ownerIdx?.nv || !tt?.content?.items) return empty;

  const baseId = getBaseItemId(tt, itemId);
  const item = tt.content.items.get(itemId) || tt.content.items.get(baseId);
  if (!item || !isUniqueOrLearnableItem(item)) return empty;

  const totalQty = ownerIdx.totalCounts.get(baseId) || 0;
  const inStorage = ownerIdx.storageSet.has(baseId);

  // 1. Đơn phương 4 nghề (luyện đan, chế phù, luyện bảo, trận pháp)
  if (item.loai === 'don_phuong' || Boolean(item.day)) {
    if (item.day && ownerIdx.learnedRecipes.has(item.day)) {
      return {
        badge: { code: 'learned', label: 'Đã học', tone: 'learned', dim: mode === 'buy', reason: 'Đã thuộc bí phương này' },
        isUniqueOrLearnable: true,
        isAlreadyOwnedOrLearned: true,
        isUnownedCandidate: false,
        isSurplusToSell: mode === 'sell' && !isLocked,
      };
    }
    if (totalQty > 0) {
      return {
        badge: { code: 'owned', label: 'Đã có', tone: 'owned', dim: mode === 'buy', reason: inStorage ? 'Đã có sẵn trong kho/túi' : 'Đã có sẵn trong túi' },
        isUniqueOrLearnable: true,
        isAlreadyOwnedOrLearned: true,
        isUnownedCandidate: false,
        isSurplusToSell: mode === 'sell' && !isLocked && totalQty >= 2,
      };
    }
    return {
      badge: null,
      isUniqueOrLearnable: true,
      isAlreadyOwnedOrLearned: false,
      isUnownedCandidate: mode === 'buy',
      isSurplusToSell: false,
    };
  }

  // 2. Đồ phổ khôi lỗi & tàn khôi phục chế bản vẽ
  if (isPuppetBlueprintOrRelic(item)) {
    let allBlueprintsDone = false;
    if (item.puppet_relic) {
      try {
        const partsMod = tt.core?.['familiar/parts'];
        if (partsMod?.unknownBlueprints) {
          const left = partsMod.unknownBlueprints(tt.content, ownerIdx.nv, baseId);
          if (Array.isArray(left) && left.length === 0) allBlueprintsDone = true;
        }
      } catch {}
    }
    if (allBlueprintsDone) {
      return {
        badge: { code: 'learned', label: 'Đủ vẽ', tone: 'learned', dim: mode === 'buy', reason: 'Đã mở đủ bản vẽ của dòng tàn khôi này' },
        isUniqueOrLearnable: true,
        isAlreadyOwnedOrLearned: true,
        isUnownedCandidate: false,
        isSurplusToSell: mode === 'sell' && !isLocked,
      };
    }
    if (totalQty > 0) {
      return {
        badge: { code: 'owned', label: 'Đã có', tone: 'owned', dim: mode === 'buy', reason: inStorage ? 'Đã có sẵn trong kho/túi' : 'Đã có sẵn trong túi' },
        isUniqueOrLearnable: true,
        isAlreadyOwnedOrLearned: true,
        isUnownedCandidate: false,
        isSurplusToSell: mode === 'sell' && !isLocked && totalQty >= 2,
      };
    }
    return {
      badge: null,
      isUniqueOrLearnable: true,
      isAlreadyOwnedOrLearned: false,
      isUnownedCandidate: mode === 'buy',
      isSurplusToSell: false,
    };
  }

  // 3. Định Nhan Đan duy nhất
  if (isDinhNhanItem(item)) {
    if (ownerIdx.dinhNhanActive) {
      return {
        badge: { code: 'learned', label: 'Đã dùng', tone: 'learned', dim: mode === 'buy', reason: 'Dung mạo đã được định nhan' },
        isUniqueOrLearnable: true,
        isAlreadyOwnedOrLearned: true,
        isUnownedCandidate: false,
        isSurplusToSell: mode === 'sell' && !isLocked,
      };
    }
    if (totalQty > 0) {
      return {
        badge: { code: 'owned', label: 'Đã có', tone: 'owned', dim: mode === 'buy', reason: 'Đã có sẵn trong túi/kho' },
        isUniqueOrLearnable: true,
        isAlreadyOwnedOrLearned: true,
        isUnownedCandidate: false,
        isSurplusToSell: mode === 'sell' && !isLocked && totalQty >= 2,
      };
    }
    return {
      badge: null,
      isUniqueOrLearnable: true,
      isAlreadyOwnedOrLearned: false,
      isUnownedCandidate: mode === 'buy',
      isSurplusToSell: false,
    };
  }

  // 4. Trang bị ô đơn (Trữ vật, Phương tiện, Đan lô / Đỉnh lô / Phù bút / Trận bút, Dị hỏa)
  if (UNIQUE_EQUIP_SLOTS.has(item.loai)) {
    const slot = equipSlotOf(item);
    const equipped = slot ? ownerIdx.equippedBySlot.get(slot) : null;
    const myPower = equipSlotPower(item);
    const isWeaker = Boolean(equipped && equipped.baseId !== baseId && equipped.power > myPower * 1.001);

    if (ownerIdx.equippedSet.has(baseId)) {
      return {
        badge: mode === 'buy'
          ? { code: 'equipped', label: 'Đang đeo', tone: 'equipped', dim: true, reason: 'Đang trang bị món này' }
          : null,
        isUniqueOrLearnable: true,
        isAlreadyOwnedOrLearned: true,
        isUnownedCandidate: false,
        isSurplusToSell: mode === 'sell' && !isLocked && totalQty >= 2,
      };
    }
    if (isWeaker) {
      return {
        badge: {
          code: 'weaker',
          label: 'Yếu hơn',
          tone: 'weaker',
          dim: mode === 'buy',
          reason: `Đang đeo ${equipped.item?.ten || 'món cùng ô'} mạnh hơn`,
        },
        isUniqueOrLearnable: true,
        isAlreadyOwnedOrLearned: true,
        isUnownedCandidate: false,
        isSurplusToSell: mode === 'sell' && !isLocked,
      };
    }
    if (totalQty > 0) {
      return {
        badge: mode === 'buy'
          ? { code: 'owned', label: 'Đã có', tone: 'owned', dim: true, reason: inStorage ? 'Đã có sẵn trong kho/túi' : 'Đã có sẵn trong túi' }
          : (totalQty >= 2 ? { code: 'dup', label: `Dư ×${totalQty}`, tone: 'weaker', dim: false, reason: 'Có bản dư trong túi/kho' } : null),
        isUniqueOrLearnable: true,
        isAlreadyOwnedOrLearned: true,
        isUnownedCandidate: false,
        isSurplusToSell: mode === 'sell' && !isLocked && totalQty >= 2,
      };
    }
    return {
      badge: null,
      isUniqueOrLearnable: true,
      isAlreadyOwnedOrLearned: false,
      isUnownedCandidate: mode === 'buy',
      isSurplusToSell: false,
    };
  }

  // 5. Công pháp & Pháp khí (mảnh kinh mạch)
  if (MERIDIAN_KINDS.has(item.loai)) {
    if (ownerIdx.meridianSet.has(baseId)) {
      return {
        badge: mode === 'buy'
          ? { code: 'placed', label: 'Đã lắp', tone: 'equipped', dim: true, reason: 'Đang lắp trên lưới kinh mạch' }
          : (totalQty >= 2 ? { code: 'dup', label: `Dư ×${totalQty - 1}`, tone: 'weaker', dim: false, reason: 'Đang lắp 1 bản, bản thừa trong túi có thể bán' } : null),
        isUniqueOrLearnable: true,
        isAlreadyOwnedOrLearned: true,
        isUnownedCandidate: false,
        isSurplusToSell: mode === 'sell' && !isLocked && totalQty >= 2,
      };
    }
    if (totalQty > 0) {
      return {
        badge: mode === 'buy'
          ? { code: 'owned', label: 'Đã có', tone: 'owned', dim: true, reason: inStorage ? 'Đã có sẵn trong kho/túi' : 'Đã có sẵn trong túi' }
          : (totalQty >= 2 ? { code: 'dup', label: `Dư ×${totalQty}`, tone: 'weaker', dim: false, reason: 'Đang giữ nhiều hơn 1 bản' } : null),
        isUniqueOrLearnable: true,
        isAlreadyOwnedOrLearned: true,
        isUnownedCandidate: false,
        isSurplusToSell: mode === 'sell' && !isLocked && totalQty >= 2,
      };
    }
    return {
      badge: null,
      isUniqueOrLearnable: true,
      isAlreadyOwnedOrLearned: false,
      isUnownedCandidate: mode === 'buy',
      isSurplusToSell: false,
    };
  }

  return empty;
}
