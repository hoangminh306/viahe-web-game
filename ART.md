# Hình ảnh cho VIAHE Online

Đã có bộ hình đầu tiên (tạo bằng Gemini, 12/2026) trong `client/public/art/`: nền phố `street.webp` (đã cắt và co cho khớp bố cục 960×540: vỉa hè bắt đầu y≈300, quán ở giữa x≈440–690), đồ vật, mèo, cô bói, chú bán báo, radio và 8 xe bán hàng. Bảng phấn vẫn vẽ bằng code (bản AI dính dấu Gemini). Kích thước vẽ trong game nằm ở `SPRITES` trong `client/src/draw/art.ts`. Dòng trong manifest có thể ghi kèm đuôi file (`street.webp`), không ghi thì hiểu là `.png`.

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
| radio.png | 34×30 | 136×120 | đáy giữa | Radio cassette cũ trên quầy |
| news.png | 80×76 | 320×304 | đáy giữa | Chú bán báo ngồi ghế nhựa + giá báo bên phải |
| board.png | 50×62 | 200×248 | đáy giữa | Bảng phấn chữ A, mặt bảng để trống |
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


## Cách nhanh: 3 tấm sprite sheet

Không cần tạo từng hình. Tạo 3 tấm dưới đây (nên dùng Gemini), gửi cho Claude để cắt, xóa nền và gắn vào game.
Tạo tấm 1 trước, rồi đính kèm tấm 1 khi tạo tấm 2 và 3 để cùng một nét vẽ.

### Tấm 1: nền phố (khổ 16:9)

```
2D cozy chibi game background, wide 16:9, front view of a Saigon street at daytime. Upper half: a row of narrow colourful Vietnamese shophouses with small balconies, potted plants, rolling shutters and a few blank shop sign boards; tangled black power lines on two concrete poles. In the exact centre: a small café front with an orange-and-cream striped awning, a dark wooden interior and a blank dark sign board above (no text). Lower half: a wide beige tiled sidewalk taking up about 30% of the height, then a dark asphalt road strip with white dashed lines along the very bottom. Completely empty: no people, no tables, no chairs, no vehicles, no animals, no text, no logos. Soft flat shading with gentle gradients, thick rounded dark-brown outlines, warm palette of cream #E8DCC4, terracotta orange #C46A2B, deep green #2E5E3E and near-black #17140F, clean vector-like shapes, high resolution.
```

### Tấm 2: đồ vật, mèo và nhân vật phụ (12 món)

```
Sprite sheet in the same 2D cozy chibi style as the attached image: thick rounded dark-brown outlines, soft flat shading, warm palette (cream #E8DCC4, terracotta #C46A2B, deep green #2E5E3E, near-black #17140F). A 4-column × 3-row grid of 12 separate items on a solid flat magenta #FF00FF background, every item fully inside its own cell with wide empty space around it, nothing touching, no cast shadows on the background, no text, no labels, no logos. Slight 3/4 front view, all items standing on the bottom edge of their cell. Row 1: a low aluminium sidewalk café table with a cream top and orange rim; a low red plastic stool; a low blue plastic stool; a chubby orange tabby cat lying lazily facing right. Row 2: the same orange cat walking to the right; the same orange cat sitting upright facing the viewer; a tall tamarind street tree with a whitewashed trunk base; a small red Vietnamese street altar on a stand with incense sticks and a bamboo fortune-stick cup. Row 3: a friendly middle-aged Vietnamese fortune teller woman in a nón lá sitting on a low red plastic stool behind a purple cloth with a small deck of cards; a small old-fashioned cassette radio; an elderly Vietnamese newspaper seller in a cap sitting on a blue plastic stool beside a folding newspaper rack with plain newspapers; a wooden A-frame chalkboard sign with a blank dark green board.
```

### Tấm 3: xe bán hàng rong (8 xe)

```
Sprite sheet in the same 2D cozy chibi style as the attached image: thick rounded dark-brown outlines, soft flat shading, warm palette. A 4-column × 2-row grid of 8 separate Vietnamese street-food carts on a solid flat magenta #FF00FF background, each cart with its seller walking behind it and pushing it to the LEFT, side view, every cart fully inside its own cell with wide empty space around it, nothing touching, no text, no signs with words, no logos. Row 1: an ice-cream cart with a cooler box and a bell; a grilled-corn cart with a small charcoal grill and corn cobs; a bánh mì glass-case cart with baguettes; a chè dessert cart with glass jars of colourful sweet soups. Row 2: a xôi seller carrying two baskets on a shoulder pole (gánh), no cart; a bánh tráng nướng cart with a small grill; a lottery-ticket seller walking with a small board of tickets, no cart; a Tết flower bicycle loaded with yellow apricot blossoms and red peach blossoms.
```

Mẹo: nếu ra hình có chữ hay logo, thêm "absolutely no text" vào cuối và tạo lại. Món nào xấu thì chỉ cần tạo lại riêng món đó.

### Tấm 4: xe cộ trên đường (4 xe)

Dùng cho xe chạy ngang đường. Đính kèm tấm 1 khi tạo. Tạo xong gửi cho Claude để cắt thành `bike-1` … `bike-4`.

```
Sprite sheet in the same 2D cozy chibi style as the attached image: thick rounded dark-brown outlines, soft flat shading, warm palette. A 2-column × 2-row grid of 4 separate vehicles on a solid flat magenta #FF00FF background, every vehicle seen exactly from the side and facing RIGHT, each fully inside its own cell with wide empty space around it, nothing touching, no text, no number plates with characters, no logos. Cell 1: a red Vietnamese scooter (xe tay ga) with one rider in a yellow half-face helmet and a light jacket. Cell 2: a cream scooter with two riders, the passenger sitting behind, both in helmets. Cell 3: a dark green Honda-Cub-style moped with a rider in a white helmet carrying a small bag of groceries hanging from the handlebar. Cell 4: a scooter carrying a stack of plastic crates of drinks tied on the back seat, rider in a blue helmet.
```
