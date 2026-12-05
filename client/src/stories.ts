// Cúp điện & chuyện lạ có thật: once an evening the street loses power for a few minutes (same moment for
// everyone in the room: it comes from the room code and the date). Candles come out and people tell
// spooky stories — all of them real events or real phenomena, each ending with what is known and a source.
// There is also "chuyện lạ trên báo hôm nay", picked from today's real headlines.
import { say as speak, hush, hasViVoice } from './games/sound';

export interface Story { id: string; title: string; teller: string; face: string; parts: string[]; truth: string; src: { name: string; url: string } }
export const STORIES: Story[] = [
  {
    id: 'celeste', title: 'Con tàu không người lái giữa Đại Tây Dương', teller: 'Chú Tư', face: '🧔',
    parts: [
      'Tháng 12 năm 1872, thủy thủ tàu Dei Gratia thấy một chiếc tàu buồm trôi lững lờ ngoài khơi quần đảo Açores. Tên nó là Mary Celeste.',
      'Họ đánh tiếng hoài mà không ai trả lời. Leo lên tàu thì… không một bóng người. Thuyền trưởng, vợ, đứa con gái nhỏ và bảy thủy thủ, biến mất hết.',
      'Hàng hóa là mấy trăm thùng cồn vẫn còn gần đủ. Đồ đạc cá nhân vẫn nằm nguyên. Chỉ có chiếc xuồng cứu sinh là không còn.',
      'Từ đó tới giờ, không ai gặp lại một người nào trong số đó nữa…',
    ],
    truth: 'Chuyện có thật. Giả thuyết được nhiều người tin nhất: cồn rò rỉ hoặc tàu bị nước vào làm thuyền trưởng sợ nổ, sợ chìm, nên cả tàu xuống xuồng chờ, rồi dây đứt và xuồng bị bỏ lại giữa biển. Đến nay vẫn chưa có lời giải chắc chắn.',
    src: { name: 'Wikipedia: Mary Celeste', url: 'https://en.wikipedia.org/wiki/Mary_Celeste' },
  },
  {
    id: 'flannan', title: 'Ba người gác hải đăng biến mất', teller: 'Cô Ba tạp hóa', face: '👵',
    parts: [
      'Cuối năm 1900, ở quần đảo Flannan ngoài khơi Scotland, có ba người gác ngọn hải đăng giữa biển.',
      'Một tàu đi ngang báo là đèn không sáng. Mấy hôm sau tàu tiếp tế tới: cổng đóng, giường không ai nằm, đồng hồ dừng.',
      'Áo mưa của hai người không còn, áo của người thứ ba vẫn treo trên móc, như thể ông chạy ra ngoài vội vàng mà không kịp mặc.',
      'Ba người đó không bao giờ được tìm thấy.',
    ],
    truth: 'Chuyện có thật. Người điều tra năm đó cho rằng một con sóng lớn bất thường đã cuốn họ đi khi họ ra bến kiểm tra đồ đạc trong bão. Phần "nhật ký rùng rợn" hay được kể sau này là do người ta thêm thắt.',
    src: { name: 'Wikipedia: Flannan Isles Lighthouse', url: 'https://en.wikipedia.org/wiki/Flannan_Isles_Lighthouse' },
  },
  {
    id: 'dyatlov', title: 'Chín người leo núi ở đèo Dyatlov', teller: 'Anh Khoa', face: '🧑',
    parts: [
      'Tháng 2 năm 1959, chín sinh viên giỏi leo núi đi vào dãy Ural ở Liên Xô. Họ không về.',
      'Đội tìm kiếm thấy lều bị rạch từ bên trong. Dấu chân đi chân trần, chân vớ, dẫn xuống rừng giữa trời âm mấy chục độ.',
      'Có người mặc rất phong phanh, có người bị thương nặng mà không thấy dấu vết đánh nhau. Hơn sáu mươi năm, người ta bàn tán đủ thứ giả thuyết…',
    ],
    truth: 'Chuyện có thật. Năm 2019 Nga mở lại hồ sơ và kết luận do một trận lở tuyết. Năm 2021, các nhà khoa học Thụy Sĩ dùng mô phỏng máy tính cho thấy một mảng tuyết nhỏ trượt xuống có thể gây ra đúng kiểu thương tích đó. Nhóm sinh viên phải rạch lều thoát ra và chết vì lạnh trong đêm.',
    src: { name: 'Wikipedia: Dyatlov Pass incident', url: 'https://en.wikipedia.org/wiki/Dyatlov_Pass_incident' },
  },
  {
    id: 'pharaoh', title: 'Lời nguyền lăng mộ Pharaoh', teller: 'Cô bói bài', face: '🔮',
    parts: [
      'Năm 1922, nhà khảo cổ Howard Carter mở lăng mộ vua Tutankhamun bên Ai Cập, đầy vàng bạc châu báu.',
      'Chưa tới nửa năm sau, ngài Carnarvon, người bỏ tiền cho chuyến khai quật, đột ngột qua đời.',
      'Báo chí khắp nơi rộ lên chuyện "lời nguyền của Pharaoh": ai làm phiền giấc ngủ của nhà vua sẽ gặp họa…',
    ],
    truth: 'Chuyện có thật nhưng lời nguyền thì không. Ông Carnarvon mất vì nhiễm trùng máu từ một vết muỗi đốt bị cạo trúng. Còn Howard Carter, người trực tiếp mở lăng, sống thêm 17 năm, tới năm 1939.',
    src: { name: 'Wikipedia: Curse of the pharaohs', url: 'https://en.wikipedia.org/wiki/Curse_of_the_pharaohs' },
  },
  {
    id: 'matroi', title: 'Ma trơi ngoài nghĩa địa', teller: 'Chú Tư', face: '🧔',
    parts: [
      'Hồi nhỏ ở quê, chú đi đám giỗ về khuya, ngang qua bãi tha ma đầu xóm.',
      'Tự nhiên thấy mấy đốm lửa xanh lét lập lờ trên mấy ngôi mộ, mình đi thì nó đi, mình dừng thì nó dừng…',
      'Chú chạy một mạch về nhà, trùm mền tới sáng. Ông nội nghe kể chỉ cười: "Ma trơi đó con."',
    ],
    truth: 'Hiện tượng có thật, nhiều nơi trên thế giới gặp. Khoa học giải thích phổ biến nhất: xác động thực vật phân hủy sinh ra khí phốt-phin, gặp không khí tự bốc cháy thành ngọn lửa xanh nhạt. Lửa "đi theo người" vì mình đi tạo luồng gió kéo nó theo.',
    src: { name: 'Wikipedia: Ma trơi', url: 'https://vi.wikipedia.org/wiki/Ma_tr%C6%A1i' },
  },
  {
    id: 'bongde', title: 'Bị "bóng đè" lúc nửa đêm', teller: 'Bé Na', face: '👧',
    parts: [
      'Tối qua em ngủ trưa dậy trễ, tới khuya mới chợp mắt được.',
      'Nửa đêm em tỉnh dậy mà không nhúc nhích được, muốn kêu mà không ra tiếng. Ngực nặng trịch như có ai ngồi lên.',
      'Góc phòng còn thấy như có cái bóng đen đứng nhìn em… Một hồi mới cử động lại được, mồ hôi ướt hết.',
    ],
    truth: 'Hiện tượng có thật, gọi là "liệt khi ngủ" (sleep paralysis). Não thức dậy trước nhưng cơ thể vẫn đang ở giai đoạn ngủ mơ nên chưa cử động được, và giấc mơ lẫn vào thực tế thành "cái bóng". Hay gặp khi thiếu ngủ, căng thẳng, ngủ lệch giờ. Không nguy hiểm; nếu gặp thường xuyên thì nên hỏi bác sĩ.',
    src: { name: 'Wikipedia: Liệt khi ngủ', url: 'https://en.wikipedia.org/wiki/Sleep_paralysis' },
  },
  {
    id: 'infra', title: 'Con ma trong phòng thí nghiệm', teller: 'Anh Khoa', face: '🧑',
    parts: [
      'Năm 1998, một kỹ sư người Anh tên Vic Tandy làm việc trong một phòng thí nghiệm mà ai cũng đồn có ma.',
      'Một tối ngồi một mình, ông thấy lạnh gáy, bất an, rồi khóe mắt thấy một bóng xám mờ mờ. Quay lại nhìn thẳng thì nó biến mất.',
      'Hôm sau ông mang thanh kiếm sắt đi kẹp lên bàn để sửa, thì thấy lưỡi kiếm tự rung lên bần bật…',
    ],
    truth: 'Chuyện có thật và được ông Tandy viết thành bài báo khoa học. Thủ phạm là cái quạt hút mới lắp tạo ra hạ âm khoảng 19 Hz, tai không nghe được nhưng làm nhãn cầu rung nhẹ và gây cảm giác bất an. Tắt quạt là "con ma" biến mất.',
    src: { name: 'Wikipedia: Infrasound', url: 'https://en.wikipedia.org/wiki/Infrasound' },
  },
  {
    id: 'bien', title: 'Biển phát sáng ban đêm', teller: 'Cô bán vé số', face: '👩',
    parts: [
      'Có lần cô đi biển ở miền Trung, tối ra bãi ngồi hóng gió.',
      'Sóng đánh vô bờ tự nhiên sáng xanh lè như ai rải đèn. Đạp chân xuống cát ướt, chỗ nào đạp chỗ đó lóe sáng.',
      'Mấy ông già trong xóm nói biển có "ma đèn", bảo con nít đừng có ra.',
    ],
    truth: 'Hiện tượng có thật, gọi là phát quang sinh học: tảo và sinh vật phù du nhỏ xíu phát ra ánh sáng xanh khi bị sóng hay chân người khuấy động. Ở Việt Nam người ta từng gặp ở nhiều bãi biển miền Trung và Phú Quốc.',
    src: { name: 'Wikipedia: Bioluminescence', url: 'https://en.wikipedia.org/wiki/Bioluminescence' },
  },
];

