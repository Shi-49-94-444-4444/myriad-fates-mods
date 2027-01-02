const __subModQueue = [];
// Thiên Cơ Lựa Chọn — Dùng slot chuẩn encounterHeader & encounterChoice + rê chuột xem hình ảnh & tỉ lệ % rơi đồ của quái (không khóa Tỉ thí)
import { MOD_ID, loadCfg, saveCfg, analyzeChoice } from './lib/analyzer.js';
import {
  resolveSummaryToken,
  buildStatCheckTooltip,
  buildEnemyTooltip,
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
let activeHoverBtn = null;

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
  activeHoverBtn = null;
  if (floatTipEl) floatTipEl.hidden = true;
}

function makeItemArtThumb(art, size = 22, fallbackColor = '#7a1f1a') {
  const wrap = document.createElement('span');
  wrap.className = 'tclc-thumb';
  wrap.style.width = `${size}px`;
  wrap.style.height = `${size}px`;
  if (art?.src) {
    const img = document.createElement('img');
    img.src = art.src;
    img.alt = '';
    img.decoding = 'async';
    img.className = 'tclc-thumb-main';
    wrap.append(img);
    if (art.goc) {
      const sub = document.createElement('img');
      sub.src = art.goc;
      sub.alt = '';
      sub.decoding = 'async';
      sub.className = 'tclc-thumb-corner';
      wrap.append(sub);
    } else if (art.glyphUrl) {
      const sub = document.createElement('img');
      sub.src = art.glyphUrl;
      sub.alt = '';
      sub.decoding = 'async';
      sub.className = 'tclc-thumb-corner';
      wrap.append(sub);
    }
  } else {
    const dot = document.createElement('span');
    dot.className = 'tclc-thumb-dot';
    dot.style.background = fallbackColor;
    wrap.append(dot);
  }
  return wrap;
}

function appendDropListSection(parent, drops, compact = false) {
  if (!drops) return;
  const hasAny = drops.primaryDrops.length || drops.tableExtras.length || drops.jackpotPct > 0 || drops.stonesText;
  if (!hasAny) return;

  const sec = document.createElement('div');
  sec.className = compact ? 'tclc-drop-sec is-compact' : 'tclc-drop-sec';

  const hd = document.createElement('div');
  hd.className = 'tclc-drop-head';
  const hdTitle = document.createElement('span');
  hdTitle.textContent = `Vật phẩm có thể rơi (${drops.rankLabel})`;
  hd.append(hdTitle);
  if (drops.stonesText) {
    const st = document.createElement('span');
    st.className = 'tclc-drop-stones';
    st.textContent = drops.stonesText;
    hd.append(st);
  }
  sec.append(hd);

  const renderRows = (items, limit = 8) => {
    const grid = document.createElement('div');
    grid.className = 'tclc-drop-list';
    for (const d of items.slice(0, limit)) {
      const row = document.createElement('div');
      row.className = 'tclc-drop-row';
      row.append(makeItemArtThumb(d.art, compact ? 18 : 22, d.color));

      const nm = document.createElement('span');
      nm.className = 'tclc-drop-name';
      nm.style.color = d.color;
      nm.textContent = d.ten + (d.qtyText ? ` ${d.qtyText}` : '');

      const pct = document.createElement('span');
      const pctTone = d.source === 'egg' || d.source === 'rare'
        ? 'is-rare'
        : d.chance >= 0.5
          ? 'is-high'
          : 'is-mid';
      pct.className = `tclc-drop-pct ${pctTone}`;
      pct.textContent = d.chanceText;

      row.append(nm, pct);
      grid.append(row);
    }
    return grid;
  };

  if (drops.primaryDrops.length) {
    sec.append(renderRows(drops.primaryDrops, compact ? 4 : 8));
    if (!compact && drops.morePrimaryCount > 0) {
      const more = document.createElement('div');
      more.className = 'tclc-drop-foot';
      more.textContent = `+${drops.morePrimaryCount} món yêu tài khác`;
      sec.append(more);
    }
  }

  if (!compact && drops.tableExtras.length) {
    const subHd = document.createElement('div');
    subHd.className = 'tclc-drop-subhead';
    subHd.textContent = 'Rơi thêm theo bảng chiến lợi phẩm';
    sec.append(subHd, renderRows(drops.tableExtras, 4));
  }

  if (drops.jackpotPct > 0) {
    const jp = document.createElement('div');
    jp.className = 'tclc-drop-foot';
    jp.textContent = `Cơ hội rơi đồ hiếm cùng bậc/vượt bậc: ~${String(drops.jackpotPct).replace('.', ',')}%`;
    sec.append(jp);
  }

  parent.append(sec);
}

