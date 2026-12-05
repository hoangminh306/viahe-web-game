// Xin xăm đầu năm and bói bài Tây: solo, for fun only. All texts are original.
import { pick } from '../draw/util';

export interface Que { no: number; rank: string; poem: string[]; work: string; love: string; money: string }

export const QUE: Que[] = [
  { no: 1, rank: 'Thượng thượng', poem: ['Gió xuân thổi mở cửa nhà', 'Cành mai trước ngõ nở hoa vàng tươi', 'Việc lành tự đến tận nơi', 'Một năm thong thả, nụ cười trọn năm'], work: 'Có cơ hội mới, cứ mạnh dạn nhận.', love: 'Người thương ở gần hơn bạn nghĩ.', money: 'Tiền vào đều tay, nhớ để dành.' },
  { no: 2, rank: 'Thượng', poem: ['Ly cà phê sớm thơm nồng', 'Đường xa mấy dặm cũng không ngại đường', 'Chuyện gì còn đó vấn vương', 'Qua tháng Giêng tới sẽ tường sẽ thông'], work: 'Nửa đầu năm hơi bận, sau thì nhẹ.', love: 'Nói thật lòng một lần, mọi chuyện rõ ràng.', money: 'Đừng cho vay lớn trong tháng đầu.' },
  { no: 3, rank: 'Thượng', poem: ['Mưa rào rồi lại nắng lên', 'Hàng me vỉa hè đứng bền như xưa', 'Người kiên nhẫn chẳng bao giờ thua', 'Đợi thêm chút nữa, được mùa cho xem'], work: 'Bền bỉ là chìa khóa năm nay.', love: 'Chậm mà chắc, đừng vội hứa hẹn.', money: 'Tích tiểu thành đại.' },
  { no: 4, rank: 'Thượng thượng', poem: ['Pháo hồng rộn rã đầu ngõ', 'Quý nhân ghé lại, gõ cửa trao duyên', 'Làm ăn tấn tới liên miên', 'Nhà vui con cháu, bạn hiền kề bên'], work: 'Có người giúp đỡ đúng lúc.', love: 'Hợp tuổi, hợp tính, hợp cả khẩu vị.', money: 'Lộc đến từ việc phụ, đừng bỏ qua.' },
  { no: 5, rank: 'Trung bình', poem: ['Ghế nhựa đỏ, ghế nhựa xanh', 'Chọn đâu cũng được, miễn mình thảnh thơi', 'Đừng so đo với người đời', 'Bình an là quý, thêm lời là vui'], work: 'Giữ nhịp đều, chưa phải lúc đổi việc.', love: 'Bớt giận hờn vu vơ.', money: 'Đủ tiêu, nên tránh mua sắm theo hứng.' },
  { no: 6, rank: 'Thượng', poem: ['Tiếng rao đêm vọng đầu hẻm', 'Ổ bánh mì nóng, ấm êm lòng người', 'Cho đi là được nhận lời', 'Năm nay rộng lượng, phúc trời ban thêm'], work: 'Giúp đồng nghiệp, sau sẽ được giúp lại.', love: 'Quan tâm từ chuyện nhỏ.', money: 'Chia sẻ đúng lúc, tiền lại về.' },
  { no: 7, rank: 'Trung bình', poem: ['Con mèo ngủ dưới hiên nhà', 'Nắng lên mới dậy, chẳng hề vội chi', 'Việc gì gấp quá dễ hư', 'Thong thả mà tính, mới đi đường dài'], work: 'Suy nghĩ kỹ trước khi ký giấy tờ.', love: 'Cho nhau không gian riêng.', money: 'Đừng nghe lời rủ rê đầu tư nhanh giàu.' },
  { no: 8, rank: 'Thượng thượng', poem: ['Trăng rằm tháng Giêng tròn đầy', 'Ước gì trong bụng, năm nay thành hình', 'Siêng năng lại có tâm lành', 'Cửa nào cũng mở, đường thênh thang về'], work: 'Dự định ấp ủ có thể bắt đầu.', love: 'Có tin vui.', money: 'Năm tốt để học thêm một nghề tay trái.' },
  { no: 9, rank: 'Trung bình', poem: ['Dây điện rối tít trên cao', 'Gỡ từng sợi một, chẳng nào khó đâu', 'Chuyện nhiều chớ có lo âu', 'Làm từng việc nhỏ, trước sau cũng xong'], work: 'Ghi việc ra giấy, làm lần lượt.', love: 'Nói chuyện thẳng thắn, đừng đoán ý.', money: 'Rà lại các khoản chi hằng tháng.' },
  { no: 10, rank: 'Thượng', poem: ['Bạn bè tụ lại vỉa hè', 'Cụng ly một cái, chuyện xưa kể hoài', 'Có nhau thì chẳng ai sai', 'Năm nay bè bạn là tài là duyên'], work: 'Cơ hội đến từ bạn bè cũ.', love: 'Người quen lâu có thể thành người thương.', money: 'Hùn hạp nhỏ với người tin cậy thì được.' },
  { no: 11, rank: 'Hạ (cần cẩn thận)', poem: ['Trời chuyển mây, gió đổi chiều', 'Mang theo áo mưa, chẳng điều gì lo', 'Biết lường trước, giữ chừng mực', 'Cẩn tắc vô áy náy, qua đò bình an'], work: 'Kiểm tra kỹ trước khi gửi việc.', love: 'Đừng nóng vội nói lời khó rút lại.', money: 'Giữ một khoản dự phòng.' },
  { no: 12, rank: 'Thượng thượng', poem: ['Nắng mai rọi xuống mái tôn', 'Quán quen, bạn cũ, nụ cười thân quen', 'Một năm vạn sự bình yên', 'Ăn ngon ngủ kỹ, tiền tiền về tay'], work: 'Thuận lợi, được ghi nhận.', love: 'Êm ấm.', money: 'Có khoản thưởng bất ngờ.' },
];

