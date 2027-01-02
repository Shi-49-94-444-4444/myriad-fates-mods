// Lớp phủ tương thích TẠM THỜI cho Hồng Trần Tiên 7.11.17 trên Game 0.3.7e.
// - Chỉ kích hoạt khi ĐÚNG cả 3 điều kiện:
//   (1) Công tắc `httCompat037e` đang BẬT trong Quản Lý & Tích Hợp Mod
//   (2) Phiên bản game hiện tại là đúng "0.3.7e"
//   (3) Mod đích là "hong_tran_tien" phiên bản "7.11.17"
// - Tự động ngủ đông (không làm gì) ngay khi Hồng Trần Tiên cập nhật lên bản mới hoặc game lên 0.3.7f+.
// - Đối chiếu thực tế trên 0.3.7e: 101/103 hash patch của Hồng Trần Tiên 7.11.17 GIỮ NGUYÊN 100%;
//   chỉ 2 hàm giữ nguyên chữ ký tham số đổi hash nhẹ:
//     • core/admin/trade_place.branchShopView (ctx, ref): 2ed193e4 -> 8e986227
//     • core/combat/damage.startStatusTurn   (s, unit) : 1e561984 -> e854924e

import { loadQlthPrefs } from './compat_resolver.js';

export const TARGET_GAME_VERSION = '0.3.7e';
export const TARGET_HTT_VERSION = '7.11.17';
export const SPOOF_GAME_VERSION = '0.3.7d';

const HTT_037E_HASH_MAP = Object.freeze({
  'core/admin/trade_place.branchShopView': Object.freeze({ from: '2ed193e4', to: '8e986227' }),
  'core/combat/damage.startStatusTurn': Object.freeze({ from: '1e561984', to: 'e854924e' }),
});

const shimStatus = {
  installed: false,
  state: 'idle', // 'idle' | 'active' | 'order_needed' | 'disabled' | 'not_needed'
  gameVersion: '',
  httVersion: '',
  mappedCount: 0,
  mappedKeys: [],
};

export function getHttCompatShimStatus() {
  const gv = String(globalThis?.tuTien?.gameVersion || shimStatus.gameVersion || '');
  const prefs = loadQlthPrefs();
  if (gv && gv !== TARGET_GAME_VERSION) {
    return { ...shimStatus, gameVersion: gv, state: 'not_needed' };
  }
  if (!prefs.httCompat037e) {
    return { ...shimStatus, gameVersion: gv, state: 'disabled' };
  }
  return { ...shimStatus, gameVersion: gv };
}

function wrapHttEntry(entry) {
  if (!entry || typeof entry !== 'object' || entry.__qlthHttShimWrapped) return entry;
  if (entry.id !== 'hong_tran_tien') return entry;
  shimStatus.httVersion = String(entry.version || '');
  if (shimStatus.httVersion !== TARGET_HTT_VERSION) {
    shimStatus.state = 'not_needed';
    return entry;
  }
  const origBoot = entry.boot;
  if (typeof origBoot !== 'function') return entry;

  entry.__qlthHttShimWrapped = true;
  entry.boot = function qlthShimmedHttBoot(tt, mod) {
    const gv = String(tt?.gameVersion || '');
    shimStatus.gameVersion = gv;
    const prefs = loadQlthPrefs();
    if (gv !== TARGET_GAME_VERSION) {
      shimStatus.state = 'not_needed';
      return origBoot.call(this, tt, mod);
    }
    if (!prefs.httCompat037e) {
      shimStatus.state = 'disabled';
      return origBoot.call(this, tt, mod);
    }

    const ttProxy = new Proxy(tt, {
      get(target, prop) {
        if (prop === 'gameVersion') return SPOOF_GAME_VERSION;
        const val = Reflect.get(target, prop, target);
        return typeof val === 'function' ? val.bind(target) : val;
      },
    });

    const modProxy = new Proxy(mod, {
      get(target, prop) {
        if (prop === 'patch') {
          return function shimmedPatch(modPath, fnName, wrapper, opts) {
            const key = `${modPath}.${fnName}`;
            const rule = HTT_037E_HASH_MAP[key];
            let nextOpts = opts;
            if (rule && opts && typeof opts === 'object' && opts.expect === rule.from) {
              nextOpts = { ...opts, expect: rule.to };
              shimStatus.mappedCount += 1;
              if (!shimStatus.mappedKeys.includes(key)) shimStatus.mappedKeys.push(key);
            }
            return target.patch(modPath, fnName, wrapper, nextOpts);
          };
        }
        const val = Reflect.get(target, prop, target);
        return typeof val === 'function' ? val.bind(target) : val;
      },
    });

    shimStatus.state = 'active';
    try {
      mod?.log?.(`[QLTH Lớp phủ 0.3.7e] Đang chạy lớp phủ tương thích tạm thời cho Hồng Trần Tiên ${TARGET_HTT_VERSION} trên Game ${TARGET_GAME_VERSION}.`);
    } catch {}
    return origBoot.call(this, ttProxy, modProxy);
  };
  return entry;
}

export function installHtt037eCompatShim() {
  if (shimStatus.installed || typeof window === 'undefined') return shimStatus;
  shimStatus.installed = true;

  const gv = String(window.tuTien?.gameVersion || '');
  shimStatus.gameVersion = gv;

  const modsArr = Array.isArray(window.tuTienMods) ? window.tuTienMods : (window.tuTienMods = []);

  // Kiểm tra xem Hồng Trần Tiên đã chạy TRƯỚC Quản Lý & Tích Hợp Mod chưa
  const existingHtt = modsArr.find((e) => e && e.id === 'hong_tran_tien');
  if (existingHtt) {
    shimStatus.httVersion = String(existingHtt.version || '');
    if (shimStatus.httVersion === TARGET_HTT_VERSION && (!gv || gv === TARGET_GAME_VERSION)) {
      shimStatus.state = loadQlthPrefs().httCompat037e ? 'order_needed' : 'disabled';
    } else {
      shimStatus.state = 'not_needed';
    }
    return shimStatus;
  }

  // Bọc window.tuTienMods.push để đón đầu Hồng Trần Tiên 7.11.17 trước khi XZa() gọi boot()
  const origPush = modsArr.push;
  if (typeof origPush === 'function' && !origPush.__qlthHttHooked) {
    const wrappedPush = function qlthWrappedPush(...items) {
      const next = items.map((item) => wrapHttEntry(item));
      return origPush.apply(this, next);
    };
    wrappedPush.__qlthHttHooked = true;
    modsArr.push = wrappedPush;
  }
  return shimStatus;
}