function showFloatTip(anchorEl, tip, opts = {}) {
  if (!anchorEl || !tip) return;
  const box = ensureFloatTip();
  if (!box) return;
  box.replaceChildren();
  box.classList.toggle('is-rich-enemy', Boolean(tip.drops));

  // Tiêu đề (có kèm chân dung quái hoặc biểu tượng vật phẩm nếu có)
  const hasVisual = Boolean(tip.portraitUrl || tip.art?.src);
  if (hasVisual) {
    const hdr = document.createElement('div');
    hdr.className = 'tclc-tip-hdr';
    if (tip.portraitUrl) {
      const pWrap = document.createElement('span');
      pWrap.className = 'tclc-portrait';
      const img = document.createElement('img');
      img.src = tip.portraitUrl;
      img.alt = '';
      img.decoding = 'async';
      pWrap.append(img);
      hdr.append(pWrap);
    } else if (tip.art?.src) {
      hdr.append(makeItemArtThumb(tip.art, 34));
    }

    const txtCol = document.createElement('div');
    txtCol.className = 'tclc-tip-hdr-txt';
    const h = document.createElement('div');
    h.className = 'tclc-tip-title';
    h.textContent = tip.title || '';
    txtCol.append(h);
    if (tip.meta) {
      const m = document.createElement('div');
      m.className = 'tclc-tip-meta';
      m.textContent = tip.meta;
      txtCol.append(m);
    }
    hdr.append(txtCol);
    box.append(hdr);
  } else {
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
  }

  // Nhãn đánh giá thực lực giao đấu (nếu có)
  if (tip.risk?.label) {
    const pill = document.createElement('div');
    pill.className = `tclc-risk-pill is-${tip.risk.tone || 'warn'}`;
    pill.textContent = `Giao chiến: ${tip.risk.label}`;
    box.append(pill);
  }

  if (tip.desc) {
    const d = document.createElement('div');
    d.className = 'tclc-tip-desc';
    d.textContent = tip.desc;
    box.append(d);
  }

  // Bảng tỉ lệ % rơi đồ + ảnh vật phẩm (nếu là quái / địch thủ)
  if (tip.drops) {
    appendDropListSection(box, tip.drops, false);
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
  const gap = 10;

  let top;
  let left;
  if (opts.preferSide) {
    // Khi rê trực tiếp vào nút quái (Săn yêu thú / lựa chọn đánh trận), ưu tiên đặt sang phải hoặc trái để không đè tooltip gốc của game
    const spaceRight = vw - ar.right - gap - 8;
    const spaceLeft = ar.left - gap - 8;
    if (spaceRight >= br.width) {
      left = ar.right + gap;
      top = Math.max(8, Math.min(vh - br.height - 8, ar.top - 6));
    } else if (spaceLeft >= br.width) {
      left = ar.left - br.width - gap;
      top = Math.max(8, Math.min(vh - br.height - 8, ar.top - 6));
    } else {
      left = Math.max(8, Math.min(vw - br.width - 8, ar.left + ar.width / 2 - br.width / 2));
      top = ar.bottom + gap;
      if (top + br.height > vh - 8) top = Math.max(8, ar.top - br.height - gap);
    }
  } else {
    top = ar.top - br.height - gap;
    if (top < 8) top = Math.min(vh - br.height - 8, ar.bottom + gap);
    left = ar.left + ar.width / 2 - br.width / 2;
    left = Math.max(8, Math.min(vw - br.width - 8, left));
  }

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
    let resolvedTip = typeof tip === 'function' ? null : tip;
    const openTip = () => {
      if (typeof tip === 'function' && !resolvedTip) {
        try { resolvedTip = tip(); } catch { resolvedTip = null; }
      }
      if (resolvedTip) showFloatTip(sp, resolvedTip);
    };
    sp.onmouseenter = openTip;
    sp.onmouseleave = hideFloatTip;
    sp.onfocus = openTip;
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

/**
 * Rê chuột trực tiếp lên các nút quái (Săn yêu thú: danh sách loài / Truy tìm / Lùng đầu đàn)
 * và nút lựa chọn sự kiện có giao chiến để hiện ngay hình ảnh & tỉ lệ % rơi đồ cụ thể (100% chỉ đọc DOM, không mod.patch).
 */
function attachEnemyButtonHover(tt) {
  if (typeof document === 'undefined' || !document.body) return;

  const resolveButtonEnemyTip = (btn) => {
    if (!btn || !tt?.state?.()?.run) return null;

    // 1. Khớp nút Săn yêu thú (HuntTargets: <b>Tên loài</b> + Truy tìm / Lùng đầu đàn)
    const boldText = btn.querySelector('b')?.textContent?.trim() || '';
    if (boldText) {
      let enemyDef = null;
      if (typeof tt.game?.huntTargets === 'function') {
        try {
          const targets = tt.game.huntTargets() || [];
          const hit = targets.find((t) => t?.ten === boldText);
          if (hit?.id) enemyDef = tt.content?.enemies?.get?.(hit.id) || null;
        } catch {}
      }
      // Fallback tra theo tên nếu huntTargets vừa rỗng hoặc đang ở danh sách loài cố định
      if (!enemyDef && tt.content?.enemies?.values) {
        for (const e of tt.content.enemies.values()) {
          if (e?.ten === boldText) { enemyDef = e; break; }
        }
      }
      if (enemyDef) {
        const fullTxt = btn.textContent || '';
        const isApex = /lùng đầu đàn/i.test(fullTxt);
        const muc = isApex ? 'tinh_anh' : (enemyDef.muc || 'thuong');
        return buildEnemyTooltip(tt, enemyDef, { muc });
      }
    }

    // 2. Khớp nút lựa chọn sự kiện có giao chiến (ChoiceButton)
    const li = btn.closest('li');
    const ol = li?.parentElement;
    if (li && ol && typeof tt.game?.previewChoice === 'function') {
      const valAttr = Number(li.getAttribute('value'));
      const idx = Number.isInteger(valAttr) && valAttr >= 1
        ? valAttr - 1
        : [...ol.children].indexOf(li);
      if (idx >= 0) {
        try {
          const preview = tt.game.previewChoice(idx);
          const analyzed = analyzeChoice(preview, tt);
          const first = analyzed?.combatEntries?.[0];
          if (first?.id) {
            const foe = tt.content?.enemies?.get?.(first.id);
            if (foe) return buildEnemyTooltip(tt, foe, first);
            const opp = resolveOpponent(tt, first.id, first);
            if (opp?.tip) return opp.tip;
          }
        } catch {}
      }
    }

    return null;
  };

  const handleEnter = (ev) => {
    if (!cfg.enabled || !cfg.showEnemyDropsOnHover) return;
    const btn = ev.target?.closest?.('.lua-chon-nut > button.co-hiem');
    if (!btn) return;
    if (btn === activeHoverBtn && floatTipEl && !floatTipEl.hidden) return;
    const tip = resolveButtonEnemyTip(btn);
    if (tip) {
      activeHoverBtn = btn;
      showFloatTip(btn, tip, { preferSide: true });
    }
  };

  const handleLeave = (ev) => {
    if (!activeHoverBtn) return;
    const related = ev.relatedTarget;
    if (related && activeHoverBtn.contains(related)) return;
    hideFloatTip();
  };

  document.body.addEventListener('mouseover', handleEnter, true);
  document.body.addEventListener('mouseout', handleLeave, true);
  document.body.addEventListener('keydown', hideFloatTip);
}

__subModQueue.push({
  id: MOD_ID,
  ready(tt, mod) {
    if (typeof window !== 'undefined') {
      window.addEventListener('scroll', hideFloatTip, true);
      window.addEventListener('mousedown', hideFloatTip, true);
      attachEnemyButtonHover(tt);
    }

    const mountSettings = (el, ttApi) => {
      const kit = ttApi.ui.kit;
      const box = document.createElement('div');
      box.style.cssText = 'display:flex;flex-direction:column;gap:8px;font-size:calc(13px * var(--co-chu, 1))';
      box.append(
        kit.text({
          text: 'Gắn thẻ màu theo mức rủi ro dưới mỗi lựa chọn. Rê chuột vào nút quái (Săn yêu thú, sự kiện) hoặc chữ gạch chấm để xem hình ảnh, tỉ lệ % rơi đồ và giải thích.',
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
          label: 'Hiện hình ảnh & tỉ lệ % rơi đồ khi rê chuột vào quái',
          checked: cfg.showEnemyDropsOnHover,
          onChange: (on) => { cfg.showEnemyDropsOnHover = on; saveCfg(cfg); },
        }),
        kit.toggle({
          label: 'Hiện dấu hiệu chuỗi sự kiện',
          checked: cfg.showChainHint,
          onChange: (on) => { cfg.showChainHint = on; saveCfg(cfg); },
        }),
        kit.toggle({
          label: 'Nhường khi Trợ Lý Mèo đang bật hé lộ',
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

    let settingsModal = null;
    const openSettingsModal = () => {
      try { settingsModal?.close?.(); } catch {}
      const h = mod.ui.kit.modal({
        title: 'Thiên Cơ · Tùy chỉnh gợi ý',
        size: 'md',
        closeOnBackdrop: true,
        mount(el) {
          mountSettings(el, tt);
        },
      });
      settingsModal = h;
      h?.closed?.then?.(() => {
        if (settingsModal === h) settingsModal = null;
      });
    };
    if (typeof window !== 'undefined') {
      window.__tddtOpenThienCo = () => openSettingsModal();
      window.__tddtHubMounts = window.__tddtHubMounts || {};
      window.__tddtHubMounts.thien_co = (el) => {
        mountSettings(el, tt);
        return () => {};
      };
    }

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
          right.textContent = 'Rê chuột vào quái hoặc chữ gạch chấm để xem ảnh & tỉ lệ rơi đồ';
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
        if (res.risk === 'skip') return;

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

        // 2. Đối thủ giao đấu (giải mã sạch cả NPC ảo @ao|..., NPC sống lẫn yêu thú + hover xem ảnh & % rơi đồ!)
        if (res.combatEntries?.length) {
          const first = res.combatEntries[0];
          const opp = resolveOpponent(ttApi, first.id, { ...first, lazyTip: true });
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

        // 3. Mục thưởng / hiệu ứng chính (lọc sạch ô vuông PUA, rê chuột xem mô tả & ảnh vật phẩm)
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
            width: 370,
            maxHeight: 420,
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
        s.append(d);
        if (opp.tip?.drops) {
          appendDropListSection(s, opp.tip.drops, true);
        }
      } else {
        d.append(document.createTextNode('Đối thủ sự kiện'));
        s.append(d);
      }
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

export const subMod = __subModQueue[0] || null;