export const drawQue = () => pick(QUE);

// ---------- Bói bài Tây 3 lá
export const SUITS = [
  { s: '♥', name: 'Cơ', theme: 'tình cảm', red: true },
  { s: '♦', name: 'Rô', theme: 'tiền bạc', red: true },
  { s: '♣', name: 'Chuồn', theme: 'công việc, học hành', red: false },
  { s: '♠', name: 'Bích', theme: 'chuyện cần để ý', red: false },
] as const;
export const RANKS = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
export const POSITIONS = ['Chuyện đã qua', 'Hiện tại', 'Sắp tới'];

export interface Card { rank: number; suit: number }
export function drawCards(n = 3): Card[] {
  const deck: Card[] = [];
  for (let s = 0; s < 4; s++) for (let r = 0; r < 13; r++) deck.push({ rank: r, suit: s });
  for (let i = deck.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [deck[i], deck[j]] = [deck[j], deck[i]]; }
  return deck.slice(0, n);
}
export function meaning(c: Card): string {
  const theme = SUITS[c.suit].theme;
  if (c.rank === 0) return `Một khởi đầu mới về ${theme}.`;
  if (c.rank <= 4) return `Chuyện ${theme} còn nhỏ, chăm chút sẽ lớn dần.`;
  if (c.rank <= 9) return `Chuyện ${theme} đang lên, cứ giữ đà này.`;
  if (c.rank === 10) return `Có người trẻ tuổi mang tin vui về ${theme}.`;
  if (c.rank === 11) return `Một người phụ nữ sẽ giúp bạn trong chuyện ${theme}.`;
  return `Có quý nhân đứng sau chuyện ${theme} của bạn.`;
}
export const cardLabel = (c: Card) => `${RANKS[c.rank]}${SUITS[c.suit].s}`;

