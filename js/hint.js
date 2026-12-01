/**
 * Bunny Garden — Hint / Whack-a-Mole / Flower Card
 * Spec: requirement.md §3 Giai đoạn 4-5, §4.
 *
 * Lưu ý về nguồn câu chữ (để tránh nhầm khi đối chiếu spec):
 * - 4 câu cầu cứu và 3 preset thiệp lấy theo đúng §3/§4 trong brief giao việc.
 *   Bản JSON ở §5 có vài câu khác (vd. câu cầu cứu số 4, preset thiệp),
 *   không dùng bản đó ở đây.
 * - Không IAP, không quảng cáo. Toàn bộ UI tiếng Việt, responsive.
 * - Không dùng file mp3. Voice nằm ở js/audio.js (speechSynthesis vi-VN).
 *
 * API:
 *   window.BunnyHint = {
 *     openHint(level, onHintSolved),
 *     startWhackAMole(container, onWin),
 *     HINT_MESSAGES, CARD_PRESETS, FLOWERS
 *   }
 *   window.BunnyCard = { render(level, container, onDone), CARD_PRESETS, FLOWERS }
 *
 * `level` có thể là số 1-9, hoặc object { level, flower, name }.
 */
(function (global) {
  'use strict';

  /* ------------------------------------------------------------------ */
  /* Dữ liệu đúng spec                                                   */
  /* ------------------------------------------------------------------ */

  // §4 — 4 câu thả thính khi bấm [Cầu cứu] (chọn ngẫu nhiên 1 câu).
  var HINT_MESSAGES = [
    'Ánh trăng trêu lòng người, còn anh chỉ trêu chọc mình em~',
    'Lúc này đây, anh cần em~',
    'Sao em biết đúng lúc này anh đang nhớ em?',
    'Bạn nhỏ nhà anh gặp khó khăn rồi, mau tới cứu viện đi!'
  ];

  // §3 Giai đoạn 5 — bắt buộc chọn 1 trong 3 preset mới được gửi thiệp.
  var CARD_PRESETS = [
    { id: 'A', text: 'Cảm ơn bạn nhỏ Sở Ly, em vất vả rồi.' },
    { id: 'B', text: 'Tối nay anh về sớm nấu cơm cho em.' },
    { id: 'C', text: 'Hoa rất đẹp, nhưng người làm game còn giỏi hơn.' }
  ];

  // §4 — bảng 9 màn. Emoji chỉ là minh họa CSS/emoji, không thay tên hoa.
  var FLOWERS = [
    null, // 0: không dùng, để index trùng số màn
    { level: 1, name: 'Hướng Dương', emoji: '🌻', color: '#f59e0b' },
    { level: 2, name: 'Hoa Nhài', emoji: '🤍', color: '#f8fafc' },
    { level: 3, name: 'Hoa Cúc Họa Mi', emoji: '🌼', color: '#facc15' },
    { level: 4, name: 'Hoa Chi Dành Dành', emoji: '🌸', color: '#f9a8d4' },
    { level: 5, name: 'Hoa Mộc Tê (Quế)', emoji: '🌼', color: '#fb923c' },
    { level: 6, name: 'Hoa Lan', emoji: '🌺', color: '#c084fc' },
    { level: 7, name: 'Hoa Trà Trắng', emoji: '🤍', color: '#e2e8f0' },
    { level: 8, name: 'Hoa Bách Hợp', emoji: '🌷', color: '#fda4af' },
    { level: 9, name: 'Hồng Chu Sa (Roseonly)', emoji: '🌹', color: '#e11d48' }
  ];

  var HINT_TEXT =
    'Bản game này không hỗ trợ xem quảng cáo hay nạp tiền. ' +
    'Hãy chia sẻ cho người duy nhất có thể giúp bạn!';
  var CLUE_NAME = 'Mảnh giấy manh mối';
  var MOLE_TARGET = 5; // Đánh trúng 5 lần -> rớt manh mối (§4)
  var MOLE_DURATION_SECONDS = 30;

  /* ------------------------------------------------------------------ */
  /* Tiện ích                                                             */
  /* ------------------------------------------------------------------ */

  function pickRandom(arr) {
    return arr[Math.floor(Math.random() * arr.length)];
  }

  function resolveLevel(level) {
    var n = 1;
    if (typeof level === 'number' && isFinite(level)) n = Math.floor(level);
    else if (level && typeof level === 'object') {
      if (typeof level.level === 'number') n = Math.floor(level.level);
      else if (typeof level.number === 'number') n = Math.floor(level.number);
    }
    if (n < 1 || n > 9) n = 1;
    var flower = FLOWERS[n];
    if (level && typeof level === 'object' && typeof level.flower === 'string' && level.flower) {
      flower = { level: n, name: level.flower, emoji: flower.emoji, color: flower.color };
    }
    if (level && typeof level === 'object' && typeof level.name === 'string' && level.name) {
      flower = { level: n, name: level.name, emoji: flower.emoji, color: flower.color };
    }
    return { level: n, flower: flower };
  }

  function resolveContainer(container) {
    if (!container) return null;
    if (typeof container === 'string') return document.querySelector(container);
    if (container.nodeType === 1) return container;
    return null;
  }

  function makeEl(tag, className, text) {
    var el = document.createElement(tag);
    if (className) el.className = className;
    if (typeof text === 'string') el.textContent = text;
    return el;
  }

  function copyText(text) {
    // Ưu tiên Clipboard API, fallback textarea + execCommand cho trình duyệt cũ.
    if (navigator.clipboard && navigator.clipboard.writeText) {
      return navigator.clipboard.writeText(text).then(
        function () { return true; },
        function () { return copyTextFallback(text); }
      );
    }
    return Promise.resolve(copyTextFallback(text));
  }

  function copyTextFallback(text) {
    try {
      var ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      var ok = false;
      try { ok = document.execCommand('copy'); } catch (e) { ok = false; }
      document.body.removeChild(ta);
      return ok;
    } catch (e) {
      return false;
    }
  }

  function callSolveStep(level) {
    // §4: game của Lạc Văn Thanh nhận hint và tự hoàn thành bước kẹt.
    try {
      if (
        global.BunnyPuzzles &&
        typeof global.BunnyPuzzles.solveStep === 'function'
      ) {
        global.BunnyPuzzles.solveStep(level);
      }
    } catch (e) {
      /* Không để lỗi của puzzle làm hỏng luồng hint. */
    }
  }

  /* ------------------------------------------------------------------ */
  /* CSS dùng chung (inject 1 lần)                                       */
  /* ------------------------------------------------------------------ */

  var stylesInjected = false;
  function ensureStyles() {
    if (stylesInjected || typeof document === 'undefined') return;
    stylesInjected = true;
    var css = [
      '.bunny-hint-overlay{position:fixed;inset:0;z-index:9990;display:flex;align-items:center;justify-content:center;padding:16px;background:rgba(60,30,60,.55);backdrop-filter:blur(2px);box-sizing:border-box}',
      '.bunny-hint-modal{width:100%;max-width:520px;max-height:92vh;overflow:auto;background:#fff8f0;border:3px solid #f9a8d4;border-radius:20px;padding:20px;box-shadow:0 12px 40px rgba(0,0,0,.3);box-sizing:border-box;font-family:system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;color:#4a2c3a}',
      '.bunny-hint-modal h2{margin:0 0 8px;font-size:22px;text-align:center}',
      '.bunny-hint-modal p{margin:8px 0;line-height:1.55;font-size:16px}',
      '.bunny-hint-sub{text-align:center;color:#8a5a6b;font-size:14px}',
      '.bunny-hint-quote{margin:12px 0;padding:12px;border:2px dashed #f472b6;border-radius:12px;background:#fff;font-style:italic;text-align:center;font-size:17px}',
      '.bunny-hint-status{margin:6px 0;min-height:20px;text-align:center;color:#15803d;font-size:14px}',
      '.bunny-hint-actions{display:flex;gap:10px;flex-wrap:wrap;justify-content:center;margin-top:14px}',
      '.bunny-btn{border:none;border-radius:999px;padding:12px 20px;font-size:16px;font-weight:700;cursor:pointer;min-height:48px}',
      '.bunny-btn-primary{background:#ec4899;color:#fff}',
      '.bunny-btn-primary:disabled{background:#f9a8d4;cursor:not-allowed}',
      '.bunny-btn-secondary{background:#fff;border:2px solid #f9a8d4;color:#be185d}',
      '.bunny-btn-mole{background:#f59e0b;color:#fff;width:100%}',
      '.bunny-sim{margin-top:16px;padding-top:12px;border-top:1px dashed #f9a8d4}',
      '.bunny-sim-label{text-align:center;font-size:13px;color:#8a5a6b;margin:0 0 8px}',
      '.bunny-mole-wrap{text-align:center}',
      '.bunny-mole-stats{display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap;margin:10px 0;font-weight:700}',
      '.bunny-mole-grid{display:grid;grid-template-columns:repeat(3,1fr);gap:10px;max-width:360px;margin:0 auto}',
      '.bunny-mole-hole{aspect-ratio:1;border:none;border-radius:16px;background:#a16207;background:linear-gradient(#92400e,#78350f);font-size:42px;cursor:pointer;display:flex;align-items:center;justify-content:center;min-height:64px;touch-action:manipulation}',
      '.bunny-mole-hole .bunny-mole-hole-inner{font-size:26px;opacity:.55}',
      '.bunny-mole-hole.bunny-mole-up{background:linear-gradient(#fde68a,#fcd34d)}',
      '.bunny-mole-hole:disabled{cursor:default}',
      '.bunny-clue{margin:12px 0;padding:14px;border-radius:12px;background:#fef9c3;border:2px solid #facc15;text-align:center}',
      '.bunny-card{width:100%;max-width:520px;margin:0 auto;background:linear-gradient(160deg,#fff1f2,#fef9c3);border:3px solid #f9a8d4;border-radius:20px;padding:20px;box-sizing:border-box;font-family:system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;color:#4a2c3a;text-align:center}',
      '.bunny-card-flower{font-size:72px;line-height:1}',
      '.bunny-card h2{margin:8px 0 2px;font-size:24px}',
      '.bunny-card-sub{color:#8a5a6b;font-size:14px;margin:0 0 12px}',
      '.bunny-card-presets{display:flex;flex-direction:column;gap:10px;margin:14px 0;text-align:left}',
      '.bunny-preset{display:flex;gap:10px;align-items:flex-start;width:100%;text-align:left;background:#fff;border:2px solid #fbcfe8;border-radius:12px;padding:12px;font-size:16px;line-height:1.45;cursor:pointer;box-sizing:border-box}',
      '.bunny-preset.bunny-selected{border-color:#ec4899;background:#fdf2f8;box-shadow:0 0 0 2px #f9a8d4}',
      '.bunny-preset-key{flex:0 0 auto;width:28px;height:28px;border-radius:50%;background:#ec4899;color:#fff;display:flex;align-items:center;justify-content:center;font-weight:800}',
      '.bunny-card-actions{display:flex;gap:10px;flex-wrap:wrap;justify-content:center;margin-top:12px}',
      '.bunny-card-note{font-size:13px;color:#8a5a6b;margin-top:10px}',
      '@media (max-width:480px){.bunny-hint-modal{padding:16px}.bunny-hint-modal h2{font-size:20px}.bunny-mole-hole{font-size:34px}.bunny-card-flower{font-size:56px}}'
    ].join('\n');
    var style = document.createElement('style');
    style.setAttribute('data-bunny-hint', '1');
    style.textContent = css;
    document.head.appendChild(style);
  }

  /* ------------------------------------------------------------------ */
  /* Whack-a-Mole: 3x3, 30 giây, trúng 5 lần -> Mảnh giấy manh mối       */
  /* ------------------------------------------------------------------ */

  function startWhackAMole(container, onWin, level) {
    ensureStyles();
    var host = resolveContainer(container);
    if (!host) throw new Error('startWhackAMole: không tìm thấy container.');
    host.innerHTML = '';

    var resolved = resolveLevel(level);
    var state = {
      hits: 0,
      timeLeft: MOLE_DURATION_SECONDS,
      finished: false,
      called: false, // onWin / solveStep chỉ gọi đúng 1 lần
      activeHole: -1,
      lastHole: -1
    };
    var spawnTimer = null;
    var countdownTimer = null;
    var finishTimer = null;

    var wrap = makeEl('div', 'bunny-mole-wrap');
    var title = makeEl('h2', '', '🐹 Đánh chuột chũi');
    title.style.margin = '4px 0';
    var sub = makeEl('p', 'bunny-hint-sub',
      'Màn ' + resolved.level + ' — ' + resolved.flower.name +
      ' · Đánh trúng ' + MOLE_TARGET + ' lần để chuột chũi làm rơi manh mối!');
    var stats = makeEl('div', 'bunny-mole-stats');
    var hitsEl = makeEl('span', '', 'Đã đánh trúng: 0 / ' + MOLE_TARGET);
    var timeEl = makeEl('span', '', 'Còn lại: ' + MOLE_DURATION_SECONDS + ' giây');
    stats.appendChild(hitsEl);
    stats.appendChild(timeEl);

    var grid = makeEl('div', 'bunny-mole-grid');
    var holes = [];
    for (var i = 0; i < 9; i++) {
      (function (index) {
        var hole = document.createElement('button');
        hole.type = 'button';
        hole.className = 'bunny-mole-hole';
        hole.setAttribute('aria-label', 'Lỗ chuột chũi ' + (index + 1));
        var inner = makeEl('span', 'bunny-mole-hole-inner', '🕳️');
        hole.appendChild(inner);
        hole.addEventListener('click', function () {
          if (state.finished) return;
          if (state.activeHole !== index) return; // Chưa có chuột chui lên ở lỗ này.
          state.activeHole = -1;
          hole.classList.remove('bunny-mole-up');
          hole.innerHTML = '';
          hole.appendChild(makeEl('span', '', '💥'));
          state.hits += 1;
          hitsEl.textContent = 'Đã đánh trúng: ' + state.hits + ' / ' + MOLE_TARGET;
          setTimeout(function () {
            if (!state.finished && hole.textContent === '💥') {
              hole.innerHTML = '';
              hole.appendChild(makeEl('span', 'bunny-mole-hole-inner', '🕳️'));
            }
          }, 250);
          if (state.hits >= MOLE_TARGET) win();
        });
        holes.push(hole);
        grid.appendChild(hole);
      })(i);
    }

    var footer = makeEl('div', 'bunny-mole-footer');
    wrap.appendChild(title);
    wrap.appendChild(sub);
    wrap.appendChild(stats);
    wrap.appendChild(grid);
    wrap.appendChild(footer);
    host.appendChild(wrap);

    function clearTimers() {
      if (spawnTimer) { clearTimeout(spawnTimer); spawnTimer = null; }
      if (countdownTimer) { clearInterval(countdownTimer); countdownTimer = null; }
      if (finishTimer) { clearTimeout(finishTimer); finishTimer = null; }
    }

    function spawnMole() {
      if (state.finished) return;
      // Dọn chuột cũ (nếu người chơi không đánh trúng).
      if (state.activeHole >= 0) {
        var old = holes[state.activeHole];
        old.classList.remove('bunny-mole-up');
        old.innerHTML = '';
        old.appendChild(makeEl('span', 'bunny-mole-hole-inner', '🕳️'));
        state.activeHole = -1;
      }
      var next = Math.floor(Math.random() * 9);
      if (next === state.lastHole) next = (next + 1 + Math.floor(Math.random() * 8)) % 9;
      state.lastHole = next;
      state.activeHole = next;
      var hole = holes[next];
      hole.classList.add('bunny-mole-up');
      hole.innerHTML = '';
      hole.appendChild(makeEl('span', '', '🐹'));
      // Chuột chui lên ~800ms rồi lặn xuống, sau đó chui lên lỗ khác.
      spawnTimer = setTimeout(spawnMole, 850);
    }

    function finishOnce(result) {
      if (state.called) return;
      state.called = true;
      state.finished = true;
      clearTimers();
      holes.forEach(function (h) { h.disabled = true; });
      callSolveStep(resolved.level);
      if (typeof onWin === 'function') {
        try { onWin(result); } catch (e) { /* callback của game, không chặn luồng */ }
      }
    }

    function win() {
      if (state.finished) return;
      clearTimers();
      state.activeHole = -1;
      holes.forEach(function (h) {
        h.classList.remove('bunny-mole-up');
        h.disabled = true;
      });
      var clue = makeEl('div', 'bunny-clue');
      clue.appendChild(makeEl('div', '', '📜 ' + CLUE_NAME + ' rơi ra!'));
      clue.appendChild(makeEl('p', '',
        'Chuột chũi hoảng quá làm rơi mảnh giấy. Mang manh mối này về cho thỏ con nhé!'));
      var nowBtn = makeEl('button', 'bunny-btn bunny-btn-primary', 'Nhận manh mối ngay');
      nowBtn.type = 'button';
      nowBtn.addEventListener('click', function () {
        finishOnce({ hits: state.hits, clue: CLUE_NAME, level: resolved.level });
      });
      footer.innerHTML = '';
      footer.appendChild(clue);
      footer.appendChild(nowBtn);
      // Đã thắng: chặn click thêm, nhưng onWin / solveStep chỉ gọi
      // trong finishOnce (sau 1 giây, hoặc khi bấm "Nhận manh mối ngay").
      state.finished = true;
      finishTimer = setTimeout(function () {
        finishOnce({ hits: state.hits, clue: CLUE_NAME, level: resolved.level });
      }, 1000);
    }

    function lose() {
      if (state.finished) return;
      state.finished = true;
      clearTimers();
      holes.forEach(function (h) { h.disabled = true; });
      footer.innerHTML = '';
      footer.appendChild(makeEl('p', '',
        'Hết giờ rồi! Chuột chũi chạy mất, chưa lấy được manh mối.'));
      var retry = makeEl('button', 'bunny-btn bunny-btn-primary', '🔁 Chơi lại');
      retry.type = 'button';
      retry.addEventListener('click', function () {
        startWhackAMole(host, onWin, resolved.level);
      });
      footer.appendChild(retry);
    }

    countdownTimer = setInterval(function () {
      if (state.finished) return;
      state.timeLeft -= 1;
      timeEl.textContent = 'Còn lại: ' + Math.max(0, state.timeLeft) + ' giây';
      if (state.timeLeft <= 0) lose();
    }, 1000);

    spawnTimer = setTimeout(spawnMole, 300);

    return {
      stop: function () { if (!state.finished) { state.finished = true; clearTimers(); } },
      getHits: function () { return state.hits; },
      getTimeLeft: function () { return state.timeLeft; },
      isFinished: function () { return state.finished; },
      level: resolved.level
    };
  }

  /* ------------------------------------------------------------------ */
  /* Hint modal (§4)                                                     */
  /* ------------------------------------------------------------------ */

  var currentOverlay = null;

  function closeHint() {
    if (currentOverlay && currentOverlay.parentNode) {
      currentOverlay.parentNode.removeChild(currentOverlay);
    }
    currentOverlay = null;
  }

  function openHint(level, onHintSolved) {
    ensureStyles();
    closeHint();
    var resolved = resolveLevel(level);
    var lastMessage = '';

    var overlay = makeEl('div', 'bunny-hint-overlay');
    var modal = makeEl('div', 'bunny-hint-modal');
    modal.setAttribute('role', 'dialog');
    modal.setAttribute('aria-label', 'Gợi ý / Manh mối');

    modal.appendChild(makeEl('h2', '', '🐰 Gợi ý / Manh mối'));
    modal.appendChild(makeEl('p', 'bunny-hint-sub',
      'Màn ' + resolved.level + ' — ' + resolved.flower.name + ' ' + resolved.flower.emoji));
    modal.appendChild(makeEl('p', '', HINT_TEXT));

    var quote = makeEl('div', 'bunny-hint-quote');
    quote.style.display = 'none';
    var status = makeEl('p', 'bunny-hint-status', '');
    var sim = makeEl('div', 'bunny-sim');
    sim.style.display = 'none';
    sim.appendChild(makeEl('p', 'bunny-sim-label', 'Mô phỏng phía Sở Ly — khi Sở Ly mở link cầu cứu:'));
    var simBtn = makeEl('button', 'bunny-btn bunny-btn-mole', 'Sở Ly mở link: Đánh chuột chũi');
    simBtn.type = 'button';
    sim.appendChild(simBtn);
    var moleArea = makeEl('div', '');
    sim.appendChild(moleArea);

    var actions = makeEl('div', 'bunny-hint-actions');
    var helpBtn = makeEl('button', 'bunny-btn bunny-btn-primary', '💌 Cầu cứu');
    helpBtn.type = 'button';
    var closeBtn = makeEl('button', 'bunny-btn bunny-btn-secondary', 'Đóng');
    closeBtn.type = 'button';
    actions.appendChild(helpBtn);
    actions.appendChild(closeBtn);

    helpBtn.addEventListener('click', function () {
      var msg = pickRandom(HINT_MESSAGES);
      lastMessage = msg;
      quote.textContent = '“' + msg + '”';
      quote.style.display = 'block';
      status.textContent = 'Đang sao chép…';
      copyText(msg).then(function (ok) {
        status.textContent = ok
          ? 'Đã sao chép — hãy gửi cho Sở Ly nhé! 💌'
          : 'Không sao chép tự động được — hãy giữ câu trên để gửi cho Sở Ly nhé!';
      });
      sim.style.display = 'block';
      helpBtn.textContent = '💌 Cầu cứu lại (câu khác)';
    });

    simBtn.addEventListener('click', function () {
      simBtn.disabled = true;
      simBtn.textContent = 'Sở Ly đang đánh chuột chũi… 🐹';
      startWhackAMole(moleArea, function (result) {
        closeHint();
        if (typeof onHintSolved === 'function') {
          try { onHintSolved(result); } catch (e) { /* không chặn luồng */ }
        }
      }, resolved.level);
    });

    closeBtn.addEventListener('click', closeHint);
    overlay.addEventListener('click', function (e) {
      if (e.target === overlay) closeHint();
    });

    modal.appendChild(quote);
    modal.appendChild(status);
    modal.appendChild(actions);
    modal.appendChild(sim);
    overlay.appendChild(modal);
    document.body.appendChild(overlay);
    currentOverlay = overlay;

    return {
      close: closeHint,
      getLastMessage: function () { return lastMessage; },
      level: resolved.level
    };
  }

  /* ------------------------------------------------------------------ */
  /* Flower Card (§3 Giai đoạn 5)                                        */
  /* ------------------------------------------------------------------ */

  function escapeHtml(s) {
    return String(s)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function downloadCard(level, flower, chosen) {
    var html = [
      '<!DOCTYPE html><html lang="vi"><head><meta charset="utf-8">',
      '<title>Thiệp hoa — ' + escapeHtml(flower.name) + '</title>',
      '<style>body{font-family:system-ui,sans-serif;background:#fff1f2;color:#4a2c3a;text-align:center;padding:32px}',
      '.card{max-width:520px;margin:0 auto;background:#fff;border:3px solid #f9a8d4;border-radius:20px;padding:28px}',
      '.flower{font-size:72px}.msg{font-size:18px;font-style:italic}</style></head><body>',
      '<div class="card"><div class="flower">' + escapeHtml(flower.emoji) + '</div>',
      '<h1>' + escapeHtml(flower.name) + ' — Màn ' + level + '</h1>',
      '<p>Vườn Hoa Thỏ Con — Lạc Văn Thanh Edition</p>',
      '<p>Gửi: Sở Ly 💌 · Từ: Lạc Văn Thanh 🐰</p>',
      chosen ? '<p class="msg">“' + escapeHtml(chosen.text) + '”</p>' : '<p>Chưa chọn lời nhắn.</p>',
      '</div></body></html>'
    ].join('\n');
    var blob = new Blob([html], { type: 'text/html;charset=utf-8' });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = 'thiep-hoa-man-' + level + '.html';
    document.body.appendChild(a);
    a.click();
    setTimeout(function () {
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    }, 500);
  }

  function renderCard(level, container, onDone) {
    ensureStyles();
    var host = resolveContainer(container);
    if (!host) throw new Error('BunnyCard.render: không tìm thấy container.');
    var resolved = resolveLevel(level);
    var flower = resolved.flower;
    host.innerHTML = '';

    var selected = null;
    var done = false;

    var card = makeEl('div', 'bunny-card');
    card.style.borderColor = flower.color;
    card.appendChild(makeEl('div', 'bunny-card-flower', flower.emoji));
    card.appendChild(makeEl('h2', '', flower.name + ' — Màn ' + resolved.level));
    card.appendChild(makeEl('p', 'bunny-card-sub',
      'Thiệp hoa · Vườn Hoa Thỏ Con — Lạc Văn Thanh Edition'));
    card.appendChild(makeEl('p', '', 'Gửi: Sở Ly 💌 · Từ: Lạc Văn Thanh 🐰'));

    var presetsWrap = makeEl('div', 'bunny-card-presets');
    var presetBtns = [];
    CARD_PRESETS.forEach(function (preset) {
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'bunny-preset';
      btn.setAttribute('aria-pressed', 'false');
      var key = makeEl('span', 'bunny-preset-key', preset.id);
      var txt = makeEl('span', '', preset.text);
      btn.appendChild(key);
      btn.appendChild(txt);
      btn.addEventListener('click', function () {
        if (done) return;
        selected = preset;
        presetBtns.forEach(function (b) {
          b.classList.remove('bunny-selected');
          b.setAttribute('aria-pressed', 'false');
        });
        btn.classList.add('bunny-selected');
        btn.setAttribute('aria-pressed', 'true');
        sendBtn.disabled = false;
        downloadBtn.disabled = false;
        note.textContent = 'Đã chọn lời nhắn ' + preset.id + ' — bấm “Gửi thiệp” để hoàn thành màn.';
      });
      presetBtns.push(btn);
      presetsWrap.appendChild(btn);
    });
    card.appendChild(presetsWrap);
    card.appendChild(makeEl('p', 'bunny-card-note',
      'Hãy chọn 1 trong 3 lời nhắn trên, rồi bấm “Gửi thiệp”.'));

    var actions = makeEl('div', 'bunny-card-actions');
    var sendBtn = makeEl('button', 'bunny-btn bunny-btn-primary', '💌 Gửi thiệp');
    sendBtn.type = 'button';
    sendBtn.disabled = true;
    var downloadBtn = makeEl('button', 'bunny-btn bunny-btn-secondary', '⬇️ Tải thiệp');
    downloadBtn.type = 'button';
    downloadBtn.disabled = true;
    actions.appendChild(sendBtn);
    actions.appendChild(downloadBtn);
    card.appendChild(actions);

    var note = makeEl('p', 'bunny-card-note', '');
    card.appendChild(note);

    sendBtn.addEventListener('click', function () {
      if (done || !selected) return;
      done = true;
      sendBtn.disabled = true;
      presetBtns.forEach(function (b) { b.disabled = true; });
      note.textContent = 'Đã gửi thiệp! 🌸 Màn tiếp theo sẽ được mở khóa.';
      if (typeof onDone === 'function') {
        try { onDone(selected.text); } catch (e) { /* không chặn luồng */ }
      }
    });

    downloadBtn.addEventListener('click', function () {
      if (!selected) {
        note.textContent = 'Hãy chọn 1 lời nhắn trước khi tải thiệp nhé.';
        return;
      }
      downloadCard(resolved.level, flower, selected);
      note.textContent = 'Đã tải thiệp hoa màn ' + resolved.level + ' (file .html).';
    });

    host.appendChild(card);
    return {
      getSelected: function () { return selected ? selected.text : null; },
      download: function () { downloadCard(resolved.level, flower, selected); },
      level: resolved.level,
      flower: flower
    };
  }

  /* ------------------------------------------------------------------ */

  global.BunnyHint = {
    openHint: openHint,
    startWhackAMole: startWhackAMole,
    closeHint: closeHint,
    HINT_MESSAGES: HINT_MESSAGES,
    CARD_PRESETS: CARD_PRESETS,
    FLOWERS: FLOWERS,
    CLUE_NAME: CLUE_NAME,
    MOLE_TARGET: MOLE_TARGET,
    MOLE_DURATION_SECONDS: MOLE_DURATION_SECONDS
  };

  global.BunnyCard = {
    render: renderCard,
    CARD_PRESETS: CARD_PRESETS,
    FLOWERS: FLOWERS
  };
})(typeof window !== 'undefined' ? window : this);
