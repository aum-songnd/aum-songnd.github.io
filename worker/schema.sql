CREATE TABLE IF NOT EXISTS stories (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  title TEXT NOT NULL,
  category TEXT NOT NULL,
  location TEXT NOT NULL DEFAULT 'Việt Nam',
  province TEXT NOT NULL DEFAULT '',
  lat REAL,
  lng REAL,
  author TEXT NOT NULL,
  date TEXT NOT NULL,
  image TEXT NOT NULL,
  images TEXT NOT NULL DEFAULT '[]',
  content TEXT NOT NULL,
  created_at INTEGER NOT NULL DEFAULT (unixepoch())
);

INSERT INTO stories (title, category, location, author, date, image, content, created_at)
SELECT
  'Chuyến tàu sớm qua đèo Hải Vân',
  'Hành trình',
  'Huế – Đà Nẵng',
  'Minh Anh',
  '12/12/2026',
  'https://picsum.photos/seed/train-coast/800/560',
  '5 giờ sáng, toa tàu còn ngái ngủ bỗng bừng tỉnh khi ánh nắng đầu tiên chạm vào mặt biển. Qua ô cửa kính mở hé, gió biển mang theo vị mặn và tiếng sóng vỗ rì rào dưới chân núi.

Khoảnh khắc đoàn tàu uốn lượn quanh triền đèo khiến ai cũng lặng im ngắm nhìn, quên cả việc giơ điện thoại lên chụp vội.',
  1765526400
WHERE NOT EXISTS (SELECT 1 FROM stories);

INSERT INTO stories (title, category, location, author, date, image, content, created_at)
SELECT
  'Góc cà phê quen sau cơn mưa rào',
  'Đời thường',
  'Hà Nội',
  'Hoàng Nam',
  '08/12/2026',
  'https://picsum.photos/seed/rainy-cafe/800/560',
  'Cơn mưa bất chợt làm cả con phố chậm lại. Ngồi bên hiên quán nhỏ, nghe tiếng nước rơi trên mái tôn và mùi đất ẩm quyện với hương cà phê rang.

Đôi khi một buổi chiều bị kẹt mưa lại là món quà để mình có cớ nghỉ ngơi và đọc nốt vài chương sách còn dang dở.',
  1765180800
WHERE (SELECT COUNT(*) FROM stories) < 2;

INSERT INTO stories (title, category, location, author, date, image, content, created_at)
SELECT
  'Nụ cười ở phiên chợ vùng cao',
  'Con người',
  'Hà Giang',
  'Thu Hà',
  '02/12/2026',
  'https://picsum.photos/seed/mountain-market/800/560',
  'Sương sớm vẫn còn giăng kín lối đi nhưng phiên chợ đã rộn ràng tiếng nói cười. Những gùi rau tươi, sắc áo thổ cẩm rực rỡ làm ấm cả một góc núi.

Bà cụ bán mật ong dúi vào tay tôi quả táo mèo nhỏ, bảo ăn cho đỡ lạnh rồi cười hiền hậu.',
  1764662400
WHERE (SELECT COUNT(*) FROM stories) < 3;

INSERT INTO stories (title, category, location, author, date, image, content, created_at)
SELECT
  'Rừng thông trong sương mù buổi sáng',
  'Thiên nhiên',
  'Đà Lạt',
  'Quốc Bảo',
  '27/11/2026',
  'https://picsum.photos/seed/pine-mist/800/560',
  '6 giờ sáng trên đồi thông, từng tia nắng xuyên qua màn sương dày đặc tạo thành những vệt sáng kỳ ảo. Không khí se lạnh khiến hơi thở cũng hóa thành làn khói mỏng.

Đứng giữa rừng cây yên tĩnh, mọi ồn ào của thành phố dường như lùi lại phía sau.',
  1764230400
WHERE (SELECT COUNT(*) FROM stories) < 4;

INSERT INTO stories (title, category, location, author, date, image, content, created_at)
SELECT
  'Đèn lồng phố cổ khi hoàng hôn buông',
  'Hành trình',
  'Hội An',
  'Lan Phương',
  '20/11/2026',
  'https://picsum.photos/seed/lantern-evening/800/560',
  'Khi bầu trời chuyển sang màu xanh thẫm, hàng trăm chiếc đèn lồng bắt đầu tỏa sáng dọc bờ sông Hoài. Ánh đèn phản chiếu xuống mặt nước lấp lánh như dải ngân hà thu nhỏ.

Mỗi bước chân trên nền gạch cũ đều mang cảm giác bình yên đến lạ.',
  1763625600
WHERE (SELECT COUNT(*) FROM stories) < 5;

INSERT INTO stories (title, category, location, author, date, image, content, created_at)
SELECT
  'Bữa cơm chiều bên hiên nhà',
  'Đời thường',
  'Bến Tre',
  'Tuấn Kiệt',
  '14/11/2026',
  'https://picsum.photos/seed/countryside-sunset/800/560',
  'Trở về quê sau nhiều tháng bận rộn, điều khiến mình nhớ nhất vẫn là mâm cơm giản dị dưới rặng dừa xanh. Tiếng gió thổi xào xạc hòa cùng câu chuyện hỏi thăm rôm rả.

Hóa ra hạnh phúc đôi khi chỉ nằm gọn trong một bữa cơm đủ mặt người thân.',
  1763107200
WHERE (SELECT COUNT(*) FROM stories) < 6;
