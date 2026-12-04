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
