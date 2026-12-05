// Street vendors (bán hàng rong), each with its own cart style, call and reply.
import { type Ctx, rr, circle, ellipse, shadow, FONT } from './util';
import { artWalk } from './art';
// where the seller's legs are in each painted sprite (fractions of width/height)
const LEGS: Record<string, { x0: number; x1: number; y0: number }> = {
  kem: { x0: 0.62, x1: 0.98, y0: 0.66 }, bap: { x0: 0.66, x1: 0.98, y0: 0.68 }, banhmi: { x0: 0.68, x1: 0.98, y0: 0.7 },
  che: { x0: 0.68, x1: 0.98, y0: 0.68 }, xoi: { x0: 0.3, x1: 0.68, y0: 0.66 }, banhtrang: { x0: 0.66, x1: 0.98, y0: 0.68 },
  veso: { x0: 0.05, x1: 0.95, y0: 0.62 }, hoatet: { x0: 0.72, x1: 0.98, y0: 0.6 },
};
import { drawPerson } from './people';

export type VendorKind = 'kem' | 'bap' | 'banhmi' | 'che' | 'xoi' | 'banhtrang' | 'veso' | 'hoatet';

export interface VendorDef { kind: VendorKind; call: string; buy: string; reply: string; speed: number; tetOnly?: boolean }
export const VENDORS: VendorDef[] = [
  { kind: 'kem', call: 'Kem đây, kem mát lạnh đây! Ting ting!', buy: 'Cho con một cây kem dừa!', reply: 'Kem dừa của con nè!', speed: 34 },
  { kind: 'bap', call: 'Bắp xào bơ nóng hổi đây!', buy: 'Cho con một ly bắp xào!', reply: 'Bắp xào thêm bơ nha con!', speed: 30 },
  { kind: 'banhmi', call: 'Bánh mì nóng giòn đâyyy!', buy: 'Cho con một ổ bánh mì thịt!', reply: 'Có liền, thêm pate hông con?', speed: 32 },
  { kind: 'che', call: 'Chè đậu xanh, chè bưởi đây!', buy: 'Cho con một ly chè bưởi!', reply: 'Chè bưởi nhiều nước cốt nè!', speed: 28 },
  { kind: 'xoi', call: 'Xôi nóng, xôi đây!', buy: 'Cho con một gói xôi mặn!', reply: 'Xôi mặn đây con!', speed: 26 },
  { kind: 'banhtrang', call: 'Bánh tráng trộn đây!', buy: 'Cho con một bịch bánh tráng trộn!', reply: 'Có ngay, cay nhiều hông?', speed: 44 },
  { kind: 'veso', call: 'Vé số đây, vé số chiều nay đây!', buy: 'Cô ơi, cho con dò kết quả xổ số với!', reply: 'Trúng nhớ khao cô nha!', speed: 24 },
  { kind: 'hoatet', call: 'Mai vàng, đào hồng, cúc vàng chưng Tết đây!', buy: 'Cho con một chậu cúc vàng!', reply: 'Chưng Tết đẹp nha con, năm mới phát tài!', speed: 26, tetOnly: true },
];

const wheel = (ctx: Ctx, x: number, y: number, r: number) => {
  ctx.fillStyle = '#151515'; circle(ctx, x, y, r); ctx.fill();
  ctx.fillStyle = '#777'; circle(ctx, x, y, r * 0.35); ctx.fill();
};
const label = (ctx: Ctx, text: string, x: number, y: number, w: number, bg: string, fg: string) => {
  ctx.fillStyle = bg; rr(ctx, x - w / 2, y - 9, w, 16, 3); ctx.fill();
  ctx.fillStyle = fg; ctx.font = `700 10px ${FONT}`; ctx.textAlign = 'center'; ctx.fillText(text, x, y + 3);
};

