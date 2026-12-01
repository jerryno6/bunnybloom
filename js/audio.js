/**
 * Bunny Garden — Voice khen ngợi (§3 Giai đoạn 5, §5)
 *
 * window.BunnyVoice = { playPraise(), lines, lastPraise }
 *
 * - Chọn ngẫu nhiên 1 trong 3 câu khen đúng spec (bản §3/§5 trong brief).
 *   Lưu ý: bản JSON ở §5 có câu 2/3 hơi khác ("không gì làm khó được anh~",
 *   "Ai là em bé xuất sắc nhất vườn hoa nào? ..."), ở đây dùng đúng
 *   3 câu trong brief giao việc / §3.
 * - Ưu tiên speechSynthesis giọng vi-VN. Không có / bị lỗi -> fallback:
 *   hiện text (toast) + beep bằng Web Audio API.
 * - Không cần file mp3 thật. Không IAP, không quảng cáo.
 */
(function (global) {
  'use strict';

  // §5 — 3 câu khen (chọn ngẫu nhiên 1 câu khi lấy lại được hoa).
  var PRAISE_LINES = [
    'Oa, bảo bảo Văn Thanh giỏi quá đi mất!',
    'Bảo bối thông minh thật đấy, chẳng có câu đố nào làm khó được anh đâu~',
    'Ai là em bé xuất sắc nhất trong khu vườn này nào? Chính là anh đấy, Lạc Văn Thanh, moaz~'
  ];

  var lastPraise = '';

  function pickRandom(arr) {
    return arr[Math.floor(Math.random() * arr.length)];
  }

  /* ------------------------------ Toast ------------------------------ */

  var toastTimer = null;
  function showToast(text) {
    try {
      if (typeof document === 'undefined') return;
      var old = document.querySelector('[data-bunny-voice-toast]');
      if (old && old.parentNode) old.parentNode.removeChild(old);
      var toast = document.createElement('div');
      toast.setAttribute('data-bunny-voice-toast', '1');
      toast.textContent = '💬 Sở Ly: ' + text;
      toast.style.cssText = [
        'position:fixed', 'left:50%', 'bottom:24px', 'transform:translateX(-50%)',
        'z-index:9999', 'max-width:min(92vw,520px)', 'padding:12px 18px',
        'background:#ec4899', 'color:#fff', 'border-radius:999px',
        'font-size:16px', 'font-weight:600', 'text-align:center',
        'box-shadow:0 8px 24px rgba(0,0,0,.3)', 'box-sizing:border-box',
        'font-family:system-ui,-apple-system,"Segoe UI",Roboto,sans-serif'
      ].join(';');
      document.body.appendChild(toast);
      if (toastTimer) clearTimeout(toastTimer);
      toastTimer = setTimeout(function () {
        if (toast.parentNode) toast.parentNode.removeChild(toast);
      }, 4500);
    } catch (e) { /* Toast chỉ là phụ, không chặn voice. */ }
  }

  /* --------------------------- Web Audio beep ------------------------ */

  var audioCtx = null;
  function beep() {
    try {
      var AC = global.AudioContext || global.webkitAudioContext;
      if (!AC) return false;
      if (!audioCtx) audioCtx = new AC();
      if (audioCtx.state === 'suspended') audioCtx.resume();
      // Chuỗi 3 nốt vui (C5 - E5 - G5), mỗi nốt 0.18s.
      var notes = [523.25, 659.25, 783.99];
      notes.forEach(function (freq, i) {
        var osc = audioCtx.createOscillator();
        var gain = audioCtx.createGain();
        osc.type = 'sine';
        osc.frequency.value = freq;
        var t0 = audioCtx.currentTime + i * 0.2;
        gain.gain.setValueAtTime(0.0001, t0);
        gain.gain.exponentialRampToValueAtTime(0.25, t0 + 0.03);
        gain.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.18);
        osc.connect(gain);
        gain.connect(audioCtx.destination);
        osc.start(t0);
        osc.stop(t0 + 0.2);
      });
      return true;
    } catch (e) {
      return false;
    }
  }

  /* ------------------------- speechSynthesis ------------------------- */

  function speak(text) {
    return new Promise(function (resolve) {
      try {
        if (!('speechSynthesis' in global) || !global.speechSynthesis) {
          resolve(false);
          return;
        }
        // Hủy câu đang đọc dở để không chồng giọng.
        try { global.speechSynthesis.cancel(); } catch (e) { /* bỏ qua */ }
        var utter = new SpeechSynthesisUtterance(text);
        utter.lang = 'vi-VN';
        utter.rate = 0.95;
        utter.pitch = 1.1;
        try {
          var voices = global.speechSynthesis.getVoices() || [];
          var vi = null;
          for (var i = 0; i < voices.length; i++) {
            if (voices[i].lang && voices[i].lang.toLowerCase().indexOf('vi') === 0) {
              vi = voices[i];
              break;
            }
          }
          if (vi) utter.voice = vi;
        } catch (e) { /* dùng giọng mặc định vi-VN */ }
        var done = false;
        var finish = function (ok) {
          if (done) return;
          done = true;
          resolve(ok);
        };
        utter.onend = function () { finish(true); };
        utter.onerror = function () { finish(false); };
        global.speechSynthesis.speak(utter);
        // An toàn: nếu trình duyệt không bắn onend/onerror, coi như đã thử.
        setTimeout(function () { finish(true); }, 8000);
      } catch (e) {
        resolve(false);
      }
    });
  }

  /* ------------------------------ API -------------------------------- */

  function playPraise() {
    var text = pickRandom(PRAISE_LINES);
    lastPraise = text;
    // Luôn hiện chữ để người chơi thấy câu khen, kể cả khi có giọng nói.
    showToast(text);
    speak(text).then(function (ok) {
      if (!ok) beep(); // Fallback: text đã hiện + beep Web Audio.
    });
    return text;
  }

  global.BunnyVoice = {
    playPraise: playPraise,
    speak: speak,
    beep: beep,
    showToast: showToast,
    lines: PRAISE_LINES,
    get lastPraise() { return lastPraise; }
  };
})(typeof window !== 'undefined' ? window : this);
