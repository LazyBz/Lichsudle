// Nhãn bổ sung cho chế độ "20 câu hỏi". Tên phải trùng đúng tên trong data.js.
// Người không có trong danh sách của một nhãn sẽ được tính là "Không" ở câu hỏi tương ứng,
// nên nếu thấy câu trả lời nào chưa đúng, chỉ cần thêm hoặc bớt tên ở đây.
const TAGS = {
  // Từng cầm quân hoặc trực tiếp tham gia chiến đấu chống ngoại xâm bằng vũ trang
  chong: [
    "Trưng Trắc", "Trưng Nhị", "Triệu Thị Trinh", "Lý Bí", "Mai Thúc Loan", "Phùng Hưng", "Ngô Quyền",
    "Dương Đình Nghệ", "Triệu Quang Phục", "Lê Hoàn", "Lý Thường Kiệt", "Trần Thủ Độ", "Trần Thái Tông",
    "Trần Thánh Tông", "Trần Nhân Tông", "Trần Hưng Đạo", "Trần Quang Khải", "Trần Bình Trọng", "Trần Quốc Toản",
    "Phạm Ngũ Lão", "Trần Nhật Duật", "Trần Khánh Dư", "Yết Kiêu", "Trần Khát Chân", "Trần Nguyên Hãn",
    "Lê Lợi", "Lê Lai", "Nguyễn Trãi", "Đặng Dung", "Nguyễn Xí", "Nguyễn Chích", "Đặng Tất", "Trần Quý Khoáng",
    "Lê Sát", "Nguyễn Huệ", "Bùi Thị Xuân", "Trần Quang Diệu", "Trương Định", "Nguyễn Trung Trực", "Hoàng Diệu",
    "Tôn Thất Thuyết", "Hàm Nghi", "Phan Đình Phùng", "Hoàng Hoa Thám", "Nguyễn Thiện Thuật", "Nguyễn Tri Phương",
    "Hoàng Kế Viêm", "Nguyễn Hữu Huân", "Đinh Công Tráng", "Nguyễn Thái Học", "Lương Ngọc Quyến", "Trần Cao Vân",
    "Thái Phiên", "Cao Thắng", "Tống Duy Tân", "Mai Xuân Thưởng", "Võ Nguyên Giáp", "Văn Tiến Dũng",
    "Nguyễn Chí Thanh", "Hoàng Văn Thái", "Chu Văn Tấn", "Phan Đình Giót", "Tô Vĩnh Diện", "Bế Văn Đàn",
    "Nguyễn Viết Xuân", "Võ Thị Sáu", "Nguyễn Thị Định", "Nguyễn Văn Trỗi", "Kim Đồng", "Đặng Thùy Trâm",
    "Nguyễn Văn Thạc", "Trần Quốc Tảng",
  ],
  // Mất vì bị xử tử, tử trận, hy sinh hoặc tự vẫn khi thất bại
  tuxu: [
    "Trưng Trắc", "Trưng Nhị", "Triệu Thị Trinh", "Trần Bình Trọng", "Trần Quốc Toản", "Lê Lai", "Nguyễn Trãi",
    "Đặng Tất", "Mạc Mậu Hợp", "Lê Uy Mục", "Lê Tương Dực", "Lê Chiêu Tông", "Lê Nghi Dân", "Lê Nhân Tông",
    "Lê Sát", "Trần Duệ Tông", "Nguyễn Quang Toản", "Bùi Thị Xuân", "Trần Quang Diệu", "Võ Tánh", "Hoàng Diệu",
    "Nguyễn Tri Phương", "Phan Thanh Giản", "Trương Định", "Nguyễn Trung Trực", "Nguyễn Hữu Huân",
    "Hoàng Hoa Thám", "Tống Duy Tân", "Mai Xuân Thưởng", "Cao Thắng", "Đinh Công Tráng", "Lương Ngọc Quyến",
    "Nguyễn Thái Học", "Phạm Hồng Thái", "Trần Cao Vân", "Thái Phiên", "Hà Huy Tập", "Ngô Gia Tự",
    "Phan Đăng Lưu", "Võ Văn Tần", "Nguyễn Văn Cừ", "Nguyễn Thị Minh Khai", "Hoàng Văn Thụ", "Lê Hồng Phong",
    "Trần Phú", "Võ Thị Sáu", "Nguyễn Văn Trỗi", "Lý Tự Trọng", "Nguyễn Đức Cảnh", "Kim Đồng", "Đặng Thùy Trâm",
    "Hồ Tùng Mậu", "Nguyễn Văn Tố", "Phan Đình Giót", "Tô Vĩnh Diện", "Bế Văn Đàn", "Nguyễn Viết Xuân",
    "Nguyễn An Ninh", "Đinh Bộ Lĩnh", "Đinh Liễn", "Ngô Xương Văn", "Dương Đình Nghệ", "Nguyễn Bặc", "Cao Bá Quát",
    "Nguyễn Văn Thạc", "Nguyễn Hữu Cầu", "Kiều Công Tiễn", "Nguyễn Thi", "Ngô Đình Diệm", "Thích Quảng Đức", "Tô Ngọc Vân",
  ],
  // Từng bị tù, đày hoặc quản thúc
  tu: [
    "Phan Bội Châu", "Phan Châu Trinh", "Huỳnh Thúc Kháng", "Trần Cao Vân", "Hồ Chí Minh", "Phạm Văn Đồng",
    "Tôn Đức Thắng", "Lê Duẩn", "Trường Chinh", "Phạm Hùng", "Nguyễn An Ninh", "Võ Văn Kiệt", "Nguyễn Văn Linh",
    "Đỗ Mười", "Võ Chí Công", "Võ Văn Tần", "Hà Huy Tập", "Ngô Gia Tự", "Nguyễn Đức Cảnh", "Trần Phú",
    "Lê Hồng Phong", "Nguyễn Thị Minh Khai", "Hoàng Văn Thụ", "Nguyễn Văn Cừ", "Nguyễn Thị Định", "Võ Thị Sáu",
    "Tố Hữu", "Trần Huy Liệu", "Trần Văn Giàu", "Nguyễn Chí Thanh", "Lương Ngọc Quyến", "Lý Tự Trọng",
    "Duy Tân", "Hàm Nghi", "Thành Thái", "Nguyễn Văn Tường", "Hồ Quý Ly", "Nguyễn Văn Trỗi", "Hồ Tùng Mậu",
    "Phan Đăng Lưu", "Nguyễn Hữu Thọ", "Lương Văn Can", "Nguyễn Hữu Huân", "Cao Bá Quát",
  ],
  // Thuộc hoàng tộc hoặc dòng dõi vua chúa (những người có vai trò Vua cũng được tính)
  hoang: [
    "Trần Hưng Đạo", "Trần Quang Khải", "Trần Nhật Duật", "Trần Quốc Toản", "Trần Nguyên Đán", "Trần Ích Tắc",
    "Huyền Trân", "Đinh Liễn", "Ỷ Lan", "Dương Vân Nga", "Nguyễn Hoàng", "Trịnh Kiểm", "Trịnh Tùng", "Trịnh Tráng",
    "Trịnh Căn", "Trịnh Sâm", "Cường Để", "Nguyễn Nhạc", "Nguyễn Lữ", "Tôn Thất Thuyết",
    "Trần Liễu", "Trần Quốc Tảng",
  ],
  // Tác giả có tác phẩm thường được học trong sách giáo khoa
  sgk: [
    "Lý Thái Tổ", "Lý Thường Kiệt", "Trần Quang Khải", "Phạm Ngũ Lão", "Trần Hưng Đạo", "Nguyễn Trãi",
    "Nguyễn Bỉnh Khiêm", "Nguyễn Du", "Nguyễn Đình Chiểu", "Nguyễn Khuyến", "Trần Tế Xương", "Tản Đà",
    "Hồ Xuân Hương", "Nguyễn Gia Thiều", "Đoàn Thị Điểm", "Nguyễn Công Trứ", "Cao Bá Quát", "Lê Hữu Trác",
    "Phan Bội Châu", "Phan Châu Trinh", "Hồ Chí Minh", "Tố Hữu", "Xuân Diệu", "Huy Cận", "Hàn Mặc Tử",
    "Chế Lan Viên", "Thế Lữ", "Lưu Trọng Lư", "Nguyễn Bính", "Nam Cao", "Nguyễn Tuân", "Ngô Tất Tố",
    "Nguyên Hồng", "Thạch Lam", "Nguyễn Công Hoan", "Vũ Trọng Phụng", "Tô Hoài", "Kim Lân", "Chính Hữu",
    "Quang Dũng", "Tế Hanh", "Nguyễn Đình Thi", "Xuân Quỳnh", "Nguyễn Quang Sáng", "Nguyễn Minh Châu",
    "Vũ Đình Liên", "Thanh Tịnh", "Nguyễn Thi", "Phạm Tiến Duật", "Thanh Hải",
  ],
};
