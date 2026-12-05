// Bói tình duyên: two names and birthdays → con giáp (tam hợp, lục hợp, xung, hại), ngũ hành of the
// year's thiên can, cung hoàng đạo and số chủ đạo, folded into one playful % score. For fun only.
import { toLunar, CAN, CHI } from '../lunar';
import { numerology } from './fortune';

export interface Person { name: string; d: Date }
export interface LoveAspect { title: string; a: string; b: string; verdict: string; pts: number }
export interface LoveResult { score: number; aspects: LoveAspect[]; advice: string; band: string }

const TAM_HOP = [[8, 0, 4], [2, 6, 10], [5, 9, 1], [11, 3, 7]]; // Thân Tý Thìn, Dần Ngọ Tuất, Tỵ Dậu Sửu, Hợi Mão Mùi
const LUC_HOP = [[0, 1], [2, 11], [3, 10], [4, 9], [5, 8], [6, 7]];
const LUC_HAI = [[0, 7], [1, 6], [2, 5], [3, 4], [8, 11], [9, 10]];
const pair = (list: number[][], a: number, b: number) => list.some((p) => p.includes(a) && p.includes(b) && a !== b);
const CHI_EMOJI = ['🐭', '🐃', '🐯', '🐱', '🐲', '🐍', '🐴', '🐐', '🐵', '🐓', '🐶', '🐷'];

const HANH = ['Mộc', 'Hỏa', 'Thổ', 'Kim', 'Thủy']; // sinh order: Mộc → Hỏa → Thổ → Kim → Thủy → Mộc
const canHanh = (can: number) => Math.floor(can / 2); // Giáp Ất Mộc, Bính Đinh Hỏa, …

const ZOD: [string, number, number, number][] = [ // name, until month, until day, element (0 lửa 1 đất 2 khí 3 nước)
  ['Ma Kết', 1, 19, 1], ['Bảo Bình', 2, 18, 2], ['Song Ngư', 3, 20, 3], ['Bạch Dương', 4, 19, 0], ['Kim Ngưu', 5, 20, 1], ['Song Tử', 6, 20, 2],
  ['Cự Giải', 7, 22, 3], ['Sư Tử', 8, 22, 0], ['Xử Nữ', 9, 22, 1], ['Thiên Bình', 10, 22, 2], ['Bọ Cạp', 11, 21, 3], ['Nhân Mã', 12, 21, 0], ['Ma Kết', 12, 31, 1],
];
const ELEM = ['Lửa', 'Đất', 'Khí', 'Nước'];
function zodiac(d: Date) { const m = d.getMonth() + 1, day = d.getDate(); return ZOD.find(([, um, ud]) => m < um || (m === um && day <= ud))!; }