// x is the cart centre, y the ground line. Seller walks behind (to the right, pushing leftwards).
export function drawVendor(ctx: Ctx, kind: VendorKind, x: number, y: number, t: number) {
  if (artWalk(ctx, `vendor-${kind}`, x + 10, y + 2, t, LEGS[kind])) return;
  const walking = true;
  switch (kind) {
    case 'kem': {
      shadow(ctx, x, y + 2, 40, 6);
      wheel(ctx, x - 22, y - 6, 8); wheel(ctx, x + 22, y - 6, 8);
      ctx.fillStyle = '#F4F7FA'; rr(ctx, x - 34, y - 46, 68, 36, 6); ctx.fill();
      ctx.fillStyle = '#3B8FD9'; ctx.fillRect(x - 34, y - 26, 68, 8);
      // painted cone
      ctx.fillStyle = '#D9A45A'; ctx.beginPath(); ctx.moveTo(x - 6, y - 30); ctx.lineTo(x + 6, y - 30); ctx.lineTo(x, y - 14); ctx.fill();
      ctx.fillStyle = '#F2A7C3'; circle(ctx, x, y - 33, 6); ctx.fill();
      // umbrella
      ctx.strokeStyle = '#666'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x - 20, y - 46); ctx.lineTo(x - 20, y - 92); ctx.stroke();
      for (let i = 0; i < 6; i++) { ctx.fillStyle = i % 2 ? '#FFFFFF' : '#D9433A'; ctx.beginPath(); ctx.moveTo(x - 20, y - 104); ctx.lineTo(x - 56 + i * 12, y - 88); ctx.lineTo(x - 44 + i * 12, y - 88); ctx.fill(); }
      ctx.fillStyle = '#E0B000'; circle(ctx, x + 30, y - 52, 4); ctx.fill(); // bell
      label(ctx, 'KEM', x + 8, y - 38, 30, '#3B8FD9', '#fff');
      drawPerson(ctx, { x: x + 54, y, shirt: '#3B6EA8', hat: 'cap', walking, facing: -1 }, t);
      break;
    }
    case 'bap': {
      shadow(ctx, x, y + 2, 40, 6);
      wheel(ctx, x - 24, y - 6, 9); wheel(ctx, x + 24, y - 6, 9);
      ctx.fillStyle = '#8C5A2B'; rr(ctx, x - 36, y - 30, 72, 20, 4); ctx.fill();
      ctx.fillStyle = 'rgba(220,240,255,.55)'; ctx.fillRect(x - 34, y - 62, 44, 32);
      ctx.strokeStyle = '#B8C6CF'; ctx.lineWidth = 2; ctx.strokeRect(x - 34, y - 62, 44, 32);
      ctx.fillStyle = '#F2C230'; for (let i = 0; i < 26; i++) { circle(ctx, x - 30 + (i * 7) % 38, y - 34 - Math.floor(i / 6) * 4, 2.5); ctx.fill(); }
      // pan on a stove + steam
      ctx.fillStyle = '#333'; ellipse(ctx, x + 22, y - 32, 13, 4); ctx.fill();
      ctx.fillStyle = '#F2C230'; ellipse(ctx, x + 22, y - 34, 10, 3); ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,.7)'; ctx.lineWidth = 2;
      for (let i = 0; i < 3; i++) { const sx = x + 16 + i * 6; ctx.beginPath(); ctx.moveTo(sx, y - 40); ctx.quadraticCurveTo(sx + 5 * Math.sin(t * 4 + i), y - 50, sx, y - 60); ctx.stroke(); }
      label(ctx, 'BẮP XÀO', x - 12, y - 70, 52, '#F2C230', '#5A3A10');
      drawPerson(ctx, { x: x + 56, y, shirt: '#8DB36B', hat: 'non', walking }, t);
      break;
    }
    case 'banhmi': {
      shadow(ctx, x, y + 2, 40, 6);
      wheel(ctx, x - 24, y - 6, 9); wheel(ctx, x + 24, y - 6, 9);
      ctx.fillStyle = '#C8342C'; rr(ctx, x - 36, y - 28, 72, 18, 3); ctx.fill();
      ctx.fillStyle = 'rgba(220,240,255,.6)'; ctx.fillRect(x - 34, y - 66, 68, 38);
      ctx.strokeStyle = '#B0B8BC'; ctx.lineWidth = 2; ctx.strokeRect(x - 34, y - 66, 68, 38);
      ctx.fillStyle = '#D9944A'; for (let i = 0; i < 6; i++) { ellipse(ctx, x - 22 + (i % 3) * 22, y - 52 + Math.floor(i / 3) * 14, 9, 4); ctx.fill(); }
      ctx.fillStyle = '#F2D23A'; ctx.fillRect(x - 36, y - 80, 72, 14);
      ctx.fillStyle = '#C8342C'; ctx.font = `700 11px ${FONT}`; ctx.textAlign = 'center'; ctx.fillText('BÁNH MÌ', x, y - 69);
      drawPerson(ctx, { x: x + 56, y, shirt: '#E9C46A', hat: 'non', walking }, t);
      break;
    }
    case 'che': {
      shadow(ctx, x, y + 2, 40, 6);
      wheel(ctx, x - 24, y - 6, 9); wheel(ctx, x + 24, y - 6, 9);
      ctx.fillStyle = '#2E8B57'; rr(ctx, x - 36, y - 30, 72, 20, 4); ctx.fill();
      ['#8DB36B', '#C8342C', '#F4EEDC', '#E9C46A', '#6B3A8C'].forEach((c, i) => {
        const jx = x - 30 + i * 14;
        ctx.fillStyle = 'rgba(230,245,255,.7)'; rr(ctx, jx - 6, y - 52, 12, 22, 3); ctx.fill();
        ctx.fillStyle = c; ctx.fillRect(jx - 5, y - 44, 10, 13);
        ctx.fillStyle = '#C46A2B'; ctx.fillRect(jx - 6, y - 55, 12, 4);
      });
      label(ctx, 'CHÈ', x, y - 66, 34, '#2E8B57', '#fff');
      drawPerson(ctx, { x: x + 56, y, shirt: '#F2A7A0', hat: 'non', walking }, t);
      break;
    }
    case 'xoi': {
      // gánh hàng rong: a shoulder pole with two baskets, no cart
      const sway = Math.sin(t * 6) * 3;
      shadow(ctx, x, y + 2, 46, 5);
      ctx.strokeStyle = '#8C6A3A'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(x - 44, y - 50 + sway); ctx.lineTo(x + 44, y - 50 - sway); ctx.stroke();
      for (const [bx, s] of [[x - 38, sway], [x + 38, -sway]] as const) {
        ctx.strokeStyle = '#6A5030'; ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.moveTo(bx - 10, y - 20); ctx.lineTo(bx, y - 50 + s); ctx.lineTo(bx + 10, y - 20); ctx.stroke();
        ctx.fillStyle = '#B8894A'; ctx.beginPath(); ctx.ellipse(bx, y - 14, 16, 12, 0, 0, Math.PI); ctx.fill();
        ctx.fillStyle = '#F4EEDC'; ellipse(ctx, bx, y - 16, 16, 5); ctx.fill();
        ctx.fillStyle = '#E9C46A'; ellipse(ctx, bx, y - 18, 10, 3); ctx.fill();
      }
      drawPerson(ctx, { x, y: y - 2, shirt: '#7A4FA0', hat: 'non', walking }, t);
      break;
    }
    case 'banhtrang': {
      // bicycle with a glass box on the rear rack
      shadow(ctx, x, y + 2, 38, 5);
      ctx.strokeStyle = '#222'; ctx.lineWidth = 2.5;
      circle(ctx, x - 24, y - 12, 12); ctx.stroke(); circle(ctx, x + 24, y - 12, 12); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(x - 24, y - 12); ctx.lineTo(x - 4, y - 30); ctx.lineTo(x + 14, y - 30); ctx.lineTo(x + 24, y - 12); ctx.moveTo(x - 4, y - 30); ctx.lineTo(x, y - 12); ctx.lineTo(x - 24, y - 12); ctx.moveTo(x - 26, y - 38); ctx.lineTo(x - 22, y - 30); ctx.stroke();
      ctx.fillStyle = 'rgba(230,245,255,.7)'; ctx.fillRect(x + 6, y - 58, 34, 26);
      ctx.fillStyle = '#E89A3C'; ctx.fillRect(x + 8, y - 44, 30, 10);
      ctx.fillStyle = '#C8342C'; for (let i = 0; i < 6; i++) { circle(ctx, x + 12 + i * 5, y - 47, 1.6); ctx.fill(); }
      label(ctx, 'BÁNH TRÁNG', x + 44, y - 66, 66, '#E89A3C', '#fff');
      drawPerson(ctx, { x: x - 6, y: y - 14, shirt: '#B23A48', hat: 'cap', walking: false, sitting: true, facing: -1 }, t);
      break;
    }
    case 'hoatet': {
      // bicycle piled high with mai and đào branches and pots of yellow cúc
      shadow(ctx, x, y + 2, 44, 5);
      ctx.strokeStyle = '#222'; ctx.lineWidth = 2.5;
      circle(ctx, x - 26, y - 12, 12); ctx.stroke(); circle(ctx, x + 26, y - 12, 12); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(x - 26, y - 12); ctx.lineTo(x - 6, y - 30); ctx.lineTo(x + 16, y - 30); ctx.lineTo(x + 26, y - 12); ctx.stroke();
      ctx.fillStyle = '#8C6A3A'; ctx.fillRect(x + 2, y - 34, 42, 5);
      ctx.strokeStyle = '#5A3A22'; ctx.lineWidth = 2;
      const twigs: [number, number, string][] = [[x + 10, -78, '#F2C230'], [x + 22, -92, '#F4A6C0'], [x + 34, -80, '#F2C230'], [x + 44, -70, '#F4A6C0']];
      for (const [bx, top, col] of twigs) {
        ctx.beginPath(); ctx.moveTo(bx, y - 34); ctx.lineTo(bx + Math.sin(bx) * 6, y + top); ctx.stroke();
        ctx.fillStyle = col; for (let i = 0; i < 9; i++) { circle(ctx, bx + Math.sin(bx) * 6 * (i / 9) + ((i * 7) % 9) - 4, y - 38 + (top + 4) * (i / 9) + ((i * 5) % 7) - 3, 3); ctx.fill(); }
      }
      for (const px of [x + 8, x + 26, x + 42]) { ctx.fillStyle = '#7A3A1C'; ctx.fillRect(px - 6, y - 44, 12, 10); ctx.fillStyle = '#F2C230'; circle(ctx, px, y - 48, 7); ctx.fill(); }
      drawPerson(ctx, { x: x - 10, y: y - 14, shirt: '#C8231F', hat: 'non', sitting: true }, t);
      break;
    }
    case 'veso': {
      drawPerson(ctx, { x, y, shirt: '#5E7A8C', hat: 'non', walking }, t);
      ctx.fillStyle = '#8C6A3A'; ctx.fillRect(x - 26, y - 46, 18, 30);
      ['#F2D23A', '#8FD3FF', '#F2A7C3', '#B6E3A0'].forEach((c, i) => { ctx.fillStyle = c; ctx.fillRect(x - 25, y - 45 + i * 7, 16, 6); });
      break;
    }
  }
}
