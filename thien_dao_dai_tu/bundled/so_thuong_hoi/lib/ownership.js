// Mô-đun gọn nhẹ kiểm tra đồ phụ trợ "Yếu hơn" món đang đeo (dụng cụ nghề, phương tiện đi lại, túi trữ vật)
// Đã gỡ toàn bộ nhãn trùng với game 0.3.7c ("Đã học", "Đã có", "Đã sở hữu", "Đang đeo", "Đã lắp").

const SUPPORT_EQUIP_SLOTS = new Set(['tru_vat', 'phuong_tien', 'dung_cu']);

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

/**
 * Chỉ xét nhóm đồ phụ trợ: Dụng cụ nghề (luyện đan / chế phù / luyện bảo / trận pháp), Phương tiện đi lại, Túi trữ vật.
 */
export function isUniqueOrLearnableItem(item) {
  if (!item) return false;
  return SUPPORT_EQUIP_SLOTS.has(item.loai) || Boolean(item.dung_cu || item.di_lai || item.tru_vat);
}

function supportSlotOf(item) {
  if (!item) return '';
  if (item.tru_vat || item.loai === 'tru_vat') return 'tru_vat';
  if (item.di_lai || item.loai === 'phuong_tien') return 'di_lai';
  if (item.dung_cu) return `dung_cu:${item.dung_cu}`;
  return '';
}

function supportSlotPower(item) {
  if (!item) return 0;
  const grade = Number(item.pham_cap) || 1;
  const gradeW = grade === 8 ? 10 : grade;
  if (item.tru_vat || item.loai === 'tru_vat') {
    return (Number(item.tru_vat) || 0) * 100 + gradeW * 50 + (Number(item.gia) || 0) * 0.01;
  }
  if (item.di_lai || item.loai === 'phuong_tien') {
    return (
      (Number(item.di_lai) || 0) * 1000 +
      (item.bay ? 600 : 0) +
      (item.vuot_bien ? 250 : 0) +
      (Number(item.tui) || 0) * 80 +
      gradeW * 40
    );
  }
  if (item.dung_cu) {
    const bonus = Number(item.giam_hong || item.luyen || item.diem || 0);
    return gradeW * 1000 + bonus * 400 + (Number(item.gia) || 0) * 0.01;
  }
  return 0;
}

/**
 * Dựng chỉ mục cực nhẹ O(1) chỉ đọc trang bị phụ trợ đang đeo trên nhân vật (không quét 6 kho gây tốn CPU).
 */
export function buildOwnershipIndex(tt, run) {
  const nv = run?.nhanVat;
  const content = tt?.content;
  const equippedBySlot = new Map();
  const equippedSet = new Set();

  if (nv?.trangBi && typeof nv.trangBi === 'object') {
    for (const [slotKey, eqId] of Object.entries(nv.trangBi)) {
      if (!eqId) continue;
      const baseId = getBaseItemId(tt, eqId);
      const it = content?.items?.get?.(eqId) || content?.items?.get?.(baseId);
      if (!it || !isUniqueOrLearnableItem(it)) continue;
      const slot = supportSlotOf(it) || slotKey;
      if (!slot) continue;
      equippedSet.add(baseId);
      equippedBySlot.set(slot, { itemId: eqId, baseId, item: it, power: supportSlotPower(it) });
    }
  }

  return { nv: nv || null, equippedSet, equippedBySlot };
}

/**
 * Đánh giá O(1) cho đồ phụ trợ (nghề, phương tiện đi lại, trữ vật):
 * CHỈ gắn nhãn "Yếu hơn" khi món đó yếu hơn món cùng ô đang đeo.
 * Không gắn nhãn "Đã học / Đã có / Đã sở hữu / Đang đeo" vì game 0.3.7c đã tự hiển thị sẵn.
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

  const slot = supportSlotOf(item);
  const equipped = slot ? ownerIdx.equippedBySlot.get(slot) : null;
  if (!equipped || equipped.baseId === baseId) {
    return {
      badge: null,
      isUniqueOrLearnable: true,
      isAlreadyOwnedOrLearned: ownerIdx.equippedSet.has(baseId),
      isUnownedCandidate: false,
      isSurplusToSell: false,
    };
  }

  const myPower = supportSlotPower(item);
  const isWeaker = equipped.power > myPower * 1.001;
  if (!isWeaker) return empty;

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
