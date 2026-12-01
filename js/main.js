/* Bunny Garden — Lạc Văn Thanh Edition
 * Agent Core: state machine + luồng chơi chính (vườn -> chuột chũi -> đố
 * -> voice khen -> thiệp hoa -> mở khóa màn tiếp).
 *
 * Các module khác (đã tích hợp, vẫn có fallback nếu thiếu):
 * - window.BunnyPuzzles.render(levelId, container, onWin)
 * - window.BunnyHint.openHint(levelId, onHintSolved) // tự vẽ overlay riêng
 * - window.BunnyVoice.playPraise() // TTS vi-VN, không cần file mp3
 * - window.BunnyCard.render(levelId, container, onDone(chosenText))
 *
 * Tiến độ lưu ở localStorage key "bunnybloom_progress":
 *   { unlockedLevel: number (màn cao nhất được mở, mặc định 1),
 *     completed: [id các màn đã qua], cards: { [levelId]: { presetIndex, text } } }
 */
(function () {
  'use strict';

  var STORAGE_KEY = 'bunnybloom_progress';

  /* ---------- tiện ích ---------- */

  function $(id) {
    return document.getElementById(id);
  }

  function hasFn(obj, name) {
    return !!(obj && typeof obj[name] === 'function');
  }

  function safeCall(fn) {
    try {
      fn();
    } catch (err) {
      /* Module khác lỗi thì luồng chính vẫn phải đi tiếp được. */
    }
  }

  /* ---------- tiến độ (localStorage) ---------- */

  function defaultProgress() {
    return { unlockedLevel: 1, completed: [], cards: {} };
  }

  function loadProgress() {
    try {
      var raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) {
        return defaultProgress();
      }
      var parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== 'object') {
        return defaultProgress();
      }
      return {
        unlockedLevel:
          typeof parsed.unlockedLevel === 'number' && parsed.unlockedLevel >= 1
            ? Math.min(9, Math.floor(parsed.unlockedLevel))
            : 1,
        completed: Array.isArray(parsed.completed)
          ? parsed.completed.filter(function (n) {
              return typeof n === 'number';
            })
          : [],
        cards:
          parsed.cards && typeof parsed.cards === 'object' ? parsed.cards : {}
      };
    } catch (err) {
      return defaultProgress();
    }
  }

  function saveProgress() {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state.progress));
    } catch (err) {
      /* localStorage đầy / bị chặn: game vẫn chơi được trong phiên này. */
    }
  }

  /* ---------- state ---------- */

  var state = {
    gameState: 'GARDEN_IDLE',
    currentLevel: 1,
    progress: loadProgress(),
    garden: { planted: false, waterCount: 0, bloomed: false },
    moleTimer: null,
    previousState: null,
    praise: null
  };

  function setState(next) {
    state.gameState = next;
    if (document.body) {
      document.body.setAttribute('data-game-state', next);
    }
  }

  function getLevel(n) {
    if (!window.BUNNY_DATA || !Array.isArray(window.BUNNY_DATA.levels)) {
      return null;
    }
    var id = Number(n);
    for (var i = 0; i < window.BUNNY_DATA.levels.length; i++) {
      if (window.BUNNY_DATA.levels[i].id === id) {
        return window.BUNNY_DATA.levels[i];
      }
    }
    return null;
  }

  function isUnlocked(n) {
    return Number(n) <= (state.progress.unlockedLevel || 1);
  }

  /* ---------- chuyển màn hình ---------- */

  var SCREENS = ['level-select', 'garden-screen', 'puzzle-screen', 'card-screen'];

  function showScreen(id) {
    SCREENS.forEach(function (screenId) {
      var el = $(screenId);
      if (el) {
        el.classList.toggle('hidden', screenId !== id);
      }
    });
  }

  function showLevelSelect() {
    clearMoleTimer();
    setState('GARDEN_IDLE');
    renderLevelSelect();
    showScreen('level-select');
  }

  /* ---------- màn chọn level ---------- */

  function renderLevelSelect() {
    var grid = $('level-grid');
    var text = $('progress-text');
    if (!grid || !window.BUNNY_DATA) {
      return;
    }
    grid.innerHTML = '';
    window.BUNNY_DATA.levels.forEach(function (level) {
      var unlocked = isUnlocked(level.id);
      var done = state.progress.completed.indexOf(level.id) !== -1;
      var card = document.createElement('button');
      card.type = 'button';
      card.className = 'level-card' + (unlocked ? '' : ' locked') + (done ? ' completed' : '');
      card.disabled = !unlocked;
      card.setAttribute('data-level', String(level.id));
      card.innerHTML =
        '<span class="level-emoji">' + level.emoji + '</span>' +
        '<span class="level-name">Màn ' + level.id + ' — ' + level.flower + '</span>' +
        '<span class="level-puzzle">' + level.puzzleType + '</span>' +
        '<span class="level-tone">' + level.tone + '</span>' +
        '<span class="level-status">' +
        (done ? '✅ Đã hoàn thành' : unlocked ? '🌱 Chơi ngay' : '🔒 Chưa mở khóa') +
        '</span>';
      card.addEventListener('click', function () {
        startLevel(level.id);
      });
      grid.appendChild(card);
    });
    if (text) {
      text.textContent =
        'Đã hoàn thành ' +
        state.progress.completed.length +
        '/9 màn • Đang mở khóa đến màn ' +
        state.progress.unlockedLevel +
        '.';
    }
  }

  /* ---------- Giai đoạn 1: vườn (gieo hạt + tưới nước) ---------- */

  function startLevel(n) {
    var level = getLevel(n);
    if (!level) {
      return;
    }
    if (!isUnlocked(level.id)) {
      var text = $('progress-text');
      if (text) {
        text.textContent =
          'Màn ' + level.id + ' (' + level.flower + ') chưa mở khóa. Hãy hoàn thành màn ' +
          (level.id - 1) + ' trước nhé!';
      }
      return;
    }
    state.currentLevel = level.id;
    showGarden(level);
  }

  function showGarden(level) {
    level = level || getLevel(state.currentLevel);
    if (!level) {
      return;
    }
    state.currentLevel = level.id;
    clearMoleTimer();
    state.garden = { planted: false, waterCount: 0, bloomed: false };
    setState('GARDEN_IDLE');

    var title = $('garden-title');
    if (title) {
      title.textContent = 'Màn ' + level.id + ' — ' + level.flower + ' ' + level.emoji;
    }
    var instruction = $('garden-instruction');
    if (instruction) {
      instruction.textContent =
        'Kéo hạt giống vào luống đất (hoặc chạm vào hạt rồi chạm vào luống), sau đó chạm để tưới nước nhé!';
    }
    var seedLabel = $('seed-label');
    if (seedLabel) {
      seedLabel.textContent = 'Hạt giống ' + level.flower;
    }
    var seed = $('seed');
    if (seed) {
      seed.classList.remove('hidden', 'selected', 'planted');
      seed.style.transform = '';
    }
    var plantSpot = $('plant-spot');
    if (plantSpot) {
      plantSpot.textContent = '';
      plantSpot.classList.remove('sprout', 'bloomed');
    }
    var waterButton = $('water-button');
    if (waterButton) {
      waterButton.disabled = true;
      waterButton.textContent = '💧 Tưới nước';
    }
    var flowerStage = $('flower-stage');
    if (flowerStage) {
      flowerStage.innerHTML = '';
    }
    var moleStage = $('mole-stage');
    if (moleStage) {
      moleStage.innerHTML = '';
    }
    var goUnderground = $('go-underground');
    if (goUnderground) {
      goUnderground.classList.add('hidden');
    }
    setGardenStatus('Thỏ con đang chờ bạn gieo hạt...');
    showScreen('garden-screen');
  }

  function setGardenStatus(message) {
    var el = $('garden-status');
    if (el) {
      el.textContent = message;
    }
  }

  function plantSeed() {
    if (state.garden.planted || state.gameState !== 'GARDEN_IDLE') {
      return;
    }
    state.garden.planted = true;
    setState('SEED_PLANTED');
    var plantSpot = $('plant-spot');
    if (plantSpot) {
      plantSpot.textContent = '🌱';
      plantSpot.classList.add('sprout');
    }
    var seed = $('seed');
    if (seed) {
      seed.classList.add('planted');
      seed.style.transform = '';
    }
    var waterButton = $('water-button');
    if (waterButton) {
      waterButton.disabled = false;
    }
    setGardenStatus('Hạt giống đã gieo! Chạm nút "Tưới nước" nào.');
  }

  function waterPlant() {
    if (!state.garden.planted || state.garden.bloomed) {
      return;
    }
    state.garden.waterCount += 1;
    var plantSpot = $('plant-spot');
    if (state.garden.waterCount === 1) {
      if (plantSpot) {
        plantSpot.textContent = '🌿';
      }
      setGardenStatus('Mầm non đang vươn lên... Tưới thêm một lần nữa để hoa nở nhé!');
      return;
    }
    bloomFlower();
  }

  function bloomFlower() {
    var level = getLevel(state.currentLevel);
    if (!level) {
      return;
    }
    state.garden.bloomed = true;
    var plantSpot = $('plant-spot');
    if (plantSpot) {
      plantSpot.textContent = level.emoji;
      plantSpot.classList.add('bloomed');
    }
    var flowerStage = $('flower-stage');
    if (flowerStage) {
      flowerStage.innerHTML =
        '<div class="bloom">' + level.emoji + '</div>' +
        '<p>✨ ' + level.flower + ' đã nở rộ! ✨</p>';
    }
    var waterButton = $('water-button');
    if (waterButton) {
      waterButton.disabled = true;
    }
    setGardenStatus(level.flower + ' nở đẹp quá!');
    window.setTimeout(moleSteal, 1200);
  }

  /* ---------- Giai đoạn 2: chuột chũi cướp hoa ---------- */

  function clearMoleTimer() {
    if (state.moleTimer !== null) {
      window.clearTimeout(state.moleTimer);
      state.moleTimer = null;
    }
  }

  function moleSteal() {
    var level = getLevel(state.currentLevel);
    if (!level || state.garden.bloomed === false) {
      return;
    }
    setState('MOLE_STEAL');
    var moleStage = $('mole-stage');
    if (moleStage) {
      moleStage.innerHTML =
        '<div class="mole" role="img" aria-label="Chuột chũi đeo kính râm">🐹🕶️⛏️</div>' +
        '<p>Chuột chũi đeo kính râm chui lên cướp mất bông hoa rồi!</p>';
    }
    var plantSpot = $('plant-spot');
    if (plantSpot) {
      plantSpot.textContent = '🕳️';
      plantSpot.classList.remove('bloomed');
    }
    var flowerStage = $('flower-stage');
    if (flowerStage) {
      flowerStage.innerHTML = '';
    }
    var goUnderground = $('go-underground');
    if (goUnderground) {
      goUnderground.classList.remove('hidden');
    }
    setGardenStatus('Thỏ con nhảy xuống hang đuổi theo! Chuẩn bị giải đố dưới lòng đất...');
    /* Tự chuyển xuống hang sau 3 giây; người chơi cũng có thể bấm nút để đi ngay. */
    clearMoleTimer();
    state.moleTimer = window.setTimeout(function () {
      goUnderground();
    }, 3000);
  }

  function goUnderground() {
    clearMoleTimer();
    var level = getLevel(state.currentLevel);
    if (!level) {
      return;
    }
    showPuzzle(level);
  }

  /* ---------- Giai đoạn 3: giải đố dưới lòng đất ---------- */

  function showPuzzle(level) {
    level = level || getLevel(state.currentLevel);
    if (!level) {
      return;
    }
    state.currentLevel = level.id;
    setState('UNDERGROUND_PUZZLE');

    var title = $('puzzle-title');
    if (title) {
      title.textContent = 'Màn ' + level.id + ' — ' + level.flower + ' ' + level.emoji;
    }
    var desc = $('puzzle-desc');
    if (desc) {
      desc.textContent = 'Câu đố: ' + level.puzzleType + ' • ' + level.tone;
    }
    var area = $('puzzle-area');
    if (area) {
      area.innerHTML = '';
    }
    showScreen('puzzle-screen');

    /* Interface thực tế của js/puzzles.js:
       BunnyPuzzles.render(levelId, container, onWin) */
    if (hasFn(window.BunnyPuzzles, 'render')) {
      var rendered = false;
      try {
        rendered = window.BunnyPuzzles.render(level.id, area, function () {
          completePuzzle(level);
        });
      } catch (err) {
        rendered = false;
      }
      if (!rendered && area && !area.hasChildNodes()) {
        renderPuzzleFallback(level, area);
      }
    } else if (hasFn(window.BunnyPuzzles, 'start')) {
      safeCall(function () {
        window.BunnyPuzzles.start(level);
      });
      window.setTimeout(function () {
        if (
          state.gameState === 'UNDERGROUND_PUZZLE' &&
          state.currentLevel === level.id &&
          area &&
          !area.hasChildNodes()
        ) {
          renderPuzzleFallback(level, area);
        }
      }, 500);
    } else if (area) {
      renderPuzzleFallback(level, area);
    }
  }

  /* Fallback khi chưa có js/puzzles.js: vẫn đi hết được luồng để chạy thử. */
  function renderPuzzleFallback(level, area) {
    var note = document.createElement('p');
    note.textContent =
      'Khu vực giải đố "' + level.puzzleType + '" đang chờ module Puzzles. ' +
      'Bạn có thể bấm nút bên dưới để chạy thử luồng chiến thắng.';
    var doneButton = document.createElement('button');
    doneButton.type = 'button';
    doneButton.className = 'btn primary';
    doneButton.textContent = '✅ Đã giải xong câu đố (chạy thử)';
    doneButton.addEventListener('click', function () {
      completePuzzle(level);
    });
    area.appendChild(note);
    area.appendChild(doneButton);
  }

  /* ---------- Giai đoạn 4: cầu cứu / gợi ý ---------- */

  function openHint() {
    var level = getLevel(state.currentLevel);
    if (!level) {
      return;
    }
    state.previousState = state.gameState;
    setState('HINT_REQUESTED');

    /* Interface thực tế của js/hint.js:
       BunnyHint.openHint(levelId, onHintSolved) — tự vẽ overlay riêng,
       khi whack-a-mole thắng thì gọi onHintSolved. */
    if (hasFn(window.BunnyHint, 'openHint')) {
      safeCall(function () {
        window.BunnyHint.openHint(level.id, function () {
          if (hasFn(window.BunnyPuzzles, 'solveStep')) {
            safeCall(function () {
              window.BunnyPuzzles.solveStep(level.id);
            });
          }
          if (state.gameState === 'HINT_REQUESTED') {
            setState('UNDERGROUND_PUZZLE');
          }
        });
      });
      /* Hint overlay tự đóng khi bấm Đóng mà không gọi callback:
         poll nhẹ để đưa state về puzzle khi overlay biến mất. */
      var hintPoll = window.setInterval(function () {
        if (!document.querySelector('.bunny-hint-overlay')) {
          window.clearInterval(hintPoll);
          if (state.gameState === 'HINT_REQUESTED') {
            setState('UNDERGROUND_PUZZLE');
          }
        }
      }, 500);
      window.setTimeout(function () {
        window.clearInterval(hintPoll);
      }, 120000);
      return;
    }
    if (hasFn(window.BunnyHint, 'open')) {
      safeCall(function () {
        window.BunnyHint.open(level);
      });
      return;
    }
    renderHintFallback(level);
    var modal = $('hint-modal');
    if (modal) {
      modal.classList.remove('hidden');
    }
  }

  function closeHint() {
    var modal = $('hint-modal');
    if (modal) {
      modal.classList.add('hidden');
    }
    var backTo =
      state.previousState && state.previousState !== 'HINT_REQUESTED'
        ? state.previousState
        : 'UNDERGROUND_PUZZLE';
    setState(backTo);
    state.previousState = null;
  }

  /* Fallback khi chưa có js/hint.js: modal cầu cứu + gõ chuột chũi mô phỏng. */
  function renderHintFallback(level) {
    var body = $('hint-body');
    if (!body || !window.BUNNY_DATA) {
      return;
    }
    body.innerHTML = '';
    var messages = window.BUNNY_DATA.hintMessages || [];
    var message = messages.length
      ? messages[Math.floor(Math.random() * messages.length)]
      : '';

    var notice = document.createElement('p');
    notice.textContent =
      'Bản game này không hỗ trợ xem quảng cáo hay nạp tiền. ' +
      'Hãy chia sẻ cho người duy nhất có thể giúp bạn!';
    body.appendChild(notice);

    var quote = document.createElement('blockquote');
    quote.className = 'hint-quote';
    quote.textContent = '“' + message + '”';
    body.appendChild(quote);

    var copyButton = document.createElement('button');
    copyButton.type = 'button';
    copyButton.className = 'btn';
    copyButton.textContent = '💌 Sao chép lời cầu cứu';
    copyButton.addEventListener('click', function () {
      copyText(message, copyButton);
    });
    body.appendChild(copyButton);

    var whackTitle = document.createElement('p');
    whackTitle.textContent = 'Mô phỏng: Sở Ly đánh chuột chũi — đánh trúng 5 lần sẽ rơi manh mối!';
    body.appendChild(whackTitle);

    var hits = 0;
    var whackButton = document.createElement('button');
    whackButton.type = 'button';
    whackButton.className = 'btn whack';
    whackButton.textContent = '🐹 Đánh chuột chũi (0/5)';
    var clue = document.createElement('p');
    clue.className = 'hint-clue';
    whackButton.addEventListener('click', function () {
      hits += 1;
      whackButton.textContent = '🐹 Đánh chuột chũi (' + Math.min(hits, 5) + '/5)';
      if (hits >= 5) {
        whackButton.disabled = true;
        clue.textContent =
          'Manh mối rơi ra: hãy đi theo ' + level.puzzleType.toLowerCase() +
          ' — ' + level.tone.toLowerCase() + '. Quay lại giải đố nhé!';
      }
    });
    body.appendChild(whackButton);
    body.appendChild(clue);
  }

  function copyText(text, button) {
    function done() {
      if (button) {
        button.textContent = '✅ Đã sao chép!';
      }
    }
    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      navigator.clipboard.writeText(text).then(done, function () {
        fallbackCopy(text);
        done();
      });
    } else {
      fallbackCopy(text);
      done();
    }
  }

  function fallbackCopy(text) {
    var textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.style.position = 'fixed';
    textarea.style.opacity = '0';
    document.body.appendChild(textarea);
    textarea.select();
    try {
      document.execCommand('copy');
    } catch (err) {
      /* Không sao chép được thì người chơi vẫn đọc được câu trong modal. */
    }
    document.body.removeChild(textarea);
  }

  /* ---------- Giai đoạn 5: voice khen + thiệp hoa ---------- */

  /* Được window.BunnyPuzzles gọi khi người chơi thắng câu đố. */
  function completePuzzle(level) {
    level = level || getLevel(state.currentLevel);
    if (!level) {
      return;
    }
    if (state.gameState === 'REWARD_POPUP' || state.gameState === 'LEVEL_COMPLETE') {
      return;
    }
    setState('REWARD_POPUP');
    var clips = (window.BUNNY_DATA && window.BUNNY_DATA.voiceClips) || [];
    var clip = clips.length ? clips[Math.floor(Math.random() * clips.length)] : null;
    state.praise = clip;

    if (clip) {
      /* Interface thực tế của js/audio.js:
         BunnyVoice.playPraise() — tự chọn ngẫu nhiên 1/3 câu, TTS vi-VN. */
      if (hasFn(window.BunnyVoice, 'playPraise')) {
        safeCall(function () {
          var spoken = window.BunnyVoice.playPraise();
          if (typeof spoken === 'string' && spoken) {
            state.praise = { id: clip.id, text: spoken, src: clip.src };
          }
        });
      } else if (hasFn(window.BunnyAudio, 'playPraise')) {
        safeCall(function () {
          window.BunnyAudio.playPraise(clip);
        });
      } else if (hasFn(window.BunnyAudio, 'play')) {
        safeCall(function () {
          window.BunnyAudio.play(clip);
        });
      }
      /* Chưa có js/audio.js thì chỉ hiện lời khen dạng chữ ở màn thiệp,
         không tự tạo Audio() để tránh lỗi 404 khi file mp3 chưa có. */
    }
    showCard(level, clip);
  }

  function showCard(level, clip) {
    showScreen('card-screen');
    /* Ẩn nút Sang màn / Về trang chủ trước, onCardSelected sẽ hiện lại. */
    var nextBtn0 = $('card-next');
    if (nextBtn0) nextBtn0.classList.add('hidden');
    var homeBtn0 = $('card-home');
    if (homeBtn0) homeBtn0.classList.add('hidden');
    var result0 = $('card-result');
    if (result0) result0.textContent = '';
    var presets0 = $('card-presets');
    if (presets0) presets0.innerHTML = '';
    /* Interface thực tế của js/hint.js:
       BunnyCard.render(levelId, container, onDone(chosenText)) */
    var preview = $('card-preview');
    if (hasFn(window.BunnyCard, 'render') && preview) {
      preview.innerHTML = '';
      var renderedCard = false;
      safeCall(function () {
        window.BunnyCard.render(level.id, preview, function (chosenText) {
          var list = (window.BUNNY_DATA && window.BUNNY_DATA.cardPresets) || [];
          var idx = list.indexOf(chosenText);
          onCardSelected(level, idx < 0 ? 0 : idx, chosenText);
        });
        renderedCard = preview.hasChildNodes();
      });
      if (renderedCard) {
        /* Hiện lời khen đã phát (nếu có) phía trên thiệp. */
        if (clip && state.praise && state.praise.text && preview) {
          var praiseEl = document.createElement('p');
          praiseEl.className = 'praise';
          praiseEl.textContent = '🔊 “' + state.praise.text + '”';
          preview.insertBefore(praiseEl, preview.firstChild);
        }
        return;
      }
    }
    if (hasFn(window.BunnyCard, 'open')) {
      safeCall(function () {
        window.BunnyCard.open(level, function (presetIndex, presetText) {
          onCardSelected(level, presetIndex, presetText);
        });
      });
      return;
    }
    renderCardFallback(level, clip);
  }

  /* Fallback khi chưa có module thiệp riêng: vẽ thiệp + 3 preset trong data.js. */
  function renderCardFallback(level, clip) {
    var preview = $('card-preview');
    if (preview) {
      preview.innerHTML =
        '<div class="card-flower">' + level.emoji + '</div>' +
        '<h3>Thiệp hoa ' + level.flower + '</h3>' +
        (clip ? '<p class="praise">🔊 “' + clip.text + '”</p>' : '') +
        '<p>Thỏ con đã lấy lại được bông hoa! Hãy chọn 1 lời nhắn để gửi kèm thiệp nhé.</p>';
    }
    var presets = $('card-presets');
    if (presets) {
      presets.innerHTML = '';
      var list = (window.BUNNY_DATA && window.BUNNY_DATA.cardPresets) || [];
      list.forEach(function (text, index) {
        var button = document.createElement('button');
        button.type = 'button';
        button.className = 'btn preset';
        button.textContent = text;
        button.addEventListener('click', function () {
          onCardSelected(level, index, text);
        });
        presets.appendChild(button);
      });
    }
    var result = $('card-result');
    if (result) {
      result.textContent = '';
    }
    var nextButton = $('card-next');
    if (nextButton) {
      nextButton.classList.add('hidden');
    }
    var homeButton = $('card-home');
    if (homeButton) {
      homeButton.classList.add('hidden');
    }
  }

  function onCardSelected(level, presetIndex, presetText) {
    state.progress.cards[level.id] = { presetIndex: presetIndex, text: presetText };
    setState('LEVEL_COMPLETE');
    unlockNext(level);

    var result = $('card-result');
    if (result) {
      var message =
        'Đã gửi thiệp kèm lời nhắn: “' + presetText + '”' +
        (level.isFinal
          ? ' 🌹 Chúc mừng sinh nhật, Lạc Văn Thanh! Đóa Hồng Chu Sa đã nở rực rỡ — bạn đã hoàn thành cả khu vườn!'
          : ' Màn tiếp theo đã được mở khóa!');
      result.textContent = message;
    }
    var nextButton = $('card-next');
    if (nextButton) {
      nextButton.classList.remove('hidden');
      nextButton.textContent =
        level.id < 9 ? '🌱 Sang màn ' + (level.id + 1) : '🎉 Về màn chọn level';
    }
    var homeButton = $('card-home');
    if (homeButton) {
      homeButton.classList.remove('hidden');
    }
  }

  function unlockNext(level) {
    level = level || getLevel(state.currentLevel);
    if (!level) {
      return state.progress.unlockedLevel;
    }
    if (state.progress.completed.indexOf(level.id) === -1) {
      state.progress.completed.push(level.id);
    }
    if (level.id < 9) {
      state.progress.unlockedLevel = Math.max(
        state.progress.unlockedLevel || 1,
        level.id + 1
      );
    }
    saveProgress();
    renderLevelSelect();
    return state.progress.unlockedLevel;
  }

  /* ---------- kéo / chạm hạt giống ---------- */

  function bindGardenInput() {
    var seed = $('seed');
    var bed = $('garden-bed');
    if (!seed || !bed) {
      return;
    }

    /* Kéo bằng chuột / cảm ứng (Pointer Events, chạy cả mobile lẫn desktop). */
    var dragging = false;
    var startX = 0;
    var startY = 0;
    seed.addEventListener('pointerdown', function (event) {
      if (state.garden.planted || state.gameState !== 'GARDEN_IDLE') {
        return;
      }
      dragging = true;
      startX = event.clientX;
      startY = event.clientY;
      seed.classList.add('selected');
      try {
        seed.setPointerCapture(event.pointerId);
      } catch (err) {
        /* Trình duyệt cũ không hỗ trợ pointer capture: vẫn kéo được. */
      }
      event.preventDefault();
    });
    seed.addEventListener('pointermove', function (event) {
      if (!dragging) {
        return;
      }
      seed.style.transform =
        'translate(' +
        (event.clientX - startX) +
        'px, ' +
        (event.clientY - startY) +
        'px)';
    });
    function endDrag(event) {
      if (!dragging) {
        return;
      }
      dragging = false;
      var bedRect = bed.getBoundingClientRect();
      var droppedOnBed =
        event.clientX >= bedRect.left &&
        event.clientX <= bedRect.right &&
        event.clientY >= bedRect.top &&
        event.clientY <= bedRect.bottom;
      seed.style.transform = '';
      if (droppedOnBed) {
        plantSeed();
      } else {
        seed.classList.remove('selected');
      }
    }
    seed.addEventListener('pointerup', endDrag);
    seed.addEventListener('pointercancel', function () {
      dragging = false;
      seed.style.transform = '';
      seed.classList.remove('selected');
    });

    /* Chạm để chọn: chạm hạt giống rồi chạm luống đất. */
    seed.addEventListener('click', function () {
      if (state.garden.planted || state.gameState !== 'GARDEN_IDLE') {
        return;
      }
      seed.classList.toggle('selected');
    });
    bed.addEventListener('click', function () {
      if (seed.classList.contains('selected')) {
        plantSeed();
      }
    });

    /* Kéo-thả HTML5 cho desktop. */
    seed.addEventListener('dragstart', function (event) {
      try {
        event.dataTransfer.setData('text/plain', 'seed');
        event.dataTransfer.effectAllowed = 'move';
      } catch (err) {
        /* Không chặn được thì vẫn còn pointer/click fallback. */
      }
    });
    bed.addEventListener('dragover', function (event) {
      event.preventDefault();
    });
    bed.addEventListener('drop', function (event) {
      event.preventDefault();
      plantSeed();
    });
  }

  /* ---------- khởi tạo ---------- */

  function bindStaticButtons() {
    var gardenBack = $('garden-back');
    if (gardenBack) {
      gardenBack.addEventListener('click', showLevelSelect);
    }
    var puzzleBack = $('puzzle-back');
    if (puzzleBack) {
      puzzleBack.addEventListener('click', showLevelSelect);
    }
    var waterButton = $('water-button');
    if (waterButton) {
      waterButton.addEventListener('click', waterPlant);
    }
    var goButton = $('go-underground');
    if (goButton) {
      goButton.addEventListener('click', goUnderground);
    }
    var hintButton = $('hint-button');
    if (hintButton) {
      hintButton.addEventListener('click', openHint);
    }
    var hintClose = $('hint-close');
    if (hintClose) {
      hintClose.addEventListener('click', closeHint);
    }
    var hintModal = $('hint-modal');
    if (hintModal) {
      hintModal.addEventListener('click', function (event) {
        if (event.target === hintModal) {
          closeHint();
        }
      });
    }
    var cardNext = $('card-next');
    if (cardNext) {
      cardNext.addEventListener('click', function () {
        if (state.currentLevel < 9) {
          startLevel(state.currentLevel + 1);
        } else {
          showLevelSelect();
        }
      });
    }
    var cardHome = $('card-home');
    if (cardHome) {
      cardHome.addEventListener('click', showLevelSelect);
    }
  }

  function init() {
    if (!window.BUNNY_DATA) {
      var app = $('app');
      if (app) {
        var error = document.createElement('p');
        error.textContent =
          'Không tải được dữ liệu game (js/data.js). Hãy kiểm tra lại file data.js rồi tải lại trang.';
        app.appendChild(error);
      }
      return;
    }
    bindStaticButtons();
    bindGardenInput();
    renderLevelSelect();
    showScreen('level-select');
    setState('GARDEN_IDLE');
  }

  /* API công khai cho các module khác + cho Puzzles gọi khi thắng. */
  window.BunnyGame = {
    startLevel: startLevel,
    showGarden: showGarden,
    showPuzzle: showPuzzle,
    completePuzzle: completePuzzle,
    unlockNext: unlockNext,
    saveProgress: saveProgress,
    loadProgress: loadProgress,
    openHint: openHint,
    closeHint: closeHint,
    showLevelSelect: showLevelSelect,
    getState: function () {
      return {
        gameState: state.gameState,
        currentLevel: state.currentLevel,
        progress: state.progress
      };
    }
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
