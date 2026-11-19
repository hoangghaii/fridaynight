# FridayNight intro — script & storyboard

Built with the motion pack: `fn-explainer-video` (story arc, script, captions), `fn-animation-principles` (easing, stagger) and `fn-remotion-video` (composition, verify loop).

Thông điệp chính (một câu): **Kit lo phần việc lặp lại. Bạn tận hưởng tối thứ Sáu.**
Ẩn dụ duy nhất: một buổi chiều thứ Sáu trôi về đêm. Bầu trời chuyển từ hoàng hôn cam/hồng sang đêm tím than; sao, trăng và đèn cửa sổ thành phố hiện dần; đồng hồ góc phải chạy từ 17:00 đến khoảng 21:30. Neon hồng/tím là điểm nhấn, vàng ấm là đèn; tên thương hiệu phát sáng như biển neon.
Định dạng: 1920x1080, 30 fps, 87 s, không lồng tiếng. Caption là kịch bản: một danh sách cue chung (`cues()` trong `src/index.jsx`), tối đa 2 dòng, 42 ký tự mỗi dòng.
Chuyển động: vào cảnh ease-out `cubic-bezier(0.16, 1, 0.3, 1)`, ra cảnh ease-in `cubic-bezier(0.7, 0, 0.84, 0)`; stagger 2 frame cho lưới và chip, 4–5 frame cho thẻ lớn. Ba lớp: nội dung (chính), nhãn và caption vào sau (phụ), bầu trời và đèn (nền).
Props (zod `schema`): `tagline`, `payoff`, `ctaCommand`.

| # | Frame | Beat (tỉ lệ) | Hình ảnh | Caption |
|---|---|---|---|---|
| 1 | 0–150 | Vấn đề | Đồng hồ lớn 16:52 → 17:00, hoàng hôn | Thứ Sáu, 17:00. Việc vẫn còn dang dở. |
| 2 | 150–450 | Vấn đề + hệ quả (17%) | "Cả tuần qua": 3 thẻ vấn đề, rồi dòng hệ quả | AI agent mạnh, nhưng mỗi dự án lại phải bắt đầu từ con số 0. / Cái giá: tăng ca tối thứ Sáu, sửa lỗi sáng thứ Hai. |
| 3 | 450–660 | Giải pháp (8%) | Logo FN, tên neon, tagline, Claude Code + Codex | FridayNight lo phần việc lặp lại. |
| 4 | 660–960 | Cách hoạt động | MacBook góc 3/4, lệnh install và output | Cài một lần. Chọn pack bạn cần, core luôn có. |
| 5 | 960–1440 | Cách hoạt động | MacBook gõ /fnkit-plan → implement → test → review; pipeline sáng theo | Mỗi bước là một skill. / Chỉ qua bước tiếp khi kiểm chứng đã pass. |
| 6 | 1440–1740 | Cách hoạt động | Lưới 9 pack, đếm 60 skill | 60 skill, 9 pack. Chỉ cài thứ bạn cần. |
| 7 | 1740–2040 | Cách hoạt động (tổng 52%) | 9 chip agent, autopilot chạy 3 phase | Mỗi vai trò một agent. Autopilot chạy plan từng phase. |
| 8 | 2040–2340 | Kết quả | "Xong việc đúng giờ, không lo thứ Hai", 4 lợi ích | Xong việc đúng giờ. Không lo thứ Hai. |
| 9 | 2340–2610 | CTA (kết 23%) | Đêm, trăng, biển neon nhấp nháy, payoff, lệnh cài | Cài vào dự án của bạn ngay tối nay. |

Poster: cảnh 3 trên nền đêm, có nút "Xem video giới thiệu".
