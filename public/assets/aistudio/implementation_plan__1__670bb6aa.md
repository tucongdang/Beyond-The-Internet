# Kế Hoạch Đại Tu UX - UI: Bục Vinh Danh Trao Giải Điện Ảnh, Bảng Âm Thanh Soundboard & Tối Ưu Đặt Cược Niềm Tin

Kế hoạch nâng cấp và hoàn thiện trải nghiệm đỉnh cao của giải đấu học thuật Beyond The Internet 2027: **Lễ Trao Giải & Bục Vinh Danh Điện Ảnh (Cinematic Victory Ceremony & Top 3 Podium)**, **Bảng Điều Khiển Âm Thanh Trường Quay Một Chạm (Director Soundboard)**, và **Tối Ưu Trải Nghiệm Đặt Cược Niềm Tin (Audience Confidence Staking & Live Odds)** trên thiết bị di động.

---

### Tiếp Thu Ý Kiến & Điều Chỉnh Định Hướng

> [!IMPORTANT]
> - **Làm rõ mục đích 4 thí sinh sân khấu**: 4 vị trí thí sinh trên sân khấu phục vụ cho cơ chế **Dự đoán & Đặt cược niềm tin (Confidence Staking)** của khán giả, người chơi chính thức thi đấu và tích điểm toàn bộ là **100+ khán giả** trong hội trường.
> - **Trọng tâm kế hoạch mới**:
>   1. **Lễ Trao Giải & Bục Vinh Danh (Victory Podium)**: Nâng cấp màn hình tổng kết trên Projector với bục vinh danh Top 1, Top 2, Top 3 rực rỡ, kèm pháo hoa khải hoàn và thẻ thành tích cá nhân tải về máy.
>   2. **Bảng Âm Thanh Soundboard Đạo Diễn (Director Soundboard HUD)**: Cung cấp các nút bấm âm thanh trực tiếp (Vỗ tay khán phòng, Âm thanh hồi hộp suspense, Chuông đúng/sai, Khải hoàn) để ban tổ chức khuấy động không khí sân khấu.
>   3. **Tối Ưu Đặt Cược Niềm Tin (Confidence Staking & Live Odds)**: Hiển thị thanh tỷ lệ tín nhiệm trực tiếp (Live Staking Odds Bar) cho khán giả quan sát xu hướng dự đoán của cả khán phòng.

---

### 1. Tổng Quan & Trải Nghiệm Mục Tiêu

- **Khán giả**: Khi bắt đầu vòng đấu đặc biệt, khán giả chọn nhanh thí sinh sân khấu mình tin tưởng chỉ với một chạm, theo dõi biểu đồ tỷ lệ đặt cược của cả khán phòng, và nhận thưởng điểm số nhân lên khi dự đoán chính xác.
- **Màn hình lớn Projector**: Khi kết thúc trận đấu hoặc mở tổng kết, màn hình chuyển sang chế độ Lễ Vinh Danh Điện Ảnh (Award Ceremony) với bục Top 1, Top 2, Top 3 được chiếu sáng nổi bật, hiệu ứng hạt sao bay lấp lánh và âm thanh hào hùng.
- **Đạo diễn & Ban tổ chức**: Bảng điều phối tích hợp Soundboard trường quay với độ trễ cực thấp, dễ dàng bấm tiếng vỗ tay khích lệ người chơi hoặc nhạc hồi hộp trong 5 giây cuối.

---

### 2. Thiết Kế Trực Quan & Trải Nghiệm Người Dùng (UX/UI)

```
┌────────────────────────────────────────────────────────────────────────┐
│                   KIẾN TRÚC LỄ VINH DANH & ÂM THANH TRƯỜNG QUAY        │
├───────────────────────────────────┬────────────────────────────────────┤
│   MÀN HÌNH SÂN KHẤU (PROJECTOR)   │     BÀN ĐIỀU PHỐI ĐẠO DIỄN (ADMIN)  │
│                                   │                                    │
│ • Bục Vinh Danh Top 3 Điện Ảnh    │ • Live Soundboard Panel            │
│   ┌──────┐                        │   - [👏 Vỗ tay khán trường]        │
│   │ #1   │   ┌──────┐             │   - [⚡ Hồi hộp Suspense Drone]    │
│   │ Vàng │   │ #2   │   ┌──────┐  │   - [🔔 Ting Chính xác]            │
│   │      │   │ Bạc  │   │ #3   │  │   - [🎺 Khải hoàn vinh quang]      │
│   └──────┘   └──────┘   │ Đồng │  │ • Bộ điều chỉnh âm lượng & Ducking │
│                         └──────┘  │ • Bật tắt Lễ trao giải 1-chạm      │
├───────────────────────────────────┴────────────────────────────────────┤
│                    GIAO DIỆN KHÁN GIẢ DI ĐỘNG (AUDIENCE)               │
│                                                                        │
│ • Thanh tỷ lệ đặt cược trực tiếp (Live Staking Odds Bar)               │
│ • Thẻ thành tích cá nhân (Achievement Card) xuất ảnh PNG khoe MXH      │
│ • Hiệu ứng rung mừng chiến thắng (vibrateGrandCelebration)             │
└────────────────────────────────────────────────────────────────────────┘
```

