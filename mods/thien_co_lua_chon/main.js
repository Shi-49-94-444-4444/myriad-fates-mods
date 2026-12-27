// Thiên Cơ Lựa Chọn — Dùng slot chuẩn encounterHeader & encounterChoice (không khóa Tỉ thí, hỗ trợ rê chuột xem chi tiết vật phẩm / chỉ số)
import { MOD_ID, loadCfg, saveCfg, analyzeChoice } from './lib/analyzer.js';
import {
  resolveSummaryToken,
  buildStatCheckTooltip,
  resolveOpponent,
  stripRichMarkers,
} from './lib/glossary.js';

let cfg = loadCfg();

const STAT_LABEL = {
  can_cot: 'Căn cốt',
  than_phap: 'Thân pháp',
  than_thuc: 'Thần thức',
  ngo_tinh: 'Ngộ tính',
  khi_van: 'Khí vận',
  dao_tam: 'Đạo tâm',
  tam_ma: 'Tâm ma',
};

function isMeoRevealActive() {
  if (typeof document === 'undefined') return false;
  return !!document.querySelector('.htt-el, .htt-eb');
}

// =========================================================================
// HỘP XEM CHI TIẾT NỔI KHI RÊ CHUỘT (VỊ TRÍ CỐ ĐỊNH — 0 PX GIẬT LAYOUT)
// =========================================================================
let floatTipEl = null;

function ensureFloatTip() {
  if (typeof document === 'undefined' || !document.body) return null;
  if (floatTipEl && document.body.contains(floatTipEl)) return floatTipEl;
  const el = document.createElement('div');
  el.className = 'tclc-float-tip';
  el.hidden = true;
  document.body.append(el);
  floatTipEl = el;
  return el;
}

function hideFloatTip() {
  if (floatTipEl) floatTipEl.hidden = true;
}

function showFloatTip(anchorEl, tip) {
  if (!anchorEl || !tip) return;
  const box = ensureFloatTip();
  if (!box) return;
  box.replaceChildren();

  const h = document.createElement('div');
  h.className = 'tclc-tip-title';
  h.textContent = tip.title || '';
  box.append(h);

  if (tip.meta) {
    const m = document.createElement('div');
    m.className = 'tclc-tip-meta';
    m.textContent = tip.meta;
    box.append(m);
  }
  if (tip.desc) {
    const d = document.createElement('div');
    d.className = 'tclc-tip-desc';
    d.textContent = tip.desc;
    box.append(d);
  }
  if (tip.extra) {
    const ex = document.createElement('div');
    ex.className = 'tclc-tip-extra';
    ex.textContent = tip.extra;
    box.append(ex);
  }

  box.hidden = false;
  const ar = anchorEl.getBoundingClientRect();
  const br = box.getBoundingClientRect();
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const gap = 8;

  let top = ar.top - br.height - gap;
  if (top < 8) top = Math.min(vh - br.height - 8, ar.bottom + gap);
  let left = ar.left + ar.width / 2 - br.width / 2;
  left = Math.max(8, Math.min(vw - br.width - 8, left));

  box.style.top = `${Math.round(top)}px`;
  box.style.left = `${Math.round(left)}px`;
}

function makeHoverSpan(text, tip, color = '') {
  const sp = document.createElement('span');
  sp.textContent = text;
  if (color) sp.style.color = color;
  if (tip) {
    sp.className = 'tclc-tok';
    sp.tabIndex = 0;
    sp.onmouseenter = () => showFloatTip(sp, tip);
    sp.onmouseleave = hideFloatTip;
    sp.onfocus = () => showFloatTip(sp, tip);
    sp.onblur = hideFloatTip;
  }
  return sp;
}

function appendSep(parent, sepText) {
  const s = document.createElement('span');
  s.className = 'tclc-sep';
  s.textContent = sepText;
  parent.append(s);
}

