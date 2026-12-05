// Two panels: today's schedule at the café, and the lịch bloc (solar + lunar date, can chi, good hours, festivals).
import { open } from './street-info';
import { slotsFor, currentSlot } from './schedule';
import { toLunar, yearName, monthName, dayName, gioHoangDao, festivals, upcoming } from './lunar';
const el = <K extends keyof HTMLElementTagNameMap>(tag: K, cls = '', text = '') => { const e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; };
const THU = ['Chủ Nhật', 'Thứ Hai', 'Thứ Ba', 'Thứ Tư', 'Thứ Năm', 'Thứ Sáu', 'Thứ Bảy'];

export function openSchedule() {
  const d = new Date();
  const body = open('Lịch trong ngày ở quán', 'Mỗi khung giờ phố có chuyện riêng: xe hàng rong, xe cộ, nhạc. Giờ theo máy bạn.');
  const cur = currentSlot(d);
  const list = el('div', 'ilist');
  for (const s of slotsFor(d)) {
    const row = el('div', 'irow slot' + (cur?.id === s.id ? ' now' : d.getHours() >= s.to ? ' past' : ''));
    row.append(el('span', 'sicon', s.icon), el('b', '', `${String(s.from).padStart(2, '0')}:00–${s.to === 24 ? '24' : String(s.to).padStart(2, '0')}:00 · ${s.name}${cur?.id === s.id ? ' · đang diễn ra' : ''}`), el('small', '', s.desc));
    list.appendChild(row);
  }
  body.appendChild(list);
}

export function openCalendar() {
  const d = new Date(), l = toLunar(d.getDate(), d.getMonth() + 1, d.getFullYear());
  const body = open('Lịch hôm nay', 'Lịch âm tính theo giờ Việt Nam. Giờ hoàng đạo chỉ để tham khảo cho vui.');
  const page = el('div', 'calpage');
  const left = el('div', 'calsolar');
  left.append(el('small', '', `Tháng ${d.getMonth() + 1} năm ${d.getFullYear()}`), el('b', '', String(d.getDate())), el('span', '', THU[d.getDay()]));
  const right = el('div', 'callunar');
  right.append(
    el('small', '', 'Âm lịch'),
    el('b', '', `${l.day}/${l.month}${l.leap ? ' nhuận' : ''}`),
    el('span', '', `Năm ${yearName(l.year)}`),
    el('span', '', `Tháng ${monthName(l.month, l.year)}${l.leap ? ' (nhuận)' : ''}`),
    el('span', '', `Ngày ${dayName(l.jd)}`),
  );
  page.append(left, right);
  body.appendChild(page);
  const fest = festivals(d, l);
  if (fest.length) body.appendChild(el('p', 'calfest', `🎉 Hôm nay: ${fest.join(' · ')}`));
  body.appendChild(el('h3', 'isec', 'Giờ hoàng đạo'));
  const hrs = el('div', 'calhours'); for (const h of gioHoangDao(l.jd)) hrs.appendChild(el('span', '', h));
  body.appendChild(hrs);
  const up = upcoming(d);
  if (up.length) {
    body.appendChild(el('h3', 'isec', 'Sắp tới'));
    const ul = el('div', 'ilist');
    for (const u of up) {
      const ul2 = toLunar(u.date.getDate(), u.date.getMonth() + 1, u.date.getFullYear());
      const days = Math.round((u.date.getTime() - new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime()) / 86400000);
      const row = el('div', 'irow');
      row.append(el('b', '', u.name), el('small', '', `${u.date.toLocaleDateString('vi-VN')} (${ul2.day}/${ul2.month} âm) · còn ${days} ngày`));
      ul.appendChild(row);
    }
    body.appendChild(ul);
  }
}