#### A. Lễ Trao Giải & Bục Vinh Danh Điện Ảnh (Victory Podium Ceremony)
- **Bục Top 3 Sân Khấu (Projector Award Stage)**:
  - Bục vinh quang 3 bậc với độ cao tương ứng: Bậc 1 (Vàng `#F59E0B`), Bậc 2 (Bạc `#E2E8F0`), Bậc 3 (Đồng `#D97706`).
  - Tên, MSSV, tổng điểm `tabular-nums` và độ chính xác của 3 nhà vô địch hiển thị hoành tráng.
  - Hiệu ứng ánh sáng hào quang nhẹ (`backdrop-blur-2xl ring-1 ring-amber-400/50`) tuân thủ nghiêm ngặt chuẩn Anti-AI Slop (phẳng, không card trong card, không gradient tím rẻ tiền).
- **Thẻ Thành Tích Cá Nhân Khán Giả (Personal Achievement Card)**:
  - Khán giả có nút bấm "Tải Bằng Khen Điện Tử (PNG)" với đầy đủ thông tin: Hạng, Điểm, Độ chính xác, Chuỗi đúng dài nhất.

#### B. Bảng Điều Khiển Âm Thanh Soundboard Trực Tiếp (Live Director Soundboard)
- Tích hợp trực tiếp vào thanh điều phối hoặc modal âm thanh:
  - **Tiếng vỗ tay trường quay (Applause)**: Tạo tiếng vỗ tay ròn rã khi thí sinh/khán giả xuất sắc.
  - **Tiếng hồi hộp (Suspense Drone)**: Nhạc nền dồn dập trong những giây quyết định.
  - **Chuông phát thưởng (Victory Celebration)**: Báo hiệu kết thúc vòng thi thắng lợi.
  - Tự động hạ âm lượng nhạc nền (Audio Ducking) khi phát hiệu ứng để không bị đè âm.

#### C. Tối Ưu Đặt Cược Niềm Tin & Tỷ Lệ Tín Nhiệm (Live Odds Bar)
- Cập nhật giao diện `ConfidenceStaking.tsx` và `AudiencePredictionWidget.tsx`:
  - Thêm dải tỷ lệ phần trăm phân bổ cược trực tiếp của cả hội trường (ví dụ: Thí sinh 1: 35%, Thí sinh 2: 45%, Thí sinh 3: 10%, Thí sinh 4: 10%).
  - Chạm 1 phát để chốt cược với phản hồi xúc giác tức thời.

---

### 3. Quyết Định Kỹ Thuật & Kiến Trúc Dữ Liệu

| Quyết Định | Giải Pháp Lựa Chọn | Lý Do & Lợi Ích |
| :--- | :--- | :--- |
| **Web Audio Soundboard** | Tận dụng Web Audio API synthesizer + audio nodes có sẵn trong `soundFx` | Phát âm thanh tức thời không trễ (<10ms), hoạt động hoàn hảo cả khi offline |
| **Bục Vinh Danh Top 3** | Tích hợp vào component `Leaderboard.tsx` và `EventConcludedView.tsx` | Đồng bộ dữ liệu bảng điểm realtime có sẵn, không phát sinh query Firestore mới |
| **Thẻ Khen Thưởng PNG** | Tối ưu HTML5 Canvas renderer trong `PostMatchCardModal.tsx` | Xuất file ảnh độ phân giải cao sắc nét, hỗ trợ tiếng Việt có dấu đầy đủ |

---

### 4. Lộ Trình Triển Khai Sau Khi Phê Duyệt

```
Giai Đoạn 1: Nâng cấp Bục Vinh Danh Top 3 & Lễ Trao Giải
  ├── Thiết kế bục vinh quang 3 bậc phẳng, phong cách sân khấu hiện đại
  ├── Hiển thị số liệu nhà vô địch rõ ràng từ khoảng cách xa
  └── Tích hợp hiệu ứng ăn mừng và âm thanh khải hoàn

Giai Đoạn 2: Tích hợp Bảng Âm Thanh Soundboard cho Đạo Diễn
  ├── Bổ sung các phím bấm âm thanh trường quay (Vỗ tay, Hồi hộp, Ting, Buzzer)
  ├── Thêm phím tắt nhanh kích hoạt âm thanh
  └── Tối ưu tự động hạ âm nền khi phát hiệu ứng

Giai Đoạn 3: Tinh gọn Giao diện Đặt Cược Niềm Tin & Live Odds
  ├── Bổ sung thanh tỷ lệ phân bổ niềm tin của cả hội trường (Live Odds Bar)
  ├── Tối ưu diện tích chạm ngón cái tự nhiên (Thumb Zone >= 44px)
  └── Tích hợp phản hồi rung khi chốt cược thành công

Giai Đoạn 4: Kiểm Thử Tự Động & Bản Dựng
  ├── Bổ sung unit tests cho Victory Podium và Soundboard
  └── Kiểm tra kiểm thử, type check và bản dựng không lỗi
```