(window.tuTienMods ??= []).push({
  id: MOD_ID,
  ready(tt, mod) {
    if (typeof window !== 'undefined') {
      window.addEventListener('scroll', hideFloatTip, true);
      window.addEventListener('mousedown', hideFloatTip, true);
    }

    const mountSettings = (el, ttApi) => {
      const kit = ttApi.ui.kit;
      const box = document.createElement('div');
      box.style.cssText = 'display:flex;flex-direction:column;gap:8px;font-size:calc(13px * var(--co-chu, 1))';
      box.append(
        kit.text({
          text: 'Gắn thẻ màu theo mức rủi ro dưới mỗi lựa chọn. Rê chuột lên chữ có gạch chấm để xem nhanh giải thích chỉ số, vật phẩm hoặc thương thế.',
          variant: 'muted',
          size: 'sm',
          block: true,
        }),
        kit.toggle({
          label: 'Hiện dòng xem nhanh dưới lựa chọn',
          checked: cfg.enabled,
          onChange: (on) => { cfg.enabled = on; saveCfg(cfg); },
        }),
        kit.toggle({
          label: 'Hiện dấu hiệu chuỗi sự kiện',
          checked: cfg.showChainHint,
          onChange: (on) => { cfg.showChainHint = on; saveCfg(cfg); },
        }),
        kit.toggle({
          label: 'Tự nhường khi Trợ Lý Mèo đang bật hé lộ',
          checked: cfg.autoHideWhenMeoReveal,
          onChange: (on) => { cfg.autoHideWhenMeoReveal = on; saveCfg(cfg); },
        }),
      );
      el.append(box);
    };

    // Bảng cài đặt gọn trong nút Mod và Nhân vật -> Mod
    mod.ui.addPanel({
      id: 'cai_dat',
      title: 'Tùy chỉnh gợi ý',
      mount(el) {
        mountSettings(el, tt);
      },
    });

    mod.ui.addSlot('characterTab', {
      id: 'thien_co_tab',
      title: 'Thiên cơ',
      mount(el, ttApi) {
        mountSettings(el, ttApi);
      },
    });

    // Đầu hộp sự kiện: thanh chú thích màu gọn
    mod.ui.addSlot('encounterHeader', {
      id: 'tclc_hdr',
      mount(el) {
        if (!cfg.enabled) return;
        const bar = document.createElement('div');
        bar.className = 'tclc-hdr';
        const left = document.createElement('span');
        left.innerHTML =
          '<span class="tclc-tag is-safe">An toàn</span>' +
          '<span class="tclc-tag is-fight">Đánh trận / Rủi ro</span>' +
          '<span class="tclc-tag is-trap">Bẫy</span>' +
          '<span class="tclc-tag is-skip">Bỏ qua</span>';
        const right = document.createElement('span');
        const meoOn = isMeoRevealActive();
        if (meoOn && cfg.autoHideWhenMeoReveal) {
          right.textContent = 'Trợ Lý Mèo đang bật Hé lộ · Thiên Cơ tạm nhường';
        } else {
          right.textContent = 'Rê chuột vào chữ gạch chấm để xem giải thích';
        }
        bar.append(left, right);
        el.append(bar);
      },
    });

    // Ngay dưới mỗi nút lựa chọn: dòng gọn với các mục rê chuột được + nút "Chi tiết"
    mod.ui.addSlot('encounterChoice', {
      id: 'tclc_choice',
      mount(el, ttApi, info) {
        if (!cfg.enabled) return;
        if (cfg.autoHideWhenMeoReveal && isMeoRevealActive()) return;
        if (typeof info?.index !== 'number') return;

        let preview;
        try {
          preview = ttApi.game?.previewChoice?.(info.index);
        } catch {
          return;
        }
        const res = analyzeChoice(preview, ttApi);
        if (!res) return;

        const wrap = document.createElement('div');
        wrap.className = 'tclc-choice-wrap';

        const row = document.createElement('div');
        row.className = `tclc-line is-${res.risk}`;

        const main = document.createElement('div');
        main.className = 'tclc-main';

        const tag = document.createElement('span');
        tag.className = `tclc-tag is-${res.risk}`;
        tag.textContent = res.tag;
        main.append(tag);

        let hasPart = false;

        // 1. Mục kiểm tra chỉ số (rê chuột xem chỉ số làm gì + tỉ lệ thành/bại)
        if (res.check) {
          const statName = STAT_LABEL[res.check.stat] || res.check.stat;
          const pct = Math.round((res.check.p || 0) * 100);
          main.append(makeHoverSpan(`${statName} ${pct}%`, buildStatCheckTooltip(ttApi, res.check)));
          hasPart = true;
        }

        // 2. Đối thủ giao đấu (giải mã sạch cả NPC ảo @ao|..., NPC sống lẫn yêu thú!)
        if (res.combatEntries?.length) {
          const first = res.combatEntries[0];
          const opp = resolveOpponent(ttApi, first.id, first);
          if (opp) {
            if (hasPart) appendSep(main, ' | ');
            appendSep(main, 'Địch: ');
            main.append(makeHoverSpan(opp.shortLabel, opp.tip, opp.color));
            if (res.combatRuleNote && !first.tuChien) {
              appendSep(main, ` (${res.combatRuleNote})`);
            }
            hasPart = true;
          }
        }

        // 3. Mục thưởng / hiệu ứng chính (lọc sạch ô vuông PUA, rê chuột xem mô tả vật phẩm & chỉ số)
        const shownRewards = (res.rawRewards || []).slice(0, 3);
        if (shownRewards.length) {
          if (hasPart) appendSep(main, ' | ');
          shownRewards.forEach((rawLine, idx) => {
            if (idx > 0) appendSep(main, ' · ');
            const tok = resolveSummaryToken(rawLine, ttApi, res.itemIds);
            if (tok) main.append(makeHoverSpan(tok.text, tok.tip, tok.color));
          });
          if (res.rawRewards.length > 3) {
            appendSep(main, ` (+${res.rawRewards.length - 3})`);
          }
          hasPart = true;
        }

        // 4. Nếu có phần thưởng riêng khi thắng trận mà dòng chính còn gọn -> hé lộ gọn ngay trên dòng
        if (res.onWinLines?.length && shownRewards.length < 2) {
          if (hasPart) appendSep(main, ' | ');
          appendSep(main, 'Thắng: ');
          res.onWinLines.slice(0, 2).forEach((rawLine, idx) => {
            if (idx > 0) appendSep(main, ', ');
            const tok = resolveSummaryToken(rawLine, ttApi, res.itemIds);
            if (tok) main.append(makeHoverSpan(tok.text, tok.tip, tok.color || '#255c35'));
          });
          hasPart = true;
        }

        // 5. Lưu ý bẫy / thương thế (rê chuột xem giải thích)
        if (res.trapsShown?.length) {
          if (hasPart) appendSep(main, ' | ');
          appendSep(main, 'Lưu ý: ');
          res.trapsShown.slice(0, 2).forEach((tr, idx) => {
            if (idx > 0) appendSep(main, ', ');
            const tok = resolveSummaryToken(tr, ttApi, res.itemIds);
            main.append(makeHoverSpan(tok?.text || tr, tok?.tip || null, '#9b221c'));
          });
          hasPart = true;
        }

        // 6. Dấu hiệu chuỗi duyên / nhân quả
        const extras = [];
        if (cfg.showChainHint && res.chainNote) extras.push(res.chainNote);
        if (cfg.showChainHint && res.karmaNote) extras.push(res.karmaNote);
        if (extras.length) {
          appendSep(main, hasPart ? ` · [${extras.join(' · ')}]` : `[${extras.join(' · ')}]`);
          hasPart = true;
        }

        if (!hasPart) {
          appendSep(main, res.hasNarrativeOnly ? 'Hội thoại / diễn tiến tiếp' : 'Rời đi / không phát sinh thêm');
        }

        const moreBtn = document.createElement('button');
        moreBtn.type = 'button';
        moreBtn.className = 'tclc-more';
        moreBtn.textContent = 'Chi tiết';
        moreBtn.onclick = (ev) => {
          ev.stopPropagation();
          hideFloatTip();
          ttApi.ui.kit.popup(moreBtn, {
            width: 350,
            maxHeight: 380,
            mount: (popEl) => renderChoiceDetail(popEl, ttApi, res),
          });
        };

        row.append(main, moreBtn);
        wrap.append(row);
        el.append(wrap);
        return () => hideFloatTip();
      },
    });
  },
});