export function love(A: Person, B: Person): LoveResult {
  const aspects: LoveAspect[] = [];
  // con giáp by lunar year (someone born in January may still be in last year's animal)
  const ly = (p: Person) => toLunar(p.d.getDate(), p.d.getMonth() + 1, p.d.getFullYear()).year;
  const ya = ly(A), yb = ly(B), ca = (ya + 8) % 12, cb = (yb + 8) % 12;
  let pts = 0, v = '';
  if (ca === cb) { pts = 6; v = 'Cùng tuổi con giáp: hiểu nhau như soi gương, nhưng cũng dễ cứng đầu y chang nhau.'; }
  else if (TAM_HOP.some((g) => g.includes(ca) && g.includes(cb))) { pts = 16; v = 'Tam hợp! Hai tuổi này đi chung là hợp rơ, làm gì cũng thuận.'; }
  else if (pair(LUC_HOP, ca, cb)) { pts = 14; v = 'Lục hợp: một người tiến một người lùi, bù trừ cho nhau rất khéo.'; }
  else if ((ca - cb + 12) % 12 === 6) { pts = -12; v = 'Tứ hành xung: dễ cãi nhau chuyện nhỏ. Bớt một câu là êm cả nhà.'; }
  else if (pair(LUC_HAI, ca, cb)) { pts = -7; v = 'Lục hại: hay hiểu lầm nhau. Nói thẳng, nói sớm là qua hết.'; }
  else { pts = 3; v = 'Bình hòa: không hợp lắm mà cũng không khắc, tùy hai bạn vun đắp.'; }
  aspects.push({ title: 'Tuổi con giáp', a: `${CHI_EMOJI[ca]} ${CAN[(ya + 6) % 10]} ${CHI[ca]}`, b: `${CHI_EMOJI[cb]} ${CAN[(yb + 6) % 10]} ${CHI[cb]}`, verdict: v, pts });

  const ha = canHanh((ya + 6) % 10), hb = canHanh((yb + 6) % 10);
  if (ha === hb) { pts = 5; v = `Cùng hành ${HANH[ha]}: chung nhịp, chung gu.`; }
  else if ((ha + 1) % 5 === hb || (hb + 1) % 5 === ha) { const [s, r] = (ha + 1) % 5 === hb ? [A, B] : [B, A]; pts = 10; v = `Tương sinh: ${HANH[(ha + 1) % 5 === hb ? ha : hb]} sinh ${HANH[(ha + 1) % 5 === hb ? hb : ha]}, ${s.name} hay chăm lo cho ${r.name}.`; }
  else { pts = -6; v = `Tương khắc nhẹ giữa ${HANH[ha]} và ${HANH[hb]}: cần nhường nhau một chút.`; }
  aspects.push({ title: 'Ngũ hành (theo can năm sinh)', a: HANH[ha], b: HANH[hb], verdict: v, pts });

  const za = zodiac(A.d), zb = zodiac(B.d), ea = za[3], eb = zb[3];
  if (ea === eb) { pts = 8; v = `Cùng nhóm ${ELEM[ea]}: nói gì cũng hiểu liền.`; }
  else if ((ea === 0 && eb === 2) || (ea === 2 && eb === 0) || (ea === 1 && eb === 3) || (ea === 3 && eb === 1)) { pts = 9; v = `${ELEM[ea]} và ${ELEM[eb]} bổ trợ nhau: một người truyền lửa, một người giữ nhịp.`; }
  else { pts = -3; v = `${ELEM[ea]} và ${ELEM[eb]} khác tạng: mới đầu lạ lẫm, quen rồi lại thấy thú vị.`; }
  aspects.push({ title: 'Cung hoàng đạo', a: za[0], b: zb[0], verdict: v, pts });

  const na = numerology(A.name, A.d).life, nb = numerology(B.name, B.d).life;
  const grp = (n: number) => [[1, 5, 7], [2, 4, 8], [3, 6, 9], [11, 22, 33]].findIndex((g) => g.includes(n));
  if (na === nb) { pts = 6; v = 'Cùng số chủ đạo: như hai bản sao, vui nhưng nhớ chừa chỗ cho nhau.'; }
  else if (grp(na) === grp(nb)) { pts = 9; v = 'Hai số cùng nhóm: hợp cách nghĩ, dễ thành đôi bạn tri kỷ.'; }
  else { pts = 1; v = 'Hai số khác nhóm: mỗi người một thế mạnh, học được nhiều từ nhau.'; }
  aspects.push({ title: 'Thần số học', a: `Số ${na}`, b: `Số ${nb}`, verdict: v, pts });

  // the names themselves add a little sparkle, always the same for the same two names
  const key = [A.name, B.name].map((s) => s.trim().toLowerCase()).sort().join('♥');
  let h = 0; for (const ch of key) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  const score = Math.max(38, Math.min(99, 62 + aspects.reduce((a, x) => a + x.pts, 0) + (h % 9) - 4));
  const band = score >= 90 ? 'Trời sinh một cặp' : score >= 78 ? 'Rất hợp' : score >= 65 ? 'Hợp' : score >= 52 ? 'Cần vun đắp' : 'Thử thách';
  const advice = score >= 90 ? 'Còn chần chừ gì nữa, rủ nhau đi uống trà sữa liền đi con!'
    : score >= 78 ? 'Hợp nhau lắm đó. Nhớ giữ lửa bằng mấy chuyện nhỏ: một ly nước, một tin nhắn hỏi thăm.'
      : score >= 65 ? 'Ổn áp nha. Có lúc lệch nhịp thì ngồi xuống nói chuyện, đừng để bụng.'
        : score >= 52 ? 'Duyên có mà nợ phải tự trả: kiên nhẫn với nhau thêm chút xíu.'
          : 'Sao không hợp thì mình tự hợp! Tình cảm là do hai người, không phải do lá số.';
  return { score, aspects, advice, band };
}
