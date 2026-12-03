# 🐉 Sử Việt Đoán Người

Trò chơi đoán nhân vật lịch sử Việt Nam theo kiểu Loldle, làm để học sinh và bạn bè ôn bài. Chơi miễn phí, không giới hạn số ván, không cần cài đặt.

**Chơi ngay:** https://lazybz.github.io/Lichsudle/

## 3 chế độ chơi

| Chế độ | Cách chơi |
| --- | --- |
| 🔎 Cổ điển | Gõ tên nhân vật bất kỳ, game so sánh giới tính, thời kỳ, vai trò, năm sinh, năm mất, quê quán với đáp án bí mật. |
| ❓ 20 câu hỏi | Hỏi tối đa 20 câu Có/Không để thu hẹp danh sách, rồi đoán. Được đoán sai tối đa 3 lần. |
| 💬 Câu nói | Đoán xem câu nói hoặc câu thơ nổi tiếng là của ai, có 3 lượt đoán và gợi ý mở dần. |

Ngoài ra có: bảng điểm, chuỗi thắng, tên người chơi, danh sách nhân vật đã chơi trong phiên, thẻ tiểu sử và ảnh khi kết thúc ván, danh sách ôn tập 252 nhân vật.

## Cấu trúc dự án

Trang web tĩnh (HTML, CSS, JavaScript thuần), không cần máy chủ hay công cụ build.

| File | Nội dung |
| --- | --- |
| `index.html`, `style.css`, `game.js` | Giao diện và logic game |
| `data.js` | Danh sách nhân vật (tên, giới tính, thời kỳ, vai trò, năm sinh, năm mất, quê, gợi ý) |
| `bios.js` | Tiểu sử ngắn của từng nhân vật |
| `quotes.js` | Câu nói và câu thơ cho chế độ Câu nói |
| `tags.js` | Nhãn bổ sung cho chế độ 20 câu hỏi |
| `review.html` | Trang đọc toàn bộ dữ liệu của mọi nhân vật (tìm kiếm, lọc, tải CSV, in) để kiểm tra nội dung |
| `drum.png` | Họa tiết trống đồng làm nền |

Muốn chạy thử trên máy: mở thư mục bằng một máy chủ tĩnh bất kỳ (ví dụ extension Live Server của VS Code) rồi mở `index.html`.

## Thêm hoặc sửa nội dung (dành cho tác giả)

Phần này là hướng dẫn của tác giả để cập nhật nội dung. Theo giấy phép, người khác không được phân phối bản đã chỉnh sửa; nếu muốn đóng góp nhân vật hoặc sửa lỗi, hãy gửi qua mục Issues.

- **Thêm nhân vật:** thêm một dòng vào `data.js` và một đoạn tiểu sử cùng tên vào `bios.js`. Phần gợi ý (`tt`) không được chứa tên nhân vật.
- **Thêm câu nói:** thêm vào `quotes.js`, tên phải trùng đúng với tên trong `data.js`.
- **Sửa nhãn cho 20 câu hỏi:** thêm hoặc bớt tên trong `tags.js`.

## Lưu ý về nội dung

Dữ liệu được biên soạn để học tập và ôn luyện. Năm sinh, năm mất và chi tiết của nhân vật cổ đại có thể khác nhau giữa các nguồn, vì vậy hãy đối chiếu với sách giáo khoa hoặc tài liệu chính thống. Nếu bạn thấy sai sót, hoan nghênh báo lại qua mục Issues.

Ảnh nhân vật được tải trực tiếp từ Wikipedia tiếng Việt khi chạy và thuộc quyền của các tác giả ảnh.

## Giấy phép

Tác giả: **Abu**. Dự án theo giấy phép [CC BY-NC-ND 4.0](https://creativecommons.org/licenses/by-nc-nd/4.0/deed.vi): được chia sẻ nguyên bản, nhưng phải ghi tên tác giả, không dùng cho mục đích thương mại và không phân phối bản đã chỉnh sửa. Chi tiết trong file `LICENSE`.
