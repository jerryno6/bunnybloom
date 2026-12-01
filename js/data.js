/* Bunny Garden — Lạc Văn Thanh Edition
 * Dữ liệu tĩnh của game: 9 màn hoa, lời cầu cứu, voice khen, thiệp hoa.
 * Nguồn: requirement.md (§3 Giai đoạn 4/5, §4 bảng màn chơi, §5 state mẫu).
 *
 * Lưu ý về các điểm spec mâu thuẫn nhau (đã chọn theo chỉ định của task):
 * - hintMessages: lấy đúng 4 câu ở §3 Giai đoạn 4. Bản JSON ở §5 khác ở
 *   câu 2 ("此时此刻，我需要你~ (...)") và câu 4 ("Ai là bạn nhỏ thông minh
 *   mau tới giúp anh một tay nào~").
 * - voiceClips: lấy đúng 3 câu ở §5 (text + src assets/audio/praise_0X.mp3).
 *   §3 Giai đoạn 5 ghi câu 2 hơi khác ("chẳng có câu đố nào làm khó được
 *   anh đâu~").
 * - cardPresets: lấy đúng 3 câu Option A/B/C ở §3 Giai đoạn 5. Bản JSON ở
 *   §5 có 3 câu khác ("Cảm ơn em đã giúp anh đánh chuột chũi nhé.", ...).
 */
(function (global) {
  'use strict';

  var DATA = {
    gameTitle: 'Vườn Hoa Thỏ Con — Lạc Văn Thanh Edition',

    playerProfile: {
      targetUser: 'Lạc Văn Thanh',
      creator: 'Sở Ly',
      isExclusiveEdition: true,
      adsEnabled: false,
      iapEnabled: false
    },

    maxLevel: 9,

    gameStates: [
      'GARDEN_IDLE',
      'SEED_PLANTED',
      'MOLE_STEAL',
      'UNDERGROUND_PUZZLE',
      'HINT_REQUESTED',
      'REWARD_POPUP',
      'LEVEL_COMPLETE'
    ],

    /* §4 — 9 màn chơi theo đúng thứ tự spec. */
    levels: [
      {
        id: 1,
        flower: 'Hướng Dương',
        latin: 'Sunflower',
        puzzleType: 'Mê cung đơn giản (Dẫn đường cho thỏ)',
        tone: 'Khởi đầu ấm áp',
        emoji: '🌻'
      },
      {
        id: 2,
        flower: 'Hoa Nhài',
        latin: 'Jasmine',
        puzzleType: 'Đẩy thùng đất kích hoạt công tắc',
        tone: 'Nhẹ nhàng',
        emoji: '🌸'
      },
      {
        id: 3,
        flower: 'Hoa Cúc Họa Mi',
        latin: 'Daisy',
        puzzleType: 'Nối dòng nước ngầm',
        tone: 'Tươi sáng',
        emoji: '🌼'
      },
      {
        id: 4,
        flower: 'Hoa Chi Dành Dành (Gardenia)',
        latin: 'Gardenia',
        puzzleType: 'Ghép hình phiến đá cổ',
        tone: 'Thanh khiết',
        emoji: '💮'
      },
      {
        id: 5,
        flower: 'Hoa Mộc Tê (Quế)',
        latin: 'Osmanthus',
        puzzleType: 'Gạt cần phối màu ánh sáng',
        tone: 'Hoài niệm',
        emoji: '🏵️'
      },
      {
        id: 6,
        flower: 'Hoa Lan',
        latin: 'Orchid',
        puzzleType: 'Tránh bẫy gai rễ cây di động',
        tone: 'Nhã nhặn',
        emoji: '🪻'
      },
      {
        id: 7,
        flower: 'Hoa Trà Trắng',
        latin: 'White Camellia',
        puzzleType: 'Xoay bánh răng cơ khí',
        tone: 'Tinh tế',
        emoji: '🤍'
      },
      {
        id: 8,
        flower: 'Hoa Bách Hợp',
        latin: 'Lily',
        puzzleType: 'Giải mã ký tự âm thanh',
        tone: 'Gần đích',
        emoji: '🌷'
      },
      {
        id: 9,
        flower: 'Hồng Chu Sa (Roseonly)',
        latin: 'Roseonly Red Rose',
        puzzleType: 'Tổng hợp phối hợp nhiều cơ quan',
        tone: 'Màn cuối sinh nhật – Nở ra đóa hồng đỏ rực kèm lời tỏ tình ẩn',
        emoji: '🌹',
        isFinal: true
      }
    ],

    /* §3 Giai đoạn 4 — đúng 4 câu thoại cầu cứu ngẫu nhiên. */
    hintMessages: [
      'Ánh trăng trêu lòng người, còn anh chỉ trêu chọc mình em~',
      'Lúc này đây, anh cần em~',
      'Sao em biết đúng lúc này anh đang nhớ em?',
      'Bạn nhỏ nhà anh gặp khó khăn rồi, mau tới cứu viện đi!'
    ],

    /* §5 — đúng 3 voice clip khen ngợi (text + src). File mp3 do agent audio cung cấp. */
    voiceClips: [
      {
        id: 'praise_01',
        text: 'Oa, bảo bảo Văn Thanh giỏi quá đi mất!',
        src: 'assets/audio/praise_01.mp3'
      },
      {
        id: 'praise_02',
        text: 'Bảo bối thông minh thật đấy, không gì làm khó được anh~',
        src: 'assets/audio/praise_02.mp3'
      },
      {
        id: 'praise_03',
        text: 'Ai là em bé xuất sắc nhất vườn hoa nào? Là Lạc Văn Thanh chứ ai, moaz~',
        src: 'assets/audio/praise_03.mp3'
      }
    ],

    /* §3 Giai đoạn 5 — đúng 3 lời nhắn thiệp cài sẵn (Option A/B/C). */
    cardPresets: [
      'Cảm ơn bạn nhỏ Sở Ly, em vất vả rồi.',
      'Tối nay anh về sớm nấu cơm cho em.',
      'Hoa rất đẹp, nhưng người làm game còn giỏi hơn.'
    ]
  };

  global.BUNNY_DATA = DATA;
})(typeof window !== 'undefined' ? window : this);