function renderChoiceDetail(popEl, ttApi, res) {
  const wrap = document.createElement('div');
  wrap.className = 'tclc-pop';

  const addTokenSec = (title, rawLines) => {
    if (!rawLines || !rawLines.length) return;
    const s = document.createElement('div');
    s.className = 'tclc-pop-sec';
    const h = document.createElement('div');
    h.className = 'tclc-pop-title';
    h.textContent = title;
    s.append(h);
    for (const raw of rawLines) {
      const d = document.createElement('div');
      d.append(document.createTextNode('• '));
      const tok = resolveSummaryToken(raw, ttApi, res.itemIds);
      if (tok) d.append(makeHoverSpan(tok.text, tok.tip, tok.color));
      else d.append(document.createTextNode(stripRichMarkers(raw)));
      s.append(d);
    }
    wrap.append(s);
  };

  if (res.check) {
    const pS = Math.round((res.check.p || 0) * 100);
    const pP = Math.round((res.check.pPartial || 0) * 100);
    const pF = Math.round((res.check.pFailure || 0) * 100);
    const statName = STAT_LABEL[res.check.stat] || res.check.stat;
    const s = document.createElement('div');
    s.className = 'tclc-pop-sec';
    const h = document.createElement('div');
    h.className = 'tclc-pop-title';
    h.append(document.createTextNode('Kiểm tra '), makeHoverSpan(statName, buildStatCheckTooltip(ttApi, res.check)));
    const l1 = document.createElement('div');
    l1.textContent = `• Chỉ số của bạn: ${Math.round(res.check.value)} · Độ khó: ${Math.round(res.check.difficulty)}`;
    const l2 = document.createElement('div');
    l2.textContent = `• Thành công: ${pS}%${pP > 0 ? ` · Một phần: ${pP}%` : ''} · Thất bại: ${pF}%`;
    s.append(h, l1, l2);
    wrap.append(s);
  }

  addTokenSec('Chắc chắn xảy ra', res.summary.common);
  addTokenSec(res.check ? 'Nhánh Thành công' : 'Kết quả nhận / mất', res.summary.success);
  addTokenSec('Nhánh Thành công một phần', res.summary.partial);
  addTokenSec('Nhánh Thất bại', res.summary.failure);
  addTokenSec('Nếu thắng trận', res.onWinLines);
  addTokenSec('Nếu thua trận', res.onLoseLines);

  if (res.combatEntries?.length) {
    const s = document.createElement('div');
    s.className = 'tclc-pop-sec';
    const h = document.createElement('div');
    h.className = 'tclc-pop-title';
    h.textContent = 'Đối thủ sẽ giao đấu';
    s.append(h);
    const seenOpp = new Set();
    for (const ce of res.combatEntries) {
      const key = `${ce.id}|${ce.muc}`;
      if (seenOpp.has(key)) continue;
      seenOpp.add(key);
      const opp = resolveOpponent(ttApi, ce.id, ce);
      const d = document.createElement('div');
      d.append(document.createTextNode('• '));
      if (opp) {
        d.append(makeHoverSpan(opp.fullLabel, opp.tip, opp.color));
        const ruleTag = ce.tuChien
          ? 'Tử chiến'
          : (ce.coLuat && ce.khongGayThu ? 'Đấu có luật, không gây thù' : ce.coLuat ? 'Đấu có luật' : ce.khongGayThu ? 'Không gây thù' : '');
        if (ruleTag) {
          d.append(document.createTextNode(` (${ruleTag})`));
        }
      } else {
        d.append(document.createTextNode('Đối thủ sự kiện'));
      }
      s.append(d);
    }
    wrap.append(s);
  }

  const notes = [];
  if (res.hasCombat && !res.enemyIds?.length) notes.push('Lựa chọn này sẽ mở giao đấu.');
  if (res.traps.direct.length) notes.push(`Cảnh báo trực tiếp: ${res.traps.direct.join(', ')}`);
  if (res.traps.onFail.length) notes.push(`Rủi ro nếu thất bại: ${res.traps.onFail.join(', ')}`);
  if (res.chainNote) notes.push(`Diễn tiến: ${res.chainNote}`);
  if (res.karmaNote) notes.push('Có gieo hạt nhân quả cho các sự kiện về sau.');
  if (notes.length) {
    const s = document.createElement('div');
    s.className = 'tclc-pop-sec';
    const h = document.createElement('div');
    h.className = 'tclc-pop-title';
    h.textContent = 'Lưu ý Thiên cơ';
    s.append(h);
    for (const line of notes) {
      const d = document.createElement('div');
      d.textContent = `• ${line}`;
      s.append(d);
    }
    wrap.append(s);
  }

  if (!wrap.children.length) {
    wrap.textContent = 'Không có phần thưởng hay rủi ro thấy trước.';
  }
  popEl.append(wrap);
}
