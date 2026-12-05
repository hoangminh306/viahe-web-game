// Vietnamese lunar calendar (âm lịch), computed from the moon and sun positions for UTC+7,
// following the well-known method of Hồ Ngọc Đức. Plus can chi, giờ hoàng đạo and the main festivals.
const TZ = 7;
const PI = Math.PI;
const INT = Math.floor;

export function jdFromDate(dd: number, mm: number, yy: number) {
  const a = INT((14 - mm) / 12), y = yy + 4800 - a, m = mm + 12 * a - 3;
  let jd = dd + INT((153 * m + 2) / 5) + 365 * y + INT(y / 4) - INT(y / 100) + INT(y / 400) - 32045;
  if (jd < 2299161) jd = dd + INT((153 * m + 2) / 5) + 365 * y + INT(y / 4) - 32083;
  return jd;
}
function newMoon(k: number) {
  const T = k / 1236.85, T2 = T * T, T3 = T2 * T, dr = PI / 180;
  let Jd1 = 2415020.75933 + 29.53058868 * k + 0.0001178 * T2 - 0.000000155 * T3;
  Jd1 += 0.00033 * Math.sin((166.56 + 132.87 * T - 0.009173 * T2) * dr);
  const M = 359.2242 + 29.10535608 * k - 0.0000333 * T2 - 0.00000347 * T3;
  const Mpr = 306.0253 + 385.81691806 * k + 0.0107306 * T2 + 0.00001236 * T3;
  const F = 21.2964 + 390.67050646 * k - 0.0016528 * T2 - 0.00000239 * T3;
  let C1 = (0.1734 - 0.000393 * T) * Math.sin(M * dr) + 0.0021 * Math.sin(2 * dr * M);
  C1 = C1 - 0.4068 * Math.sin(Mpr * dr) + 0.0161 * Math.sin(dr * 2 * Mpr);
  C1 = C1 - 0.0004 * Math.sin(dr * 3 * Mpr);
  C1 = C1 + 0.0104 * Math.sin(dr * 2 * F) - 0.0051 * Math.sin(dr * (M + Mpr));
  C1 = C1 - 0.0074 * Math.sin(dr * (M - Mpr)) + 0.0004 * Math.sin(dr * (2 * F + M));
  C1 = C1 - 0.0004 * Math.sin(dr * (2 * F - M)) - 0.0006 * Math.sin(dr * (2 * F + Mpr));
  C1 = C1 + 0.001 * Math.sin(dr * (2 * F - Mpr)) + 0.0005 * Math.sin(dr * (2 * Mpr + M));
  const deltat = T < -11 ? 0.001 + 0.000839 * T + 0.0002261 * T2 - 0.00000845 * T3 - 0.000000081 * T * T3 : -0.000278 + 0.000265 * T + 0.000262 * T2;
  return Jd1 + C1 - deltat;
}
const newMoonDay = (k: number) => INT(newMoon(k) + 0.5 + TZ / 24);
function sunLongitude(jdn: number) {
  const T = (jdn - 2451545.5 - TZ / 24) / 36525, T2 = T * T, dr = PI / 180;
  const M = 357.5291 + 35999.0503 * T - 0.0001559 * T2 - 0.00000048 * T * T2;
  const L0 = 280.46645 + 36000.76983 * T + 0.0003032 * T2;
  let DL = (1.9146 - 0.004817 * T - 0.000014 * T2) * Math.sin(dr * M);
  DL = DL + (0.019993 - 0.000101 * T) * Math.sin(dr * 2 * M) + 0.00029 * Math.sin(dr * 3 * M);
  let L = (L0 + DL) * dr;
  L = L - PI * 2 * INT(L / (PI * 2));
  return INT((L / PI) * 6); // 0..11, one per 30°
}
function lunarMonth11(yy: number) {
  const off = jdFromDate(31, 12, yy) - 2415021;
  const k = INT(off / 29.530588853);
  let nm = newMoonDay(k);
  if (sunLongitude(nm) >= 9) nm = newMoonDay(k - 1);
  return nm;
}
function leapOffset(a11: number) {
  const k = INT((a11 - 2415021.076998695) / 29.530588853 + 0.5);
  let last = 0, i = 1, arc = sunLongitude(newMoonDay(k + i));
  do { last = arc; i++; arc = sunLongitude(newMoonDay(k + i)); } while (arc !== last && i < 14);
  return i - 1;
}
export interface Lunar { day: number; month: number; year: number; leap: boolean; jd: number }
export function toLunar(dd: number, mm: number, yy: number): Lunar {
  const dayNumber = jdFromDate(dd, mm, yy);
  const k = INT((dayNumber - 2415021.076998695) / 29.530588853);
  let monthStart = newMoonDay(k + 1);
  if (monthStart > dayNumber) monthStart = newMoonDay(k);
  let a11 = lunarMonth11(yy), b11 = a11, lunarYear: number;
  if (a11 >= monthStart) { lunarYear = yy; a11 = lunarMonth11(yy - 1); } else { lunarYear = yy + 1; b11 = lunarMonth11(yy + 1); }
  const day = dayNumber - monthStart + 1;
  const diff = INT((monthStart - a11) / 29);
  let leap = false, month = diff + 11;
  if (b11 - a11 > 365) {
    const ld = leapOffset(a11);
    if (diff >= ld) { month = diff + 10; if (diff === ld) leap = true; }
  }
  if (month > 12) month -= 12;
  if (month >= 11 && diff < 4) lunarYear -= 1;
  return { day, month, year: lunarYear, leap, jd: dayNumber };
}

