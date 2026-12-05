import { baucua } from './baucua.ts';
import { caro } from './caro.ts';
import { noitu } from './noitu.ts';
import { hockey } from './hockey.ts';
import { dovui } from './dovui.ts';
import { oanquan } from './oanquan.ts';
import { cotuong } from './cotuong.ts';
import { tienlen } from './tienlen.ts';
import { covua } from './covua.ts';
import { veve } from './veve.ts';
import { loto } from './loto.ts';
import { dacau } from './dacau.ts';
import type { BaseState, Engine, GameKind } from './types.ts';

export const ENGINES: Record<GameKind, Engine<BaseState>> = {
  baucua: baucua as unknown as Engine<BaseState>,
  caro: caro as unknown as Engine<BaseState>,
  noitu: noitu as unknown as Engine<BaseState>,
  hockey: hockey as unknown as Engine<BaseState>,
  dovui: dovui as unknown as Engine<BaseState>,
  oanquan: oanquan as unknown as Engine<BaseState>,
  cotuong: cotuong as unknown as Engine<BaseState>,
  tienlen: tienlen as unknown as Engine<BaseState>,
  covua: covua as unknown as Engine<BaseState>,
  veve: veve as unknown as Engine<BaseState>,
  loto: loto as unknown as Engine<BaseState>,
  dacau: dacau as unknown as Engine<BaseState>,
};
export const isGameKind = (k: unknown): k is GameKind => typeof k === 'string' && k in ENGINES;
export type { GameKind, BaseState } from './types.ts';
