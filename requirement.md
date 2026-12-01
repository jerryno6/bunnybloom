# TÀI LIỆU ĐẶC TẢ THIẾT KẾ: MINIGAME "VƯỜN HOA THỎ CON"
*(Phiên bản cá nhân hóa độc quyền: Lạc Văn Thanh Edition)*

---

## 1. TỔNG QUAN DỰ ÁN (PROJECT OVERVIEW)

* **Tên dự án:** *Vườn Hoa Thỏ Con* (Bunny Garden / 兔兔花园) – *Custom Edition for Luo Wensheng*.
* **Thể loại:** 2D Casual Puzzle / Garden Simulation / Interactive Romance Mini-game.
* **Phong cách đồ họa:** Đồ họa 2D Pixel hoặc vẽ tay Chibi dễ thương, tông màu pastel ấm áp, thanh nhã.
* **Nền tảng mục tiêu:** Web/H5 Mini-game (Mobile & Desktop browser responsive), ưu tiên HTML5 Canvas / Phaser.js hoặc React + Tailwind.
* **Triết lý thiết kế cốt lõi:**
  * **Tuyệt đối KHÔNG có tính năng nạp tiền (No IAP)** và **KHÔNG có quảng cáo xem thưởng (No Ads)**.
  * Mọi nút thắt giải đố khi cần manh mối đều phục vụ một mục đích duy nhất: **buộc người chơi (Lạc Văn Thanh) phải tương tác, cầu cứu "người hỗ trợ độc quyền" (Sở Ly)**.
  * Tích hợp sâu hệ thống lời thoại "thả thính" ngẫu nhiên và voice khen ngợi độc quyền.

---

## 2. VÒNG LẶP CỐT LÕI (CORE GAME LOOP)

Game gồm **9 Màn chơi (Levels)** tương ứng với 9 loài hoa biểu tượng. Mỗi màn trải qua 5 giai đoạn liên hoàn:

```
[1. Gieo Hạt & Nở Hoa] 
       ↓ 
[2. Chuột Chũi Cướp Hoa] 
       ↓ 
[3. Thỏ Đi Giải Đố Dưới Lòng Đất] 
       ↓ (Nếu bí đường) ──→ [Cầu Cứu: Gửi Lời Nhắn Thả Thính] ──→ [Bạn Trai Đánh Chuột Chũi] ──→ [Rơi Manh Mối]
       ↓ 
[4. Đoạt Lại Hoa & Kích Hoạt Voice Audio Khen Ngợi] 
       ↓ 
[5. Tạo Thiệp Hoa & Chọn 1 Trong 3 Lời Nhắn Cài Sẵn] ──→ Mở khóa hạt giống màn kế tiếp
```

---

## 3. CƠ CHẾ CHI TIẾT THEO TỪNG GIAI ĐOẠN (MECHANICS SPECIFICATION)

### Giai đoạn 1: Nông trại trên mặt đất (Garden Phase)
* Màn hình hiển thị góc vườn nhỏ của Thỏ Trắng.
* Người chơi kéo hạt giống vào luống đất, chạm để tưới nước. Hoa nở rộ (hiệu ứng cánh hoa bay lấp lánh).

### Giai đoạn 2: Sự cố Chuột Chũi (The Mole Heist)
* Ngay khi hoa nở, một chú Chuột Chũi (Mole) đeo kính râm đội mũ đào đất chui lên, cướp lấy bông hoa và trốn xuống hang ngầm.
* Thỏ con nhảy xuống cửa hang để bắt đầu hành trình lấy lại hoa.

### Giai đoạn 3: Mê cung giải đố dưới lòng đất (Underground Puzzle)
* **Gameplay:** Giải đố dạng Grid-based (kéo khối hộp, nối đường ống rễ cây, gạt cần mở cửa cơ quan hoặc xoay các mảnh ghép rễ cây dẫn đường).
* Độ khó tăng dần qua 9 màn.

### Giai đoạn 4: Hệ thống Cầu Cứu Manh Mối (Exclusive Hint / Co-op Whack-a-Mole)
* Khi người chơi bấm vào nút **[Gợi ý / Manh Mối]**:
  * Popup hiển thị: *"Bản game này không hỗ trợ xem quảng cáo hay nạp tiền. Hãy chia sẻ cho người duy nhất có thể giúp bạn!"*
  * Bấm **[Cầu cứu]** sẽ tự động sao chép / gửi tin nhắn chuyển tiếp với các câu thoại ngẫu nhiên:
    1. `“Ánh trăng trêu lòng người, còn anh chỉ trêu chọc mình em~”`
    2. `“Lúc này đây, anh cần em~”`
    3. `“Sao em biết đúng lúc này anh đang nhớ em?”`
    4. `“Bạn nhỏ nhà anh gặp khó khăn rồi, mau tới cứu viện đi!”`
  * **Cơ chế phản hồi (Whack-a-Mole):**
    * Khi bên nhận (Sở Ly / hoặc chế độ giả lập) mở liên kết cầu cứu, một minigame gõ đầu chuột chũi mini sẽ xuất hiện. Đánh trúng 5 lần, chuột chũi sẽ rớt ra **"Mảnh giấy manh mối"**.
    * Game của Lạc Văn Thanh lập tức nhận được hint giải đố và tự động hoàn thành bước kẹt.