// ---------- the blackout: one window per evening (19:00–22:30 start), 7 minutes, same for the whole room
export const BLACKOUT_MS = 7 * 60_000;
function hash(s: string) { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; }
export function blackoutWindow(room: string, d = new Date()) {
  const day = new Date(d.getFullYear(), d.getMonth(), d.getDate(), 19, 0, 0).getTime();
  const key = `${room}|${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
  const start = day + (hash(key) % 210) * 60_000;
  return { start, end: start + BLACKOUT_MS };
}
let forced: { start: number; end: number } | null = null;
export function forceBlackout(ms = BLACKOUT_MS) { forced = { start: Date.now(), end: Date.now() + ms }; }
export function blackoutNow(room: string, t = Date.now()) {
  if (forced && t >= forced.start && t < forced.end) return forced;
  const w = blackoutWindow(room, new Date(t));
  return t >= w.start && t < w.end ? w : null;
}

// ---------- the story dialog
const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const el = <K extends keyof HTMLElementTagNameMap>(tag: K, cls = '', text = '') => { const e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; };
let voiceOn = true, onTell: ((s: Story) => void) | null = null;
const heard = new Set<string>();
const read = (t: string) => { if (voiceOn && hasViVoice()) speak(t, { pitch: 0.75, rate: 0.95 }); };

function tell(s: Story) {
  heard.add(s.id);
  onTell?.(s);
  const box = $('storybody'); box.textContent = '';
  const head = el('div', 'sthead'); head.append(el('span', 'stface', s.face), el('div')); (head.lastChild as HTMLElement).append(el('b', '', s.title), el('small', '', `${s.teller} kể`));
  const text = el('div', 'sttext'); box.append(head, text);
  const next = el('button', 'btn pri', 'Kể tiếp ▸'); next.type = 'button';
  let i = 0;
  const show = () => {
    const p = el('p', 'stpart', s.parts[i]); text.appendChild(p); read(s.parts[i]);
    p.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    i++;
    if (i >= s.parts.length) next.textContent = 'Thật ra là sao? 🔦';
  };
  next.onclick = () => {
    if (i < s.parts.length) return show();
    next.remove();
    const tr = el('div', 'sttruth'); tr.append(el('b', '', '🔦 Sự thật: '), document.createTextNode(s.truth));
    const a = el('a', '', `Nguồn: ${s.src.name}`) as HTMLAnchorElement; a.href = s.src.url; a.target = '_blank'; a.rel = 'noopener';
    tr.append(el('br'), a);
    text.appendChild(tr); read(s.truth);
    const more = el('button', 'btn', 'Kể chuyện khác'); more.type = 'button'; more.onclick = () => pickStory();
    box.appendChild(more);
  };
  box.appendChild(next);
  show();
}
function pickStory() {
  hush();
  const left = STORIES.filter((s) => !heard.has(s.id));
  const s = (left.length ? left : STORIES)[Math.floor(Math.random() * (left.length || STORIES.length))];
  tell(s);
}
interface News { items: { title: string; link: string; paper: string }[] }
const STRANGE = /./; // the server already picked the strange ones
async function newsTab(api: () => Promise<News>) {
  hush();
  const box = $('storybody'); box.textContent = '';
  box.append(el('div', 'sthead'), el('p', 'small', 'Chú bán báo dò trong báo hôm nay mấy tin lạ có thật…'));
  (box.firstChild as HTMLElement).append(el('span', 'stface', '🗞️'), el('b', '', 'Chuyện lạ trên báo hôm nay'));
  try {
    const items = (await api()).items.filter((it) => STRANGE.test(it.title));
    if (!items.length) { box.appendChild(el('p', 'stpart', 'Hôm nay báo hiền khô, không có chuyện gì lạ. Thôi để chú Tư kể chuyện xưa nha!')); }
    for (const it of items.slice(0, 8)) {
      const a = el('a', 'irow stnews') as HTMLAnchorElement; a.href = it.link; a.target = '_blank'; a.rel = 'noopener';
      a.append(el('b', '', it.title), el('small', '', it.paper)); box.appendChild(a);
    }
    if (items[0]) read(`Báo hôm nay có tin: ${items[0].title}`);
  } catch { box.appendChild(el('p', 'stpart', 'Sạp báo chưa lấy được tin (máy chủ đang ngủ). Nghe chuyện xưa đỡ nha!')); }
  const more = el('button', 'btn', '🕯️ Nghe kể chuyện'); more.type = 'button'; more.onclick = () => pickStory(); box.appendChild(more);
}
export function openStories(first: 'story' | 'news' = 'story') {
  $('storyov').classList.add('on');
  if (first === 'news') void newsTab(newsApi); else pickStory();
}
let newsApi: () => Promise<News> = async () => ({ items: [] });
export function initStories(o: { news: () => Promise<News>; told: (s: Story) => void }) {
  newsApi = o.news; onTell = o.told;
  $('stnews').addEventListener('click', () => void newsTab(newsApi));
  $('stpick').addEventListener('click', () => pickStory());
  $('stvoice').addEventListener('click', () => { voiceOn = !voiceOn; if (!voiceOn) hush(); $('stvoice').textContent = voiceOn ? '🔊 Đọc to' : '🔇 Chỉ chữ'; });
  new MutationObserver(() => { if (!$('storyov').classList.contains('on')) hush(); }).observe($('storyov'), { attributes: true, attributeFilter: ['class'] });
}
