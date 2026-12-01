/* Bunny Garden — Puzzles (js/puzzles.js)
 * Pure HTML/CSS/JS, no external libraries.
 * window.BunnyPuzzles = { render(level, container, onWin), getHint(level), solveStep(level) }
 * Levels 1..9 follow requirement.md §4. All instructions in Vietnamese.
 * Hint button calls window.BunnyHint.openHint(level) when it exists.
 * solveStep() completes exactly ONE stuck step (or wins when one step away).
 */
(function () {
  'use strict';

  var META = {
    1: { name: 'Hướng Dương', emoji: '🌻', title: 'Mê cung Hướng Dương', instr: 'Dẫn thỏ 🐰 tới hoa 🌻 bằng phím mũi tên hoặc chạm vào ô kề bên. Tường 🧱 không đi xuyên được nhé!' },
    2: { name: 'Hoa Nhài', emoji: '🌼', title: 'Đẩy thùng Hoa Nhài', instr: 'Dùng phím mũi tên hoặc chạm ô kề để di chuyển thỏ 🐰. Đẩy thùng 📦 lên công tắc 🎯 là thắng. Thỏ chỉ đẩy được thùng khi phía sau thùng còn trống.' },
    3: { name: 'Hoa Cúc Họa Mi', emoji: '🌼', title: 'Nối ống nước Họa Mi', instr: 'Chạm vào từng ống để xoay 90°. Nối nước 💧 từ nguồn tới hoa 🌼 là thắng. Ống thẳng và ống cong đều xoay được.' },
    4: { name: 'Hoa Chi Dành Dành', emoji: '🌸', title: 'Trượt mảnh đá Dành Dành', instr: 'Chạm vào mảnh đá kề ô trống (hoặc dùng phím mũi tên) để trượt. Xếp các số 1 → 8 theo thứ tự, ô trống ở góc dưới phải là thắng.' },
    5: { name: 'Hoa Mộc Tê', emoji: '🌿', title: 'Phối màu ánh sáng Mộc Tê', instr: 'Bật / tắt 3 đèn Đỏ – Xanh lá – Xanh dương để pha đúng màu đích hiển thị ở trên. Pha đúng là đèn sáng, hoa nở!' },
    6: { name: 'Hoa Lan', emoji: '🌷', title: 'Tránh gai Hoa Lan', instr: 'Dẫn thỏ 🐰 tới hoa 🌷. Gai 🌵 di chuyển qua lại theo nhịp — chạm gai là thỏ quay về điểm bắt đầu. Hãy chờ nhịp rồi mới bước!' },
    7: { name: 'Hoa Trà Trắng', emoji: '🍵', title: 'Xoay bánh răng Trà Trắng', instr: 'Chạm vào từng bánh răng ⚙️ để xoay 90°. Xoay sao cho mũi tên của mỗi bánh răng trùng đúng hướng đích ghi bên dưới nó.' },
    8: { name: 'Hoa Bách Hợp', emoji: '🤍', title: 'Giải mã âm thanh Bách Hợp', instr: 'Bấm “Nghe lại dãy” để nghe 4 nốt nhạc, rồi bấm lại đúng thứ tự 4 nốt đó. Nghe bao nhiêu lần cũng được, bấm sai sẽ phải bấm lại từ đầu.' },
    9: { name: 'Hồng Chu Sa', emoji: '🌹', title: 'Hồng Chu Sa — Màn cuối', instr: 'Màn cuối có 2 chặng: (1) dẫn thỏ qua mê cung ngắn tới công tắc 🔘, (2) xoay bánh răng ⚙️ cho chỉ lên trên ⬆ để đóa hồng nở. Cố lên, phần thưởng đang chờ!' }
  };

  var STATIC_HINTS = {
    1: 'Đi men theo đường: phải, xuống, phải, phải, xuống, phải, phải, xuống, xuống — đừng đâm vào tường.',
    2: 'Đứng bên trái thùng rồi đẩy thùng sang phải, 2 lần là thùng lên công tắc.',
    3: 'Ống ngang ở hàng 1 phải xoay thành ngang, ống cong ở góc phải xoay để nối xuống dưới.',
    4: 'Đừng xếp lung tung: đưa số 1, 2, 3 về đúng hàng đầu trước, rồi mới xếp hàng dưới.',
    5: 'Nhớ công thức pha sáng: Đỏ + Xanh lá = Vàng, Đỏ + Xanh dương = Tím, Xanh lá + Xanh dương = Xanh ngọc.',
    6: 'Đừng vội: đứng chờ gai đi qua rồi mới bước sang hàng có gai, đi chéo qua các hàng trống cho an toàn.',
    7: 'Mỗi bánh răng chỉ cần xoay 1–3 lần. Xoay bánh răng nào chưa đúng đích trước.',
    8: 'Nghe lại thật chậm, nhớ nốt đầu tiên trước rồi mới nhớ các nốt sau.',
    9: 'Mê cung: đi xuống, sang phải, xuống, sang phải, sang phải, xuống — tới công tắc rồi xoay bánh răng lên trên.'
  };

  var current = null;
  var keyBound = false;
  var audioCtx = null;

  function el(tag, cls, html) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (html !== null && html !== undefined) e.innerHTML = html;
    return e;
  }
  function key(r, c) { return r + ',' + c; }
  function dirName(dr, dc) {
    if (dr === -1) return 'lên trên ⬆';
    if (dr === 1) return 'xuống dưới ⬇';
    if (dc === -1) return 'sang trái ⬅';
    return 'sang phải ➡';
  }
  function ensureStyle() {
    if (typeof document === 'undefined' || document.getElementById('bp-style')) return;
    var s = document.createElement('style');
    s.id = 'bp-style';
    s.textContent = [
      '.bp-wrap{max-width:480px;margin:0 auto;padding:16px;border-radius:22px;background:linear-gradient(180deg,#fff6f8,#fffdf5);border:2px solid #f7d6e0;color:#5b4a54;font-family:system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;box-shadow:0 6px 24px rgba(190,120,150,.18);box-sizing:border-box}',
      '.bp-wrap *{box-sizing:border-box}',
      '.bp-title{font-size:20px;font-weight:800;text-align:center;margin:2px 0 6px;color:#c25a86}',
      '.bp-instr{font-size:14px;line-height:1.55;background:#fff;border:1px dashed #f0b9cd;border-radius:12px;padding:10px 12px;margin:0 0 10px}',
      '.bp-meta{display:flex;justify-content:space-between;align-items:center;font-size:13px;font-weight:700;color:#8a6d7d;margin-bottom:8px}',
      '.bp-status{min-height:22px;font-size:13px;color:#7a5a68;margin:6px 0;text-align:center}',
      '.bp-board{margin:6px auto;max-width:420px}',
      '.bp-grid{display:grid;gap:6px}',
      '.bp-cell{width:100%;aspect-ratio:1/1;border:2px solid #f3d1e0;border-radius:12px;background:#fff;font-size:22px;line-height:1;cursor:pointer;padding:0;display:flex;align-items:center;justify-content:center}',
      '.bp-cell:hover{border-color:#e78fb1;background:#fff0f5}',
      '.bp-cell.bp-wall{background:#e9d8e2;border-color:#dcc3d2;font-size:18px;cursor:not-allowed}',
      '.bp-cell.bp-rabbit{background:#ffe3ef;border-color:#e78fb1}',
      '.bp-cell.bp-goal{background:#fff3c4;border-color:#f2c94c}',
      '.bp-cell.bp-crate{background:#ffe8c2;border-color:#e0a458}',
      '.bp-cell.bp-switch{background:#e3f6e5;border-color:#7ec98a}',
      '.bp-cell.bp-thorn{background:#ffe1e1;border-color:#e57373}',
      '.bp-cell.bp-blank{background:#f7f1f4;border-color:#eee;cursor:default}',
      '.bp-cell.bp-tile{background:#fff8e1;border-color:#f2c94c;font-weight:800;color:#8a6d3b}',
      '.bp-cell.bp-pipe{font-size:26px;background:#e8f4ff;border-color:#9ec8ee;color:#2b6cb0}',
      '.bp-cell.bp-gear{font-size:20px;flex-direction:column;background:#f3e8ff;border-color:#c4a5f5}',
      '.bp-cell.bp-gear small{font-size:11px;color:#7a5a9e;margin-top:4px}',
      '.bp-controls{display:flex;gap:8px;justify-content:center;margin-top:12px;flex-wrap:wrap}',
      '.bp-btn{border:none;border-radius:999px;padding:10px 16px;font-size:14px;font-weight:700;cursor:pointer;background:#f7a8c4;color:#fff;box-shadow:0 3px 0 #d97b9e}',
      '.bp-btn:active{transform:translateY(2px);box-shadow:none}',
      '.bp-btn.bp-secondary{background:#fff;color:#c25a86;border:2px solid #f7a8c4;box-shadow:none}',
      '.bp-btn.bp-wide{width:100%}',
      '.bp-note-row{display:flex;gap:8px;justify-content:center;margin:8px 0;flex-wrap:wrap}',
      '.bp-note{width:64px;height:64px;border-radius:16px;border:2px solid #eee;font-size:24px;cursor:pointer;color:#fff;text-shadow:0 1px 2px rgba(0,0,0,.25)}',
      '.bp-note.bp-flash{transform:scale(1.12);box-shadow:0 0 0 4px #fff,0 0 18px #f7a8c4}',
      '.bp-dots{text-align:center;font-size:20px;letter-spacing:6px;margin:6px 0}',
      '.bp-swatch{height:44px;border-radius:12px;border:2px solid #eee;display:flex;align-items:center;justify-content:center;font-weight:800;color:#5b4a54;margin:6px 0}',
      '.bp-win{margin-top:12px;padding:14px;border-radius:16px;background:#fff3c4;border:2px solid #f2c94c;text-align:center;font-size:15px;line-height:1.6;color:#6d4c2f}',
      '.bp-hintbox{display:none;margin-top:10px;padding:10px 12px;border-radius:12px;background:#e8f4ff;border:1px solid #bcd8f5;font-size:13px;line-height:1.5;color:#2b4a6b}',
      '@media (max-width:420px){.bp-cell{font-size:18px}.bp-cell.bp-pipe{font-size:22px}.bp-title{font-size:18px}}'
    ].join('\n');
    document.head.appendChild(s);
  }

  function cleanup() {
    if (current && current.timer) { try { clearInterval(current.timer); } catch (e) {} }
    current = null;
  }

  function onKey(e) {
    if (!current || current.won || !current.handleKey) return;
    var k = e.key;
    if (k === 'ArrowUp' || k === 'ArrowDown' || k === 'ArrowLeft' || k === 'ArrowRight') {
      e.preventDefault();
      current.handleKey(k);
    }
  }

  function setStatus(msg) { if (current && current.statusEl) current.statusEl.textContent = msg || ''; }
  function bump() {
    if (!current) return;
    current.steps++;
    if (current.stepsEl) current.stepsEl.textContent = 'Bước: ' + current.steps;
  }
  function win() {
    if (!current || current.won) return;
    current.won = true;
    if (current.timer) { try { clearInterval(current.timer); } catch (e) {} }
    var meta = META[current.level];
    var msg = '🎉 Hoàn thành! Thỏ đã lấy lại ' + meta.name + ' ' + meta.emoji + ' sau ' + current.steps + ' bước. Giỏi quá đi mất!';
    if (current.level === 9) {
      msg = '🌹 Hồng Chu Sa nở rộ! Chúc mừng sinh nhật Lạc Văn Thanh! 🎂\n\nCó một lời tỏ tình giấu trong đóa hồng này: “Hoa rất đẹp, nhưng người làm ra khu vườn này còn đáng yêu hơn. Cảm ơn em đã chơi tới màn cuối — Sở Ly.” 💌';
    }
    if (current.winBox) {
      current.winBox.className = 'bp-win';
      current.winBox.textContent = msg;
      current.winBox.style.display = 'block';
    }
    setStatus('🎉 Đã thắng màn này!');
    var cb = current.onWin; var lv = current.level;
    try { cb(lv); } catch (e) {}
  }

  /* ---------- generic BFS on a grid ---------- */
  function bfs(rows, cols, isBlocked, start, goal) {
    var q = [{ r: start.r, c: start.c }];
    var seen = {}; seen[key(start.r, start.c)] = true;
    var parent = {}; parent[key(start.r, start.c)] = null;
    var dirs = [[0, 1], [1, 0], [0, -1], [-1, 0]];
    while (q.length) {
      var cur = q.shift();
      if (cur.r === goal.r && cur.c === goal.c) {
        var path = []; var k = key(cur.r, cur.c);
        while (parent[k]) { var p = parent[k]; path.unshift({ r: cur.r, c: cur.c }); cur = p; k = key(cur.r, cur.c); }
        return path;
      }
      for (var i = 0; i < dirs.length; i++) {
        var nr = cur.r + dirs[i][0], nc = cur.c + dirs[i][1];
        if (nr < 0 || nr >= rows || nc < 0 || nc >= cols) continue;
        if (isBlocked(nr, nc)) continue;
        var kk = key(nr, nc);
        if (seen[kk]) continue;
        seen[kk] = true; parent[kk] = { r: cur.r, c: cur.c }; q.push({ r: nr, c: nc });
      }
    }
    return null;
  }

  /* ---------- Level 1 : maze 7x7 ---------- */
  function initMaze(state) {
    var walls = { '0,2': 1, '1,0': 1, '1,3': 1, '1,4': 1, '1,5': 1, '2,5': 1, '3,1': 1, '3,2': 1, '3,3': 1, '3,5': 1, '4,3': 1, '5,0': 1, '5,1': 1, '5,3': 1, '5,4': 1, '5,5': 1 };
    var d = { r: 0, c: 0, walls: walls, goal: { r: 6, c: 6 } };
    state.data = d;
    function isWall(r, c) { return !!walls[key(r, c)]; }
    function draw() {
      state.board.innerHTML = '';
      var g = el('div', 'bp-grid'); g.style.gridTemplateColumns = 'repeat(7,1fr)'; state.board.appendChild(g);
      for (var r = 0; r < 7; r++) for (var c = 0; c < 7; c++) {
        (function (r, c) {
          var b = el('button', 'bp-cell');
          if (isWall(r, c)) { b.classList.add('bp-wall'); b.textContent = '🧱'; }
          else if (r === d.r && c === d.c) { b.classList.add('bp-rabbit'); b.textContent = '🐰'; }
          else if (r === 6 && c === 6) { b.classList.add('bp-goal'); b.textContent = '🌻'; }
          else b.textContent = '🌱';
          b.onclick = function () {
            if (state.won) return;
            if (Math.abs(r - d.r) + Math.abs(c - d.c) !== 1) { setStatus('Chỉ chạm ô kề bên thỏ thôi nhé!'); return; }
            move(r - d.r, c - d.c);
          };
          g.appendChild(b);
        })(r, c);
      }
    }
    function move(dr, dc) {
      var nr = d.r + dr, nc = d.c + dc;
      if (nr < 0 || nr >= 7 || nc < 0 || nc >= 7 || isWall(nr, nc)) { setStatus('Ối, có tường ở đó!'); return false; }
      d.r = nr; d.c = nc; bump(); draw();
      if (d.r === 6 && d.c === 6) win();
      return true;
    }
    state.handleKey = function (k) {
      if (k === 'ArrowUp') move(-1, 0); else if (k === 'ArrowDown') move(1, 0);
      else if (k === 'ArrowLeft') move(0, -1); else if (k === 'ArrowRight') move(0, 1);
    };
    state.hintFn = function () {
      var p = bfs(7, 7, isWall, { r: d.r, c: d.c }, d.goal);
      if (!p || !p.length) return STATIC_HINTS[1];
      return 'Bước tiếp theo: đi ' + dirName(p[0].r - d.r, p[0].c - d.c) + ' nhé. Còn ' + p.length + ' bước nữa là tới hoa 🌻.';
    };
    state.solveFn = function () {
      var p = bfs(7, 7, isWall, { r: d.r, c: d.c }, d.goal);
      if (!p || !p.length) return false;
      return move(p[0].r - d.r, p[0].c - d.c);
    };
    draw();
  }

  /* ---------- Level 2 : Sokoban 6x6 ---------- */
  function initSokoban(state) {
    var d = { pr: 1, pc: 1, cr: 3, cc: 2, sr: 3, sc: 4 };
    state.data = d;
    function isWall(r, c) {
      if (r <= 0 || r >= 5 || c <= 0 || c >= 5) return true;
      if ((r === 1 && c === 3) || (r === 4 && c === 2)) return true;
      return false;
    }
    function draw() {
      state.board.innerHTML = '';
      var g = el('div', 'bp-grid'); g.style.gridTemplateColumns = 'repeat(6,1fr)'; state.board.appendChild(g);
      for (var r = 0; r < 6; r++) for (var c = 0; c < 6; c++) {
        (function (r, c) {
          var b = el('button', 'bp-cell');
          if (isWall(r, c)) { b.classList.add('bp-wall'); b.textContent = '🧱'; }
          else if (r === d.pr && c === d.pc) { b.classList.add('bp-rabbit'); b.textContent = '🐰'; }
          else if (r === d.cr && c === d.cc) { b.classList.add('bp-crate'); b.textContent = (r === d.sr && c === d.sc) ? '📦✨' : '📦'; }
          else if (r === d.sr && c === d.sc) { b.classList.add('bp-switch'); b.textContent = '🎯'; }
          else b.textContent = '🌱';
          b.onclick = function () {
            if (state.won) return;
            if (Math.abs(r - d.pr) + Math.abs(c - d.pc) !== 1) { setStatus('Chỉ chạm ô kề bên thỏ thôi nhé!'); return; }
            move(r - d.pr, c - d.pc);
          };
          g.appendChild(b);
        })(r, c);
      }
    }
    function move(dr, dc) {
      var nr = d.pr + dr, nc = d.pc + dc;
      if (isWall(nr, nc)) { setStatus('Có tường ở đó!'); return false; }
      if (nr === d.cr && nc === d.cc) {
        var br = d.cr + dr, bc = d.cc + dc;
        if (isWall(br, bc)) { setStatus('Thùng bị kẹt, phía sau thùng không còn chỗ trống!'); return false; }
        d.cr = br; d.cc = bc; d.pr = nr; d.pc = nc; bump(); draw();
        if (d.cr === d.sr && d.cc === d.sc) win();
        return true;
      }
      d.pr = nr; d.pc = nc; bump(); draw(); return true;
    }
    function bfsSokoban() {
      var startKey = d.pr + ',' + d.pc + '|' + d.cr + ',' + d.cc;
      var q = [{ pr: d.pr, pc: d.pc, cr: d.cr, cc: d.cc, path: [] }];
      var seen = {}; seen[startKey] = true;
      var dirs = [[-1, 0], [1, 0], [0, -1], [0, 1]];
      while (q.length) {
        var cur = q.shift();
        if (cur.cr === d.sr && cur.cc === d.sc) return cur.path;
        for (var i = 0; i < dirs.length; i++) {
          var dr = dirs[i][0], dc = dirs[i][1];
          var nr = cur.pr + dr, nc = cur.pc + dc;
          if (isWall(nr, nc)) continue;
          var ncr = cur.cr, ncc = cur.cc;
          if (nr === cur.cr && nc === cur.cc) {
            ncr = cur.cr + dr; ncc = cur.cc + dc;
            if (isWall(ncr, ncc)) continue;
          }
          var kk = nr + ',' + nc + '|' + ncr + ',' + ncc;
          if (seen[kk]) continue;
          seen[kk] = true;
          q.push({ pr: nr, pc: nc, cr: ncr, cc: ncc, path: cur.path.concat([[dr, dc]]) });
        }
      }
      return null;
    }
    state.handleKey = function (k) {
      if (k === 'ArrowUp') move(-1, 0); else if (k === 'ArrowDown') move(1, 0);
      else if (k === 'ArrowLeft') move(0, -1); else if (k === 'ArrowRight') move(0, 1);
    };
    state.hintFn = function () {
      var p = bfsSokoban();
      if (!p || !p.length) return STATIC_HINTS[2];
      var mv = p[0];
      if (d.pr + mv[0] === d.cr && d.pc + mv[1] === d.cc) return 'Bước tiếp theo: đẩy thùng ' + dirName(mv[0], mv[1]) + ' nhé.';
      return 'Bước tiếp theo: thỏ đi ' + dirName(mv[0], mv[1]) + ' để vòng ra sau thùng. Còn ' + p.length + ' bước nữa là xong.';
    };
    state.solveFn = function () {
      var p = bfsSokoban();
      if (!p || !p.length) return false;
      return move(p[0][0], p[0][1]);
    };
    draw();
  }

  /* ---------- Level 3 : pipes 3x3 ---------- */
  function rotMask(m) { return ((m << 1) & 15) | ((m >> 3) & 1); }
  function maskChar(m) {
    var map = { 0: '·', 1: '▲', 2: '▶', 4: '▼', 8: '◀', 5: '│', 10: '─', 3: '└', 6: '┌', 12: '┐', 9: '┘', 15: '┼' };
    return map[m] || '✦';
  }
  function initPipes(state) {
    // tiles[r][c]: {kind, mask, sol}
    var tiles = [
      [{ kind: 'source', mask: 2, sol: 2 }, { kind: 'pipe', mask: 5, sol: 10 }, { kind: 'pipe', mask: 9, sol: 12 }],
      [{ kind: 'empty', mask: 0, sol: 0 }, { kind: 'empty', mask: 0, sol: 0 }, { kind: 'pipe', mask: 10, sol: 5 }],
      [{ kind: 'empty', mask: 0, sol: 0 }, { kind: 'empty', mask: 0, sol: 0 }, { kind: 'flower', mask: 1, sol: 1 }]
    ];
    state.data = { tiles: tiles };
    function connected() {
      var seen = {}; var q = [{ r: 0, c: 0 }]; seen['0,0'] = true;
      var dirs = [[-1, 0, 1, 4], [1, 0, 4, 1], [0, -1, 8, 2], [0, 1, 2, 8]];
      while (q.length) {
        var cur = q.shift();
        if (cur.r === 2 && cur.c === 2) return true;
        var m = tiles[cur.r][cur.c].mask;
        for (var i = 0; i < dirs.length; i++) {
          var dr = dirs[i][0], dc = dirs[i][1], bit = dirs[i][2], opp = dirs[i][3];
          if (!(m & bit)) continue;
          var nr = cur.r + dr, nc = cur.c + dc;
          if (nr < 0 || nr >= 3 || nc < 0 || nc >= 3) continue;
          if (!(tiles[nr][nc].mask & opp)) continue;
          var kk = key(nr, nc); if (seen[kk]) continue;
          seen[kk] = true; q.push({ r: nr, c: nc });
        }
      }
      return false;
    }
    function draw() {
      state.board.innerHTML = '';
      var g = el('div', 'bp-grid'); g.style.gridTemplateColumns = 'repeat(3,1fr)'; state.board.appendChild(g);
      for (var r = 0; r < 3; r++) for (var c = 0; c < 3; c++) {
        (function (r, c) {
          var t = tiles[r][c]; var b = el('button', 'bp-cell');
          if (t.kind === 'source') { b.textContent = '💧'; b.classList.add('bp-goal'); }
          else if (t.kind === 'flower') { b.textContent = '🌼'; b.classList.add('bp-goal'); }
          else if (t.kind === 'empty') { b.textContent = '🌱'; b.classList.add('bp-blank'); }
          else { b.textContent = maskChar(t.mask); b.classList.add('bp-pipe'); }
          b.onclick = function () {
            if (state.won || t.kind !== 'pipe') return;
            t.mask = rotMask(t.mask); bump(); draw();
            if (connected()) win(); else setStatus('Chưa nối được — thử xoay ống khác nhé.');
          };
          g.appendChild(b);
        })(r, c);
      }
    }
    function firstWrong() {
      for (var r = 0; r < 3; r++) for (var c = 0; c < 3; c++) {
        var t = tiles[r][c];
        if (t.kind === 'pipe' && t.mask !== t.sol) return { r: r, c: c, t: t };
      }
      return null;
    }
    function clicksToFix(t) {
      var m = t.mask, n = 0;
      while (m !== t.sol && n < 4) { m = rotMask(m); n++; }
      return n;
    }
    state.hintFn = function () {
      var w = firstWrong();
      if (!w) return 'Ống đã nối đúng rồi, kiểm tra lại đường nước nhé!';
      return 'Ống ở hàng ' + (w.r + 1) + ', cột ' + (w.c + 1) + ' đang sai hướng — xoay thêm ' + clicksToFix(w.t) + ' lần nữa là đúng.';
    };
    state.solveFn = function () {
      var w = firstWrong();
      if (!w) return false;
      w.t.mask = rotMask(w.t.mask); bump(); draw();
      if (connected()) win();
      return true;
    };
    draw();
  }

  /* ---------- Level 4 : sliding 3x3 ---------- */
  function initSliding(state) {
    var tiles = [1, 2, 3, 4, 5, 6, 7, 8, 0];
    // Shuffle by 14 random legal blank moves from the solved state (always solvable).
    var blank = 8, last = -1;
    for (var s = 0; s < 14; s++) {
      var opts = [];
      var br = Math.floor(blank / 3), bc = blank % 3;
      if (br > 0) opts.push(blank - 3); if (br < 2) opts.push(blank + 3);
      if (bc > 0) opts.push(blank - 1); if (bc < 2) opts.push(blank + 1);
      opts = opts.filter(function (x) { return x !== last; });
      var pick = opts[Math.floor(Math.random() * opts.length)];
      tiles[blank] = tiles[pick]; tiles[pick] = 0; last = blank; blank = pick;
    }
    state.data = { tiles: tiles };
    function solved() {
      for (var i = 0; i < 8; i++) if (tiles[i] !== i + 1) return false;
      return tiles[8] === 0;
    }
    function draw() {
      state.board.innerHTML = '';
      var g = el('div', 'bp-grid'); g.style.gridTemplateColumns = 'repeat(3,1fr)'; state.board.appendChild(g);
      for (var i = 0; i < 9; i++) {
        (function (i) {
          var b = el('button', 'bp-cell');
          if (tiles[i] === 0) { b.classList.add('bp-blank'); b.textContent = ''; }
          else { b.classList.add('bp-tile'); b.textContent = tiles[i] + ' 🌸'; }
          b.onclick = function () { slide(i); };
          g.appendChild(b);
        })(i);
      }
    }
    function slide(i) {
      if (state.won) return false;
      var blankIdx = tiles.indexOf(0);
      var r1 = Math.floor(i / 3), c1 = i % 3, r2 = Math.floor(blankIdx / 3), c2 = blankIdx % 3;
      if (Math.abs(r1 - r2) + Math.abs(c1 - c2) !== 1) { setStatus('Chỉ trượt mảnh kề ô trống thôi nhé!'); return false; }
      tiles[blankIdx] = tiles[i]; tiles[i] = 0; bump(); draw();
      if (solved()) win();
      return true;
    }
    function manhattan(t) {
      var sum = 0;
      for (var i = 0; i < 9; i++) {
        var v = t[i]; if (!v) continue;
        var gr = Math.floor((v - 1) / 3), gc = (v - 1) % 3;
        sum += Math.abs(Math.floor(i / 3) - gr) + Math.abs((i % 3) - gc);
      }
      return sum;
    }
    function aStarFirst() {
      // A* from current tiles to solved; returns index of tile to slide first, or null.
      var startKey = tiles.join(',');
      var open = [{ t: tiles.slice(), g: 0, f: manhattan(tiles), first: null, key: startKey }];
      var best = {}; best[startKey] = 0;
      var iter = 0;
      while (open.length && iter < 20000) {
        iter++;
        var bi = 0;
        for (var i = 1; i < open.length; i++) if (open[i].f < open[bi].f) bi = i;
        var node = open.splice(bi, 1)[0];
        if (manhattan(node.t) === 0) return node.first;
        var blankIdx = node.t.indexOf(0);
        var br = Math.floor(blankIdx / 3), bc = blankIdx % 3;
        var moves = [];
        if (br > 0) moves.push(blankIdx - 3); if (br < 2) moves.push(blankIdx + 3);
        if (bc > 0) moves.push(blankIdx - 1); if (bc < 2) moves.push(blankIdx + 1);
        for (var j = 0; j < moves.length; j++) {
          var nt = node.t.slice(); nt[blankIdx] = nt[moves[j]]; nt[moves[j]] = 0;
          var kk = nt.join(',');
          if (best[kk] !== undefined && best[kk] <= node.g + 1) continue;
          best[kk] = node.g + 1;
          open.push({ t: nt, g: node.g + 1, f: node.g + 1 + manhattan(nt), first: node.first === null ? moves[j] : node.first, key: kk });
        }
      }
      return null;
    }
    state.handleKey = function (k) {
      // Arrow moves the blank in that direction (the tile on that side slides in).
      var blankIdx = tiles.indexOf(0);
      var target = -1;
      if (k === 'ArrowUp' && blankIdx >= 3) target = blankIdx - 3;
      else if (k === 'ArrowDown' && blankIdx < 6) target = blankIdx + 3;
      else if (k === 'ArrowLeft' && blankIdx % 3 > 0) target = blankIdx - 1;
      else if (k === 'ArrowRight' && blankIdx % 3 < 2) target = blankIdx + 1;
      if (target >= 0) slide(target);
    };
    state.hintFn = function () {
      var f = aStarFirst();
      if (f === null || f === undefined) return STATIC_HINTS[4];
      return 'Trượt ô số ' + tiles[f] + ' vào ô trống là một bước đúng hướng đó.';
    };
    state.solveFn = function () {
      var f = aStarFirst();
      if (f === null || f === undefined) return false;
      return slide(f);
    };
    draw();
  }

  /* ---------- Level 5 : light colour mixing ---------- */
  function initColour(state) {
    var targets = [
      { name: 'Vàng', hex: '#ffd93d', need: { r: true, g: true, b: false }, recipe: 'Đỏ + Xanh lá' },
      { name: 'Tím', hex: '#b388ff', need: { r: true, g: false, b: true }, recipe: 'Đỏ + Xanh dương' },
      { name: 'Xanh ngọc', hex: '#4dd0e1', need: { r: false, g: true, b: true }, recipe: 'Xanh lá + Xanh dương' },
      { name: 'Trắng', hex: '#ffffff', need: { r: true, g: true, b: true }, recipe: 'Đỏ + Xanh lá + Xanh dương' }
    ];
    var target = targets[Math.floor(Math.random() * targets.length)];
    var d = { target: target, on: { r: false, g: false, b: false } };
    state.data = d;
    function mixedHex() {
      var r = d.on.r ? 255 : 60, g = d.on.g ? 220 : 60, b = d.on.b ? 255 : 60;
      if (!d.on.r && !d.on.g && !d.on.b) return '#5b4a54';
      return 'rgb(' + r + ',' + g + ',' + b + ')';
    }
    function draw() {
      state.board.innerHTML = '';
      var t = el('div', 'bp-swatch', '🎯 Màu đích: ' + d.target.name + ' — ' + d.target.recipe);
      t.style.background = d.target.hex; state.board.appendChild(t);
      var p = el('div', 'bp-swatch', '💡 Màu hiện tại của bạn');
      p.style.background = mixedHex(); p.style.color = '#fff'; p.style.textShadow = '0 1px 2px rgba(0,0,0,.4)';
      state.board.appendChild(p);
      var row = el('div', 'bp-note-row'); state.board.appendChild(row);
      var defs = [{ k: 'r', label: '🔴 Đỏ', bg: '#ff6b6b' }, { k: 'g', label: '🟢 Xanh lá', bg: '#51cf66' }, { k: 'b', label: '🔵 Xanh dương', bg: '#4dabf7' }];
      defs.forEach(function (def) {
        var b = el('button', 'bp-note', def.label + (d.on[def.k] ? ' ✓' : ''));
        b.style.background = def.bg; b.style.width = 'auto'; b.style.padding = '0 10px'; b.style.fontSize = '14px'; b.style.height = '52px';
        b.style.opacity = d.on[def.k] ? '1' : '0.55';
        b.onclick = function () {
          if (state.won) return;
          d.on[def.k] = !d.on[def.k]; bump(); draw();
          if (d.on.r === d.target.need.r && d.on.g === d.target.need.g && d.on.b === d.target.need.b) win();
          else setStatus('Chưa đúng màu đích — xem lại công thức nhé.');
        };
        row.appendChild(b);
      });
    }
    state.hintFn = function () {
      return 'Màu đích là ' + d.target.name + ': bật ' + d.target.recipe + ' và tắt các đèn còn lại.';
    };
    state.solveFn = function () {
      var keys = ['r', 'g', 'b'];
      for (var i = 0; i < keys.length; i++) {
        if (d.on[keys[i]] !== d.target.need[keys[i]]) {
          d.on[keys[i]] = d.target.need[keys[i]]; bump(); draw();
          if (d.on.r === d.target.need.r && d.on.g === d.target.need.g && d.on.b === d.target.need.b) win();
          return true;
        }
      }
      return false;
    };
    draw();
  }

  /* ---------- Level 6 : avoid moving thorns ---------- */
  function initThorns(state) {
    var d = { r: 5, c: 0, goal: { r: 0, c: 5 }, thorns: [{ r: 2, c: 0, dir: 1 }, { r: 3, c: 5, dir: -1 }, { r: 4, c: 1, dir: 1 }] };
    state.data = d;
    function thornAt(r, c) {
      for (var i = 0; i < d.thorns.length; i++) if (d.thorns[i].r === r && d.thorns[i].c === c) return true;
      return false;
    }
    function draw() {
      state.board.innerHTML = '';
      var g = el('div', 'bp-grid'); g.style.gridTemplateColumns = 'repeat(6,1fr)'; state.board.appendChild(g);
      for (var r = 0; r < 6; r++) for (var c = 0; c < 6; c++) {
        (function (r, c) {
          var b = el('button', 'bp-cell');
          if (thornAt(r, c)) { b.classList.add('bp-thorn'); b.textContent = '🌵'; }
          else if (r === d.r && c === d.c) { b.classList.add('bp-rabbit'); b.textContent = '🐰'; }
          else if (r === 0 && c === 5) { b.classList.add('bp-goal'); b.textContent = '🌷'; }
          else b.textContent = '🌱';
          b.onclick = function () {
            if (state.won) return;
            if (Math.abs(r - d.r) + Math.abs(c - d.c) !== 1) { setStatus('Chỉ chạm ô kề bên thỏ thôi nhé!'); return; }
            move(r - d.r, c - d.c);
          };
          g.appendChild(b);
        })(r, c);
      }
    }
    function resetToStart(msg) {
      d.r = 5; d.c = 0; setStatus(msg); draw();
    }
    function move(dr, dc) {
      var nr = d.r + dr, nc = d.c + dc;
      if (nr < 0 || nr >= 6 || nc < 0 || nc >= 6) { setStatus('Ra khỏi vườn rồi!'); return false; }
      d.r = nr; d.c = nc; bump();
      if (thornAt(nr, nc)) { resetToStart('Ối! Chạm gai rồi — thỏ quay về điểm bắt đầu.'); return true; }
      draw();
      if (d.r === 0 && d.c === 5) win();
      return true;
    }
    function tick() {
      if (!state || state.won) return;
      for (var i = 0; i < d.thorns.length; i++) {
        var t = d.thorns[i]; t.c += t.dir;
        if (t.c >= 5) { t.c = 5; t.dir = -1; } else if (t.c <= 0) { t.c = 0; t.dir = 1; }
      }
      if (thornAt(d.r, d.c)) { resetToStart('Gai di chuyển tới chỗ thỏ — quay về điểm bắt đầu nhé!'); return; }
      draw();
    }
    state.handleKey = function (k) {
      if (k === 'ArrowUp') move(-1, 0); else if (k === 'ArrowDown') move(1, 0);
      else if (k === 'ArrowLeft') move(0, -1); else if (k === 'ArrowRight') move(0, 1);
    };
    state.hintFn = function () {
      var p = bfs(6, 6, function (r, c) { return thornAt(r, c); }, { r: d.r, c: d.c }, d.goal);
      if (!p || !p.length) return 'Gai đang chắn đường — đứng yên chờ một nhịp rồi hãy bước.';
      return 'Bước tiếp theo: đi ' + dirName(p[0].r - d.r, p[0].c - d.c) + ' (tránh ô có gai). Còn ' + p.length + ' bước nữa là tới hoa 🌷.';
    };
    state.solveFn = function () {
      var p = bfs(6, 6, function (r, c) { return thornAt(r, c); }, { r: d.r, c: d.c }, d.goal);
      if (!p || !p.length) return false;
      return move(p[0].r - d.r, p[0].c - d.c);
    };
    state.timer = setInterval(tick, 900);
    draw();
  }

  /* ---------- Level 7 : gears ---------- */
  function initGears(state) {
    var dirs = ['↑', '→', '↓', '←'];
    var gears = [
      { cur: 2, target: 1 }, { cur: 0, target: 2 },
      { cur: 1, target: 3 }, { cur: 3, target: 0 }
    ];
    state.data = { gears: gears, dirs: dirs };
    function draw() {
      state.board.innerHTML = '';
      var g = el('div', 'bp-grid'); g.style.gridTemplateColumns = 'repeat(2,1fr)'; state.board.appendChild(g);
      gears.forEach(function (gr, i) {
        var b = el('button', 'bp-cell bp-gear');
        b.innerHTML = '⚙️ ' + dirs[gr.cur] + '<small>Bánh răng ' + (i + 1) + ' — đích: ' + dirs[gr.target] + '</small>';
        b.onclick = function () {
          if (state.won) return;
          gr.cur = (gr.cur + 1) % 4; bump(); draw();
          if (gears.every(function (x) { return x.cur === x.target; })) win();
          else setStatus('Bánh răng ' + (i + 1) + ' đang chỉ ' + dirs[gr.cur] + ', đích là ' + dirs[gr.target] + '.');
        };
        g.appendChild(b);
      });
    }
    function clicksNeeded(gr) { return (gr.target - gr.cur + 4) % 4; }
    state.hintFn = function () {
      for (var i = 0; i < gears.length; i++) {
        if (gears[i].cur !== gears[i].target) return 'Bánh răng ' + (i + 1) + ' đang chỉ ' + dirs[gears[i].cur] + ' — xoay thêm ' + clicksNeeded(gears[i]) + ' lần để chỉ ' + dirs[gears[i].target] + '.';
      }
      return 'Tất cả bánh răng đã khớp rồi!';
    };
    state.solveFn = function () {
      for (var i = 0; i < gears.length; i++) {
        if (gears[i].cur !== gears[i].target) {
          gears[i].cur = (gears[i].cur + 1) % 4; bump(); draw();
          if (gears.every(function (x) { return x.cur === x.target; })) win();
          return true;
        }
      }
      return false;
    };
    draw();
  }

  /* ---------- Level 8 : sound sequence ---------- */
  function beep(freq, dur) {
    try {
      if (typeof window === 'undefined' || !window.AudioContext && !window.webkitAudioContext) return;
      if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      if (audioCtx.state === 'suspended') audioCtx.resume();
      var o = audioCtx.createOscillator(), g = audioCtx.createGain();
      o.type = 'sine'; o.frequency.value = freq;
      g.gain.setValueAtTime(0.0001, audioCtx.currentTime);
      g.gain.exponentialRampToValueAtTime(0.25, audioCtx.currentTime + 0.03);
      g.gain.exponentialRampToValueAtTime(0.0001, audioCtx.currentTime + (dur || 0.45));
      o.connect(g); g.connect(audioCtx.destination);
      o.start(); o.stop(audioCtx.currentTime + (dur || 0.45));
    } catch (e) {}
  }
  function initSound(state) {
    var notes = [
      { name: 'Đô', freq: 261.63, color: '#ff8fa3', emoji: '🔴' },
      { name: 'Rê', freq: 293.66, color: '#ffb703', emoji: '🟠' },
      { name: 'Mi', freq: 329.63, color: '#80ed99', emoji: '🟢' },
      { name: 'Son', freq: 392.0, color: '#8ecae6', emoji: '🔵' }
    ];
    var seq = [];
    for (var i = 0; i < 4; i++) seq.push(Math.floor(Math.random() * 4));
    var d = { notes: notes, seq: seq, input: [], playing: false };
    state.data = d;
    var noteBtns = [];
    function draw() {
      state.board.innerHTML = '';
      var dots = el('div', 'bp-dots', d.input.map(function (idx) { return notes[idx].emoji; }).join(' ') || '○ ○ ○ ○');
      state.board.appendChild(dots);
      var listen = el('button', 'bp-btn bp-wide', '🔊 Nghe lại dãy 4 nốt');
      listen.onclick = function () { playSeq(); };
      state.board.appendChild(listen);
      var row = el('div', 'bp-note-row'); state.board.appendChild(row);
      noteBtns = [];
      notes.forEach(function (n, idx) {
        var b = el('button', 'bp-note', n.emoji + '<br><span style="font-size:12px">' + n.name + '</span>');
        b.style.background = n.color;
        b.onclick = function () { press(idx, b); };
        noteBtns.push(b); row.appendChild(b);
      });
      var tip = el('div', 'bp-status', 'Đã bấm đúng ' + d.input.length + '/4 nốt. Bấm sai thì bấm lại từ đầu nhé!');
      state.board.appendChild(tip);
    }
    function flash(idx) {
      var b = noteBtns[idx]; if (!b) return;
      b.classList.add('bp-flash'); setTimeout(function () { b.classList.remove('bp-flash'); }, 420);
    }
    function playSeq() {
      if (d.playing || state.won) return;
      d.playing = true; d.input = []; draw(); setStatus('Đang phát dãy nhạc… nghe kỹ nhé!');
      d.seq.forEach(function (idx, i) {
        setTimeout(function () { beep(notes[idx].freq, 0.45); flash(idx); }, 350 + i * 560);
      });
      setTimeout(function () { d.playing = false; setStatus('Tới lượt bạn bấm lại 4 nốt theo đúng thứ tự!'); }, 350 + 4 * 560);
    }
    function press(idx, btn) {
      if (state.won || d.playing) return;
      beep(notes[idx].freq, 0.4); flash(idx);
      d.input.push(idx); bump();
      if (d.input.length === 4) {
        var ok = d.input.every(function (v, i) { return v === d.seq[i]; });
        if (ok) { draw(); win(); return; }
        setStatus('Chưa đúng thứ tự — nghe lại rồi bấm lại từ đầu nhé!');
        d.input = [];
        setTimeout(function () { if (!state.won) draw(); }, 500);
        return;
      }
      draw();
    }
    state.hintFn = function () {
      var n = d.input.length;
      // If the current input is not a prefix of the sequence, the next useful hint is the first note.
      var isPrefix = d.input.every(function (v, i) { return v === d.seq[i]; });
      var pos = isPrefix ? n : 0;
      if (pos >= 4) return 'Đã đủ 4 nốt rồi!';
      var note = notes[d.seq[pos]];
      return 'Nốt thứ ' + (pos + 1) + ' là ' + note.name + ' ' + note.emoji + ' (' + note.color + '). Bấm “Nghe lại dãy” để kiểm tra tai nhé!';
    };
    state.solveFn = function () {
      var isPrefix = d.input.every(function (v, i) { return v === d.seq[i]; });
      if (!isPrefix) d.input = [];
      if (d.input.length >= 4) return false;
      var next = d.seq[d.input.length];
      beep(notes[next].freq, 0.4); flash(next);
      d.input.push(next); bump();
      if (d.input.length === 4) { draw(); win(); return true; }
      draw(); return true;
    };
    draw();
  }

  /* ---------- Level 9 : final — maze + switch + 1 gear ---------- */
  function initFinal(state) {
    var walls = { '1,1': 1, '1,3': 1, '3,1': 1, '3,3': 1 };
    var dirs = ['↑', '→', '↓', '←'];
    var d = { r: 0, c: 0, walls: walls, phase: 'maze', gearCur: 2, gearTarget: 0, dirs: dirs };
    state.data = d;
    function isWall(r, c) { return !!walls[key(r, c)]; }
    function draw() {
      state.board.innerHTML = '';
      if (d.phase === 'maze') {
        var g = el('div', 'bp-grid'); g.style.gridTemplateColumns = 'repeat(5,1fr)'; state.board.appendChild(g);
        for (var r = 0; r < 5; r++) for (var c = 0; c < 5; c++) {
          (function (r, c) {
            var b = el('button', 'bp-cell');
            if (isWall(r, c)) { b.classList.add('bp-wall'); b.textContent = '🧱'; }
            else if (r === d.r && c === d.c) { b.classList.add('bp-rabbit'); b.textContent = '🐰'; }
            else if (r === 4 && c === 4) { b.classList.add('bp-switch'); b.textContent = '🔘'; }
            else b.textContent = '🌱';
            b.onclick = function () {
              if (state.won) return;
              if (Math.abs(r - d.r) + Math.abs(c - d.c) !== 1) { setStatus('Chỉ chạm ô kề bên thỏ thôi nhé!'); return; }
              move(r - d.r, c - d.c);
            };
            g.appendChild(b);
          })(r, c);
        }
      } else {
        var box = el('div', '', '<div style="text-align:center;font-size:15px;margin:8px 0">🔘 Công tắc đã bật! Giờ xoay bánh răng cho chỉ lên trên ⬆</div>');
        state.board.appendChild(box);
        var b = el('button', 'bp-cell bp-gear', '⚙️ ' + dirs[d.gearCur] + '<small>Đích: ⬆ (lên trên)</small>');
        b.style.maxWidth = '180px'; b.style.margin = '0 auto'; b.style.aspectRatio = '1/1'; b.style.width = '180px';
        b.onclick = function () {
          if (state.won) return;
          d.gearCur = (d.gearCur + 1) % 4; bump(); draw();
          if (d.gearCur === d.gearTarget) win();
        };
        state.board.appendChild(b);
      }
    }
    function move(dr, dc) {
      var nr = d.r + dr, nc = d.c + dc;
      if (nr < 0 || nr >= 5 || nc < 0 || nc >= 5 || isWall(nr, nc)) { setStatus('Có tường ở đó!'); return false; }
      d.r = nr; d.c = nc; bump(); draw();
      if (d.r === 4 && d.c === 4) {
        d.phase = 'gear'; setStatus('Đã bật công tắc! Giờ xoay bánh răng nhé.'); draw();
      }
      return true;
    }
    state.handleKey = function (k) {
      if (d.phase !== 'maze') return;
      if (k === 'ArrowUp') move(-1, 0); else if (k === 'ArrowDown') move(1, 0);
      else if (k === 'ArrowLeft') move(0, -1); else if (k === 'ArrowRight') move(0, 1);
    };
    state.hintFn = function () {
      if (d.phase === 'gear') {
        var need = (d.gearTarget - d.gearCur + 4) % 4;
        return 'Bánh răng đang chỉ ' + dirs[d.gearCur] + ' — xoay thêm ' + need + ' lần để chỉ lên trên ⬆ là hồng nở!';
      }
      var p = bfs(5, 5, isWall, { r: d.r, c: d.c }, { r: 4, c: 4 });
      if (!p || !p.length) return STATIC_HINTS[9];
      return 'Trong mê cung, bước tiếp theo: đi ' + dirName(p[0].r - d.r, p[0].c - d.c) + ' tới công tắc 🔘.';
    };
    state.solveFn = function () {
      if (d.phase === 'gear') {
        d.gearCur = (d.gearCur + 1) % 4; bump(); draw();
        if (d.gearCur === d.gearTarget) win();
        return true;
      }
      var p = bfs(5, 5, isWall, { r: d.r, c: d.c }, { r: 4, c: 4 });
      if (!p || !p.length) return false;
      return move(p[0].r - d.r, p[0].c - d.c);
    };
    draw();
  }

  var INIT = { 1: initMaze, 2: initSokoban, 3: initPipes, 4: initSliding, 5: initColour, 6: initThorns, 7: initGears, 8: initSound, 9: initFinal };

  function render(level, container, onWin) {
    if (typeof document === 'undefined' || !container) return false;
    level = Number(level) || 1;
    if (level < 1 || level > 9) level = 1;
    ensureStyle();
    cleanup();
    var meta = META[level];
    var st = {
      level: level, container: container,
      onWin: typeof onWin === 'function' ? onWin : function () {},
      won: false, steps: 0, data: null, timer: null,
      board: null, statusEl: null, stepsEl: null, winBox: null, hintBox: null,
      handleKey: null, hintFn: null, solveFn: null
    };
    current = st;
    container.innerHTML = '';
    var wrap = el('div', 'bp-wrap');
    wrap.appendChild(el('div', 'bp-title', meta.emoji + ' ' + meta.title));
    wrap.appendChild(el('div', 'bp-instr', meta.instr));
    var metaRow = el('div', 'bp-meta');
    metaRow.appendChild(el('span', '', '🌸 Màn ' + level + ' / 9 — ' + meta.name));
    var stepsEl = el('span', '', 'Bước: 0'); st.stepsEl = stepsEl; metaRow.appendChild(stepsEl);
    wrap.appendChild(metaRow);
    var board = el('div', 'bp-board'); st.board = board; wrap.appendChild(board);
    var statusEl = el('div', 'bp-status', 'Chúc bạn chơi vui! 🐰'); st.statusEl = statusEl; wrap.appendChild(statusEl);
    var controls = el('div', 'bp-controls');
    var hintBtn = el('button', 'bp-btn', '💡 Gợi ý');
    hintBtn.onclick = function () {
      if (typeof window !== 'undefined' && window.BunnyHint && typeof window.BunnyHint.openHint === 'function') {
        try { window.BunnyHint.openHint(level, function () { try { solveStep(level); } catch (e) {} }); } catch (e) {}
      } else {
        st.hintBox.textContent = getHint(level);
        st.hintBox.style.display = 'block';
      }
    };
    var resetBtn = el('button', 'bp-btn bp-secondary', '↺ Làm lại');
    resetBtn.onclick = function () { render(level, container, st.onWin); };
    controls.appendChild(hintBtn); controls.appendChild(resetBtn);
    wrap.appendChild(controls);
    var hintBox = el('div', 'bp-hintbox'); st.hintBox = hintBox; wrap.appendChild(hintBox);
    var winBox = el('div', 'bp-win'); winBox.style.display = 'none'; st.winBox = winBox; wrap.appendChild(winBox);
    container.appendChild(wrap);
    if (!keyBound) { document.addEventListener('keydown', onKey); keyBound = true; }
    INIT[level](st);
    return true;
  }

  function getHint(level) {
    level = Number(level) || (current ? current.level : 1);
    if (current && current.level === level && typeof current.hintFn === 'function') {
      try { return current.hintFn(); } catch (e) {}
    }
    return STATIC_HINTS[level] || 'Thử từng bước nhỏ, đừng vội — gợi ý sẽ tới khi bạn cần.';
  }

  function solveStep(level) {
    level = Number(level) || (current ? current.level : 1);
    if (!current || current.level !== level || current.won) return false;
    if (typeof current.solveFn === 'function') {
      try { return !!current.solveFn(); } catch (e) { return false; }
    }
    return false;
  }

  window.BunnyPuzzles = { render: render, getHint: getHint, solveStep: solveStep };
})();