### Giai đoạn 5: Chiến thắng, Kích hoạt Voice & Xuất Thiệp Hoa
* **Kích hoạt Voice Audio:**
  * Ngay khi thỏ con lấy lại được hoa, hệ thống ngẫu nhiên phát 1 file audio giọng nói ấm áp, hơi tinh nghịch của Sở Ly:
    * *Audio 1:* `"Oa, bảo bảo Văn Thanh giỏi quá đi mất!"`
    * *Audio 2:* `"Bảo bối thông minh thật đấy, chẳng có câu đố nào làm khó được anh đâu~"`
    * *Audio 3:* `"Ai là em bé xuất sắc nhất trong khu vườn này nào? Chính là anh đấy, Lạc Văn Thanh, moaz~"`
* **Tạo Thiệp Hoa (Floral Card Generator):**
  * Hệ thống render một tấm thiệp chủ đề loài hoa vừa cứu được (Ví dụ: Hoa Trà, Hoa Lan, Hoa Hồng...).
  * Buộc người chơi phải chọn **1 trong 3 câu trả lời cài đặt sẵn (Preset Messages)** trước khi được chuyển màn:
    * *Option A:* `"Cảm ơn bạn nhỏ Sở Ly, em vất vả rồi."`
    * *Option B:* `"Tối nay anh về sớm nấu cơm cho em."`
    * *Option C:* `"Hoa rất đẹp, nhưng người làm game còn giỏi hơn."`
  * Sau khi gửi thiệp, màn chơi tiếp theo được mở khóa kèm theo hạt giống mới.

---

## 4. BẢNG DỮ LIỆU CÁC MÀN CHƠI (LEVEL DATA SCHEMA)

| Màn (Level) | Tên Hoa | Loại câu đố dưới lòng đất | Gợi ý bối cảnh / Tone |
| :--- | :--- | :--- | :--- |
| **01** | Hướng Dương | Mê cung đơn giản (Dẫn đường cho thỏ) | Khởi đầu ấm áp |
| **02** | Hoa Nhài | Đẩy thùng đất kích hoạt công tắc | Nhẹ nhàng |
| **03** | Hoa Cúc Họa Mi | Nối dòng nước ngầm | Tươi sáng |
| **04** | Hoa Chi Dành Dành | Ghép hình phiến đá cổ | Thanh khiết |
| **05** | Hoa Mộc Tê (Quế) | Gạt cần phối màu ánh sáng | Hoài niệm |
| **06** | Hoa Lan | Tránh bẫy gai rễ cây di động | Nhã nhặn |
| **07** | Hoa Trà Trắng | Xoay bánh răng cơ khí | Tinh tế |
| **08** | Hoa Bách Hợp | Giải mã ký tự âm thanh | Gần đích |
| **09 (Final)** | **Hồng Chu Sa (Roseonly)** | Tổng hợp phối hợp nhiều cơ quan | Màn cuối sinh nhật – Nở ra đóa hồng đỏ rực kèm lời tỏ tình ẩn |

---

## 5. MÔ TẢ TRẠNG THÁI & LOGIC DÀNH CHO LẬP TRÌNH VIÊN (STATE MACHINE)

```json
{
  "gameState": "GARDEN_IDLE | SEED_PLANTED | MOLE_STEAL | UNDERGROUND_PUZZLE | HINT_REQUESTED | REWARD_POPUP | LEVEL_COMPLETE",
  "playerProfile": {
    "targetUser": "Lạc Văn Thanh",
    "creator": "Sở Ly",
    "isExclusiveEdition": true,
    "adsEnabled": false,
    "iapEnabled": false
  },
  "currentLevel": 1,
  "maxLevel": 9,
  "hintMessages": [
    "Ánh trăng trêu lòng người, còn anh chỉ trêu chọc mình em~",
    "此时此刻，我需要你~ (Lúc này đây, anh cần em~)",
    "Sao em biết đúng lúc này anh đang nhớ em?",
    "Ai là bạn nhỏ thông minh mau tới giúp anh một tay nào~"
  ],
  "voiceClips": [
    { "id": "praise_01", "text": "Oa, bảo bảo Văn Thanh giỏi quá đi mất!", "src": "assets/audio/praise_01.mp3" },
    { "id": "praise_02", "text": "Bảo bối thông minh thật đấy, không gì làm khó được anh~", "src": "assets/audio/praise_02.mp3" },
    { "id": "praise_03", "text": "Ai là em bé xuất sắc nhất vườn hoa nào? Là Lạc Văn Thanh chứ ai, moaz~", "src": "assets/audio/praise_03.mp3" }
  ],
  "cardPresets": [
    "Cảm ơn em đã giúp anh đánh chuột chũi nhé.",
    "Bảo bảo ngoan, tối nay anh nấu món sườn xào chua ngọt thưởng cho em.",
    "Trò chơi làm rất đáng yêu, anh rất thích."
  ]
}
```

---

## 6. LỜI NHẮC TRIỂN KHAI CHO AI CODE GENERATOR (PROMPT CHỈ THỊ)
> *"Hãy sử dụng cấu trúc trên để viết mã nguồn hoàn chỉnh cho trò chơi (ưu tiên một file HTML duy nhất chứa toàn bộ Canvas JS và CSS, hoặc project React component). Hãy tạo hoạt ảnh thỏ con nhảy nhót mượt mà, giao diện cầu cứu bật modal chứa text tán tỉnh ngẫu nhiên, mô phỏng nút 'Đánh chuột chũi' để mở khóa gợi ý, và hiệu ứng phát âm thanh Web Audio API (hoặc TTS) tương ứng với các câu thoại khen ngợi đã định nghĩa."*