export const CAN = ['Giáp', 'Ất', 'Bính', 'Đinh', 'Mậu', 'Kỷ', 'Canh', 'Tân', 'Nhâm', 'Quý'];
export const CHI = ['Tý', 'Sửu', 'Dần', 'Mão', 'Thìn', 'Tỵ', 'Ngọ', 'Mùi', 'Thân', 'Dậu', 'Tuất', 'Hợi'];
export const yearName = (y: number) => `${CAN[(y + 6) % 10]} ${CHI[(y + 8) % 12]}`;
export const monthName = (m: number, y: number) => `${CAN[(y * 12 + m + 3) % 10]} ${CHI[(m + 1) % 12]}`;
export const dayName = (jd: number) => `${CAN[(jd + 9) % 10]} ${CHI[(jd + 1) % 12]}`;
// six good hours per day, by the day's earthly branch (Tý..Hợi); hour i covers (2i-1)..(2i+1) o'clock
const GIO_HD = ['110100101100', '001101001011', '110011010010', '101100110100', '001011001101', '010010110011'];
export function gioHoangDao(jd: number) {
  const pattern = GIO_HD[((jd + 1) % 12) % 6];
  const out: string[] = [];
  for (let i = 0; i < 12; i++) if (pattern[i] === '1') out.push(`${CHI[i]} (${((i * 2 + 23) % 24)}-${(i * 2 + 1) % 24}h)`);
  return out;
}
// festivals by lunar date, and a few by solar date
const LUNAR_FEST: Record<string, string> = {
  '1/1': 'Tết Nguyên Đán', '2/1': 'Mùng 2 Tết', '3/1': 'Mùng 3 Tết', '15/1': 'Rằm tháng Giêng (Tết Nguyên Tiêu)', '3/3': 'Tết Hàn Thực',
  '10/3': 'Giỗ Tổ Hùng Vương', '15/4': 'Lễ Phật Đản', '5/5': 'Tết Đoan Ngọ', '15/7': 'Lễ Vu Lan', '15/8': 'Tết Trung Thu', '23/12': 'Ông Táo về trời',
};
const SOLAR_FEST: Record<string, string> = {
  '1/1': 'Tết Dương lịch', '14/2': 'Lễ Tình nhân', '8/3': 'Quốc tế Phụ nữ', '30/4': 'Ngày Giải phóng miền Nam', '1/5': 'Quốc tế Lao động',
  '1/6': 'Quốc tế Thiếu nhi', '2/9': 'Quốc khánh', '20/10': 'Ngày Phụ nữ Việt Nam', '20/11': 'Ngày Nhà giáo Việt Nam', '24/12': 'Đêm Giáng sinh', '25/12': 'Giáng sinh',
};
export function festivals(d: Date, l: Lunar) {
  const out: string[] = [];
  const s = SOLAR_FEST[`${d.getDate()}/${d.getMonth() + 1}`]; if (s) out.push(s);
  const f = !l.leap && LUNAR_FEST[`${l.day}/${l.month}`]; if (f) out.push(f);
  if (!f && l.day === 1) out.push(`Mùng 1 tháng ${l.month} âm`);
  if (!f && l.day === 15) out.push(`Rằm tháng ${l.month} âm`);
  return out;
}
// the next few festivals from today (solar and lunar), for the calendar panel
export function upcoming(from: Date, n = 4) {
  const out: { date: Date; name: string }[] = [];
  for (let i = 1; i <= 120 && out.length < n; i++) {
    const d = new Date(from.getFullYear(), from.getMonth(), from.getDate() + i);
    const l = toLunar(d.getDate(), d.getMonth() + 1, d.getFullYear());
    for (const name of festivals(d, l)) if (!/^Mùng 1 tháng|^Rằm tháng/.test(name)) out.push({ date: d, name });
  }
  return out.slice(0, n);
}
