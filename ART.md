# Hình ảnh cho VIAHE Online

Game vẽ mọi thứ bằng code. Muốn đổi sang hình vẽ tay hay hình AI, chỉ cần làm 2 việc:

1. Bỏ file PNG (nền trong suốt) vào `client/public/art/`, đặt tên đúng như bảng dưới.
2. Thêm tên đó vào `client/public/art/manifest.json`, ví dụ `["street", "table", "cat-lie"]`.

Hình nào có trong danh sách thì game dùng hình đó, hình nào chưa có thì vẫn vẽ bằng code. Không cần sửa code.
Nhân vật (khách, nhân viên) vẫn vẽ bằng code vì màu áo đổi theo từng người chơi.

## Kích thước

Vẽ gấp 4 lần kích thước trong game cho nét (ví dụ bàn 72×40 thì xuất 288×160). Giữ đúng tỉ lệ khung.
"Đáy giữa" nghĩa là điểm giữa cạnh dưới của hình là chỗ chạm đất.

| Tên file | Trong game (px) | Xuất ra (px) | Neo | Ghi chú |
|---|---|---|---|---|
| street.png | 960×540 | 3840×2160 | cả khung | Dãy phố, vỉa hè, lòng đường. **Không vẽ người, bàn ghế, xe.** Mặt tiền quán VIAHE ở giữa, khoảng x 440–690. Vỉa hè từ y≈290 tới 440, đường từ y≈450. |
| table.png | 72×40 | 288×160 | đáy giữa | Bàn nhôm thấp mặt kem viền cam |
| stool-red.png, stool-blue.png | 26×18 | 104×72 | đáy giữa | Ghế nhựa đỏ / xanh, nhìn chéo nhẹ |
| cat-lie.png | 44×26 | 176×104 | đáy giữa | Mèo cam nằm, mặt quay phải |
| cat-walk.png | 44×30 | 176×120 | đáy giữa | Mèo cam đang đi, quay phải (game tự lật khi đi sang trái) |
| cat-sit.png | 28×36 | 112×144 | đáy giữa | Mèo cam ngồi thẳng |
| tree.png | 150×330 | 600×1320 | đáy giữa | Cây me vỉa hè, gốc quét vôi trắng |
| altar.png | 64×110 | 256×440 | đáy giữa | Bàn thờ nhỏ, ống xăm, nhang |
| teller.png | 110×80 | 440×320 | đáy giữa | Cô bói đội nón lá ngồi ghế nhựa, trải khăn tím với xấp bài |
| vendor-kem.png … | 120×90 | 480×360 | đáy giữa | Xe đẩy kèm người bán, đi sang trái. Có: kem, bap, banhmi, che, xoi (90×90, gánh), banhtrang, veso (70×80), hoatet (130×100) |

## Phong cách chung (dán vào đầu mỗi prompt)

> 2D cozy chibi game art, Vietnamese sidewalk café, soft flat shading with gentle gradients, thick rounded dark-brown outlines (#17140F), warm palette: cream #E8DCC4, terracotta orange #C46A2B, deep green #2E5E3E, near-black #17140F, slight 3/4 top-down view, clean shapes, no text, no logos, transparent background, game sprite, high resolution

## Prompt mẫu

- **street**: `… wide 16:9 scene of a Saigon street at daytime: row of narrow shophouses with balconies, plants, tangled power lines, rolling shutters; a small café front in the middle with an orange striped awning and a blank cream sign board; wide tiled sidewalk in the lower half, asphalt road strip at the bottom; empty of people, furniture and vehicles, no text`
- **table**: `… a low aluminium sidewalk café table with a cream top and orange rim, single object, centered`
- **stool-red / stool-blue**: `… a low red (blue) plastic stool typical of Vietnamese street cafés, single object`
- **cat-lie / cat-walk / cat-sit**: `… a chubby orange tabby cat lying lazily (walking, sitting upright), facing right, single character`
- **tree**: `… a tall tamarind street tree with whitewashed trunk base, full height, single object`
- **altar**: `… a small red Vietnamese street altar on a stand with incense sticks and a bamboo fortune-stick cup`
- **teller**: `… a friendly middle-aged Vietnamese fortune teller wearing a nón lá, sitting on a low red plastic stool behind a purple cloth with a small deck of cards`
- **vendor-banhmi** (tương tự cho các xe khác): `… a bánh mì street cart with glass case and a seller in a conical hat pushing it to the left, side view`

Mẹo: tạo cả bộ trong cùng một phiên, dùng cùng seed / "style reference" để các hình đồng bộ. Sau khi tạo, xóa nền (remove.bg hoặc công cụ có sẵn của trình tạo ảnh) rồi cắt sát mép trên và hai bên, chừa chân chạm đúng đáy hình.

Chỉ dùng hình bạn có quyền dùng (tự vẽ, tự tạo bằng AI theo điều khoản của công cụ, hoặc mua bản quyền). Không dùng logo, nhân vật của thương hiệu khác.