// ---------- the shareable xăm card (also offered as an image download)
export function renderQueCard(q: Que, name: string): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = 600; c.height = 820;
  const x = c.getContext('2d')!;
  x.fillStyle = '#B81D18'; x.fillRect(0, 0, 600, 820);
  x.strokeStyle = '#F2C230'; x.lineWidth = 6; x.strokeRect(18, 18, 564, 784); x.lineWidth = 2; x.strokeRect(30, 30, 540, 760);
  x.fillStyle = '#F2C230'; x.textAlign = 'center';
  x.font = '600 22px Quicksand, sans-serif'; x.fillText('XIN XĂM ĐẦU NĂM', 300, 82);
  x.font = '700 72px Quicksand, sans-serif'; x.fillText(`Quẻ số ${q.no}`, 300, 170);
  x.font = '700 30px Quicksand, sans-serif'; x.fillText(q.rank, 300, 218);
  x.fillStyle = '#FFF3D6'; x.font = '600 25px Quicksand, sans-serif';
  q.poem.forEach((l, i) => x.fillText(l, 300, 290 + i * 42));
  x.textAlign = 'left'; x.font = '600 21px Quicksand, sans-serif';
  [['Công việc', q.work], ['Tình duyên', q.love], ['Tiền tài', q.money]].forEach(([k, v], i) => {
    x.fillStyle = '#F2C230'; x.fillText(k, 60, 500 + i * 70);
    x.fillStyle = '#FFF3D6'; x.fillText(v, 60, 530 + i * 70);
  });
  x.textAlign = 'center'; x.fillStyle = '#F2C230'; x.font = '700 34px Quicksand, sans-serif'; x.fillText('viahe', 300, 744);
  x.font = '500 16px Quicksand, sans-serif'; x.fillStyle = '#FFE3A0';
  x.fillText(`${name} · chỉ để giải trí`, 300, 772);
  return c;
}

