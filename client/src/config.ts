// World constants: canvas size, café layout, menu, cities. Brand colours from the VIAHE identity.
export const W = 960;
export const H = 540;

export const BRAND = { espresso: '#17140F', terracotta: '#C46A2B', cream: '#E8DCC4', leaf: '#2E5E3E' };
export const SHIRTS = ['#C46A2B', '#2E5E3E', '#3B6EA8', '#B23A48', '#7A4FA0', '#D9A21B'];

// Walkable sidewalk band.
export const WALK = { x0: 20, x1: W - 20, y0: 290, y1: 438 };

export interface Table { x: number; y: number }
export interface Seat { id: number; t: number; x: number; y: number; c: string }

export const TABLES: Table[] = [{ x: 150, y: 340 }, { x: 390, y: 388 }, { x: 650, y: 340 }, { x: 870, y: 398 }];
export const SEATS: Seat[] = [];
TABLES.forEach((t, i) =>
  [[-40, -2], [40, -2], [0, -30], [0, 28]].forEach(([dx, dy], j) =>
    SEATS.push({ id: i * 4 + j, t: i, x: t.x + dx, y: t.y + dy, c: (i + j) % 2 ? '#2F5DA8' : '#C8342C' })));

// The VIAHE shopfront and its order counter.
export const SHOP = { x0: 440, x1: 700 };
export const COUNTER = { x: 505, y: 222, w: 130, h: 46 };

// Sample menu (until the real menu exists). only: weather-gated items.
export interface MenuItem { name: string; price: number; color: string; only?: 'hot' | 'rain' | 'trungthu' }
export const MENU: MenuItem[] = [
  { name: 'Cà phê đen đá', price: 20, color: '#3A2416' },
  { name: 'Cà phê sữa đá', price: 25, color: '#8A5A36' },
  { name: 'Bạc xỉu', price: 29, color: '#C9A27A' },
  { name: 'Cà phê muối', price: 32, color: '#A77B56' },
  { name: 'Cà phê cốt dừa', price: 35, color: '#E9DCC4' },
  { name: 'Trà sữa trân châu đường đen', price: 35, color: '#B88C68' },
  { name: 'Trà sữa matcha', price: 35, color: '#8DB36B' },
  { name: 'Trà đào cam sả', price: 32, color: '#E89A3C' },
  { name: 'Trà tắc', price: 15, color: '#D8C24A' },
  { name: 'Đá me', price: 20, color: '#9A4A22', only: 'hot' },
  { name: 'Cacao nóng', price: 29, color: '#5A3422', only: 'rain' },
  { name: 'Trà sen', price: 25, color: '#B7C98A', only: 'trungthu' },
  { name: 'Bánh trung thu + trà', price: 45, color: '#C9873E', only: 'trungthu' },
];

// Cities offered when the browser location is refused.
export const CITIES: { name: string; lat: number; lon: number }[] = [
  { name: 'TP.HCM', lat: 10.78, lon: 106.7 },
  { name: 'Hà Nội', lat: 21.03, lon: 105.85 },
  { name: 'Đà Nẵng', lat: 16.05, lon: 108.2 },
  { name: 'Cần Thơ', lat: 10.03, lon: 105.78 },
  { name: 'Châu Đốc', lat: 10.7, lon: 105.12 },
  { name: 'Huế', lat: 16.46, lon: 107.59 },
  { name: 'Nha Trang', lat: 12.24, lon: 109.19 },
  { name: 'Đà Lạt', lat: 11.94, lon: 108.44 },
  { name: 'Hải Phòng', lat: 20.86, lon: 106.68 },
  { name: 'Vũng Tàu', lat: 10.35, lon: 107.08 },
];