// ---------- Tarot: 22 lá Ẩn chính (Major Arcana). Meanings are short, original and light-hearted.
export interface Tarot { n: number; name: string; vi: string; sym: string; up: string; rev: string }
export const TAROT: Tarot[] = [
  { n: 0, name: 'The Fool', vi: 'Kẻ Khờ', sym: '🎒', up: 'Dám bắt đầu một chuyến đi mới, cứ nhẹ nhàng mà bước.', rev: 'Nhìn đường kỹ một chút trước khi nhảy.' },
  { n: 1, name: 'The Magician', vi: 'Nhà Ảo Thuật', sym: '✨', up: 'Bạn có đủ đồ nghề rồi, giờ là lúc ra tay.', rev: 'Có tài nhưng đang để phí, tập trung lại nha.' },
  { n: 2, name: 'The High Priestess', vi: 'Nữ Tư Tế', sym: '🌙', up: 'Nghe trực giác, câu trả lời nằm sẵn trong lòng.', rev: 'Bớt nghe lời ngoài, tự hỏi mình xem sao.' },
  { n: 3, name: 'The Empress', vi: 'Hoàng Hậu', sym: '🌸', up: 'Mùa của chăm sóc và sung túc, cây nhà lá vườn đơm hoa.', rev: 'Nhớ chăm cho bản thân trước đã.' },
  { n: 4, name: 'The Emperor', vi: 'Hoàng Đế', sym: '👑', up: 'Có kế hoạch rõ ràng thì việc chạy đều.', rev: 'Cứng quá dễ gãy, mềm một chút.' },
  { n: 5, name: 'The Hierophant', vi: 'Giáo Hoàng', sym: '🔑', up: 'Học từ người đi trước, có thầy chỉ đường.', rev: 'Thử cách làm của riêng mình.' },
  { n: 6, name: 'The Lovers', vi: 'Tình Nhân', sym: '💞', up: 'Một lựa chọn từ trái tim, hợp ý hợp lòng.', rev: 'Cân nhắc kỹ, đừng chọn vì ngại.' },
  { n: 7, name: 'The Chariot', vi: 'Cỗ Xe', sym: '🛵', up: 'Giữ tay lái vững, đích đến không xa.', rev: 'Đang chạy hơi lạc hướng, dừng lại xem bản đồ.' },
  { n: 8, name: 'Strength', vi: 'Sức Mạnh', sym: '🦁', up: 'Mạnh mà dịu dàng, nhẫn nại thắng nóng nảy.', rev: 'Tin vào mình thêm chút nữa.' },
  { n: 9, name: 'The Hermit', vi: 'Ẩn Sĩ', sym: '🏮', up: 'Một mình ngồi cà phê suy nghĩ cũng tốt.', rev: 'Đừng thu mình lâu quá, ra gặp bạn bè đi.' },
  { n: 10, name: 'Wheel of Fortune', vi: 'Bánh Xe Số Phận', sym: '🎡', up: 'Vận đang xoay chiều tốt, nắm lấy cơ hội.', rev: 'Chuyện chưa như ý chỉ là tạm thời.' },
  { n: 11, name: 'Justice', vi: 'Công Lý', sym: '⚖️', up: 'Sòng phẳng, rõ ràng thì mọi chuyện êm.', rev: 'Xem lại một quyết định còn lấn cấn.' },
  { n: 12, name: 'The Hanged Man', vi: 'Người Treo Ngược', sym: '🙃', up: 'Đổi góc nhìn, thấy lối ra.', rev: 'Chờ đủ rồi, giờ là lúc làm.' },
  { n: 13, name: 'Death', vi: 'Sự Kết Thúc', sym: '🍂', up: 'Khép một chương để mở chương mới, không có gì đáng sợ.', rev: 'Buông chuyện cũ ra thì nhẹ người.' },
  { n: 14, name: 'Temperance', vi: 'Tiết Độ', sym: '🍵', up: 'Pha vừa đủ, như ly bạc xỉu ngon: cân bằng là đẹp.', rev: 'Đang hơi quá đà một chuyện gì đó.' },
  { n: 15, name: 'The Devil', vi: 'Ác Quỷ', sym: '⛓️', up: 'Để ý thói quen đang giữ chân bạn.', rev: 'Bạn đang dần tháo được nút thắt.' },
  { n: 16, name: 'The Tower', vi: 'Tòa Tháp', sym: '⚡', up: 'Thay đổi bất ngờ, nhưng dọn đường cho cái chắc hơn.', rev: 'Sửa sớm thì đỡ sập.' },
  { n: 17, name: 'The Star', vi: 'Ngôi Sao', sym: '⭐', up: 'Hy vọng sáng lên, cứ ước đi.', rev: 'Đừng vội nản, sao vẫn ở đó.' },
  { n: 18, name: 'The Moon', vi: 'Mặt Trăng', sym: '🌕', up: 'Chưa rõ hết, đi chậm và tin trực giác.', rev: 'Sương tan dần, mọi chuyện sáng tỏ.' },
  { n: 19, name: 'The Sun', vi: 'Mặt Trời', sym: '☀️', up: 'Vui vẻ, thành công, nắng đẹp cả tuần.', rev: 'Niềm vui đến chậm chút thôi.' },
  { n: 20, name: 'Judgement', vi: 'Phán Xét', sym: '📯', up: 'Một lời gọi mới, sẵn sàng nâng cấp bản thân.', rev: 'Tha thứ cho mình chuyện cũ.' },
  { n: 21, name: 'The World', vi: 'Thế Giới', sym: '🌏', up: 'Hoàn thành một hành trình, đáng ăn mừng!', rev: 'Còn chút nữa thôi là xong.' },
];
export const TAROT_POS = ['Quá khứ', 'Hiện tại', 'Tương lai'];
export function drawTarot(n = 3) {
  const d = [...TAROT];
  for (let i = d.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [d[i], d[j]] = [d[j], d[i]]; }
  return d.slice(0, n).map((t) => ({ t, rev: Math.random() < 0.3 }));
}

// ---------- Thần số học (Pythagorean numerology), for fun. Master numbers 11, 22, 33 are kept.
const strip = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[đĐ]/g, 'd').toUpperCase().replace(/[^A-Z ]/g, '');
const letterVal = (ch: string) => ((ch.charCodeAt(0) - 65) % 9) + 1; // A=1 … I=9, J=1 …
const VOWELS = new Set(['A', 'E', 'I', 'O', 'U', 'Y']);
export function reduce(n: number): number {
  while (n > 9 && n !== 11 && n !== 22 && n !== 33) n = String(n).split('').reduce((a, d) => a + Number(d), 0);
  return n;
}
export interface Numbers { life: number; expr: number; soul: number; pers: number; day: number; year: number }
export function numerology(name: string, d: Date, now = new Date()): Numbers {
  const letters = strip(name).replace(/ /g, '').split('');
  const sum = (arr: string[]) => arr.reduce((a, c) => a + letterVal(c), 0);
  const digits = (n: number) => String(n).split('').reduce((a, x) => a + Number(x), 0);
  // life path: reduce day, month and year separately, then together (the common way)
  const life = reduce(reduce(digits(d.getDate())) + reduce(digits(d.getMonth() + 1)) + reduce(digits(d.getFullYear())));
  return {
    life,
    expr: reduce(sum(letters)),
    soul: reduce(sum(letters.filter((c) => VOWELS.has(c)))),
    pers: reduce(sum(letters.filter((c) => !VOWELS.has(c)))),
    day: reduce(d.getDate()),
    year: reduce(reduce(digits(d.getDate())) + reduce(digits(d.getMonth() + 1)) + reduce(digits(now.getFullYear()))),
  };
}
export const NUM_LABEL: Record<keyof Numbers, string> = {
  life: 'Số chủ đạo (đường đời)', expr: 'Số sứ mệnh', soul: 'Số linh hồn', pers: 'Số nhân cách', day: 'Số ngày sinh', year: 'Năm cá nhân',
};
// short, original, light-hearted readings
export const NUM_MEAN: Record<number, string> = {
  1: 'Người mở đường: tự lập, quyết đoán, thích làm điều đầu tiên. Nhớ lắng nghe người khác nữa nha.',
  2: 'Người kết nối: tinh tế, giỏi hòa giải, sống tình cảm. Đừng quên lo cho mình.',
  3: 'Người truyền cảm hứng: vui vẻ, sáng tạo, nói chuyện có duyên. Tập trung một việc sẽ tỏa sáng hơn.',
  4: 'Người xây nền: chăm chỉ, chắc chắn, đáng tin. Thỉnh thoảng thả lỏng một chút cho đời nhẹ.',
  5: 'Người tự do: ham khám phá, thích đổi mới, đi đâu cũng có chuyện kể. Giữ nhịp để không bị cuốn đi.',
  6: 'Người chăm sóc: ấm áp, có trách nhiệm, coi trọng gia đình bạn bè. Thương người cũng nhớ thương mình.',
  7: 'Người tìm hiểu: sâu sắc, thích suy ngẫm, có trực giác tốt. Mở lòng thêm sẽ có thêm tri kỷ.',
  8: 'Người làm chủ: tham vọng, giỏi tổ chức, hợp chuyện tiền bạc kinh doanh. Cân bằng công việc với niềm vui.',
  9: 'Người bao dung: nhân hậu, nghĩ cho số đông, giàu lòng trắc ẩn. Biết buông chuyện cũ để bước tiếp.',
  11: 'Số bậc thầy 11: trực giác mạnh, giàu cảm hứng, hay soi đường cho người khác. Giữ tâm bình an là chìa khóa.',
  22: 'Số bậc thầy 22: biến ước mơ lớn thành việc thật, tầm nhìn xa và bền bỉ. Đi từng bước một là tới.',
  33: 'Số bậc thầy 33: người thầy của yêu thương, chữa lành bằng sự tận tâm. Nhớ nghỉ ngơi đủ.',
};
export const YEAR_MEAN: Record<number, string> = {
  1: 'Năm khởi đầu: gieo hạt cho việc mới.', 2: 'Năm kiên nhẫn: hợp tác, chờ hạt nảy mầm.', 3: 'Năm vui vẻ: giao lưu, thể hiện bản thân.',
  4: 'Năm xây dựng: làm việc chăm, đặt nền móng.', 5: 'Năm thay đổi: đi đây đó, thử điều mới.', 6: 'Năm gia đình: lo cho tổ ấm và người thân.',
  7: 'Năm chiêm nghiệm: học hỏi, nhìn lại mình.', 8: 'Năm gặt hái: sự nghiệp và tài chính lên tiếng.', 9: 'Năm khép lại: dọn dẹp, chuẩn bị chu kỳ mới.',
  11: 'Năm trực giác: lắng nghe tiếng nói bên trong.', 22: 'Năm làm lớn: hiện thực hóa kế hoạch dài hơi.', 33: 'Năm yêu thương: cho đi và nhận lại.',
};
