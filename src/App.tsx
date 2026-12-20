import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createClient } from '@supabase/supabase-js';
import {
  Play, Bot, Puzzle, GraduationCap, Users, Trophy, User, Settings as SettingsIcon, Bell, Clock, Zap, Flame,
  ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight, RotateCcw, Flag, Handshake, RefreshCw, Copy, Check,
  X, Search, UserPlus, Swords, Crown, Lightbulb, Eye, ArrowRight, Sparkles, Target, BookOpen, Timer, Volume2,
  VolumeX, FlipVertical2, Download, Upload, CircleHelp, Medal, Globe, Heart, Star, Brain, MessageCircle,
} from 'lucide-react';

/* ============================== CHESS CORE ============================== */
type Color = 'w' | 'b';
type PT = 'p' | 'n' | 'b' | 'r' | 'q' | 'k';
interface Piece { t: PT; c: Color }
interface CState { board: (Piece | null)[]; turn: Color; castling: string; ep: number | null; half: number; full: number }
interface Move { from: number; to: number; piece: PT; captured?: PT; promotion?: PT; castle?: 'K' | 'Q'; ep?: boolean; double?: boolean }
const opp = (c: Color): Color => (c === 'w' ? 'b' : 'w');
const fileOf = (s: number) => s % 8;
const rankOf = (s: number) => Math.floor(s / 8); // 0 = rank8
const sqName = (s: number) => 'abcdefgh'[fileOf(s)] + (8 - rankOf(s));
const parseSq = (n: string) => (8 - parseInt(n[1])) * 8 + 'abcdefgh'.indexOf(n[0]);
const VAL: Record<PT, number> = { p: 100, n: 320, b: 330, r: 500, q: 900, k: 20000 };
const GLYPH: Record<PT, [string, string]> = { k: ['♔', '♚'], q: ['♕', '♛'], r: ['♖', '♜'], b: ['♗', '♝'], n: ['♘', '♞'], p: ['♙', '♟'] };

/* Chunky flat cartoon pieces (original inline SVG, Neo-style look) */
function PieceIcon({ t, c, className, style }: { t: PT; c: Color; className?: string; style?: React.CSSProperties }) {
  const F = c === 'w' ? '#fbfbf6' : '#3a3a3a';
  const O = c === 'w' ? '#2b2b2b' : '#101010';
  const S = c === 'w' ? '#d9d9cf' : '#5c5c5c';
  const D = c === 'w' ? '#2b2b2b' : '#e6e6e6';
  const base = (
    <>
      <path d="M29 74h42l3.5 7h-49Z" />
      <path d="M21 81h58q5 0 4.5 5.5Q83 92 76 92H24q-7 0-7.5-5.5Q16 81 21 81Z" />
    </>
  );
  const shade = (d: string) => <path d={d} fill={S} stroke="none" opacity={c === 'w' ? 0.55 : 0.5} />;
  let body: React.ReactNode = null;
  if (t === 'p') body = (<>
    <circle cx="50" cy="29" r="16.5" />
    {shade('M58 15q9 7 7 17-1.5 8-8 12 5-14 1-29Z')}
    <path d="M35 47h30l-2.5 8h-25Z" />
    <path d="M40 55q-1 11-6 19h32q-5-8-6-19Z" />
    {base}
  </>);
  else if (t === 'r') body = (<>
    <path d="M24 15h13v12h7V15h12v12h7V15h13v24H24Z" />
    {shade('M66 17h8v20h-8Z')}
    <path d="M29 39h42l-3.5 26h-35Z" />
    <path d="M31 65h38l2 9H29Z" />
    {shade('M60 42h7l-2.5 21H58Z')}
    {base}
  </>);
  else if (t === 'n') body = (<>
    <path d="M74 92V60q0-20-13-31L49 17l-3 13Q32 34 24 47l-6 13q-2.5 8 6 8.5l13-.5q-4 10-4 24Z" />
    {shade('M63 33q9 10 9 27v30h-9V52q0-11 0-19Z')}
    <path d="M49 24q10 8 13 22" fill="none" stroke={D} strokeWidth="4" />
    <path d="M36 66q7-3 13 1" fill="none" stroke={D} strokeWidth="3.5" />
    <circle cx="41" cy="41" r="3.4" fill={D} stroke="none" />
    <circle cx="25" cy="60" r="2.4" fill={D} stroke="none" />
    <path d="M20 82h58q5 0 4.5 5.5Q82 93 75 93H23q-7 0-7.5-5.5Q15 82 20 82Z" />
  </>);
  else if (t === 'b') body = (<>
    <circle cx="50" cy="13" r="6.5" />
    <path d="M50 19C64 32 69 45 66 60H34c-3-15 2-28 16-41Z" />
    {shade('M56 28q9 13 7 30h-7q3-16 0-30Z')}
    <path d="M41 36l18 17" fill="none" stroke={D} strokeWidth="5.5" />
    <path d="M33 60h34l2.5 8h-39Z" />
    <path d="M38 68q-1 4-3 6h30q-2-2-3-6Z" />
    {base}
  </>);
  else if (t === 'q') body = (<>
    <circle cx="20" cy="25" r="6.5" /><circle cx="35" cy="16" r="6.5" /><circle cx="50" cy="12" r="7" />
    <circle cx="65" cy="16" r="6.5" /><circle cx="80" cy="25" r="6.5" />
    <path d="M20 30l13 17 8-24 9 24 9-24 8 24 13-17-6 34H26Z" />
    {shade('M66 34l9-3-4 31h-8Z')}
    <circle cx="38" cy="54" r="3" fill={D} stroke="none" /><circle cx="50" cy="57" r="3" fill={D} stroke="none" /><circle cx="62" cy="54" r="3" fill={D} stroke="none" />
    <path d="M27 64h46l2.5 10h-51Z" />
    {base}
  </>);
  else body = (<>
    <path d="M45.5 4h9v7.5H62v9h-7.5V29h-9v-8.5H38v-9h7.5Z" />
    <path d="M27 40q23-13 46 0l5 34H22Z" />
    {shade('M64 36q6 2 7 4l4 32h-9Z')}
    <path d="M50 66c-7-7.5-16-3.5-14.5 3C36.5 74.5 44 77 50 81c6-4 13.5-6.5 14.5-12C66 62.5 57 58.5 50 66Z"
      fill={c === 'w' ? '#e3e3da' : '#2a2a2a'} stroke={D} strokeWidth="3" transform="translate(0,-9)" />
    {base}
  </>);
  return (
    <svg viewBox="0 0 100 100" className={className} style={{ display: 'block', width: '100%', height: '100%', pointerEvents: 'none', ...style }}
      aria-hidden="true">
      <g fill={F} stroke={O} strokeWidth="4.2" strokeLinejoin="round" strokeLinecap="round">{body}</g>
    </svg>
  );
}

function startState(): CState { return parseFEN('rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1'); }
function parseFEN(fen: string): CState {
  const parts = fen.trim().split(/\s+/);
  const board: (Piece | null)[] = Array(64).fill(null);
  const rows = (parts[0] || '').split('/');
  for (let r = 0; r < 8; r++) {
    let f = 0;
    for (const ch of rows[r] || '') {
      if (/\d/.test(ch)) f += parseInt(ch);
      else if (f < 8) { board[r * 8 + f] = { t: ch.toLowerCase() as PT, c: ch === ch.toUpperCase() ? 'w' : 'b' }; f++; }
    }
  }
  return { board, turn: parts[1] === 'b' ? 'b' : 'w', castling: parts[2] && parts[2] !== '-' ? parts[2] : '', ep: parts[3] && parts[3] !== '-' ? parseSq(parts[3]) : null, half: parseInt(parts[4] || '0') || 0, full: parseInt(parts[5] || '1') || 1 };
}
function toFEN(s: CState): string {
  let out = '';
  for (let r = 0; r < 8; r++) {
    let empty = 0;
    for (let f = 0; f < 8; f++) {
      const p = s.board[r * 8 + f];
      if (!p) empty++;
      else { if (empty) { out += empty; empty = 0; } out += p.c === 'w' ? p.t.toUpperCase() : p.t; }
    }
    if (empty) out += empty;
    if (r < 7) out += '/';
  }
  return `${out} ${s.turn} ${s.castling || '-'} ${s.ep !== null ? sqName(s.ep) : '-'} ${s.half} ${s.full}`;
}
function isAttacked(board: (Piece | null)[], sq: number, by: Color): boolean {
  const f = fileOf(sq), r = rankOf(sq);
  const pr = by === 'w' ? r + 1 : r - 1; // pawns that attack sq sit one rank behind their march
  for (const df of [-1, 1]) { const pf = f + df; if (pf >= 0 && pf < 8 && pr >= 0 && pr < 8) { const p = board[pr * 8 + pf]; if (p && p.c === by && p.t === 'p') return true; } }
  for (const [df, dr] of [[1,2],[2,1],[-1,2],[-2,1],[1,-2],[2,-1],[-1,-2],[-2,-1]]) {
    const nf = f + df, nr = r + dr; if (nf >= 0 && nf < 8 && nr >= 0 && nr < 8) { const p = board[nr * 8 + nf]; if (p && p.c === by && p.t === 'n') return true; }
  }
  for (let df = -1; df <= 1; df++) for (let dr = -1; dr <= 1; dr++) {
    if (!df && !dr) continue; const nf = f + df, nr = r + dr;
    if (nf >= 0 && nf < 8 && nr >= 0 && nr < 8) { const p = board[nr * 8 + nf]; if (p && p.c === by && p.t === 'k') return true; }
  }
  const dirs: [number, number, PT[]][] = [[1,0,['r','q']],[-1,0,['r','q']],[0,1,['r','q']],[0,-1,['r','q']],[1,1,['b','q']],[1,-1,['b','q']],[-1,1,['b','q']],[-1,-1,['b','q']]];
  for (const [df, dr, types] of dirs) {
    let nf = f + df, nr = r + dr;
    while (nf >= 0 && nf < 8 && nr >= 0 && nr < 8) {
      const p = board[nr * 8 + nf];
      if (p) { if (p.c === by && types.includes(p.t)) return true; break; }
      nf += df; nr += dr;
    }
  }
  return false;
}
function kingSq(board: (Piece | null)[], c: Color) { return board.findIndex(p => p && p.t === 'k' && p.c === c); }
function inCheck(s: CState, c: Color = s.turn) { const k = kingSq(s.board, c); return k >= 0 && isAttacked(s.board, k, opp(c)); }

function pseudoMoves(s: CState, color: Color = s.turn): Move[] {
  const moves: Move[] = [];
  const board = s.board;
  for (let sq = 0; sq < 64; sq++) {
    const p = board[sq]; if (!p || p.c !== color) continue;
    const f = fileOf(sq), r = rankOf(sq);
    const push = (to: number, extra: Partial<Move> = {}) => {
      const target = board[to];
      if (target && target.c === color) return;
      moves.push({ from: sq, to, piece: p.t, captured: target?.t, ...extra });
    };
    if (p.t === 'p') {
      const dir = color === 'w' ? -1 : 1;
      const startRank = color === 'w' ? 6 : 1;
      const promoRank = color === 'w' ? 0 : 7;
      const oneR = r + dir;
      if (oneR >= 0 && oneR < 8 && !board[oneR * 8 + f]) {
        if (oneR === promoRank) for (const pr of ['q','r','b','n'] as PT[]) push(oneR * 8 + f, { promotion: pr });
        else push(oneR * 8 + f);
        const twoR = r + dir * 2;
        if (r === startRank && !board[twoR * 8 + f]) push(twoR * 8 + f, { double: true });
      }
      for (const df of [-1, 1]) {
        const nf = f + df, nr = r + dir;
        if (nf < 0 || nf > 7 || nr < 0 || nr > 7) continue;
        const to = nr * 8 + nf, target = board[to];
        if (target && target.c !== color) {
          if (nr === promoRank) for (const pr of ['q','r','b','n'] as PT[]) push(to, { promotion: pr });
          else push(to);
        } else if (!target && s.ep === to) moves.push({ from: sq, to, piece: 'p', captured: 'p', ep: true });
      }
    } else if (p.t === 'n' || p.t === 'k') {
      const offs = p.t === 'n' ? [[1,2],[2,1],[-1,2],[-2,1],[1,-2],[2,-1],[-1,-2],[-2,-1]] : [[1,0],[-1,0],[0,1],[0,-1],[1,1],[1,-1],[-1,1],[-1,-1]];
      for (const [df, dr] of offs) { const nf = f + df, nr = r + dr; if (nf >= 0 && nf < 8 && nr >= 0 && nr < 8) push(nr * 8 + nf); }
      if (p.t === 'k') {
        const home = color === 'w' ? 60 : 4;
        if (sq === home && !inCheck(s, color)) {
          const rights = color === 'w' ? ['K', 'Q'] : ['k', 'q'];
          if (s.castling.includes(rights[0]) && !board[home + 1] && !board[home + 2] && board[home + 3]?.t === 'r'
            && !isAttacked(board, home + 1, opp(color)) && !isAttacked(board, home + 2, opp(color)))
            moves.push({ from: sq, to: home + 2, piece: 'k', castle: 'K' });
          if (s.castling.includes(rights[1]) && !board[home - 1] && !board[home - 2] && !board[home - 3] && board[home - 4]?.t === 'r'
            && !isAttacked(board, home - 1, opp(color)) && !isAttacked(board, home - 2, opp(color)))
            moves.push({ from: sq, to: home - 2, piece: 'k', castle: 'Q' });
        }
      }
    } else {
      const dirs: [number, number][] = p.t === 'b' ? [[1,1],[1,-1],[-1,1],[-1,-1]] : p.t === 'r' ? [[1,0],[-1,0],[0,1],[0,-1]] : [[1,0],[-1,0],[0,1],[0,-1],[1,1],[1,-1],[-1,1],[-1,-1]];
      for (const [df, dr] of dirs) {
        let nf = f + df, nr = r + dr;
        while (nf >= 0 && nf < 8 && nr >= 0 && nr < 8) {
          const to = nr * 8 + nf, target = board[to];
          if (!target) push(to);
          else { if (target.c !== color) push(to); break; }
          nf += df; nr += dr;
        }
      }
    }
  }
  return moves;
}
function applyMove(s: CState, m: Move): CState {
  const board = s.board.slice();
  const p = board[m.from]!;
  board[m.from] = null;
  if (m.ep) board[m.to + (p.c === 'w' ? 8 : -8)] = null;
  board[m.to] = { t: m.promotion || p.t, c: p.c };
  if (m.castle) {
    const home = p.c === 'w' ? 60 : 4;
    if (m.castle === 'K') { board[home + 1] = board[home + 3]; board[home + 3] = null; }
    else { board[home - 1] = board[home - 4]; board[home - 4] = null; }
  }
  let castling = s.castling;
  const strip = (ch: string) => { castling = castling.replace(ch, ''); };
  if (p.t === 'k') { if (p.c === 'w') { strip('K'); strip('Q'); } else { strip('k'); strip('q'); } }
  const rookHomes: Record<number, string> = { 63: 'K', 56: 'Q', 7: 'k', 0: 'q' };
  if (rookHomes[m.from]) strip(rookHomes[m.from]);
  if (rookHomes[m.to]) strip(rookHomes[m.to]);
  return {
    board, turn: opp(s.turn), castling,
    ep: m.double ? (m.from + m.to) / 2 : null,
    half: p.t === 'p' || m.captured ? 0 : s.half + 1,
    full: s.turn === 'b' ? s.full + 1 : s.full,
  };
}
function legalMoves(s: CState, color: Color = s.turn): Move[] {
  return pseudoMoves(s, color).filter(m => {
    const ns = applyMove({ ...s, turn: color }, m);
    const k = kingSq(ns.board, color);
    return k >= 0 && !isAttacked(ns.board, k, opp(color));
  });
}
function findMove(s: CState, from: number, to: number, promotion: PT = 'q'): Move | undefined {
  const cands = legalMoves(s).filter(m => m.from === from && m.to === to);
  return cands.find(m => !m.promotion || m.promotion === promotion) || cands[0];
}
const uciOf = (m: Move) => sqName(m.from) + sqName(m.to) + (m.promotion || '');
function moveFromUci(s: CState, uci: string): Move | undefined {
  return findMove(s, parseSq(uci.slice(0, 2)), parseSq(uci.slice(2, 4)), (uci[4] as PT) || 'q');
}
function sanOf(s: CState, m: Move): string {
  if (m.castle) { const ns = applyMove(s, m); return (m.castle === 'K' ? 'O-O' : 'O-O-O') + suffix(ns); }
  let san = '';
  if (m.piece === 'p') {
    if (m.captured) san += 'abcdefgh'[fileOf(m.from)] + 'x';
    san += sqName(m.to);
    if (m.promotion) san += '=' + m.promotion.toUpperCase();
  } else {
    san += m.piece.toUpperCase();
    const others = legalMoves(s).filter(x => x.piece === m.piece && x.to === m.to && x.from !== m.from);
    if (others.length) {
      const sameFile = others.some(x => fileOf(x.from) === fileOf(m.from));
      const sameRank = others.some(x => rankOf(x.from) === rankOf(m.from));
      if (!sameFile) san += 'abcdefgh'[fileOf(m.from)];
      else if (!sameRank) san += 8 - rankOf(m.from);
      else san += sqName(m.from);
    }
    if (m.captured) san += 'x';
    san += sqName(m.to);
  }
  return san + suffix(applyMove(s, m));
  function suffix(ns: CState) {
    if (!inCheck(ns)) return '';
    return legalMoves(ns).length === 0 ? '#' : '+';
  }
}
function insufficientMaterial(s: CState): boolean {
  const ps = s.board.filter(Boolean) as Piece[];
  if (ps.some(p => p.t === 'p' || p.t === 'r' || p.t === 'q')) return false;
  const minors = ps.filter(p => p.t === 'n' || p.t === 'b');
  if (minors.length <= 1) return true;
  if (minors.every(p => p.t === 'b')) {
    const colors = new Set<number>();
    s.board.forEach((p, i) => { if (p?.t === 'b') colors.add((fileOf(i) + rankOf(i)) % 2); });
    return colors.size === 1;
  }
  return false;
}
type Status = { over: boolean; result: string; reason: string };
function gameStatus(s: CState, historyFens: string[] = []): Status {
  const legal = legalMoves(s);
  if (legal.length === 0) {
    if (inCheck(s)) return { over: true, result: s.turn === 'w' ? '0-1' : '1-0', reason: 'Checkmate' };
    return { over: true, result: '½-½', reason: 'Stalemate' };
  }
  if (s.half >= 100) return { over: true, result: '½-½', reason: 'Fifty-move rule' };
  if (insufficientMaterial(s)) return { over: true, result: '½-½', reason: 'Insufficient material' };
  const key = toFEN(s).split(' ').slice(0, 4).join(' ');
  if (historyFens.filter(f => f === key).length >= 3) return { over: true, result: '½-½', reason: 'Threefold repetition' };
  return { over: false, result: '*', reason: '' };
}
function replay(uciMoves: string[], startFen?: string): { states: CState[]; sans: string[] } {
  let s = startFen ? parseFEN(startFen) : startState();
  const states = [s]; const sans: string[] = [];
  for (const u of uciMoves) {
    const m = moveFromUci(s, u); if (!m) break;
    sans.push(sanOf(s, m)); s = applyMove(s, m); states.push(s);
  }
  return { states, sans };
}
function parsePGN(pgn: string): string[] {
  const clean = pgn.replace(/\{[^}]*\}/g, ' ').replace(/\[[^\]]*\]/g, ' ').replace(/\([^)]*\)/g, ' ');
  const tokens = clean.split(/\s+/).filter(t => t && !/^\d+\.+$/.test(t) && !/^(1-0|0-1|1\/2-1\/2|\*)$/.test(t));
  let s = startState(); const ucis: string[] = [];
  for (let tok of tokens) {
    tok = tok.replace(/^\d+\.+/, '');
    if (!tok) continue;
    const norm = tok.replace(/[+#?!]/g, '');
    const m = legalMoves(s).find(x => sanOf(s, x).replace(/[+#]/g, '') === norm);
    if (!m) break;
    ucis.push(uciOf(m)); s = applyMove(s, m);
  }
  return ucis;
}
function pgnOf(sans: string[], white: string, black: string, result: string): string {
  let body = '';
  sans.forEach((san, i) => { if (i % 2 === 0) body += `${i / 2 + 1}. `; body += san + ' '; });
  return `[Event "RelChess game"]\n[White "${white}"]\n[Black "${black}"]\n[Result "${result}"]\n\n${body}${result}`;
}

/* ============================== ENGINE ============================== */
const PST: Record<PT, number[]> = {
  p: [0,0,0,0,0,0,0,0, 50,50,50,50,50,50,50,50, 10,10,20,30,30,20,10,10, 5,5,10,25,25,10,5,5, 0,0,0,20,20,0,0,0, 5,-5,-10,0,0,-10,-5,5, 5,10,10,-20,-20,10,10,5, 0,0,0,0,0,0,0,0],
  n: [-50,-40,-30,-30,-30,-30,-40,-50, -40,-20,0,0,0,0,-20,-40, -30,0,10,15,15,10,0,-30, -30,5,15,20,20,15,5,-30, -30,0,15,20,20,15,0,-30, -30,5,10,15,15,10,5,-30, -40,-20,0,5,5,0,-20,-40, -50,-40,-30,-30,-30,-30,-40,-50],
  b: [-20,-10,-10,-10,-10,-10,-10,-20, -10,0,0,0,0,0,0,-10, -10,0,5,10,10,5,0,-10, -10,5,5,10,10,5,5,-10, -10,0,10,10,10,10,0,-10, -10,10,10,10,10,10,10,-10, -10,5,0,0,0,0,5,-10, -20,-10,-10,-10,-10,-10,-10,-20],
  r: [0,0,0,0,0,0,0,0, 5,10,10,10,10,10,10,5, -5,0,0,0,0,0,0,-5, -5,0,0,0,0,0,0,-5, -5,0,0,0,0,0,0,-5, -5,0,0,0,0,0,0,-5, -5,0,0,0,0,0,0,-5, 0,0,0,5,5,0,0,0],
  q: [-20,-10,-10,-5,-5,-10,-10,-20, -10,0,0,0,0,0,0,-10, -10,0,5,5,5,5,0,-10, -5,0,5,5,5,5,0,-5, 0,0,5,5,5,5,0,-5, -10,5,5,5,5,5,0,-10, -10,0,5,0,0,0,0,-10, -20,-10,-10,-5,-5,-10,-10,-20],
  k: [-30,-40,-40,-50,-50,-40,-40,-30, -30,-40,-40,-50,-50,-40,-40,-30, -30,-40,-40,-50,-50,-40,-40,-30, -30,-40,-40,-50,-50,-40,-40,-30, -20,-30,-30,-40,-40,-30,-30,-20, -10,-20,-20,-20,-20,-20,-20,-10, 20,20,0,0,0,0,20,20, 20,30,10,0,0,10,30,20],
};
/* Tapered eval: middlegame PSTs blend into endgame tables as material leaves. */
const PST_EG: Partial<Record<PT, number[]>> = {
  p: [0,0,0,0,0,0,0,0, 70,70,70,70,70,70,70,70, 45,45,45,45,45,45,45,45, 25,25,25,25,25,25,25,25, 12,12,12,12,12,12,12,12, 4,4,4,4,4,4,4,4, 0,0,0,0,0,0,0,0, 0,0,0,0,0,0,0,0],
  k: [-50,-30,-30,-30,-30,-30,-30,-50, -30,-10,-10,-10,-10,-10,-10,-30, -30,-10,20,30,30,20,-10,-30, -30,-10,30,40,40,30,-10,-30, -30,-10,30,40,40,30,-10,-30, -30,-10,20,30,30,20,-10,-30, -30,-20,-10,0,0,-10,-20,-30, -50,-40,-30,-20,-20,-30,-40,-50],
};
const PHASE_W: Record<PT, number> = { p: 0, n: 1, b: 1, r: 2, q: 4, k: 0 };
function evaluate(s: CState): number { // white perspective, centipawns
  let phase = 0;
  for (let i = 0; i < 64; i++) { const p = s.board[i]; if (p) phase += PHASE_W[p.t]; }
  const mg = Math.min(24, phase) / 24; // 1 = middlegame, 0 = endgame
  let score = 0;
  for (let i = 0; i < 64; i++) {
    const p = s.board[i]; if (!p) continue;
    const idx = p.c === 'w' ? i : (7 - rankOf(i)) * 8 + fileOf(i);
    const egTable = PST_EG[p.t];
    const pst = egTable ? PST[p.t][idx] * mg + egTable[idx] * (1 - mg) : PST[p.t][idx];
    const v = VAL[p.t] + pst;
    score += p.c === 'w' ? v : -v;
  }
  return Math.round(score);
}
/* ---- Strong built-in engine ----
   The preview sandbox blocks CDN scripts/workers, so real Stockfish WASM
   cannot be fetched here. This is the strongest in-page fallback: iterative
   deepening alpha-beta + quiescence (with check evasions) + transposition
   table (Zobrist) + MVV-LVA/killer/history ordering + LMR + check extensions
   + tapered eval, always under a hard time cutoff with a best-so-far move. */
const ENGINE_LABEL = 'Built-in engine (Stockfish CDN blocked in preview)';
let ENGINE_NODES = 0;
let ENGINE_STATS = { depth: 0, nodes: 0, ms: 0 };
const ZOB: number[] = (() => {
  let seed = 0x9e3779b9;
  const rnd = () => { seed ^= seed << 13; seed ^= seed >>> 17; seed ^= seed << 5; return seed >>> 0; };
  return Array.from({ length: 64 * 12 + 16 }, rnd);
})();
const PIECE_IDX: Record<string, number> = { wp: 0, wn: 1, wb: 2, wr: 3, wq: 4, wk: 5, bp: 6, bn: 7, bb: 8, br: 9, bq: 10, bk: 11 };
function hashState(s: CState): number {
  let h = 0;
  for (let i = 0; i < 64; i++) { const p = s.board[i]; if (p) h ^= ZOB[i * 12 + PIECE_IDX[p.c + p.t]]; }
  if (s.turn === 'b') h ^= ZOB[64 * 12];
  for (let i = 0; i < s.castling.length; i++) h ^= ZOB[64 * 12 + 1 + 'KQkq'.indexOf(s.castling[i])];
  if (s.ep !== null) h ^= ZOB[64 * 12 + 5 + fileOf(s.ep)];
  return h >>> 0;
}
interface TTEntry { depth: number; score: number; flag: number; best: string }
const TT = new Map<number, TTEntry>();
const KILLERS: string[][] = Array.from({ length: 64 }, () => []);
const HISTORY = new Map<string, number>();
class SearchTimeout extends Error {}
function orderMoves(moves: Move[], ttBest = '', ply = 0): Move[] {
  const killers = KILLERS[Math.min(ply, 63)] || [];
  const scoreOf = (m: Move) => {
    const u = uciOf(m);
    let sc = 0;
    if (u === ttBest) sc += 1000000;
    if (m.captured) sc += 100000 + VAL[m.captured] * 10 - VAL[m.piece] / 10;
    if (m.promotion) sc += 90000 + VAL[m.promotion];
    if (!m.captured) {
      if (killers[0] === u) sc += 9000;
      else if (killers[1] === u) sc += 8000;
      sc += Math.min(7000, HISTORY.get(u) || 0);
    }
    return sc;
  };
  return moves.sort((a, b) => scoreOf(b) - scoreOf(a));
}
function qsearch(s: CState, alpha: number, beta: number, ply: number, deadline: number): number {
  ENGINE_NODES++;
  if ((ENGINE_NODES & 2047) === 0 && Date.now() > deadline) throw new SearchTimeout();
  const checked = inCheck(s);
  const stand = (s.turn === 'w' ? 1 : -1) * evaluate(s);
  if (ply > 24) return stand;
  if (!checked) {
    if (stand >= beta) return beta;
    if (stand > alpha) alpha = stand;
  }
  let moves = legalMoves(s);
  if (moves.length === 0) return checked ? -100000 + ply : stand;
  if (!checked) moves = moves.filter(m => m.captured || m.promotion);
  moves = orderMoves(moves, '', ply);
  let best = checked ? -Infinity : stand;
  for (const m of moves) {
    if (!checked && m.captured && stand + VAL[m.captured] + 200 < alpha) continue; // delta pruning
    const sc = -qsearch(applyMove(s, m), -beta, -alpha, ply + 1, deadline);
    if (sc > best) best = sc;
    if (sc > alpha) alpha = sc;
    if (alpha >= beta) break;
  }
  return best;
}
function negamax(s: CState, depth: number, alpha: number, beta: number, ply: number, deadline: number): number {
  ENGINE_NODES++;
  if ((ENGINE_NODES & 2047) === 0 && Date.now() > deadline) throw new SearchTimeout();
  if (s.half >= 100 || insufficientMaterial(s)) return 0;
  const checked = inCheck(s);
  if (depth <= 0) return qsearch(s, alpha, beta, ply, deadline);
  const alphaOrig = alpha;
  const hash = hashState(s);
  const tt = TT.get(hash);
  if (tt && tt.depth >= depth && ply > 0) {
    if (tt.flag === 0) return tt.score;
    if (tt.flag === 1 && tt.score >= beta) return tt.score;
    if (tt.flag === 2 && tt.score <= alpha) return tt.score;
  }
  const moves = orderMoves(legalMoves(s), tt?.best || '', ply);
  if (moves.length === 0) return checked ? -100000 + ply : 0;
  let best = -Infinity;
  let bestUci = uciOf(moves[0]);
  for (let i = 0; i < moves.length; i++) {
    const m = moves[i];
    const ext = checked && ply < 20 ? 1 : 0;
    let sc: number;
    if (i === 0) {
      sc = -negamax(applyMove(s, m), depth - 1 + ext, -beta, -alpha, ply + 1, deadline);
    } else {
      let reduction = 0;
      if (depth >= 3 && i >= 3 && !m.captured && !m.promotion && !checked) reduction = i >= 8 ? 2 : 1;
      sc = -negamax(applyMove(s, m), depth - 1 + ext - reduction, -alpha - 1, -alpha, ply + 1, deadline);
      if (sc > alpha && (reduction > 0 || sc < beta)) {
        sc = -negamax(applyMove(s, m), depth - 1 + ext, -beta, -alpha, ply + 1, deadline);
      }
    }
    if (sc > best) { best = sc; bestUci = uciOf(m); }
    if (sc > alpha) alpha = sc;
    if (alpha >= beta) {
      if (!m.captured) {
        const k = KILLERS[Math.min(ply, 63)];
        if (k[0] !== bestUci) { k[1] = k[0]; k[0] = bestUci; }
        HISTORY.set(bestUci, (HISTORY.get(bestUci) || 0) + depth * depth);
      }
      break;
    }
  }
  if (TT.size > 400000) TT.clear();
  TT.set(hash, { depth, score: best, flag: best <= alphaOrig ? 2 : best >= beta ? 1 : 0, best: bestUci });
  return best;
}
interface RootLine { move: Move; score: number } // score from mover perspective
interface RootResult { lines: RootLine[]; depth: number; nodes: number; ms: number }
/* Iterative deepening with a hard time cutoff. Always returns the lines from
   the last fully completed iteration, so a best-so-far move always exists. */
function rootSearch(s: CState, maxDepth: number, timeMs: number): RootResult {
  const start = Date.now();
  const deadline = start + Math.max(10, timeMs);
  ENGINE_NODES = 0;
  const legal = legalMoves(s);
  if (!legal.length) return { lines: [], depth: 0, nodes: 0, ms: 0 };
  let lines: RootLine[] = orderMoves(legal.slice()).map(m => ({ move: m, score: 0 }));
  let completedDepth = 0;
  for (let depth = 1; depth <= maxDepth; depth++) {
    try {
      const ordered = lines.map(l => l.move);
      const next: RootLine[] = [];
      let alpha = -Infinity;
      for (let i = 0; i < ordered.length; i++) {
        const m = ordered[i];
        let sc: number;
        if (i === 0 || depth <= 2) {
          sc = -negamax(applyMove(s, m), depth - 1, -Infinity, Infinity, 1, deadline);
        } else {
          sc = -negamax(applyMove(s, m), depth - 1, -alpha - 1, -alpha, 1, deadline);
          if (sc > alpha) sc = -negamax(applyMove(s, m), depth - 1, -Infinity, -alpha, 1, deadline);
        }
        next.push({ move: m, score: sc });
        if (sc > alpha) alpha = sc;
      }
      lines = next.sort((a, b) => b.score - a.score);
      completedDepth = depth;
      if (Math.abs(lines[0].score) > 99000) break; // forced mate found
      if (Date.now() - start > timeMs * 0.55) break; // next iteration would overrun
    } catch (e) {
      if (!(e instanceof SearchTimeout)) throw e;
      break;
    }
  }
  const ms = Date.now() - start;
  ENGINE_STATS = { depth: completedDepth, nodes: ENGINE_NODES, ms };
  return { lines, depth: completedDepth, nodes: ENGINE_NODES, ms };
}
function rootLines(s: CState, depth: number): RootLine[] {
  return rootSearch(s, depth, depth <= 1 ? 250 : depth === 2 ? 600 : depth === 3 ? 900 : 1500).lines;
}
/* Principal variation by walking transposition-table best moves. */
function principalVariation(s: CState, first: Move, plies = 7): string[] {
  const sans: string[] = [];
  let cur = s;
  let m: Move | undefined = first;
  for (let i = 0; i < plies && m; i++) {
    sans.push(sanOf(cur, m));
    cur = applyMove(cur, m);
    const tt = TT.get(hashState(cur));
    m = tt ? moveFromUci(cur, tt.best) : undefined;
  }
  return sans;
}
const fmtEval = (cpWhite: number) => {
  if (Math.abs(cpWhite) > 90000) return '#' + Math.max(1, Math.ceil((100000 - Math.abs(cpWhite)) / 2));
  const v = cpWhite / 100;
  return (v > 0 ? '+' : '') + v.toFixed(1);
};

/* ============================== DATA ============================== */
type Style = 'aggressive' | 'positional' | 'tactical' | 'solid';
interface Bot { name: string; rating: number; emoji: string; line: string; style: Style; variant?: string }
const BOTS: Bot[] = [
  { name: 'Rookie Ray', rating: 400, emoji: '🧢', line: 'Just learned how the horsey moves. Probably.', style: 'tactical' },
  { name: 'Pip', rating: 550, emoji: '🐣', line: 'Small bird, big dreams, loose pieces.', style: 'aggressive' },
  { name: 'Milo', rating: 650, emoji: '🐶', line: 'Loyal to every pawn. Even the doomed ones.', style: 'solid' },
  { name: 'Luna', rating: 750, emoji: '🌙', line: 'Plays by moonlight and vibes.', style: 'positional' },
  { name: 'Max', rating: 850, emoji: '🦊', line: 'Sneaky fox energy. Watch your back rank.', style: 'tactical' },
  { name: 'Zoe', rating: 950, emoji: '🦋', line: 'Floats pieces to pretty squares.', style: 'positional' },
  { name: 'Finn', rating: 1050, emoji: '🦈', line: 'Smells a hanging piece from three files away.', style: 'aggressive' },
  { name: 'Ivy', rating: 1150, emoji: '🌿', line: 'Slowly squeezes. Like a vine.', style: 'positional' },
  { name: 'Leo', rating: 1250, emoji: '🦁', line: 'Roars first, calculates second.', style: 'aggressive' },
  { name: 'Nina', rating: 1350, emoji: '🎯', line: 'Precision is her whole personality.', style: 'tactical' },
  { name: 'Omar', rating: 1450, emoji: '🧱', line: 'A wall with a rating. Good luck breaking through.', style: 'solid' },
  { name: 'Sara', rating: 1550, emoji: '⚡', line: 'Fast hands, faster tactics.', style: 'tactical' },
  { name: 'Eli', rating: 1650, emoji: '🦉', line: 'Quiet, patient, and three moves ahead.', style: 'positional' },
  { name: 'Maya', rating: 1750, emoji: '🔥', line: 'Every game is a king hunt.', style: 'aggressive' },
  { name: 'Kai', rating: 1850, emoji: '🌊', line: 'Calm surface, brutal undertow.', style: 'positional' },
  { name: 'Ruby', rating: 1950, emoji: '💎', line: 'Polished endgames, zero mercy.', style: 'solid' },
  { name: 'Felix', rating: 2050, emoji: '🎩', line: 'Now you see the tactic. Now you don\'t.', style: 'tactical' },
  { name: 'Nova', rating: 2150, emoji: '🌟', line: 'Explosive attacks from clear skies.', style: 'aggressive' },
  { name: 'Atlas', rating: 2250, emoji: '🏔️', line: 'Carries the whole board on his shoulders.', style: 'solid' },
  { name: 'Coach Relja', rating: 2300, emoji: '♟️', line: 'The coach himself. Expect a lesson either way.', style: 'positional' },
  { name: 'Zeus', rating: 2350, emoji: '⚡', line: 'Fast variant — 15 seconds of thunder.', style: 'aggressive', variant: 'Fast 15s' },
  { name: 'Zeus', rating: 2400, emoji: '⚡', line: 'Faster variant — 30 seconds of thunder.', style: 'aggressive', variant: 'Fast 30s' },
  { name: 'Zeus', rating: 2450, emoji: '⚡', line: 'Fastest variant — 45 seconds of thunder.', style: 'aggressive', variant: 'Fast 45s' },
  { name: 'Vega', rating: 2500, emoji: '🪐', line: 'Orbital precision. Resistance is cute.', style: 'tactical' },
  { name: 'Witty Alien', rating: 2600, emoji: '👽', line: 'Traveled 40 light-years to fork your queen.', style: 'tactical' },
];
const TIME_CONTROLS: { cat: string; icon: string; options: string[] }[] = [
  { cat: 'Bullet', icon: '🚀', options: ['1+0', '1+1', '2+1'] },
  { cat: 'Blitz', icon: '⚡', options: ['3+0', '3+2', '5+0', '5+3'] },
  { cat: 'Rapid', icon: '🕐', options: ['10+0', '10+5', '15+10', '30+0'] },
];
const NO_TIMER = '∞';
const isNoTimer = (tc: string) => tc === NO_TIMER || tc === 'No timer';
const catOfTc = (tc: string) => {
  const found = TIME_CONTROLS.find(g => g.options.includes(tc))?.cat;
  if (found) return found;
  const [m, i] = tc.split('+').map(Number);
  if (!m) return 'Rapid';
  const est = m + ((i || 0) * 40) / 60; // estimated game length in minutes
  return est < 3 ? 'Bullet' : est < 10 ? 'Blitz' : 'Rapid';
};
const parseTc = (tc: string) => {
  if (isNoTimer(tc)) return { base: 0, inc: 0 };
  const [m, i] = tc.split('+').map(Number);
  return { base: (m || 10) * 60000, inc: (i || 0) * 1000 };
};

/* ============================== PUZZLES: 1000 GENERATED ==============================
   Seeded template generator. Puzzle id 1..1000 -> theme = id % 12, variant from
   a seeded RNG. Every candidate is verified before serving: legal position,
   solution sequence legal, final move mates or wins decisive material, and
   mate-in-2/3 positions are proven with a forced-mate search (checking moves).
   Extra decorative pawns are only kept if verification still passes. */
interface Puzzle { id: number; fen: string; solution: string[]; rating: number; theme: string; hint: string; mateIn?: number }
const PUZZLE_THEMES = ['Mate in 1', 'Mate in 2', 'Mate in 3', 'Knight fork', 'Pin', 'Skewer', 'Discovered attack', 'Hanging piece', 'Back-rank mate', 'Smothered mate', 'Deflection', 'Promotion'] as const;
const PUZZLE_COUNT = 1000;
function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const SQ = (f: number, rank: number) => (8 - rank) * 8 + f; // f 0..7, rank 1..8
const uciSq = (from: number, to: number, promo = '') => sqName(from) + sqName(to) + promo;
type Placement = [PT, Color, number];
function stateFromPlacements(pl: Placement[], turn: Color): CState {
  const board: (Piece | null)[] = Array(64).fill(null);
  for (const [t, c, sq] of pl) board[sq] = { t, c };
  return { board, turn, castling: '', ep: null, half: 0, full: 1 };
}
function legalPuzzlePosition(s: CState): boolean {
  const wk = kingSq(s.board, 'w'), bk = kingSq(s.board, 'b');
  if (wk < 0 || bk < 0) return false;
  if (Math.abs(fileOf(wk) - fileOf(bk)) <= 1 && Math.abs(rankOf(wk) - rankOf(bk)) <= 1) return false;
  if (s.board.some((p, i) => p?.t === 'p' && (rankOf(i) === 0 || rankOf(i) === 7))) return false;
  if (inCheck(s, opp(s.turn))) return false; // side not to move may not be in check
  return true;
}
/* Forced-mate search: attacker tries checking moves, defender tries everything. */
function findMate(s: CState, attacker: Color, pliesLeft: number): string[] | null {
  const moves = legalMoves(s);
  if (s.turn !== attacker) {
    if (moves.length === 0) return inCheck(s) ? [] : null;
    if (pliesLeft <= 0) return null;
    let worst: string[] | null = null;
    for (const m of moves) {
      const sub = findMate(applyMove(s, m), attacker, pliesLeft - 1);
      if (sub === null) return null; // defender escapes
      const line = [uciOf(m), ...sub];
      if (!worst || line.length > worst.length) worst = line;
    }
    return worst;
  }
  if (pliesLeft <= 0 || moves.length === 0) return null;
  const checks = moves.filter(m => inCheck(applyMove(s, m)));
  checks.sort((a, b) => (b.captured ? VAL[b.captured] : 0) - (a.captured ? VAL[a.captured] : 0));
  for (const m of checks) {
    const ns = applyMove(s, m);
    if (legalMoves(ns).length === 0 && inCheck(ns)) return [uciOf(m)];
    if (pliesLeft >= 3) {
      const sub = findMate(ns, attacker, pliesLeft - 1);
      if (sub !== null) return [uciOf(m), ...sub];
    }
  }
  return null;
}
interface PuzzleDraft { pl: Placement[]; solution: string[]; hint: string; mateIn?: number }
function transformDraft(d: PuzzleDraft, mirrorFile: boolean, flipColor: boolean): PuzzleDraft {
  const mapSq = (sq: number) => {
    let f = fileOf(sq), r = 8 - rankOf(sq);
    if (mirrorFile) f = 7 - f;
    if (flipColor) r = 9 - r;
    return SQ(f, r);
  };
  const mapUci = (u: string) => uciSq(mapSq(parseSq(u.slice(0, 2))), mapSq(parseSq(u.slice(2, 4))), u[4] || '');
  return {
    pl: d.pl.map(([t, c, sq]) => [t, flipColor ? opp(c) : c, mapSq(sq)] as Placement),
    solution: d.solution.map(mapUci), hint: d.hint, mateIn: d.mateIn,
  };
}
function verifyDraft(d: PuzzleDraft, turn: Color): boolean {
  let s = stateFromPlacements(d.pl, turn);
  if (!legalPuzzlePosition(s)) return false;
  if (new Set(d.pl.map(p => p[2])).size !== d.pl.length) return false;
  let lastCapture = 0;
  for (const u of d.solution) {
    const m = moveFromUci(s, u);
    if (!m) return false;
    if (m.captured) lastCapture = VAL[m.captured];
    s = applyMove(s, m);
  }
  const endMoves = legalMoves(s);
  const isMate = endMoves.length === 0 && inCheck(s);
  if (d.mateIn) return isMate;
  return isMate || lastCapture >= 300;
}
const pick = <T,>(rng: () => number, arr: T[]): T => arr[Math.floor(rng() * arr.length)];
const ri = (rng: () => number, lo: number, hi: number) => lo + Math.floor(rng() * (hi - lo + 1));

function draftBackRank(rng: () => number): PuzzleDraft {
  const kf = ri(rng, 1, 6);
  const attacker: PT = rng() < 0.5 ? 'r' : 'q';
  const files = [0, 1, 2, 3, 4, 5, 6, 7].filter(f => Math.abs(f - kf) >= 2);
  const af = pick(rng, files);
  const ar = ri(rng, 1, 6);
  const wkf = pick(rng, [0, 2, 4, 6].filter(f => f !== af));
  return {
    pl: [['k', 'b', SQ(kf, 8)], ['p', 'b', SQ(kf - 1, 7)], ['p', 'b', SQ(kf, 7)], ['p', 'b', SQ(kf + 1, 7)],
      [attacker, 'w', SQ(af, ar)], ['k', 'w', SQ(wkf, 1)], ['p', 'w', SQ(wkf === 7 ? 6 : wkf + 1, 2)]],
    solution: [uciSq(SQ(af, ar), SQ(af, 8))],
    hint: 'The king is trapped behind its own pawns — hit the back rank.',
    mateIn: 1,
  };
}
function draftQueenMate(rng: () => number): PuzzleDraft {
  // BK h8, Q lands g7# defended by bishop/knight/king.
  const supporter = pick(rng, [
    ['b', SQ(5, 6)] as [PT, number], ['b', SQ(7, 6)] as [PT, number], ['b', SQ(4, 5)] as [PT, number],
    ['n', SQ(4, 6)] as [PT, number], ['n', SQ(5, 5)] as [PT, number], ['n', SQ(7, 5)] as [PT, number],
  ]);
  const qStarts = [SQ(6, 1), SQ(6, 2), SQ(6, 3), SQ(6, 4), SQ(6, 5), SQ(0, 7), SQ(1, 7), SQ(2, 7), SQ(3, 7), SQ(4, 7), SQ(5, 7)]
    .filter(sq => sq !== supporter[1]);
  const qs = pick(rng, qStarts);
  const wk = pick(rng, [SQ(0, 1), SQ(2, 1), SQ(4, 2), SQ(1, 2)]);
  return {
    pl: [['k', 'b', SQ(7, 8)], ['p', 'b', SQ(7, 7)], ['q', 'w', qs], [supporter[0], 'w', supporter[1]], ['k', 'w', wk]],
    solution: [uciSq(qs, SQ(6, 7))],
    hint: 'The queen can land right next to the king — is she defended?',
    mateIn: 1,
  };
}
function draftSmothered(rng: () => number): PuzzleDraft {
  // Qg8+ Rxg8 Nf7# (knight h6 defends g8) or bishop-defended variant.
  const qStart = pick(rng, [SQ(0, 2), SQ(1, 3), SQ(2, 4), SQ(3, 5), SQ(4, 6)]);
  const rookFile = pick(rng, [0, 1, 2, 3, 4, 5]);
  const knightStart = pick(rng, [SQ(7, 6), SQ(3, 6), SQ(4, 5), SQ(3, 8)]);
  const pl: Placement[] = [['k', 'b', SQ(7, 8)], ['p', 'b', SQ(6, 7)], ['p', 'b', SQ(7, 7)],
    ['r', 'b', SQ(rookFile, 8)], ['q', 'w', qStart], ['n', 'w', knightStart], ['k', 'w', SQ(ri(rng, 0, 3), 1)]];
  if (knightStart !== SQ(7, 6)) pl.push(['b', 'w', SQ(4, 6)]); // Be6 defends g8
  return {
    pl,
    solution: [uciSq(qStart, SQ(6, 8)), uciSq(SQ(rookFile, 8), SQ(6, 8)), uciSq(knightStart, SQ(5, 7))],
    hint: 'Sacrifice the queen on g8 — the king gets smothered by his own pieces.',
    mateIn: 2,
  };
}
function draftDeflection(rng: () => number): PuzzleDraft {
  // Decoy rook drags the back-rank defender away, second rook mates.
  const kf = pick(rng, [6, 5]);
  const defFile = kf - 1;
  const decoyFile = pick(rng, [0, 1]);
  const decoyRank = ri(rng, 1, 3);
  const mainFile = pick(rng, [2, 3].filter(f => f !== decoyFile));
  return {
    pl: [['k', 'b', SQ(kf, 8)], ['p', 'b', SQ(kf - 1, 7)], ['p', 'b', SQ(kf, 7)], ['p', 'b', SQ(kf + 1, 7)],
      ['r', 'b', SQ(defFile, 8)], ['r', 'w', SQ(decoyFile, decoyRank)], ['r', 'w', SQ(mainFile, 1)],
      ['k', 'w', SQ(6, 1)], ['p', 'w', SQ(5, 2)], ['p', 'w', SQ(6, 2)]],
    solution: [uciSq(SQ(decoyFile, decoyRank), SQ(decoyFile, 8)), uciSq(SQ(defFile, 8), SQ(decoyFile, 8)), uciSq(SQ(mainFile, 1), SQ(mainFile, 8))],
    hint: 'One rook is a decoy — drag the defender off the back rank.',
    mateIn: 2,
  };
}
function draftFork(rng: () => number): PuzzleDraft {
  // Knight lands forking king + queen, then captures the queen.
  const land = SQ(ri(rng, 2, 5), ri(rng, 5, 7));
  const offs: [number, number][] = [[1, 2], [2, 1], [-1, 2], [-2, 1], [1, -2], [2, -1], [-1, -2], [-2, -1]];
  const lf = fileOf(land), lr = 8 - rankOf(land);
  const spots = offs.map(([df, dr]) => [lf + df, lr + dr] as [number, number]).filter(([f, r]) => f >= 0 && f <= 7 && r >= 1 && r <= 8);
  const shuffled = spots.sort(() => rng() - 0.5);
  const [kingSpot, queenSpot, knightSpot] = shuffled;
  const kingSqB = SQ(kingSpot[0], kingSpot[1]);
  const queenSqB = SQ(queenSpot[0], queenSpot[1]);
  const knightSqW = SQ(knightSpot[0], knightSpot[1]);
  // King reply: any legal king move that doesn't capture knight/queen square defense
  const pl: Placement[] = [['k', 'b', kingSqB], ['q', 'b', queenSqB], ['n', 'w', knightSqW], ['k', 'w', SQ(ri(rng, 0, 7), 1)]];
  const s0 = stateFromPlacements(pl, 'w');
  const fork = moveFromUci(s0, uciSq(knightSqW, land));
  let reply = '';
  if (fork) {
    const s1 = applyMove(s0, fork);
    const kingMoves = legalMoves(s1).filter(m => m.piece === 'k' && m.to !== land);
    const safe = kingMoves.find(m => {
      const s2 = applyMove(s1, m);
      return !!moveFromUci(s2, uciSq(land, queenSqB));
    });
    if (safe) reply = uciOf(safe);
  }
  return {
    pl,
    solution: reply ? [uciSq(knightSqW, land), reply, uciSq(land, queenSqB)] : [uciSq(knightSqW, land)],
    hint: 'One knight jump attacks king and queen at the same time.',
  };
}
function draftPin(rng: () => number): PuzzleDraft {
  // Bishop pins knight to king; pawn attacks the pinned knight and wins it.
  const kf = ri(rng, 4, 7); // black king file e..h on rank 8
  const knightSqB = SQ(kf - 2, 6);
  const bishopSqW = SQ(kf - 3, 5);
  const pawnFrom = SQ(kf - 1, 4);
  const pawnTo = SQ(kf - 1, 5);
  const farFile = kf >= 6 ? 0 : 7;
  return {
    pl: [['k', 'b', SQ(kf, 8)], ['n', 'b', knightSqB], ['p', 'b', SQ(farFile, 7)],
      ['b', 'w', bishopSqW], ['p', 'w', pawnFrom], ['k', 'w', SQ(ri(rng, 0, 3), 1)]],
    solution: [uciSq(pawnFrom, pawnTo), uciSq(SQ(farFile, 7), SQ(farFile, 6)), uciSq(pawnTo, knightSqB)],
    hint: 'The knight is pinned to the king — attack it with the pawn.',
  };
}
function draftSkewer(rng: () => number): PuzzleDraft {
  const f = ri(rng, 1, 6);
  const kingRank = ri(rng, 5, 7);
  const rookFromFile = pick(rng, [0, 1, 2, 3, 4, 5, 6, 7].filter(x => Math.abs(x - f) >= 2));
  const pl: Placement[] = [['k', 'b', SQ(f, kingRank)], ['q', 'b', SQ(f, 8)],
    ['r', 'w', SQ(rookFromFile, 1)], ['k', 'w', SQ(rookFromFile === 7 ? 0 : 7, 1)]];
  const s0 = stateFromPlacements(pl, 'w');
  const check = moveFromUci(s0, uciSq(SQ(rookFromFile, 1), SQ(f, 1)));
  let reply = '';
  if (check) {
    const s1 = applyMove(s0, check);
    const km = legalMoves(s1).filter(m => m.piece === 'k' && fileOf(m.to) !== f);
    const safe = km.find(m => !!moveFromUci(applyMove(s1, m), uciSq(SQ(f, 1), SQ(f, 8))));
    if (safe) reply = uciOf(safe);
  }
  return {
    pl,
    solution: reply ? [uciSq(SQ(rookFromFile, 1), SQ(f, 1)), reply, uciSq(SQ(f, 1), SQ(f, 8))] : [uciSq(SQ(rookFromFile, 1), SQ(f, 1))],
    hint: 'Check the king along the file — the queen stands right behind him.',
  };
}
function draftDiscovered(rng: () => number): PuzzleDraft {
  // Bishop moves with check (Bd5+ style), uncovering the rook's attack on the queen.
  const f = pick(rng, [4, 3]); // rook/queen file
  const bishopFrom = SQ(f, 4);
  const bishopTo = SQ(f - 1, 5); // bishop checks the king on the long diagonal
  const kingFile = f + 2;
  const pl: Placement[] = [['k', 'b', SQ(kingFile, 8)], ['q', 'b', SQ(f, 8)], ['p', 'b', SQ(kingFile, 7)],
    ['r', 'w', SQ(f, 1)], ['b', 'w', bishopFrom], ['k', 'w', SQ(0, 1)]];
  const s0 = stateFromPlacements(pl, 'w');
  const disc = moveFromUci(s0, uciSq(bishopFrom, bishopTo));
  let reply = '';
  if (disc) {
    const s1 = applyMove(s0, disc);
    const replies = legalMoves(s1);
    const safe = replies.find(m => !!moveFromUci(applyMove(s1, m), uciSq(SQ(f, 1), SQ(f, 8))));
    if (safe) reply = uciOf(safe);
  }
  return {
    pl,
    solution: reply ? [uciSq(bishopFrom, bishopTo), reply, uciSq(SQ(f, 1), SQ(f, 8))] : [uciSq(bishopFrom, bishopTo)],
    hint: 'Move the bishop with check — the rook behind it wakes up.',
  };
}
function draftHanging(rng: () => number): PuzzleDraft {
  const queenSqB = SQ(ri(rng, 1, 6), ri(rng, 4, 6));
  const qf = fileOf(queenSqB), qr = 8 - rankOf(queenSqB);
  const attacker = pick(rng, ['r', 'q', 'b', 'n', 'p'] as PT[]);
  let from = -1;
  if (attacker === 'r' || attacker === 'q') from = SQ(qf, ri(rng, 1, qr - 2));
  else if (attacker === 'b') { const d = ri(rng, 2, 3); from = SQ(Math.max(0, qf - d), Math.max(1, qr - d)); if (fileOf(from) === qf) from = SQ(Math.min(7, qf + d), Math.max(1, qr - d)); }
  else if (attacker === 'n') from = SQ(Math.min(7, qf + 1), Math.max(1, qr - 2));
  else from = SQ(qf + (qf < 7 ? 1 : -1), qr - 1);
  const promo = attacker === 'p' && qr === 8 ? 'q' : '';
  return {
    pl: [['k', 'b', SQ(qf === 7 ? 0 : 7, 8)], ['q', 'b', queenSqB],
      [attacker, 'w', from], ['k', 'w', SQ(qf === 0 ? 7 : 0, 1)]],
    solution: [uciSq(from, queenSqB, promo)],
    hint: 'Something big is hanging — look at what your piece is staring at.',
  };
}
function draftPromotion(rng: () => number): PuzzleDraft {
  const variant = ri(rng, 0, 2);
  if (variant === 0) {
    // f7-f8=Q# back-rank style
    const pf = ri(rng, 2, 5);
    return {
      pl: [['k', 'b', SQ(7, 8)], ['p', 'b', SQ(6, 7)], ['p', 'b', SQ(7, 7)],
        ['p', 'w', SQ(pf, 7)], ['k', 'w', SQ(6, 6)]],
      solution: [uciSq(SQ(pf, 7), SQ(pf, 8), 'q')],
      hint: 'Promote with check — the new queen covers every escape.',
      mateIn: 1,
    };
  }
  if (variant === 1) {
    // Capture-promote winning a rook/queen
    const pf = ri(rng, 1, 6);
    const victim: PT = rng() < 0.5 ? 'r' : 'q';
    return {
      pl: [['k', 'b', SQ(pf === 7 ? 0 : 7, 8)], [victim, 'b', SQ(pf + 1, 8)],
        ['p', 'w', SQ(pf, 7)], ['k', 'w', SQ(0, 1)]],
      solution: [uciSq(SQ(pf, 7), SQ(pf + 1, 8), 'q')],
      hint: 'The pawn promotes by capturing — two wins in one move.',
    };
  }
  // Underpromotion knight fork: promote to knight with check, then win the queen
  const pf = ri(rng, 2, 5);
  const pl: Placement[] = [['k', 'b', SQ(pf + 1, 6)], ['q', 'b', SQ(pf - 1, 6)],
    ['p', 'w', SQ(pf, 7)], ['k', 'w', SQ(0, 1)]];
  const s0 = stateFromPlacements(pl, 'w');
  const promo = moveFromUci(s0, uciSq(SQ(pf, 7), SQ(pf, 8), 'n'));
  let reply = '';
  if (promo) {
    const s1 = applyMove(s0, promo);
    const safe = legalMoves(s1).find(m => !!moveFromUci(applyMove(s1, m), uciSq(SQ(pf, 8), SQ(pf - 1, 6))));
    if (safe) reply = uciOf(safe);
  }
  return {
    pl,
    solution: reply ? [uciSq(SQ(pf, 7), SQ(pf, 8), 'n'), reply, uciSq(SQ(pf, 8), SQ(pf - 1, 6))] : [uciSq(SQ(pf, 7), SQ(pf, 8), 'n')],
    hint: 'Queening is not always best — try the knight promotion fork.',
  };
}
/* Mate-in-2/3 by construction + forced-mate search proof. */
function draftMateSearch(rng: () => number, mateIn: 2 | 3): PuzzleDraft | null {
  const plies = mateIn * 2 - 1;
  for (let attempt = 0; attempt < 400; attempt++) {
    const cornerFile = pick(rng, [0, 7]);
    const bk = SQ(cornerFile, 8);
    const wkF = Math.max(0, Math.min(7, cornerFile + ri(rng, -2, 2) * (cornerFile === 0 ? 1 : -1) + (cornerFile === 0 ? ri(rng, 0, 2) : -ri(rng, 0, 2))));
    const wk = SQ(Math.max(0, Math.min(7, wkF)), ri(rng, 5, 7));
    const heavy: PT = mateIn === 2 ? 'q' : pick(rng, ['r', 'q'] as PT[]);
    const heavySq = SQ(ri(rng, 0, 7), ri(rng, 1, 6));
    const pawnSq = SQ(cornerFile, 7);
    const pl: Placement[] = [['k', 'b', bk], ['p', 'b', pawnSq], ['k', 'w', wk], [heavy, 'w', heavySq]];
    if (rng() < 0.5) pl.push(['p', 'b', SQ(cornerFile === 0 ? 1 : 6, 7)]);
    if (new Set(pl.map(p => p[2])).size !== pl.length) continue;
    const s = stateFromPlacements(pl, 'w');
    if (!legalPuzzlePosition(s)) continue;
    if (findMate(s, 'w', plies - 2)) continue; // must not be mate in fewer
    const line = findMate(s, 'w', plies);
    if (line && line.length === plies) {
      return { pl, solution: line, hint: mateIn === 2 ? 'Force mate in 2 — every move is a check.' : 'Force mate in 3 — keep checking, shrink the king\'s box.', mateIn };
    }
  }
  return null;
}
const puzzleCache = new Map<number, Puzzle>();
function getPuzzle(id: number): Puzzle {
  const clamped = Math.max(1, Math.min(PUZZLE_COUNT, id));
  const hit = puzzleCache.get(clamped);
  if (hit) return hit;
  const themeIdx = (clamped - 1) % PUZZLE_THEMES.length;
  const theme = PUZZLE_THEMES[themeIdx];
  let puzzle: Puzzle | null = null;
  for (let salt = 0; salt < 60 && !puzzle; salt++) {
    const rng = mulberry32(clamped * 7919 + themeIdx * 104729 + salt * 1299709);
    let draft: PuzzleDraft | null = null;
    switch (themeIdx) {
      case 0: draft = draftQueenMate(rng); break;
      case 1: draft = draftMateSearch(rng, 2); break;
      case 2: draft = draftMateSearch(rng, 3); break;
      case 3: draft = draftFork(rng); break;
      case 4: draft = draftPin(rng); break;
      case 5: draft = draftSkewer(rng); break;
      case 6: draft = draftDiscovered(rng); break;
      case 7: draft = draftHanging(rng); break;
      case 8: draft = draftBackRank(rng); break;
      case 9: draft = draftSmothered(rng); break;
      case 10: draft = draftDeflection(rng); break;
      default: draft = draftPromotion(rng); break;
    }
    if (!draft) continue;
    const mirror = rng() < 0.5;
    const flip = rng() < 0.5;
    let candidate = transformDraft(draft, mirror, flip);
    const turn: Color = flip ? 'b' : 'w';
    if (!verifyDraft(candidate, turn)) continue;
    // Decorative extra pawns, kept only if the puzzle still verifies.
    const extras = ri(rng, 0, 3);
    for (let i = 0; i < extras; i++) {
      const extra: Placement = ['p', rng() < 0.5 ? 'w' : 'b', SQ(ri(rng, 0, 7), ri(rng, 2, 7))];
      const withExtra: PuzzleDraft = { ...candidate, pl: [...candidate.pl, extra] };
      if (verifyDraft(withExtra, turn)) candidate = withExtra;
    }
    const state = stateFromPlacements(candidate.pl, turn);
    const themeBonus = [0, 350, 600, 250, 300, 300, 350, 0, 50, 450, 400, 150][themeIdx];
    const rating = Math.max(400, Math.min(2400, 420 + Math.round((clamped / PUZZLE_COUNT) * 1250) + themeBonus + ri(rng, -60, 60)));
    puzzle = { id: clamped, fen: toFEN(state), solution: candidate.solution, rating, theme, hint: candidate.hint, mateIn: candidate.mateIn };
  }
  if (!puzzle) { // verified fallback so an id never breaks
    const rng = mulberry32(clamped);
    const draft = draftBackRank(rng);
    puzzle = { id: clamped, fen: toFEN(stateFromPlacements(draft.pl, 'w')), solution: draft.solution, rating: 600, theme: 'Back-rank mate', hint: draft.hint, mateIn: 1 };
  }
  puzzleCache.set(clamped, puzzle);
  return puzzle;
}
function puzzleMeta(id: number): { theme: string; rating: number } {
  const themeIdx = (id - 1) % PUZZLE_THEMES.length;
  const themeBonus = [0, 350, 600, 250, 300, 300, 350, 0, 50, 450, 400, 150][themeIdx];
  return { theme: PUZZLE_THEMES[themeIdx], rating: Math.max(400, Math.min(2400, 420 + Math.round((id / PUZZLE_COUNT) * 1250) + themeBonus)) };
}
/* ============================== OPENING BOOK ==============================
   A tree of named lines per opening. Each line is SAN; lines sharing a prefix
   form the tree the explorer walks. '!' prefix = full line (diverges early). */
interface BookLine { name: string; san: string }
interface OpeningBook { name: string; eco: string; side: Color; desc: string; ideas: string; lines: BookLine[] }
const OB = (name: string, eco: string, side: Color, desc: string, ideas: string, base: string, vars: [string, string][]): OpeningBook => ({
  name, eco, side, desc, ideas,
  lines: vars.map(([n, cont]) => ({ name: n, san: cont.startsWith('!') ? cont.slice(1) : `${base} ${cont}`.trim() })),
});
const OPENING_BOOK: OpeningBook[] = [
  OB("Queen's Gambit", 'D06', 'w', 'Offer the c-pawn to seize the center.', 'If accepted, e3/e4 gives a huge center; if declined, pressure d5 and develop.', 'd4 d5 c4', [
    ['Accepted — Classical', 'dxc4 Nf3 Nf6 e3 e6 Bxc4 c5 O-O a6 Qe2 b5 Bb3 Bb7'],
    ['Accepted — Central', 'dxc4 e3 e5 Bxc4 exd4 exd4 Nf6 Nf3 Be7 O-O O-O'],
    ['Declined — Orthodox', 'e6 Nc3 Nf6 Bg5 Be7 e3 O-O Nf3 h6 Bh4 b6 cxd5 Nxd5'],
    ['Declined — Lasker', 'e6 Nc3 Nf6 Bg5 Be7 e3 O-O Nf3 h6 Bh4 Ne4 Bxe7 Qxe7'],
    ['Declined — Tartakower', 'e6 Nc3 Nf6 Bg5 Be7 e3 O-O Nf3 h6 Bh4 b6 Bd3 Bb7 O-O Nbd7'],
    ['Declined — Exchange', 'e6 cxd5 exd5 Bg5 c6 e3 Be7 Bd3 Nbd7 Qc2 Nh5 Bxe7 Qxe7'],
    ['Declined — Tarrasch', 'e6 Nc3 c5 cxd5 exd5 Nf3 Nc6 g3 Nf6 Bg2 Be7 O-O O-O'],
    ['Semi-Tarrasch', 'e6 Nc3 Nf6 Nf3 c5 cxd5 Nxd5 e3 Nc6 Bc4 cxd4 exd4 Be7'],
    ['Slav — Main Line', 'c6 Nf3 Nf6 Nc3 dxc4 a4 Bf5 e3 e6 Bxc4 Bb4 O-O O-O'],
    ['Slav — Exchange', 'c6 cxd5 cxd5 Nc3 Nf6 Bf4 Nc6 e3 Bf5 Qb3 Qb6'],
    ['Semi-Slav — Meran', 'c6 Nf3 Nf6 Nc3 e6 e3 Nbd7 Bd3 dxc4 Bxc4 b5 Bd3 a6'],
    ['Semi-Slav — Anti-Meran', 'c6 Nf3 Nf6 Nc3 e6 Bg5 h6 Bh4 dxc4 e4 g5 Bg3 b5'],
    ['Cambridge Springs', 'e6 Nc3 Nf6 Bg5 Nbd7 e3 c6 Nf3 Qa5 Nd2 Bb4 Qc2 O-O'],
    ['Albin Countergambit', 'e5 dxe5 d4 Nf3 Nc6 g3 Bg4 Bg2 Qd7 O-O O-O-O'],
    ['Chigorin Defense', 'Nc6 Nc3 Nf6 Bg5 dxc4 d5 Ne5 Qd4 Nfd7 Qxc4 c6'],
    ['Baltic Defense', 'Bf5 cxd5 Bxb1 Rxb1 Qxd5 a3 e5 dxe5 Qxd1+ Kxd1 Nc6'],
    ['Marshall Defense', 'Nf6 cxd5 Nxd5 e4 Nf6 Nc3 e5 dxe5 Qxd1+ Kxd1 Ng4'],
    ['Ragozin Defense', 'e6 Nc3 Nf6 Nf3 Bb4 Bg5 h6 Bxf6 Qxf6 e3 O-O Rc1 c6'],
    ['Vienna Variation', 'e6 Nc3 Nf6 Bg5 dxc4 e4 c5 d5 exd5 exd5 h6 Bxf6 Qxf6'],
    ['Noteboom Variation', 'c6 Nf3 e6 Nc3 dxc4 a4 Bb4 e3 b5 Bd2 a5 axb5 Bxc3'],
    ['Catalan Transposition', 'e6 g3 Nf6 Bg2 Be7 Nf3 O-O O-O dxc4 Qc2 a6 Qxc4 b5 Qc2 Bb7'],
    ['Merano Variation', 'c6 Nf3 Nf6 Nc3 e6 e3 Nbd7 Bd3 dxc4 Bxc4 b5 Bd3 Bb7 O-O a6 e4 c5'],
  ]),
  OB("King's Gambit", 'C30', 'w', 'Sacrifice the f-pawn for a raging attack on f7.', 'Open lines against the black king before he castles; development is everything.', 'e4 e5 f4', [
    ["Accepted — Bishop's Gambit", 'exf4 Bc4 Qh4+ Kf1 b5 Bxb5 Nf6 Nf3 Qh6 d3 Nh5'],
    ["Accepted — Knight's Gambit", 'exf4 Nf3 g5 h4 g4 Ne5 Nf6 d4 d6 Nd3 Nxe4'],
    ['Kieseritzky Gambit', 'exf4 Nf3 g5 h4 g4 Ne5 Nf6 Bc4 d5 exd5 Bd6'],
    ['Allgaier Gambit', 'exf4 Nf3 g5 h4 g4 Ng5 h6 Nxf7 Kxf7 d4 d5 Bxf4'],
    ['Muzio Gambit', 'exf4 Nf3 g5 Bc4 g4 O-O gxf3 Qxf3 Qf6 e5 Qxe5 d3'],
    ['Hanstein Gambit', 'exf4 Nf3 g5 Bc4 Bg7 d4 d6 O-O h6 c3 Nc6'],
    ['Philidor Gambit', 'exf4 Nf3 g5 h4 g4 Ne5 Bg7 d4 Nf6 Nc3 d6'],
    ['Cunningham Defense', 'exf4 Nf3 Be7 Bc4 Bh4+ Kf1 d6 d4 Bg4 Bxf4 Nf6'],
    ['Becker Defense', 'exf4 Nf3 h6 d4 g5 Nc3 Bg7 Bc4 d6 O-O Nc6'],
    ['Modern Defense (KGA)', 'exf4 Nf3 d5 exd5 Nf6 Bb5+ c6 dxc6 Nxc6 d4 Bd6'],
    ['Fischer Defense', 'exf4 Nf3 d6 d4 g5 h4 g4 Ng1 Bh6 Nc3 c6'],
    ['Abbazia Defense', 'exf4 Nf3 d5 exd5 Nf6 c4 c6 d4 cxd5 Nc3 Bb4'],
    ['Falkbeer Countergambit', 'd5 exd5 e4 d3 Nf6 dxe4 Nxe4 Nf3 Bc5 Qe2 Bf5'],
    ['Falkbeer — Nimzowitsch', 'd5 Nc3 dxe4 Nxe4 Qd5 d3 f5 Nc3 Bb4 Bd2 Bxc3'],
    ['Declined — Classical', 'Bc5 Nf3 d6 c3 Nf6 d4 exd4 cxd4 Bb6 Nc3 O-O'],
    ['Declined — ...d6', 'd6 Nf3 exf4 d4 g5 Bc4 Bg7 O-O h6 c3 Nc6'],
    ['Adelaide Countergambit', 'Nc6 Nf3 f5 exf5 e4 Ne5 Nf6 d4 d6 Nxc6 bxc6'],
    ['Wagenbach Defense', 'h5 fxe5 d6 exd6 Bxd6 Nf3 Bg4 d4 Nc6'],
    ['Norwalde Variation', 'd5 exd5 c6 dxc6 Nxc6 Nf3 Bc5 d4 exd4 Bc4 Bg4'],
    ['Lopez-Gianutio Countergambit', 'c6 Nf3 d5 exd5 e4 Ne5 Nf6 d4 Qxd5 Nc3 Qd8'],
  ]),
  OB('Vienna Game', 'C25', 'w', 'Nc3 first — flexible, tricky, and full of traps.', 'Threaten f4 Vienna Gambit; or Bc4 aiming at f7 Frankenstein-Dracula style.', 'e4 e5 Nc3', [
    ['Vienna Gambit — Main', 'Nf6 f4 d5 fxe5 Nxe4 Nf3 Nc6 Qe2 Nxc3 dxc3 Bg4'],
    ['Vienna Gambit — Accepted', 'Nf6 f4 exf4 e5 Ng8 Nf3 d6 d4 dxe5 Nxe5 Nc6'],
    ['Frankenstein-Dracula', 'Nf6 Bc4 Nxe4 Qh5 Nd6 Bb3 Nc6 Nb5 g6 Qf3 f5 Qd5 Qe7'],
    ["Vienna Bishop's Game", 'Bc5 Bc4 Nf6 d3 c6 Nf3 d6 O-O O-O Bg5 h6'],
    ['Max Lange Vienna', 'Bc5 Bc4 Nc6 d3 Nf6 f4 d6 Nf3 O-O O-O exf4'],
    ['Paulsen Attack', 'Nf6 Bc4 Nc6 d3 Na5 Bb3 Nxb3 axb3 Bc5 Nf3 d6'],
    ['Vienna — ...Bb4', 'Bb4 Nf3 d6 d4 exd4 Nxd4 Nf6 Bd3 O-O O-O Re8'],
    ['Anderssen Variation', 'Bb4 Qg4 Nf6 Qxg7 Rg8 Qh6 Bxc3 dxc3 Nc6 Nf3 d6'],
    ['Vienna Fianchetto', 'Nf6 g3 d5 exd5 Nxd5 Bg2 Nxc3 bxc3 Bc5 Nf3 Nc6'],
    ['Vienna Symmetrical', 'Nc6 Bc4 Bc5 d3 Nf6 f4 d6 Nf3 O-O O-O a6'],
    ['Mieses Variation', 'Nf6 d4 exd4 Qxd4 Nc6 Qe3 Bb4 Bd2 O-O O-O-O Re8'],
    ['Steinitz Vienna', 'Nf6 f4 d5 d3 Nc6 fxe5 Nxe5 d4 Ng6 e5 Nd7'],
    ['Vienna Hybrid', 'Nf6 Bc4 Bc5 d3 c6 Nf3 d6 O-O O-O c3 Bb6'],
    ['Stanley Variation', 'Bc5 f4 d6 Nf3 Nf6 d3 Nc6 Be2 O-O O-O exf4'],
    ['Vienna Poisoned Pawn', 'Bc5 Qg4 Qf6 Nd5 Qxf2+ Kd1 Kf8 Nh3 Qd4 d3 d6'],
    ['Oxford Gambit', 'Nf6 f4 exf4 e5 Qe7 Qe2 Ng8 Nf3 Nc6 d4 d6'],
    ['Fyfe Gambit', 'Nc6 d4 exd4 Bc4 Bc5 Nf3 d6 O-O Nf6 e5 dxe5'],
    ['Anderssen Defense', 'd6 Bc4 Nf6 d3 Be7 f4 exf4 Bxf4 O-O Nf3 c6'],
    ['Mengarini Variation', 'Nf6 a3 d5 exd5 Nxd5 Nf3 Nc6 Bb5 Nxc3 bxc3 Bd6'],
    ['Vienna — ...d6 Quiet', 'd6 Nf3 Nf6 d4 exd4 Nxd4 Be7 Bc4 O-O O-O c6'],
    ['Falkbeer Variation', 'Nf6 f4 d5 exd5 e4 d3 exd3 Bxd3 Nxd5 Nf3 Bc5 Qe2+ Be7'],
  ]),
  OB('Fried Liver Attack', 'C57', 'w', 'Ng5! The knight sac on f7 that every club player fears.', 'Two Knights family: Fried Liver, Lolli, Polerio, Traxler counterattack and friends.', 'e4 e5 Nf3 Nc6 Bc4 Nf6 Ng5', [
    ['Fried Liver — Main Line', 'd5 exd5 Nxd5 Nxf7 Kxf7 Qf3+ Ke6 Nc3 Nb4 Qe4 c6 a3 Na6 d4 Qf6'],
    ['Lolli Attack', 'd5 exd5 Na5 Bb5+ c6 dxc6 bxc6 Qf3 Rb8 Bd3 h6 Qg3 e4'],
    ['Polerio Defense', 'd5 exd5 Na5 Bb5+ c6 dxc6 bxc6 Be2 h6 Nf3 e4 Ne5 Bd6 d4 exd3'],
    ['Fritz Variation', 'd5 exd5 Nd4 c3 b5 Bf1 Nxd5 cxd4 Qxg5 Bxb5+ Kd8 O-O exd4'],
    ['Ulvestad Variation', 'd5 exd5 b5 Bf1 h6 Nxf7 Kxf7 dxc6 Bc5 Qf3+ Kg8 Bc4+ Kh7'],
    ['Traxler Counterattack', 'Bc5 Bxf7+ Ke7 Bd5 Rf8 O-O d6 c3 Bg4 Qb3 Na5 Qa4 c6'],
    ['Traxler — Knight Sac', 'Bc5 Nxf7 Bxf2+ Kf1 Qe7 Nxh8 d5 exd5 Nd4 c3 Bg4'],
    ['Bogoljubov Variation', 'd5 exd5 Na5 Bb5+ Bd7 Bxd7+ Qxd7 O-O Bd6 c3 O-O d4 exd4'],
    ['Keidansky Variation', 'd5 exd5 Na5 Bb5+ c6 dxc6 bxc6 Ba4 h6 Nf3 e4 Ne5 Qd4'],
    ['Ponziani-Steinitz', 'd5 exd5 Nxd5 d4 exd4 O-O Be6 Re1 Qd7 Nxf7 Kxf7 Rxe6 Kxe6 Qe2+ Kd6'],
    ['Max Lange Attack', '!e4 e5 Nf3 Nc6 Bc4 Nf6 d4 exd4 O-O Bc5 e5 d5 exf6 dxc4 Re1+ Be6 Ng5 Qd5 Nc3 Qf5'],
    ['Nakhmanson Gambit', '!e4 e5 Nf3 Nc6 Bc4 Nf6 d4 exd4 O-O Nxe4 Nc3 dxc3 Bxf7+ Kxf7 Qd5+ Ke8 Re1 Be7'],
    ['Two Knights — d4', '!e4 e5 Nf3 Nc6 Bc4 Nf6 d4 exd4 e5 d5 Bb5 Ne4 Nxd4 Bd7 Nxc6 bxc6 Bd3 Bc5'],
    ['Steinitz Variation', 'd5 exd5 Nxd5 d4 Bb4+ c3 exd4 cxb4 Nxb4 Qa4+ Nc6 a3'],
    ['Blackburne Variation', 'd5 exd5 Nd4 c3 Nxd5 cxd4 Qxg5 dxe5 Qxg2 Rf1 Nb4'],
    ['Kloss Variation', 'd5 exd5 Na5 Bb5+ c6 dxc6 bxc6 Be2 h6 Nh3 Bc5 O-O O-O d3'],
    ['Chigorin Counterattack', 'd5 exd5 Na5 Bb5+ c6 dxc6 bxc6 Bd3 Nd5 Nf3 Bd6 O-O O-O'],
    ['Estrin Variation', 'd5 exd5 Na5 Bb5+ c6 dxc6 bxc6 Qf3 Be7 Bd3 O-O O-O Rb8'],
    ['Perreux Variation', 'd5 exd5 Nxd5 Nxf7 Kxf7 Qf3+ Ke8 Qxd5 Qe7 Nc3 c6 Qe4 g6'],
    ['Morphy Attack', 'd5 exd5 Na5 Bb5+ c6 dxc6 bxc6 Qf3 Be7 Bd3 O-O Nc3 Rb8'],
  ]),
  OB('Alien Gambit', 'B15', 'w', 'The real Alien Gambit vs the Caro-Kann: 1.e4 c6 2.d4 d5 3.Nc3 dxe4 4.Nxe4 Nf6 5.Ng5! threatening the Nxf7 sacrifice.', 'Play 5.Ng5. If 5...h6, sac 6.Nxf7! Kxf7 7.Bc4+ and hunt the king. If they refuse, pressure f7 and break with d5.', 'e4 c6 d4 d5 Nc3 dxe4 Nxe4', [
    ['Alien — Main Sac (5...h6 6.Nxf7!)', 'Nf6 Ng5 h6 Nxf7 Kxf7 Bc4+ e6 d5 exd5 Bxd5+ cxd5 Qxd5+ Ke8 Qc6+ Bd7 Qxb7 Nc6 Qxa8 Qxa8'],
    ['Alien — ...Be6 Block', 'Nf6 Ng5 h6 Nxf7 Kxf7 Bc4+ Be6 d5 Bxd5 Bxd5+ cxd5 Qxd5+ Ke8 Qc6+ Nbd7 Qxb7 Rb8 Qxa7'],
    ['Alien — They Refuse (5...e6)', 'Nf6 Ng5 e6 Bc4 Bd6 d5 exd5 Bxd5 cxd5 Qxd5 Nbd7 Bf4'],
    ['Alien — 5...Bf5', 'Nf6 Ng5 Bf5 Bd3 Bxd3 Qxd3 e6 N1f3 Bd6 O-O O-O c4 c5'],
    ['Alien — 5...Nd5', 'Nf6 Ng5 Nd5 Bc4 Nb6 Bb3 Bf5 N1f3 e6 O-O Bd6 c4 N6d7'],
    ['Alien — 5...Qd5?!', 'Nf6 Ng5 Qd5 Bd3 Qxg2 Bf4 Qxh1 Qf3 Qxf3 N1xf3'],
    ['Alien — 5...h6, No Sac', 'Nf6 Ng5 h6 N5f3 Bf5 Bd3 Bxd3 Qxd3 e6 c4 Bd6 Be3 O-O Rc1'],
    ['Alien — 5...g6', 'Nf6 Ng5 g6 Bc4 e6 d5 exd5 Bxd5 cxd5 Qxd5 Qe7+ Be3'],
    ['Alien — Classical 4...Bf5', 'Bf5 Ng3 Bg6 h4 h6 Nf3 Nd7 h5 Bh7 Bd3 Bxd3 Qxd3 e6'],
    ['Alien — 4...Nd7 Karpov', 'Nd7 Nf3 Ngf6 Nxf6+ Nxf6 Bd3 Bg4 h3 Bxf3 Qxf3 e6 O-O Be7'],
  ]),
  OB('Caro-Kann Defense', 'B10', 'b', 'Rock-solid reply to 1.e4 — challenge the center with d5.', 'Keep the light-squared bishop free; strike with c5 at the right moment.', 'e4 c6 d4 d5', [
    ['Classical — Main Line', 'Nc3 dxe4 Nxe4 Bf5 Ng3 Bg6 h4 h6 Nf3 Nd7 h5 Bh7 Bd3 Bxd3 Qxd3 e6'],
    ['Classical — Tartakower', 'Nc3 dxe4 Nxe4 Bf5 Ng3 Bg6 h4 h6 Nh3 e6 Nf4 Bh7 Bc4 Nd7'],
    ['Karpov Variation', 'Nc3 dxe4 Nxe4 Nd7 Nf3 Ngf6 Nxf6+ Nxf6 Bd3 Bg4 h3 Bxf3 Qxf3 e6'],
    ['Karpov — Smyslov', 'Nc3 dxe4 Nxe4 Nd7 Bc4 Ngf6 Ng5 e6 Qe2 Nb6 Bb3 h6 Nf3 c5'],
    ['Advance — Short', 'e5 Bf5 Nf3 e6 Be2 c5 Be3 Qb6 Nc3 Nc6'],
    ['Advance — Botvinnik-Carls', 'e5 Bf5 c3 e6 Bg5 Qb6 Qd2 Nd7 Nf3 Ne7 Be2 h6'],
    ['Advance — Tal', 'e5 Bf5 h4 h6 g4 Bd7 h5 c5 c3 Nc6 Be3 Qb6'],
    ['Advance — Van der Wiel', 'e5 Bf5 Nc3 e6 g4 Bg6 Nge2 c5 h4 h5 Nf4 Bh7'],
    ['Exchange Variation', 'exd5 cxd5 Bd3 Nc6 c3 Nf6 Bf4 Bg4 Qb3 Qd7 Nd2 e6'],
    ['Panov-Botvinnik Attack', 'exd5 cxd5 c4 Nf6 Nc3 e6 Nf3 Bb4 cxd5 Nxd5 Bd2 Nc6'],
    ['Panov — ...g6', 'exd5 cxd5 c4 Nf6 Nc3 g6 cxd5 Nxd5 Qb3 Nxc3 bxc3 Bg7'],
    ['Fantasy Variation', 'f3 dxe4 fxe4 e5 Nf3 exd4 Bc4 Bb4+ c3 dxc3 O-O cxb2'],
    ['Two Knights Attack', '!e4 c6 Nf3 d5 Nc3 Bg4 h3 Bxf3 Qxf3 Nf6 d3 e6 g3 Bb4'],
    ['Accelerated Panov', '!e4 c6 c4 d5 exd5 cxd5 cxd5 Nf6 Nc3 Nxd5 Nf3 Nc6 Bc4 Nb6'],
    ['Bronstein-Larsen', 'Nc3 dxe4 Nxe4 Nf6 Nxf6+ gxf6 Nf3 Bf5 c3 Qc7 g3 Nd7'],
    ['Gurgenidze System', '!e4 c6 d4 d5 Nc3 g6 Nf3 Bg7 h3 dxe4 Nxe4 Nd7 Bc4 Ngf6'],
    ['Finnish Variation', '!e4 c6 Nf3 d5 exd5 cxd5 d4 Nf6 Bd3 Nc6 c3 Bg4 Qb3 Qc7'],
    ['Hillbilly Attack', '!e4 c6 Bc4 d5 exd5 cxd5 Bb5+ Bd7 Bxd7+ Nxd7 d4 Ngf6 Nf3 e6'],
    ['Goldman Variation', '!e4 c6 d4 d5 Nd2 dxe4 Nxe4 Nd7 Nf3 Ngf6 Bd3 Nxe4 Bxe4 Nf6'],
    ['Fort Knox Style', 'Nc3 dxe4 Nxe4 Bd7 Nf3 Bc6 Bd3 Nd7 O-O Ngf6 Nxf6+ Nxf6'],
  ]),
  OB("King's Indian Defense", 'E60', 'b', 'Let White build a center — then blow it up with e5/c5 and mate on the kingside.', 'Fianchetto, castle, ...e5, ...f5 pawn storm against the white king.', 'd4 Nf6 c4 g6 Nc3 Bg7 e4 d6', [
    ['Classical — Main Line', 'Nf3 O-O Be2 e5 O-O Nc6 d5 Ne7 Ne1 Nd7 Be3 f5'],
    ['Mar del Plata', 'Nf3 O-O Be2 e5 O-O Nc6 d5 Ne7 Nd2 a5 Rb1 Nd7'],
    ['Bayonet Attack', 'Nf3 O-O Be2 e5 O-O Nc6 d5 Ne7 b4 Nh5 Re1 Nf4 Bf1 f5'],
    ['Fianchetto System', 'g3 O-O Bg2 c6 Nf3 d5 cxd5 cxd5 O-O Nc6 Ne5 e6'],
    ['Sämisch Variation', 'f3 O-O Be3 e5 d5 Nh5 Qd2 f5 O-O-O Nd7 Kb1 a6'],
    ['Sämisch — Panno', 'f3 O-O Be3 Nc6 Qd2 a6 Nge2 Rb8 Nc1 e5 d5 Nd4'],
    ['Four Pawns Attack', 'f4 O-O Nf3 c5 d5 e6 Be2 exd5 cxd5 Re8 e5 dxe5'],
    ['Averbakh Variation', 'Be2 O-O Bg5 c5 d5 e6 Qd2 exd5 cxd5 h6 Be3 Re8'],
    ['Makogonov System', 'h3 O-O Nf3 e5 d5 Nh5 g3 f5 exf5 gxf5 Bg2 Nf6'],
    ['Petrosian System', 'Nf3 O-O Be2 e5 d5 Nbd7 Bg5 h6 Bh4 g5 Bg3 Nh5'],
    ['Gligoric System', 'Nf3 O-O Be2 e5 O-O Nc6 Be3 Ng4 Bg5 f6 Bh4 Nh6'],
    ['Exchange Variation', 'Nf3 O-O Be2 e5 dxe5 dxe5 Qxd8 Rxd8 Bg5 Re8 Nd5 Nxd5'],
    ['Benoni Transposition', '!d4 Nf6 c4 g6 Nc3 Bg7 e4 d6 Nf3 O-O Be2 c5 d5 e6 O-O exd5 cxd5 Re8'],
    ['Panno Variation', 'g3 O-O Bg2 Nc6 Nf3 a6 O-O Rb8 d5 Na5 Nd2 c5'],
    ['Yugoslav System', 'g3 O-O Bg2 c5 d5 e6 Nc3 exd5 cxd5 d6 Nf3 Re8 O-O Bg4'],
    ['Aronin-Taimanov', 'Nf3 O-O Be2 e5 O-O Nbd7 Re1 c6 Bf1 a5 Rb1 exd4'],
    ['Classical — ...Na6', 'Nf3 O-O Be2 e5 O-O Na6 Re1 c6 Bf1 Re8 d5 Nc5'],
    ['Kavalek Variation', 'Nf3 O-O Be2 e5 O-O Nc6 d5 Ne7 Bg5 Nh5 Bh4 Nf4 Bg3 f5'],
    ['Zinnowitz Variation', 'Nf3 O-O Be2 e5 d5 Nbd7 O-O Nc5 Qc2 a5 b3 Bd7'],
    ['Simagin Variation', 'Nf3 O-O Be2 e5 O-O Nc6 d5 Ne7 Ne1 Nd7 f3 f5 Be3 Nf6'],
  ]),
  OB('Pirc Defense', 'B07', 'b', 'Hypermodern: fianchetto and counterpunch the big white center.', '...d6, ...Nf6, ...g6, ...Bg7 then strike with c5/e5.', 'e4 d6 d4 Nf6 Nc3 g6', [
    ['Austrian Attack', 'f4 Bg7 Nf3 O-O Bd3 Na6 O-O c5 d5 Rb8 Kh1 b5'],
    ['Austrian — e5 Break', 'f4 Bg7 Nf3 O-O e5 dxe5 fxe5 Nd5 Bc4 Nb6 Bb3 Nc6'],
    ['Classical System', 'Nf3 Bg7 Bc4 O-O O-O Nc6 Re1 e5 dxe5 dxe5 Qxd8 Rxd8'],
    ['Classical — Quiet', 'Nf3 Bg7 Be2 O-O O-O c6 a4 a5 h3 Na6 Be3 e5'],
    ['Byrne Variation', 'Bg5 Bg7 Qd2 c6 f4 b5 Bd3 Nbd7 Nf3 Bb7 O-O a6'],
    ['150 Attack', 'Be3 Bg7 Qd2 c6 f3 b5 Nge2 Nbd7 Bh6 Bxh6 Qxh6 Bb7'],
    ['Argentine Variation', 'Be3 Bg7 f3 c6 Qd2 b5 g4 h6 h4 b4 Nce2 d5'],
    ['Czech Defense', '!e4 d6 d4 Nf6 Nc3 c6 f4 Qa5 Bd3 e5 dxe5 dxe5 fxe5 Nfd7 Nf3 Bb4'],
    ['Gurgenidze Pirc', '!e4 d6 d4 Nf6 Nc3 c6 f3 b5 Be3 Nbd7 Qd2 a6 Nge2 e5'],
    ['Modern Transposition', '!e4 g6 d4 Bg7 Nc3 d6 f4 Nf6 Nf3 O-O Bd3 Na6 O-O c5'],
    ["Tiger's Modern", '!e4 g6 d4 Bg7 Nc3 d6 Bc4 Nf6 Qe2 Nc6 f4 e5 dxe5 dxe5'],
    ['Kholmov System', 'Nf3 Bg7 Bc4 O-O Qe2 c6 O-O b5 Bb3 a5 a4 b4'],
    ['Sveshnikov Pirc', 'Bc4 Bg7 Qe2 Nc6 f4 e6 Nf3 O-O O-O d5 exd5 exd5'],
    ['Bayonet Pirc', 'Be3 Bg7 Qd2 O-O O-O-O c6 f3 b5 g4 Qa5 Kb1 b4'],
    ['Chinese Variation', 'f4 Bg7 Nf3 O-O Bd3 Nc6 O-O Bg4 Be3 e5 dxe5 dxe5'],
    ['Austrian — Weiss', 'f4 Bg7 Nf3 O-O Bd3 c5 dxc5 dxc5 e5 Nd5 Bc4 Be6'],
    ['Pirc — ...e5', '!e4 d6 d4 Nf6 Nc3 e5 dxe5 dxe5 Qxd8+ Kxd8 Nf3 Nfd7 Bc4 c6'],
    ['Pribyl System', '!e4 d6 d4 Nf6 Nc3 c6 Nf3 Bg4 Be2 e6 O-O Be7 h3 Bxf3 Bxf3 d5'],
    ['Wade Variation', '!e4 d6 d4 Nf6 Nc3 Bg4 f3 Bd7 Be3 e5 Nge2 exd4 Nxd4 Be7'],
    ['Pirc Fianchetto (White)', 'g3 Bg7 Bg2 O-O Nge2 c6 O-O b5 a3 a5 h3 Bb7'],
  ]),
  OB('Ruy Lopez', 'C60', 'w', 'The Spanish Torture — pressure e5 and grind for 40 moves.', 'Bb5, castle, Re1, c3, d4. Slow squeeze or Marshall fireworks.', 'e4 e5 Nf3 Nc6 Bb5', [
    ['Morphy Defense — Main', 'a6 Ba4 Nf6 O-O Be7 Re1 b5 Bb3 d6 c3 O-O h3 Nb8'],
    ['Closed — Chigorin', 'a6 Ba4 Nf6 O-O Be7 Re1 b5 Bb3 d6 c3 O-O h3 Na5 Bc2 c5'],
    ['Closed — Breyer', 'a6 Ba4 Nf6 O-O Be7 Re1 b5 Bb3 d6 c3 O-O h3 Nb8 d4 Nbd7'],
    ['Closed — Zaitsev', 'a6 Ba4 Nf6 O-O Be7 Re1 b5 Bb3 d6 c3 O-O h3 Bb7 d4 Re8'],
    ['Marshall Attack', 'a6 Ba4 Nf6 O-O Be7 Re1 b5 Bb3 O-O c3 d5 exd5 Nxd5 Nxe5 Nxe5'],
    ['Open Ruy Lopez', 'a6 Ba4 Nf6 O-O Nxe4 d4 b5 Bb3 d5 dxe5 Be6 c3 Bc5'],
    ['Berlin Defense — Endgame', 'Nf6 O-O Nxe4 d4 Nd6 Bxc6 dxc6 dxe5 Nf5 Qxd8+ Kxd8 Nc3 Ke8'],
    ['Berlin — Rio Variation', 'Nf6 d4 exd4 O-O Be7 e5 Ne4 Re1 Nc5 Bxc6 dxc6 Nxd4 O-O'],
    ['Schliemann Defense', 'f5 Nc3 fxe4 Nxe4 d5 Nxe5 dxe4 Nxc6 Qg5 Qe2 Nf6'],
    ['Classical — Cordel', 'Bc5 c3 Nf6 d4 exd4 cxd4 Bb4+ Bd2 Bxd2+ Nbxd2 d5'],
    ['Steinitz Defense', 'd6 d4 Bd7 Nc3 Nf6 O-O Be7 Re1 exd4 Nxd4 O-O Bxc6 Bxc6'],
    ['Modern Steinitz', 'a6 Ba4 d6 c3 Bd7 d4 Nge7 O-O Ng6 Be3 Be7'],
    ['Exchange Variation', 'a6 Bxc6 dxc6 O-O f6 d4 exd4 Nxd4 c5 Ne2 Qxd1 Rxd1 Bd7'],
    ['Exchange — Gligoric', 'a6 Bxc6 dxc6 d4 exd4 Qxd4 Qxd4 Nxd4 Bd7 Nc3 O-O-O'],
    ['Arkhangelsk Defense', 'a6 Ba4 Nf6 O-O b5 Bb3 Bc5 c3 d6 d4 Bb6 a4 Bg4'],
    ['Møller Defense', 'a6 Ba4 Nf6 O-O b5 Bb3 Bc5 c3 d6 d4 exd4 cxd4 Bb6 Nc3 O-O'],
    ['Cozio Defense', 'Nge7 O-O g6 c3 Bg7 d4 exd4 cxd4 d5 exd5 Nxd5 Re1+ Be6'],
    ["Bird's Defense", 'Nd4 Nxd4 exd4 O-O c6 Bc4 Nf6 d3 d5 exd5 cxd5 Bb3 Be7'],
    ['Norwegian Defense', 'a6 Ba4 b5 Bb3 Na5 O-O d6 d4 exd4 Nxd4 Bb7 Bd2 Nxb3'],
    ["Noah's Ark Trap", 'a6 Ba4 d6 d4 b5 Bb3 Nxd4 Nxd4 exd4 Qxd4 c5 Qd5 Be6 Qc6+ Bd7'],
  ]),
  OB('French Defense', 'C00', 'b', 'Counterattack the center with d5 and c5 pawn breaks.', 'Hit White\'s pawn chain at its base with c5 and f6; free the light bishop later.', 'e4 e6 d4 d5', [
    ['Winawer Variation', 'Nc3 Bb4 e5 c5 a3 Bxc3+ bxc3 Ne7 Nf3 Nbc6 Be2 Bd7'],
    ['Winawer — Poisoned Pawn', 'Nc3 Bb4 e5 c5 a3 Bxc3+ bxc3 Ne7 Qg4 Qc7 Qxg7 Rg8 Qxh7 cxd4'],
    ['Classical Variation', 'Nc3 Nf6 Bg5 Be7 e5 Nfd7 Bxe7 Qxe7 f4 O-O Nf3 c5'],
    ['Classical — Burn', 'Nc3 Nf6 Bg5 dxe4 Nxe4 Be7 Bxf6 Bxf6 Nf3 O-O Bd3 Nd7'],
    ['Steinitz Variation', 'Nc3 Nf6 e5 Nfd7 f4 c5 Nf3 Nc6 Be3 Qb6 Na4 Qa5+ c3 cxd4'],
    ['MacCutcheon Defense', 'Nc3 Nf6 Bg5 Bb4 e5 h6 Bd2 Bxc3 bxc3 Ne4 Qg4 Kf8 Bd3 Nxd2'],
    ['Rubinstein Variation', 'Nc3 dxe4 Nxe4 Nd7 Nf3 Ngf6 Nxf6+ Nxf6 Bd3 c5 dxc5 Bxc5'],
    ['Tarrasch Variation', 'Nd2 Nf6 e5 Nfd7 Bd3 c5 c3 Nc6 Ne2 cxd4 cxd4 f6'],
    ['Tarrasch — Guimard', 'Nd2 Nc6 Ngf3 Nf6 e5 Nd7 Nb3 Be7 Bb5 a6 Bxc6 bxc6'],
    ['Advance Variation', 'e5 c5 c3 Nc6 Nf3 Qb6 a3 Nh6 b4 cxd4 cxd4 Nf5'],
    ['Advance — Milner-Barry', 'e5 c5 c3 Nc6 Nf3 Qb6 Bd3 cxd4 cxd4 Bd7 O-O Nxd4'],
    ['Exchange Variation', 'exd5 exd5 Nf3 Nf6 Bd3 Bd6 O-O O-O Bg5 Bg4 c3 Nbd7'],
    ['Exchange — Monte Carlo', 'exd5 exd5 c4 Nf6 Nc3 Bb4 cxd5 Nxd5 Bd2 O-O Bd3 Nc6'],
    ["King's Indian Attack", 'Nd2 c5 Ngf3 Nc6 exd5 exd5 Bb5 Bd6 O-O Ne7 dxc5 Bxc5'],
    ['KIA — Main Line', '!e4 e6 d3 d5 Nd2 Nf6 Ngf3 c5 g3 Nc6 Bg2 Be7 O-O O-O Re1 b5'],
    ['Fort Knox Variation', 'Nc3 dxe4 Nxe4 Bd7 Nf3 Bc6 Bd3 Nd7 O-O Ngf6 Nxf6+ Nxf6'],
    ['Alekhine-Chatard Attack', 'Nc3 Nf6 Bg5 Be7 e5 Nfd7 h4 Bxg5 hxg5 Qxg5 Nf3 Qe7'],
    ['Wing Gambit', '!e4 e6 d4 d5 e5 c5 b4 cxb4 a3 Nc6 axb4 Bxb4+ c3 Be7'],
    ['Perseus Variation', 'Nc3 Nf6 e5 Nfd7 Nce2 c5 c3 Nc6 f4 Qb6 Nf3 cxd4'],
    ['Hecht-Reefschläger', 'Nc3 Bb4 Bd3 dxe4 Bxe4 Nf6 Bf3 c5 Ne2 Nc6 O-O O-O'],
  ]),
];
const lineUciCache = new Map<string, string[]>();
function bookLineUcis(opening: OpeningBook, line: BookLine): string[] {
  const key = opening.name + '|' + line.name;
  let hit = lineUciCache.get(key);
  if (!hit) { hit = parsePGN(line.san); lineUciCache.set(key, hit); }
  return hit;
}
function bookLineSans(line: BookLine): string[] {
  return line.san.split(/\s+/).filter(Boolean).map(s => s.replace(/[+#]$/, ''));
}
/* All book continuations from a UCI path, grouped by next move. */
function bookContinuations(path: string[]): { uci: string; san: string; lines: { opening: OpeningBook; line: BookLine }[] }[] {
  const groups = new Map<string, { uci: string; san: string; lines: { opening: OpeningBook; line: BookLine }[] }>();
  for (const opening of OPENING_BOOK) {
    for (const line of opening.lines) {
      const ucis = bookLineUcis(opening, line);
      if (ucis.length <= path.length) continue;
      if (!path.every((u, i) => ucis[i] === u)) continue;
      const next = ucis[path.length];
      const san = bookLineSans(line)[path.length] || next;
      const g = groups.get(next) || { uci: next, san, lines: [] };
      g.lines.push({ opening, line });
      groups.set(next, g);
    }
  }
  return [...groups.values()].sort((a, b) => b.lines.length - a.lines.length);
}
function isBookMove(sansBefore: string[], san: string): boolean {
  const clean = [...sansBefore.map(s => s.replace(/[+#]$/, '')), san.replace(/[+#]$/, '')];
  return OPENING_BOOK.some(o => o.lines.some(l => {
    const toks = bookLineSans(l);
    return clean.length <= toks.length && clean.every((t, i) => toks[i] === t);
  }));
}
const OPENING_NAMES: { prefix: string[]; name: string }[] = [
  { prefix: ['e4','e5','Nf3','Nc6','Bb5'], name: 'Ruy Lopez' },
  { prefix: ['e4','e5','Nf3','Nc6','Bc4'], name: 'Italian Game' },
  { prefix: ['e4','e5','Nf3','d6'], name: 'Philidor Defense' },
  { prefix: ['e4','e5','Nf3','Nf6'], name: 'Petrov\'s Defense' },
  { prefix: ['e4','c5'], name: 'Sicilian Defense' },
  { prefix: ['e4','e6'], name: 'French Defense' },
  { prefix: ['e4','c6','d4','d5','Nc3','dxe4','Nxe4','Nf6','Ng5'], name: 'Alien Gambit' },
  { prefix: ['e4','c6'], name: 'Caro-Kann Defense' },
  { prefix: ['e4','d5'], name: 'Scandinavian Defense' },
  { prefix: ['e4','d6'], name: 'Pirc Defense' },
  { prefix: ['e4','g6'], name: 'Modern Defense' },
  { prefix: ['d4','d5','c4'], name: 'Queen\'s Gambit' },
  { prefix: ['d4','Nf6','c4','e6'], name: 'Indian Defense' },
  { prefix: ['d4','d5','Bf4'], name: 'London System' },
  { prefix: ['d4','f5'], name: 'Dutch Defense' },
  { prefix: ['c4'], name: 'English Opening' },
  { prefix: ['Nf3'], name: 'Réti Opening' },
  { prefix: ['e4','e5'], name: 'King\'s Pawn Opening' },
  { prefix: ['d4','d5'], name: 'Queen\'s Pawn Game' },
];
function openingName(sans: string[]): string {
  const clean = sans.map(s => s.replace(/[+#]/g, ''));
  let best = 'Unknown Opening'; let bestLen = 0;
  for (const o of OPENING_BOOK) {
    for (const line of o.lines) {
      const toks = bookLineSans(line);
      let n = 0;
      while (n < clean.length && n < toks.length && clean[n] === toks[n]) n++;
      if (n >= 4 && n > bestLen) { best = `${o.name}: ${line.name}`; bestLen = n; }
    }
  }
  if (bestLen >= 4) return best;
  for (const o of OPENING_NAMES) {
    if (o.prefix.length > bestLen && o.prefix.every((p, i) => clean[i] === p)) { best = o.name; bestLen = o.prefix.length; }
  }
  return best;
}
function explainBookMove(san: string, before: CState, opening: OpeningBook): string {
  const clean = san.replace(/[+#]$/, '');
  if (clean === 'O-O') return 'Castle kingside — king safe, rook connected.';
  if (clean === 'O-O-O') return 'Castle queenside — king safe and the rook joins the center file.';
  if (san.includes('#')) return 'Checkmate — the line ends in mate!';
  if (san.includes('+')) return `${san} gives check and seizes the tempo.`;
  if (clean.includes('x')) return `${san} captures — material and open lines change hands. ${opening.ideas}`;
  if (/^[a-h]/.test(clean)) {
    const dest = clean.slice(-2);
    if (['d4','e4','d5','e5','c4','c5','f4','f5'].includes(dest)) return `${san} stakes a claim in the center. ${opening.ideas}`;
    return `${san} — a pawn move preparing the next break. ${opening.ideas}`;
  }
  const piece = clean[0];
  if (piece === 'N' || piece === 'B') return `${san} develops a piece toward the center. ${opening.ideas}`;
  if (piece === 'Q') return `${san} brings the queen into the game — watch the tactics it creates.`;
  if (piece === 'R') return `${san} puts the rook on a useful file.`;
  if (piece === 'K') return `${san} — the king steps to safety.`;
  return `${san}. ${opening.ideas}`;
}
const BOARD_THEMES: Record<string, { light: string; dark: string; name: string }> = {
  green: { light: '#eaeed2', dark: '#739552', name: 'Green' },
  brown: { light: '#f0d9b5', dark: '#b58863', name: 'Brown' },
  blue: { light: '#dee3e6', dark: '#8ca2ad', name: 'Blue' },
  slate: { light: '#c3c6d1', dark: '#6f7385', name: 'Slate' },
};
const AVATARS = ['♟️','♞','♜','♝','♛','♚','🦊','🐺','🦁','🐯','🦉','🐸','🐶','🐱','🐼','🐨','🦄','🐲','🦅','🦈','🐙','🦋','🌙','⭐','🔥','⚡','🚀','👑','🎩','🤖','👽','🎯','💎','🌊','🏔️','🎸','⚽','🏀','🎮','🧠','💪','😎','🥷','🧙','🦸','🐴','🦓','🐢'];
const BANNERS = ['#81b64c', '#4e7327', '#b58863', '#8a5a33', '#5b9bd5', '#2b5ea7', '#9b59b6', '#6c3483', '#e05252', '#922b21', '#f0c040', '#b7950b', '#2a9d8f', '#117a65', '#e67e22', '#45423e'];
const COACHES = [
  { id: 'aggressive', name: 'The Aggressor', emoji: '🔥', desc: 'Kasparov-inspired attacking style' },
  { id: 'alien', name: 'Witty Alien', emoji: '👽', desc: 'Original funny alien coach' },
  { id: 'beginner', name: 'Coach Sunny', emoji: '🌻', desc: 'Beginner-friendly and patient' },
  { id: 'relja', name: 'Coach Relja', emoji: '♟️', desc: 'The house coach, straight talk' },
];

/* ============================== RECORDS API ============================== */
type Rec = { id: string; value: any; created_at?: string };
const supabase = createClient(
  (import.meta as any).env?.VITE_SUPABASE_URL || 'https://itwtkjotrcyerqdtudrb.supabase.co',
  (import.meta as any).env?.VITE_SUPABASE_ANON_KEY || 'sb_publishable_3PzegZFqfe8h6Juz8Q3UJQ_dcI3Gd3L'
);
const listRecs = async (collection: string): Promise<Rec[]> => {
  const { data, error } = await supabase.from('app_records').select('*').eq('collection', collection).order('created_at');
  if (error) throw error;
  return (data || []).map((r: any) => ({ id: r.id, value: r.value, created_at: r.created_at }));
};
const getRec = async (collection: string, id: string): Promise<Rec | null> => {
  const { data, error } = await supabase.from('app_records').select('*').eq('collection', collection).eq('id', id).maybeSingle();
  if (error) throw error;
  return data ? { id: data.id, value: data.value, created_at: data.created_at } : null;
};
const createRec = async (collection: string, value: any): Promise<Rec> => {
  const { data, error } = await supabase.from('app_records').insert({ collection, value }).select().single();
  if (error) throw error;
  return { id: data.id, value: data.value };
};
const replaceRec = async (collection: string, id: string, value: any): Promise<Rec> => {
  const { data, error } = await supabase.from('app_records').update({ value }).eq('id', id).eq('collection', collection).select().single();
  if (error) throw error;
  return { id: data.id, value: data.value };
};
const deleteRec = async (collection: string, id: string): Promise<boolean> => {
  const { error } = await supabase.from('app_records').delete().eq('id', id).eq('collection', collection);
  if (error) throw error;
  return true;
};

/* ============================== TYPES ============================== */
interface Settings { sound: boolean; premoves: boolean; confirmMove: boolean; animSpeed: string; boardTheme: string; pieceSet: string; coordinates: boolean; autoQueen: boolean }
const DEFAULT_SETTINGS: Settings = { sound: true, premoves: true, confirmMove: false, animSpeed: 'normal', boardTheme: 'green', pieceSet: 'neo', coordinates: true, autoQueen: true };
const ANIM_MS: Record<string, number> = { instant: 0, fast: 100, normal: 180, slow: 300 };
interface Session {
  id: string; mode: 'bot' | 'online'; bot?: Bot; opponentName: string; opponentRating: number; opponentId?: string;
  userColor: Color; tc: string; moves: string[]; clocks: { w: number; b: number };
  result: string | null; reason: string; challengeId?: string; startedAt: number; casual?: boolean;
}
type View = 'play' | 'bots' | 'puzzles' | 'learn' | 'friends' | 'leaderboard' | 'profile' | 'settings' | 'game' | 'review' | 'analysis';
type Classif = 'Brilliant' | 'Great' | 'Best' | 'Excellent' | 'Good' | 'Book' | 'Inaccuracy' | 'Mistake' | 'Blunder' | 'Miss';
const CLASS_META: Record<Classif, { icon: string; color: string; badge: string; badgeText: string }> = {
  Brilliant: { icon: '!!', color: '#1baca6', badge: '#1baca6', badgeText: '#fff' },
  Great: { icon: '!', color: '#749bbf', badge: '#749bbf', badgeText: '#fff' },
  Best: { icon: '★', color: '#81b64c', badge: '#81b64c', badgeText: '#fff' },
  Excellent: { icon: '👍', color: '#95bb4a', badge: '#95bb4a', badgeText: '#fff' },
  Good: { icon: '✓', color: '#a3c585', badge: '#a3c585', badgeText: '#fff' },
  Book: { icon: '📖', color: '#b58863', badge: '#a88764', badgeText: '#fff' },
  Inaccuracy: { icon: '?!', color: '#f7c631', badge: '#f7c631', badgeText: '#4a3800' },
  Mistake: { icon: '?', color: '#ffa459', badge: '#ffa459', badgeText: '#5a2d00' },
  Blunder: { icon: '??', color: '#fa412d', badge: '#fa412d', badgeText: '#fff' },
  Miss: { icon: '✕', color: '#ff7769', badge: '#e05252', badgeText: '#fff' },
};
interface MoveReview { cls: Classif; loss: number; bestSan: string; bestUci: string; evalAfter: number; bestLine: string[]; depth: number; nodes: number; winLoss?: number; engine?: string }
interface ReviewData {
  moves: string[]; sans: string[]; states: CState[]; evals: number[]; reviews: MoveReview[];
  accW: number; accB: number; whiteName: string; blackName: string; result: string; opening: string;
  whiteRating?: number; blackRating?: number; engineDepth: number; engineNodes: number; engineName?: string;
}
function classify(loss: number, opts: { book: boolean; sacrifice: boolean; onlyMove: boolean; missedWin: boolean; sound: boolean; isBest?: boolean }): Classif {
  if (opts.book && loss <= 60) return 'Book';
  if (loss <= 25 && opts.sacrifice && opts.sound && (opts.onlyMove || opts.isBest)) return 'Brilliant';
  if (loss <= 25 && opts.onlyMove) return 'Great';
  if (opts.missedWin && loss > 150) return 'Miss';
  if (opts.isBest) return 'Best';
  if (loss <= 15) return 'Best';
  if (loss <= 45) return 'Excellent';
  if (loss <= 90) return 'Good';
  if (loss <= 180) return 'Inaccuracy';
  if (loss <= 350) return 'Mistake';
  return 'Blunder';
}
const winPct = (cp: number) => 50 + 50 * (2 / (1 + Math.exp(-0.00368208 * Math.max(-1500, Math.min(1500, cp)))) - 1);

/* ============================== STOCKFISH LIVE ==============================
   Real Stockfish running in the player's browser as a Web Worker (no server
   cost). Loaded from CDN via a Blob worker (cross-origin workers are blocked,
   importScripts inside a Blob worker is not). UCI protocol: we send
   "position fen ..." + "go depth N movetime M" with MultiPV 2 and parse the
   "info ... score cp/mate ... pv ..." lines. If the CDN/worker fails, review
   falls back to the built-in RelChess engine. */
interface SFLine { multipv: number; depth: number; score: number; mate: number | null; pv: string[] }
interface SFResult { bestUci: string; lines: SFLine[]; depth: number; nodes: number }
let sfWorker: Worker | null = null;
let sfInit: Promise<Worker | null> | null = null;
let sfChain: Promise<any> = Promise.resolve();
const sfCache = new Map<string, SFResult>();
function initStockfish(): Promise<Worker | null> {
  if (sfInit) return sfInit;
  sfInit = new Promise(resolve => {
    try {
      const code = "importScripts('https://cdn.jsdelivr.net/npm/stockfish.js@10.0.2/stockfish.js');";
      const w = new Worker(URL.createObjectURL(new Blob([code], { type: 'text/javascript' })));
      let done = false;
      const fail = () => { if (!done) { done = true; clearTimeout(to); try { w.terminate(); } catch { /* ignore */ } sfInit = null; resolve(null); } };
      const to = setTimeout(fail, 12000);
      w.onmessage = (e: MessageEvent) => {
        if (String(e.data || '').includes('uciok') && !done) {
          done = true; clearTimeout(to); sfWorker = w;
          w.postMessage('setoption name MultiPV value 2');
          w.postMessage('setoption name Hash value 64');
          resolve(w);
        }
      };
      w.onerror = fail;
      w.postMessage('uci');
    } catch { sfInit = null; resolve(null); }
  });
  return sfInit;
}
function stockfishEval(fen: string, depth: number, movetime: number): Promise<SFResult | null> {
  const key = fen + '|' + depth;
  const hit = sfCache.get(key);
  if (hit) return Promise.resolve(hit);
  const task = async (): Promise<SFResult | null> => {
    const w = await initStockfish();
    if (!w) return null;
    return await new Promise<SFResult | null>(resolve => {
      const lines = new Map<number, SFLine>();
      let nodes = 0; let finished = false;
      const finish = (bestUci: string) => {
        if (finished) return; finished = true; clearTimeout(soft); clearTimeout(hard);
        const arr = [...lines.values()].sort((a, b) => a.multipv - b.multipv);
        if (!bestUci && arr[0]?.pv[0]) bestUci = arr[0].pv[0];
        if (!arr.length || !bestUci) { resolve(null); return; }
        const res: SFResult = { bestUci, lines: arr, depth: Math.max(...arr.map(l => l.depth)), nodes };
        if (sfCache.size > 800) sfCache.clear();
        sfCache.set(key, res); resolve(res);
      };
      const soft = setTimeout(() => { try { w.postMessage('stop'); } catch { /* ignore */ } }, movetime + 4000);
      const hard = setTimeout(() => { try { w.terminate(); } catch { /* ignore */ } sfWorker = null; sfInit = null; finish(''); }, movetime + 8000);
      w.onmessage = (e: MessageEvent) => {
        const line = String(e.data || '');
        if (line.startsWith('info ')) {
          const nm = line.match(/\bnodes (\d+)/); if (nm) nodes = +nm[1];
          const dm = line.match(/\bdepth (\d+)/); const pvIdx = line.indexOf(' pv ');
          if (!dm || pvIdx < 0) return;
          let score = 0; let mate: number | null = null;
          const mt = line.match(/\bscore mate (-?\d+)/); const cp = line.match(/\bscore cp (-?\d+)/);
          if (mt) { mate = +mt[1]; score = mate > 0 ? 10000 - mate * 10 : -10000 - mate * 10; }
          else if (cp) score = +cp[1]; else return;
          const mm = line.match(/\bmultipv (\d+)/); const multipv = mm ? +mm[1] : 1;
          const prev = lines.get(multipv); const d = +dm[1];
          if (!prev || d >= prev.depth) lines.set(multipv, { multipv, depth: d, score, mate, pv: line.slice(pvIdx + 4).trim().split(/\s+/) });
        } else if (line.startsWith('bestmove')) finish(line.split(/\s+/)[1] || '');
      };
      w.onerror = () => finish('');
      w.postMessage('position fen ' + fen);
      w.postMessage(`go depth ${depth} movetime ${movetime}`);
    });
  };
  const run = sfChain.then(task, task);
  sfChain = run.catch(() => null);
  return run;
}
/* Full-game review with Stockfish: evaluate every position once (MultiPV 2),
   a played move's value = -(best score of the resulting position). */
async function buildStockfishReview(moves: string[], states: CState[], sans: string[], onProgress: (pct: number) => void)
  : Promise<{ reviews: MoveReview[]; evals: number[]; depth: number; nodes: number } | null> {
  const mobile = typeof window !== 'undefined' && window.innerWidth < 768;
  const depth = mobile ? 12 : 14;
  const movetime = mobile ? 320 : 400;
  const pos: SFResult[] = [];
  for (let i = 0; i < states.length; i++) {
    const st = states[i];
    if (legalMoves(st).length === 0) {
      const mated = inCheck(st);
      pos.push({ bestUci: '', lines: [{ multipv: 1, depth: 0, score: mated ? -10000 : 0, mate: mated ? 0 : null, pv: [] }], depth: 0, nodes: 0 });
    } else {
      const r = await stockfishEval(toFEN(st), depth, movetime);
      if (!r) return null;
      pos.push(r);
    }
    onProgress(Math.round(((i + 1) / states.length) * 100));
  }
  const cap = (v: number) => Math.max(-1500, Math.min(1500, v));
  const reviews: MoveReview[] = [];
  const evals: number[] = [cap((states[0].turn === 'w' ? 1 : -1) * (pos[0].lines[0]?.score ?? 0))];
  let nodes = 0;
  for (let i = 0; i < moves.length; i++) {
    const st = states[i];
    const played = moveFromUci(st, moves[i]); if (!played) break;
    const best = pos[i]; const bestScore = best.lines[0]?.score ?? 0;
    const isBest = best.bestUci === moves[i];
    const playedScore = isBest ? bestScore : -(pos[i + 1].lines[0]?.score ?? 0);
    const loss = Math.max(0, Math.min(1500, bestScore - playedScore));
    const second = best.lines[1];
    const onlyMove = !!second && bestScore - second.score > 120;
    const after = applyMove(st, played);
    const sacrifice = VAL[played.piece] >= 300 && (!played.captured || VAL[played.piece] > VAL[played.captured] + 150)
      && isAttacked(after.board, played.to, after.turn);
    const book = i < 24 && isBookMove(sans.slice(0, i), sanOf(st, played));
    const bestMoveObj = best.bestUci ? moveFromUci(st, best.bestUci) : null;
    const bestLine: string[] = [];
    let pvState = st;
    for (const u of (best.lines[0]?.pv || []).slice(0, 8)) {
      const mm = moveFromUci(pvState, u); if (!mm) break;
      bestLine.push(sanOf(pvState, mm)); pvState = applyMove(pvState, mm);
    }
    nodes += best.nodes;
    const evalAfter = cap((st.turn === 'w' ? 1 : -1) * playedScore);
    reviews.push({
      cls: classify(loss, { book, sacrifice, onlyMove, missedWin: bestScore > 350 && playedScore < 120, sound: playedScore > -80, isBest }),
      loss, bestSan: bestMoveObj ? sanOf(st, bestMoveObj) : sans[i], bestUci: best.bestUci || moves[i],
      evalAfter, bestLine, depth: best.depth, nodes: best.nodes,
      winLoss: Math.max(0, winPct(bestScore) - winPct(playedScore)), engine: 'Stockfish',
    });
    evals.push(evalAfter);
  }
  return { reviews, evals, depth: Math.max(0, ...pos.map(x => x.depth)), nodes };
}

const analysisCache = new Map<string, { review: MoveReview; evalBeforeWhite: number }>();
function analyzePosition(s: CState, played: Move, depth: number, moveIdx: number, sansSoFar: string[], timeMs?: number): { review: MoveReview; evalBeforeWhite: number } {
  const cacheKey = toFEN(s) + '|' + uciOf(played) + '|' + depth;
  const cached = analysisCache.get(cacheKey);
  if (cached) return cached;
  const budget = timeMs ?? (depth <= 1 ? 25 : typeof window !== 'undefined' && window.innerWidth < 768 ? 140 : 230);
  const { lines, depth: reached, nodes } = rootSearch(s, depth <= 1 ? 3 : Math.max(depth, 6), budget);
  const best = lines[0];
  const isBest = uciOf(best.move) === uciOf(played);
  let playedScore: number;
  if (isBest) playedScore = best.score;
  else {
    // Exact score for the played move (root scores below alpha are bounds).
    try {
      playedScore = -negamax(applyMove(s, played), Math.max(1, reached - 1), -Infinity, Infinity, 1, Date.now() + budget * 0.7);
    } catch {
      playedScore = lines.find(l => uciOf(l.move) === uciOf(played))?.score ?? best.score - 300;
    }
  }
  const loss = Math.max(0, Math.min(1500, best.score - playedScore));
  const second = lines[1];
  const onlyMove = !!second && best.score - second.score > 120;
  const after = applyMove(s, played);
  const sacrifice = VAL[played.piece] >= 300 && (!played.captured || VAL[played.piece] > VAL[played.captured] + 150)
    && isAttacked(after.board, played.to, after.turn);
  const book = moveIdx < 24 && isBookMove(sansSoFar.slice(0, moveIdx), sanOf(s, played));
  const missedWin = best.score > 350 && playedScore < 120;
  const evalAfterWhite = (s.turn === 'w' ? 1 : -1) * playedScore;
  const result = {
    evalBeforeWhite: (s.turn === 'w' ? 1 : -1) * best.score,
    review: {
      cls: classify(loss, { book, sacrifice, onlyMove, missedWin, sound: playedScore > -80, isBest }),
      loss, bestSan: sanOf(s, best.move), bestUci: uciOf(best.move), evalAfter: evalAfterWhite,
      bestLine: principalVariation(s, best.move), depth: reached, nodes,
    },
  };
  if (analysisCache.size > 4000) analysisCache.clear();
  analysisCache.set(cacheKey, result);
  return result;
}
function accuracyOf(reviews: MoveReview[], color: Color): number {
  const mine = reviews.filter((_, i) => (i % 2 === 0) === (color === 'w'));
  if (!mine.length) return 100;
  const per = mine.map(r => r.winLoss !== undefined ? Math.max(0, Math.min(100, 103.1668 * Math.exp(-0.04354 * r.winLoss) - 3.1669)) : Math.max(0, Math.min(100, 103.17 * Math.exp(-0.00435 * Math.min(r.loss, 1000)) - 3.17)));
  return Math.round((per.reduce((a, b) => a + b, 0) / per.length) * 10) / 10;
}
function coachText(coachId: string, san: string, r: MoveReview, isBest: boolean): string {
  const pawns = (r.loss / 100).toFixed(1);
  const good = ['Brilliant', 'Great', 'Best', 'Excellent', 'Book'].includes(r.cls);
  const mid = ['Good', 'Inaccuracy'].includes(r.cls);
  const templates: Record<string, { good: string; mid: string; bad: string }> = {
    aggressive: {
      good: `${san} — yes! That is how you seize the initiative. ${isBest ? 'The engine agrees: nothing better exists.' : `Nearly perfect; ${r.bestSan} was the sharpest.'}`}`,
      mid: `${san} is playable, but you let the pressure slip. ${r.bestSan} keeps the attack roaring.`,
      bad: `${san}? That hands over the initiative — about ${pawns} pawns of it. ${r.bestSan} was the move. Attackers do not apologize, they calculate.`,
    },
    alien: {
      good: `${san}! On my planet we call that a zorp-blaster. Translation: excellent move, earthling.`,
      mid: `${san}… my three brains rate it "mostly harmless". ${r.bestSan} would have made the mothership proud.`,
      bad: `Ouch. ${san} lost roughly ${pawns} pawns of value. Even our pet moon-rock saw ${r.bestSan}. No judgment. Some judgment.`,
    },
    beginner: {
      good: `${san} is a lovely move! It follows the plan and keeps your pieces happy. ${isBest ? 'It was actually the best move on the board.' : ''}`,
      mid: `${san} is okay — nothing breaks. Next time, look at ${r.bestSan}: it improves your position a bit more.`,
      bad: `${san} runs into trouble and drops about ${pawns} pawns worth of advantage. Don't worry — spot the threat first, then try ${r.bestSan}.`,
    },
    relja: {
      good: `${san}. Clean, principled chess. ${isBest ? 'That is exactly what I would play.' : `Only ${r.bestSan} edges it out.`}`,
      mid: `${san} is fine but a little loose. ${r.bestSan} is more precise — small details win games.`,
      bad: `${san} is the moment the game turned — roughly ${pawns} pawns swung. ${r.bestSan} was required. We review, we learn, we move on.`,
    },
  };
  const t = templates[coachId] || templates.relja;
  return good ? t.good : mid ? t.mid : t.bad;
}
/* Bots play through the same engine interface as review/analysis, scaled
   UCI_Elo-style: shallow depth + noise + blunders at the bottom, near-full
   strength at the top. Think time is hard-capped by the remaining clock so a
   bot can NEVER flag itself thinking (the old 1+0 bug). */
function botChooseMove(s: CState, bot: Bot, clockMs?: number): Move {
  const legal = legalMoves(s);
  if (!legal.length) throw new Error('no moves');
  if (clockMs !== undefined && clockMs < 2500) {
    // Emergency: instant legal move, prefer captures/checks. Never flag.
    const scored = legal.map(m => ({ m, sc: (m.captured ? VAL[m.captured] : 0) + (inCheck(applyMove(s, m)) ? 150 : 0) + Math.random() * 60 }));
    return scored.sort((a, b) => b.sc - a.sc)[0].m;
  }
  const depth = bot.rating < 800 ? 1 : bot.rating < 1200 ? 2 : bot.rating < 1600 ? 3 : bot.rating < 2000 ? 4 : bot.rating < 2300 ? 5 : 7;
  let timeMs = bot.rating < 800 ? 60 : bot.rating < 1200 ? 140 : bot.rating < 1600 ? 300 : bot.rating < 2000 ? 550 : bot.rating < 2300 ? 900 : 1400;
  if (clockMs !== undefined && isFinite(clockMs)) {
    const cap = clockMs < 10000 ? 120 : clockMs < 30000 ? Math.min(350, clockMs * 0.04) : Math.min(timeMs, clockMs * 0.07);
    timeMs = Math.max(25, Math.min(timeMs, cap));
  }
  const lines = rootSearch(s, depth, timeMs).lines;
  if (!lines.length) throw new Error('no moves');
  const noiseScale = Math.max(4, 340 - bot.rating / 8); // 400→290, 2600→15
  const blunderP = bot.rating < 700 ? 0.42 : bot.rating < 1000 ? 0.26 : bot.rating < 1400 ? 0.14 : bot.rating < 1800 ? 0.06 : bot.rating < 2200 ? 0.02 : 0.004;
  const bias = bot.rating >= 2100 ? 0.35 : bot.rating >= 1700 ? 0.7 : 1; // personalities fade near full strength
  const scored = lines.map(l => {
    let sc = l.score + (Math.random() * 2 - 1) * noiseScale;
    const m = l.move;
    const after = applyMove(s, m);
    if (bot.style === 'aggressive') { if (m.captured) sc += 25 * bias; if (inCheck(after)) sc += 35 * bias; }
    if (bot.style === 'tactical') { if (m.captured) sc += 18 * bias; if (inCheck(after)) sc += 22 * bias; }
    if (bot.style === 'positional') { const f = fileOf(m.to), r = rankOf(m.to); if (f >= 2 && f <= 5 && r >= 2 && r <= 5) sc += 16 * bias; if (m.castle) sc += 30 * bias; }
    if (bot.style === 'solid') { if (m.castle) sc += 35 * bias; if (isAttacked(after.board, m.to, after.turn) && VAL[m.piece] > 100) sc -= 30 * bias; }
    return { move: m, sc };
  }).sort((a, b) => b.sc - a.sc);
  if (Math.random() < blunderP) {
    const pool = scored.slice(0, Math.max(3, Math.floor(scored.length / 2)));
    return pool[Math.floor(Math.random() * pool.length)].move;
  }
  return scored[0].move;
}
const fmtClock = (ms: number) => {
  const t = Math.max(0, Math.ceil(ms / 1000));
  const m = Math.floor(t / 60), sec = t % 60;
  if (ms < 20000) return `${m}:${String(sec).padStart(2, '0')}.${Math.floor((ms % 1000) / 100)}`;
  return `${m}:${String(sec).padStart(2, '0')}`;
};
const uid = () => Math.random().toString(36).slice(2, 10);

/* ============================== BOARD ============================== */
interface Arrow { from: number; to: number }
function Board(props: {
  state: CState; orientation: Color; selected: number | null; targets: Move[]; lastMove: { from: number; to: number } | null;
  premove: { from: number; to: number } | null; arrows: Arrow[]; highlights: number[]; bestArrow: Arrow | null;
  theme: string; pieceSet: string; coordinates: boolean; animMs: number; moveCount: number; suppressKey: number;
  drag: { piece: Piece; x: number; y: number; from: number; size: number; returning?: boolean } | null;
  dragHover: number | null; dragElRef: React.RefObject<HTMLDivElement>;
  badge?: { sq: number; cls: Classif } | null;
  tints?: { sq: number; color: string }[];
  onDown: (sq: number, e: React.PointerEvent) => void; onUp: (sq: number, e: React.PointerEvent) => void; onMove: (e: React.PointerEvent) => void;
  onCancel: (e: React.PointerEvent) => void;
}) {
  const th = BOARD_THEMES[props.theme] || BOARD_THEMES.green;
  const squares: number[] = [];
  for (let i = 0; i < 64; i++) {
    const r = props.orientation === 'w' ? Math.floor(i / 8) : 7 - Math.floor(i / 8);
    const f = props.orientation === 'w' ? i % 8 : 7 - (i % 8);
    squares.push(r * 8 + f);
  }
  const checkSq = inCheck(props.state) ? kingSq(props.state.board, props.state.turn) : -1;
  /* FLIP animation: diff previous position vs current to find what moved
     (handles normal moves, castling king+rook, captures, en passant,
     promotion, and stepping backward in review). Big jumps don't animate. */
  const prevRef = useRef<{ state: CState; suppressKey: number; key: number; anim: Map<number, { dx: number; dy: number; pop: boolean }>; ghost: { sq: number; piece: Piece } | null } | null>(null);
  if (!prevRef.current) {
    prevRef.current = { state: props.state, suppressKey: props.suppressKey, key: 0, anim: new Map(), ghost: null };
  } else if (prevRef.current.state !== props.state) {
    const prev = prevRef.current;
    const anim = new Map<number, { dx: number; dy: number; pop: boolean }>();
    let ghost: { sq: number; piece: Piece } | null = null;
    if (props.animMs > 0 && props.suppressKey === prev.suppressKey) {
      const removed: number[] = [], added: number[] = [];
      for (let i = 0; i < 64; i++) {
        const a = prev.state.board[i], b = props.state.board[i];
        if (a && (!b || a.t !== b.t || a.c !== b.c)) removed.push(i);
        if (b && (!a || a.t !== b.t || a.c !== b.c)) added.push(i);
      }
      if (added.length >= 1 && added.length <= 2 && removed.length <= 2) {
        const used = new Set<number>();
        const sx = props.orientation === 'w' ? 100 : -100;
        for (const to of added) {
          const bp = props.state.board[to]!;
          let from = removed.find(r => !used.has(r) && r !== to && prev.state.board[r]!.c === bp.c && prev.state.board[r]!.t === bp.t);
          let pop = false;
          if (from === undefined) { from = removed.find(r => !used.has(r) && r !== to && prev.state.board[r]!.c === bp.c); pop = from !== undefined; }
          if (from !== undefined) { used.add(from); anim.set(to, { dx: (fileOf(from) - fileOf(to)) * sx, dy: (rankOf(from) - rankOf(to)) * sx, pop }); }
        }
        for (const to of added) if (!anim.has(to) && anim.size > 0) anim.set(to, { dx: 0, dy: 0, pop: true });
        const ghostSq = removed.find(r => !used.has(r));
        if (ghostSq !== undefined) ghost = { sq: ghostSq, piece: prev.state.board[ghostSq]! };
      }
    }
    prevRef.current = { state: props.state, suppressKey: props.suppressKey, key: prev.key + 1, anim, ghost };
  } else if (prevRef.current.suppressKey !== props.suppressKey) {
    prevRef.current = { ...prevRef.current, suppressKey: props.suppressKey, anim: new Map(), ghost: null };
  }
  const animMap = prevRef.current!.anim;
  const ghost = prevRef.current!.ghost;
  const animKey = prevRef.current!.key;
  const center = (sq: number) => {
    const f = props.orientation === 'w' ? fileOf(sq) : 7 - fileOf(sq);
    const r = props.orientation === 'w' ? rankOf(sq) : 7 - rankOf(sq);
    return { x: (f + 0.5) * 12.5, y: (r + 0.5) * 12.5 };
  };
  const arrowEls = [...props.arrows.map(a => ({ ...a, color: 'rgba(240,140,40,0.85)' })),
    ...(props.bestArrow ? [{ ...props.bestArrow, color: 'rgba(129,182,76,0.9)' }] : [])];
  return (
    <div className="board-wrap relative w-full rounded-lg shadow-2xl" style={{ aspectRatio: '1/1', touchAction: 'none' }}
      onContextMenu={e => e.preventDefault()}
      onDragStart={e => e.preventDefault()}
      onPointerDown={e => { const sq = sqFromEvent(e, props.orientation); if (sq !== null) props.onDown(sq, e); }}
      onPointerUp={e => { const sq = sqFromEvent(e, props.orientation); props.onUp(sq === null ? -1 : sq, e); }}
      onPointerCancel={props.onCancel}
      onPointerMove={props.onMove}>
      <div className="grid h-full w-full overflow-hidden rounded-lg" style={{ gridTemplateColumns: 'repeat(8,minmax(0,1fr))', gridTemplateRows: 'repeat(8,minmax(0,1fr))' }}>
        {squares.map(sq => {
          const f = fileOf(sq), r = rankOf(sq);
          const isLight = (f + r) % 2 === 0;
          const piece = props.state.board[sq];
          const isTarget = props.targets.some(m => m.to === sq);
          const isCapture = isTarget && !!piece;
          const bg = isLight ? th.light : th.dark;
          const isLast = props.lastMove && (props.lastMove.from === sq || props.lastMove.to === sq);
          const isPremoveSq = props.premove && (props.premove.from === sq || props.premove.to === sq);
          const isHover = props.dragHover === sq;
          const isDragFrom = props.drag?.from === sq;
          const animInfo = animMap.get(sq);
          const animate = !!animInfo && props.animMs > 0 && !isDragFrom;
          const dx = animInfo?.dx ?? 0;
          const dy = animInfo?.dy ?? 0;
          return (
            <div key={sq} className="relative flex min-w-0 items-center justify-center" style={{ background: bg }}>
              {isLast && <div key={`hl${props.moveCount}`} className="hl-in absolute inset-0" style={{ background: 'rgba(245,246,130,.55)' }} />}
              {props.selected === sq && <div className="absolute inset-0" style={{ background: 'rgba(245,246,130,.7)', boxShadow: 'inset 0 0 0 3px rgba(180,190,60,.8)' }} />}
              {isPremoveSq && <div className="absolute inset-0" style={{ background: 'rgba(224,82,82,.55)' }} />}
              {isHover && <div className="absolute inset-0 z-[5]" style={{ background: isTarget ? 'rgba(255,255,255,.28)' : 'rgba(255,255,255,.14)', boxShadow: `inset 0 0 0 4px rgba(255,255,255,${isTarget ? '.85' : '.45'})` }} />}
              {sq === checkSq && <div key={`chk${animKey}`} className="check-pulse absolute inset-0" style={{ background: 'radial-gradient(circle, rgba(255,59,48,.9) 18%, rgba(255,59,48,.5) 55%, transparent 75%)' }} />}
              {props.highlights.includes(sq) && <div className="absolute inset-0" style={{ background: 'rgba(224,82,82,.55)' }} />}
              {props.tints?.filter(t => t.sq === sq).map((t, i) => (
                <div key={`tint${i}-${props.moveCount}`} className="tint-in absolute inset-0" style={{ background: t.color }} />
              ))}
              {props.badge && props.badge.sq === sq && (
                <span key={`badge${props.moveCount}-${props.badge.cls}`} title={props.badge.cls}
                  className="badge-pop pointer-events-none absolute -right-[9%] -top-[9%] z-30 flex items-center justify-center rounded-full font-black shadow-lg ring-2 ring-white/90"
                  style={{
                    width: '48%', height: '48%', background: CLASS_META[props.badge.cls].badge, color: CLASS_META[props.badge.cls].badgeText,
                    fontSize: 'min(3.8cqw,19px)', lineHeight: 1, letterSpacing: '-0.05em',
                  }}>
                  {CLASS_META[props.badge.cls].icon}
                </span>
              )}
              {props.coordinates && (props.orientation === 'w' ? f === 0 : f === 7) && (
                <span className="absolute left-[3%] top-[2%] font-bold" style={{ fontSize: 'min(2.6cqw,13px)', color: isLight ? th.dark : th.light }}>{8 - r}</span>)}
              {props.coordinates && (props.orientation === 'w' ? r === 7 : r === 0) && (
                <span className="absolute bottom-[2%] right-[4%] font-bold" style={{ fontSize: 'min(2.6cqw,13px)', color: isLight ? th.dark : th.light }}>{'abcdefgh'[f]}</span>)}
              {isTarget && !isCapture && <div className="dot-in absolute rounded-full" style={{ width: '30%', height: '30%', background: 'rgba(20,40,10,.28)' }} />}
              {isCapture && <div className="dot-in absolute inset-[2%] rounded-full" style={{ border: 'min(1.4cqw,7px) solid rgba(20,40,10,.3)' }} />}
              {ghost && ghost.sq === sq && (props.pieceSet === 'classic' ? (
                <span key={`g${animKey}`} className="ghost-out absolute z-[1] leading-none"
                  style={{ fontSize: 'min(10.5cqw,72px)', color: ghost.piece.c === 'w' ? '#fafafa' : '#1a1a1a', fontFamily: 'serif' }}>
                  {GLYPH[ghost.piece.t][ghost.piece.c === 'w' ? 0 : 1]}
                </span>
              ) : (
                <div key={`g${animKey}`} className="ghost-out absolute z-[1]" style={{ width: '92%', height: '92%' }}>
                  <PieceIcon t={ghost.piece.t} c={ghost.piece.c} />
                </div>
              ))}
              {piece && (props.pieceSet === 'classic' ? (
                <span key={animate ? `m${animKey}` : 's'} className={animate ? `${animInfo?.pop ? 'piece-pop-anim' : 'piece-anim'} relative z-10 leading-none` : 'relative z-10 leading-none'}
                  style={{
                    fontSize: 'min(10.5cqw,72px)', opacity: isDragFrom ? 0.35 : 1,
                    color: piece.c === 'w' ? '#fafafa' : '#1a1a1a',
                    textShadow: piece.c === 'w' ? '0 1px 2px rgba(0,0,0,.75), 0 0 2px rgba(0,0,0,.6)' : '0 1px 2px rgba(255,255,255,.35)',
                    ['--dx' as any]: `${dx}%`, ['--dy' as any]: `${dy}%`, ['--anim-ms' as any]: `${props.animMs}ms`,
                    fontFamily: 'serif',
                  }}>
                  {GLYPH[piece.t][piece.c === 'w' ? 0 : 1]}
                </span>
              ) : (
                <div key={animate ? `m${animKey}` : 's'} className={animate ? `${animInfo?.pop ? 'piece-pop-anim' : 'piece-anim'} relative z-10` : 'relative z-10'}
                  style={{
                    width: '92%', height: '92%', opacity: isDragFrom ? 0.35 : 1,
                    filter: 'drop-shadow(0 2px 1.5px rgba(0,0,0,.28))',
                    ['--dx' as any]: `${dx}%`, ['--dy' as any]: `${dy}%`, ['--anim-ms' as any]: `${props.animMs}ms`,
                  }}>
                  <PieceIcon t={piece.t} c={piece.c} />
                </div>
              ))}
            </div>
          );
        })}
      </div>
      {arrowEls.length > 0 && (
        <svg className="pointer-events-none absolute inset-0 z-20 h-full w-full" viewBox="0 0 100 100" preserveAspectRatio="none">
          <defs>{arrowEls.map((a, i) => (
            <marker key={i} id={`ah${i}`} markerWidth="4" markerHeight="4" refX="2.4" refY="2" orient="auto">
              <path d="M0,0 L4,2 L0,4 z" fill={a.color} />
            </marker>))}</defs>
          {arrowEls.map((a, i) => {
            const p1 = center(a.from), p2 = center(a.to);
            const dx = p2.x - p1.x, dy = p2.y - p1.y, len = Math.hypot(dx, dy) || 1;
            const ex = p2.x - (dx / len) * 3.4, ey = p2.y - (dy / len) * 3.4;
            return <line key={i} x1={p1.x} y1={p1.y} x2={ex} y2={ey} stroke={a.color} strokeWidth="2.1" strokeLinecap="round" markerEnd={`url(#ah${i})`} />;
          })}
        </svg>)}
      {props.drag && (
        <div className="pointer-events-none absolute inset-0 z-30">
          <div ref={props.dragElRef} className="absolute left-0 top-0"
            style={{
              width: props.drag.size, height: props.drag.size, willChange: 'transform', transformOrigin: '0 0',
              transform: `translate(${props.drag.x - (props.drag.size / 2) * 1.08}px,${props.drag.y - (props.drag.size / 2) * 1.08}px) scale(1.08)`,
              transition: props.drag.returning ? 'transform 150ms cubic-bezier(0.2,0.8,0.3,1)' : 'none',
              filter: 'drop-shadow(0 8px 8px rgba(0,0,0,.45))',
            }}>
            {props.pieceSet === 'classic'
              ? <span className="flex h-full w-full items-center justify-center leading-none" style={{ fontSize: props.drag.size * 0.92, color: props.drag.piece.c === 'w' ? '#fafafa' : '#1a1a1a', textShadow: '0 2px 4px rgba(0,0,0,.7)' }}>{GLYPH[props.drag.piece.t][props.drag.piece.c === 'w' ? 0 : 1]}</span>
              : <div className="h-full w-full" style={{ padding: '4%' }}><PieceIcon t={props.drag.piece.t} c={props.drag.piece.c} /></div>}
          </div>
        </div>)}
    </div>
  );
}
function sqFromEvent(e: React.PointerEvent, orientation: Color): number | null {
  const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
  const x = (e.clientX - rect.left) / rect.width, y = (e.clientY - rect.top) / rect.height;
  if (x < 0 || x >= 1 || y < 0 || y >= 1) return null;
  const cf = Math.floor(x * 8), cr = Math.floor(y * 8);
  const f = orientation === 'w' ? cf : 7 - cf;
  const r = orientation === 'w' ? cr : 7 - cr;
  return r * 8 + f;
}

/* ============================== SMALL UI ============================== */
const btnGreen = 'rounded-lg bg-[var(--green)] px-5 py-3 font-extrabold text-white shadow-[0_4px_0_var(--green-deep)] transition hover:brightness-110 active:translate-y-0.5 active:shadow-none disabled:opacity-50';
const btnGhost = 'rounded-lg bg-[var(--surface3)] px-4 py-2.5 font-bold text-[var(--text)] transition hover:brightness-125 disabled:opacity-50';
const card = 'rounded-xl bg-[var(--surface)] p-4 shadow-lg sm:p-5';
const inputCls = 'w-full rounded-lg border border-[var(--line)] bg-[var(--bg)] px-3 py-2.5 text-[var(--text)] placeholder:text-[var(--faint)]';
function Toggle(props: { label: string; value: boolean; onChange: (v: boolean) => void }) {
  return (
    <button onClick={() => props.onChange(!props.value)} className="flex w-full items-center justify-between gap-3 py-2.5 text-left">
      <span className="font-semibold">{props.label}</span>
      <span className="relative h-7 w-12 shrink-0 rounded-full transition" style={{ background: props.value ? 'var(--green)' : '#4c4944' }}>
        <span className="absolute top-0.5 h-6 w-6 rounded-full bg-white shadow transition-all" style={{ left: props.value ? 22 : 2 }} />
      </span>
    </button>
  );
}
function CapturedRow({ state, color }: { state: CState; color: Color }) {
  const start: Record<PT, number> = { p: 8, n: 2, b: 2, r: 2, q: 1, k: 1 };
  const counts: Record<string, number> = {};
  state.board.forEach(p => { if (p && p.c === opp(color)) counts[p.t] = (counts[p.t] || 0) + 1; });
  const captured: PT[] = [];
  (['q','r','b','n','p'] as PT[]).forEach(t => { const missing = start[t] - (counts[t] || 0); for (let i = 0; i < Math.max(0, missing); i++) captured.push(t); });
  const mat = (c: Color) => state.board.reduce((a, p) => a + (p && p.c === c && p.t !== 'k' ? VAL[p.t] : 0), 0);
  const diff = Math.round((mat(color) - mat(opp(color))) / 100);
  return (
    <span className="flex min-h-[22px] items-center leading-none">
      {captured.map((t, i) => (
        <span key={i} className="inline-block shrink-0" style={{ width: 22, height: 22, marginLeft: i ? -9 : 0 }}>
          <PieceIcon t={t} c={opp(color)} />
        </span>
      ))}
      {diff > 0 && <span className="ml-1.5 text-xs font-bold text-[var(--muted)]">+{diff}</span>}
    </span>
  );
}
function EvalBar({ cpWhite, orientation }: { cpWhite: number; orientation: Color }) {
  const clamped = Math.max(-1000, Math.min(1000, cpWhite));
  const whitePct = 50 + 50 * (2 / (1 + Math.exp(-0.0035 * clamped)) - 1);
  const topIsWhite = orientation === 'b';
  const topPct = topIsWhite ? whitePct : 100 - whitePct;
  return (
    <div className="relative w-6 shrink-0 overflow-hidden rounded-md bg-[#1c1a18] sm:w-7" style={{ minHeight: 200 }}>
      <div className="absolute left-0 right-0 top-0 bg-[#f0f0f0] transition-all duration-500" style={{ height: `${topPct}%` }} />
      <span className="absolute left-0 right-0 text-center text-[10px] font-extrabold" style={{
        top: cpWhite >= 0 === topIsWhite ? 3 : undefined, bottom: cpWhite >= 0 === topIsWhite ? undefined : 3,
        color: (cpWhite >= 0) === topIsWhite ? '#333' : '#eee',
      }}>{fmtEval(cpWhite)}</span>
    </div>
  );
}
function MoveList(props: { sans: string[]; current: number; onJump: (i: number) => void; reviews?: MoveReview[] }) {
  const rows: number[] = [];
  for (let i = 0; i < props.sans.length; i += 2) rows.push(i);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    // Scroll ONLY inside the move-list container — never the page.
    // (scrollIntoView here was the bug that nudged the whole page down.)
    const el = ref.current;
    const active = el?.querySelector('[data-active="1"]') as HTMLElement | null;
    if (el && active) {
      const target = active.offsetTop - el.clientHeight / 2 + active.clientHeight / 2;
      el.scrollTop = Math.max(0, target);
    }
  }, [props.current]);
  if (!props.sans.length) return <div className="py-6 text-center text-sm text-[var(--faint)]">No moves yet</div>;
  return (
    <div ref={ref} className="relative max-h-64 overflow-y-auto pr-1 lg:max-h-[340px]">
      {rows.map(i => (
        <div key={i} className="grid grid-cols-[2.2rem_1fr_1fr] items-center text-[15px]">
          <span className="py-1 text-[var(--faint)]">{i / 2 + 1}.</span>
          {[i, i + 1].map(j => props.sans[j] ? (
            <button key={j} data-active={props.current === j + 1 ? '1' : '0'} onMouseDown={e => e.preventDefault()} onClick={() => props.onJump(j + 1)}
              className={`flex items-center gap-1 rounded px-2 py-1 text-left font-semibold transition hover:bg-[var(--surface3)] ${props.current === j + 1 ? 'bg-[var(--surface3)] text-white' : 'text-[var(--muted)]'}`}>
              {props.sans[j]}
              {props.reviews?.[j] && <span className="text-xs font-extrabold" style={{ color: CLASS_META[props.reviews[j].cls].color }}>{CLASS_META[props.reviews[j].cls].icon}</span>}
            </button>
          ) : <span key={j} />)}
        </div>
      ))}
    </div>
  );
}
function NavButtons({ current, total, onJump }: { current: number; total: number; onJump: (i: number) => void }) {
  const b = 'flex-1 rounded-lg bg-[var(--surface3)] py-2 font-bold transition hover:brightness-125 disabled:opacity-40';
  // onMouseDown preventDefault: buttons never take focus, so the browser
  // never focus-scrolls the page when stepping through moves.
  const noFocus = (e: React.MouseEvent) => e.preventDefault();
  return (
    <div className="flex gap-1.5">
      <button aria-label="First move" className={b} disabled={current === 0} onMouseDown={noFocus} onClick={() => onJump(0)}><ChevronsLeft className="mx-auto h-5 w-5" /></button>
      <button aria-label="Previous move" className={b} disabled={current === 0} onMouseDown={noFocus} onClick={() => onJump(current - 1)}><ChevronLeft className="mx-auto h-5 w-5" /></button>
      <button aria-label="Next move" className={b} disabled={current >= total} onMouseDown={noFocus} onClick={() => onJump(current + 1)}><ChevronRight className="mx-auto h-5 w-5" /></button>
      <button aria-label="Last move" className={b} disabled={current >= total} onMouseDown={noFocus} onClick={() => onJump(total)}><ChevronsRight className="mx-auto h-5 w-5" /></button>
    </div>
  );
}

/* ============================== APP ============================== */
export default function App() {
  const [view, setView] = useState<View>('play');
  const [toast, setToast] = useState('');
  const [offline, setOffline] = useState(false);
  const [loading, setLoading] = useState(true);
  const [users, setUsers] = useState<Rec[]>([]);
  const [games, setGames] = useState<Rec[]>([]);
  const [relations, setRelations] = useState<Rec[]>([]);
  const [challenges, setChallenges] = useState<Rec[]>([]);
  const [notifications, setNotifications] = useState<Rec[]>([]);
  const [meId, setMeId] = useState<string | null>(null);
  const me = users.find(u => u.id === meId) || null;
  const [settings, setSettings] = useState<Settings>(DEFAULT_SETTINGS);
  const settingsRef = useRef(settings); settingsRef.current = settings;

  const [session, setSession] = useState<Session | null>(null);
  const sessionRef = useRef<Session | null>(null); sessionRef.current = session;
  const [viewIdx, setViewIdx] = useState(0);
  const [orientation, setOrientation] = useState<Color>('w');
  const [selected, setSelected] = useState<number | null>(null);
  const [arrows, setArrows] = useState<Arrow[]>([]);
  const [highlights, setHighlights] = useState<number[]>([]);
  const [premove, setPremove] = useState<{ from: number; to: number } | null>(null);
  const premoveRef = useRef(premove); premoveRef.current = premove;
  const [drag, setDrag] = useState<{ piece: Piece; x: number; y: number; from: number; size: number; returning?: boolean } | null>(null);
  const [suppressAnimKey, setSuppressAnimKey] = useState(0);
  const [animOverride, setAnimOverride] = useState<number | null>(null);
  const [dragHover, setDragHover] = useState<number | null>(null);
  const dragElRef = useRef<HTMLDivElement>(null);
  const snapSeqRef = useRef(0);
  const [promoPending, setPromoPending] = useState<{ from: number; to: number } | null>(null);
  const [confirmPending, setConfirmPending] = useState<{ from: number; to: number; promo: PT } | null>(null);
  const [botThinking, setBotThinking] = useState(false);
  const [gameOverOpen, setGameOverOpen] = useState(false);
  const [quickAcc, setQuickAcc] = useState<{ w: number; b: number } | null>(null);
  const [ratingDelta, setRatingDelta] = useState<number | null>(null);
  const savedSessionRef = useRef<string>('');

  const [review, setReview] = useState<ReviewData | null>(null);
  const [reviewIdx, setReviewIdx] = useState(0);
  const [reviewProgress, setReviewProgress] = useState<number | null>(null);
  const [coachId, setCoachId] = useState('relja');
  const [variation, setVariation] = useState<{ states: CState[]; sans: string[]; idx: number } | null>(null);

  const [analysis, setAnalysis] = useState<{ states: CState[]; sans: string[]; ucis: string[]; idx: number }>(() => ({ states: [startState()], sans: [], ucis: [], idx: 0 }));
  const [puzzle, setPuzzle] = useState<Puzzle>(() => getPuzzle(1));
  const [puzzleState, setPuzzleState] = useState<CState>(() => parseFEN(getPuzzle(1).fen));
  const [puzzleStep, setPuzzleStep] = useState(0);
  const [puzzleStatus, setPuzzleStatus] = useState<'playing' | 'solved' | 'failed'>('playing');
  const [puzzleHintLevel, setPuzzleHintLevel] = useState(0); // 0 none, 1 highlight piece, 2 arrow
  const [streak, setStreak] = useState(0);
  const puzzleFailedRef = useRef(false);
  const loadPuzzle = useCallback((id: number) => {
    const pz = getPuzzle(((id - 1) % PUZZLE_COUNT + PUZZLE_COUNT) % PUZZLE_COUNT + 1);
    setPuzzle(pz);
    setPuzzleState(parseFEN(pz.fen));
    setPuzzleStep(0);
    setPuzzleStatus('playing');
    setPuzzleHintLevel(0);
    puzzleFailedRef.current = false;
    setSelected(null); setArrows([]); setHighlights([]);
  }, []);
  const [learnOpeningIdx, setLearnOpeningIdx] = useState(0);
  const [learnLineIdx, setLearnLineIdx] = useState(0);
  const [learnPath, setLearnPath] = useState<string[]>([]);
  const [learnMsg, setLearnMsg] = useState('');
  const [learnQuiz, setLearnQuiz] = useState(false);
  const [learnMistakes, setLearnMistakes] = useState(0);
  const [learnScreen, setLearnScreen] = useState<'home' | 'detail'>('home');
  const [learnTab, setLearnTab] = useState<'explore' | 'lines' | 'trainer'>('explore');
  const [learnFlip, setLearnFlip] = useState(false);
  const [trainerScore, setTrainerScore] = useState({ correct: 0, wrong: 0, streak: 0 });
  const [trainerTries, setTrainerTries] = useState(0);
  const [trainerRandom, setTrainerRandom] = useState(false);
  const [learnFlash, setLearnFlash] = useState<{ kind: 'good' | 'bad'; key: number } | null>(null);
  const learnOpening = OPENING_BOOK[learnOpeningIdx];
  const learnLine = learnOpening.lines[learnLineIdx];
  const learnLineUcis = bookLineUcis(learnOpening, learnLine);
  const learnState = useMemo(() => replay(learnPath).states[learnPath.length], [learnPath]);

  const [showBell, setShowBell] = useState(false);
  const [waitingId, setWaitingId] = useState<string | null>(null);
  const audioRef = useRef<AudioContext | null>(null);
  const mainScrollRef = useRef<HTMLElement>(null);

  const showToast = (msg: string) => { setToast(msg); setTimeout(() => setToast(''), 3400); };

  const reloadAll = useCallback(async () => {
    try {
      const [u, g, r, c, n] = await Promise.all([listRecs('users'), listRecs('games'), listRecs('relations'), listRecs('challenges'), listRecs('notifications')]);
      setUsers(u); setGames(g); setRelations(r); setChallenges(c); setNotifications(n); setOffline(false);
      return { u, g, r, c, n };
    } catch { setOffline(true); return null; }
    finally { setLoading(false); }
  }, []);
  useEffect(() => { reloadAll(); }, [reloadAll]);
  useEffect(() => { if (me?.value?.settings) { const s = { ...DEFAULT_SETTINGS, ...me.value.settings }; if (s.pieceSet === 'classic') s.pieceSet = 'neo'; if (s.pieceSet === 'modern') s.pieceSet = 'neo'; setSettings(s); } }, [meId]); // eslint-disable-line

  const notify = async (toId: string, text: string) => {
    try { const rec = await createRec('notifications', { toId, text, read: false, ts: Date.now() }); setNotifications(p => [...p, rec]); } catch { /* offline */ }
  };
  const updateMe = async (patch: any) => {
    if (!me) return null;
    const value = { ...me.value, ...patch };
    try { const rec = await replaceRec('users', me.id, value); setUsers(p => p.map(u => u.id === me.id ? rec : u)); return rec; }
    catch { showToast('Could not save — storage unavailable right now.'); return null; }
  };
  const changeSettings = (patch: Partial<Settings>) => {
    const next = { ...settings, ...patch }; setSettings(next);
    if (me) updateMe({ settings: next });
  };

  /* ---- sounds ---- */
  const playSound = useCallback((kind: 'move' | 'capture' | 'check' | 'castle' | 'promote' | 'end' | 'illegal') => {
    if (!settingsRef.current.sound) return;
    try {
      audioRef.current = audioRef.current || new (window.AudioContext || (window as any).webkitAudioContext)();
      const ctx = audioRef.current;
      if (ctx.state === 'suspended') ctx.resume();
      const tone = (freq: number, t: number, dur: number, type: OscillatorType = 'sine', gain = 0.12) => {
        const o = ctx.createOscillator(), g = ctx.createGain();
        o.type = type; o.frequency.value = freq;
        g.gain.setValueAtTime(gain, ctx.currentTime + t);
        g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + t + dur);
        o.connect(g).connect(ctx.destination); o.start(ctx.currentTime + t); o.stop(ctx.currentTime + t + dur);
      };
      if (kind === 'move') tone(520, 0, 0.09, 'triangle');
      if (kind === 'capture') { tone(300, 0, 0.1, 'triangle', 0.16); tone(180, 0.02, 0.12, 'sine', 0.14); }
      if (kind === 'check') { tone(880, 0, 0.1); tone(1174, 0.1, 0.14); }
      if (kind === 'castle') { tone(520, 0, 0.08, 'triangle'); tone(660, 0.09, 0.1, 'triangle'); }
      if (kind === 'end') { tone(659, 0, 0.16); tone(523, 0.16, 0.16); tone(784, 0.32, 0.28); }
      if (kind === 'promote') { tone(659, 0, 0.1, 'triangle'); tone(880, 0.09, 0.12, 'triangle'); tone(1318, 0.18, 0.16, 'triangle'); }
      if (kind === 'illegal') tone(160, 0, 0.12, 'square', 0.05);
    } catch { /* no audio */ }
  }, []);

  /* ---- game session logic ---- */
  const sessionStates = useMemo(() => session ? replay(session.moves).states : [startState()], [session?.moves]); // eslint-disable-line
  const sessionSans = useMemo(() => session ? replay(session.moves).sans : [], [session?.moves]); // eslint-disable-line
  const liveState = sessionStates[sessionStates.length - 1];
  const displayIdx = Math.min(viewIdx, sessionStates.length - 1);

  const finishGame = useCallback(async (sess: Session, result: string, reason: string) => {
    const finalSess = { ...sess, result, reason };
    setSession(finalSess); setGameOverOpen(true); playSound('end'); setPremove(null);
    // quick accuracy (depth 1)
    try {
      const { states, sans } = replay(sess.moves);
      const revs: MoveReview[] = [];
      for (let i = 0; i < sess.moves.length; i++) {
        const m = moveFromUci(states[i], sess.moves[i]); if (!m) break;
        revs.push(analyzePosition(states[i], m, 1, i, sans).review);
      }
      setQuickAcc({ w: accuracyOf(revs, 'w'), b: accuracyOf(revs, 'b') });
    } catch { setQuickAcc(null); }
    if (savedSessionRef.current === sess.id) return;
    savedSessionRef.current = sess.id;
    const whiteName = sess.userColor === 'w' ? (me?.value.username || 'Guest') : sess.opponentName;
    const blackName = sess.userColor === 'b' ? (me?.value.username || 'Guest') : sess.opponentName;
    const cat = catOfTc(sess.tc);
    const unrated = isNoTimer(sess.tc) || sess.casual;
    let delta: number | null = null;
    if (me && !unrated && !(me.value.ratedGameIds || []).includes(sess.id)) {
      const myRating = me.value.ratings[cat];
      const score = result === '½-½' ? 0.5 : (result === '1-0') === (sess.userColor === 'w') ? 1 : 0;
      const expected = 1 / (1 + Math.pow(10, (sess.opponentRating - myRating) / 400));
      const played = me.value.gamesCount[cat] || 0;
      const K = played < 15 ? 40 : 20;
      delta = Math.round(K * (score - expected));
      setRatingDelta(delta);
      await updateMe({
        ratings: { ...me.value.ratings, [cat]: Math.max(100, myRating + delta) },
        gamesCount: { ...me.value.gamesCount, [cat]: played + 1 },
        wins: (me.value.wins || 0) + (score === 1 ? 1 : 0),
        losses: (me.value.losses || 0) + (score === 0 ? 1 : 0),
        draws: (me.value.draws || 0) + (score === 0.5 ? 1 : 0),
        ratedGameIds: [...(me.value.ratedGameIds || []), sess.id].slice(-200),
      });
    }
    try {
      const rec = await createRec('games', {
        whiteName, blackName, whiteId: sess.userColor === 'w' ? meId : sess.opponentId || null,
        blackId: sess.userColor === 'b' ? meId : sess.opponentId || null,
        botName: sess.bot?.name || null, opponentRating: sess.opponentRating, result, reason,
        moves: sess.moves, tc: sess.tc, category: unrated ? 'Casual' : cat, ts: Date.now(),
      });
      setGames(p => [...p, rec]);
    } catch { /* offline: game still reviewable locally */ }
    if (sess.mode === 'online' && sess.challengeId) {
      const ch = challenges.find(c => c.id === sess.challengeId);
      if (ch) {
        try { const rec = await replaceRec('challenges', ch.id, { ...ch.value, status: 'done', moves: sess.moves, result, reason }); setChallenges(p => p.map(c => c.id === ch.id ? rec : c)); } catch { /* ignore */ }
      }
      if (sess.opponentId) notify(sess.opponentId, `Your game vs ${me?.value.username} finished ${result} (${reason}).`);
    }
  }, [me, meId, challenges, playSound]); // eslint-disable-line

  const applySessionMove = useCallback((sess: Session, m: Move, opts?: { animMs?: number }): Session => {
    const { states } = replay(sess.moves);
    const cur = states[states.length - 1];
    const next = applyMove(cur, m);
    const moves = [...sess.moves, uciOf(m)];
    const clocks = { ...sess.clocks };
    clocks[cur.turn] += parseTc(sess.tc).inc;
    const fens = [...states, next].map(s => toFEN(s).split(' ').slice(0, 4).join(' '));
    const status = gameStatus(next, fens);
    const nextSess: Session = { ...sess, moves, clocks, result: status.over ? status.result : null, reason: status.reason };
    setAnimOverride(opts?.animMs ?? null);
    setSession(nextSess); setViewIdx(moves.length);
    setSelected(prev => (cur.turn !== sess.userColor ? prev : null)); // keep premove selection during opponent's animation
    setArrows([]); setHighlights([]);
    playSound(inCheck(next) ? 'check' : m.promotion ? 'promote' : m.castle ? 'castle' : m.captured ? 'capture' : 'move');
    if (sess.mode === 'online' && sess.challengeId) {
      const ch = challenges.find(c => c.id === sess.challengeId);
      if (ch) replaceRec('challenges', ch.id, { ...ch.value, moves, status: status.over ? 'done' : 'active', result: status.over ? status.result : null, reason: status.reason })
        .then(rec => setChallenges(p => p.map(c => c.id === ch.id ? rec : c))).catch(() => showToast('Move saved locally — sync failed.'));
    }
    if (status.over) setTimeout(() => finishGame(nextSess, status.result, status.reason), 350);
    return nextSess;
  }, [challenges, finishGame, playSound]);

  const startBotGame = (bot: Bot, colorChoice: 'w' | 'b' | 'random', tc: string, initialMoves: string[] = [], casual = false) => {
    const userColor: Color = colorChoice === 'random' ? (Math.random() < 0.5 ? 'w' : 'b') : colorChoice;
    const { base } = parseTc(tc);
    const sess: Session = {
      id: uid(), mode: 'bot', bot, opponentName: bot.name + (bot.variant ? ` (${bot.variant})` : ''),
      opponentRating: bot.rating, userColor, tc, moves: initialMoves, clocks: { w: base, b: base },
      result: null, reason: '', startedAt: Date.now(), casual,
    };
    savedSessionRef.current = ''; setRatingDelta(null); setQuickAcc(null);
    setSession(sess); setViewIdx(initialMoves.length); setOrientation(userColor); setSelected(null); setArrows([]); setHighlights([]); setPremove(null);
    setGameOverOpen(false); setView('game');
    showToast(`Game vs ${bot.name} (${bot.rating}) — you play ${userColor === 'w' ? 'White' : 'Black'}${isNoTimer(tc) ? ' · no timer ∞' : ''}`);
  };
  const startOnlineGame = (ch: Rec) => {
    const v = ch.value;
    const userColor: Color = v.whiteId === meId ? 'w' : 'b';
    const oppId = userColor === 'w' ? v.blackId : v.whiteId;
    const oppUser = users.find(u => u.id === oppId);
    const cat = catOfTc(v.tc);
    const { base } = parseTc(v.tc);
    const sess: Session = {
      id: 'ch-' + ch.id, mode: 'online', opponentName: oppUser?.value.username || 'Opponent',
      opponentRating: oppUser?.value.ratings?.[cat] || 1200, opponentId: oppId, userColor, tc: v.tc,
      moves: v.moves || [], clocks: { w: base, b: base }, result: v.result || null, reason: v.reason || '',
      challengeId: ch.id, startedAt: Date.now(),
    };
    savedSessionRef.current = v.result ? sess.id : '';
    setRatingDelta(null); setQuickAcc(null);
    setSession(sess); setViewIdx(sess.moves.length); setOrientation(userColor);
    setSelected(null); setArrows([]); setHighlights([]); setPremove(null); setGameOverOpen(false); setView('game');
  };

  /* bot thinking + premove execution.
     Clock safety: natural delay (0.3–1.4s) is capped by remaining time, the
     engine search itself is time-capped, and a watchdog forces an instant
     move if anything stalls — the bot always moves before flagging. */
  useEffect(() => {
    if (!session || session.mode !== 'bot' || session.result || !session.bot) return;
    if (liveState.turn === session.userColor) return;
    setBotThinking(true);
    const bot = session.bot;
    const botColor = opp(session.userColor);
    const remaining = isNoTimer(session.tc) ? Infinity : session.clocks[botColor];
    let delay = 350 + Math.random() * 900 + (bot.variant ? -200 : 0);
    if (remaining < 10000) delay = 60;
    else if (remaining < 30000) delay = Math.min(delay, 250);
    else if (isFinite(remaining)) delay = Math.min(delay, remaining * 0.04);
    const movesAtStart = session.moves.length;
    let moved = false;
    const doMove = (instant: boolean) => {
      if (moved) return;
      try {
        const cur = sessionRef.current;
        if (!cur || cur.result || cur.id !== session.id || cur.moves.length !== movesAtStart) return;
        const { states } = replay(cur.moves);
        const st = states[states.length - 1];
        if (st.turn === cur.userColor) return;
        const clockNow = isNoTimer(cur.tc) ? undefined : cur.clocks[botColor];
        const m = botChooseMove(st, bot, instant ? Math.min(clockNow ?? 2000, 2000) : clockNow);
        moved = true;
        const afterBot = applySessionMove(cur, m);
        setBotThinking(false);
        const pm = premoveRef.current;
        if (pm && !afterBot.result && settingsRef.current.premoves) {
          setPremove(null);
          const { states: s2 } = replay(afterBot.moves);
          const legal = findMove(s2[s2.length - 1], pm.from, pm.to, 'q');
          if (legal) setTimeout(() => { const c2 = sessionRef.current; if (c2 && !c2.result) applySessionMove(c2, legal, { animMs: 100 }); }, 30);
        }
      } catch { setBotThinking(false); }
    };
    const timer = setTimeout(() => doMove(false), Math.max(40, delay));
    const watchdogMs = isFinite(remaining) ? Math.max(300, Math.min(remaining - 400, delay + 2500)) : delay + 4000;
    const watchdog = setTimeout(() => doMove(true), watchdogMs);
    return () => { clearTimeout(timer); clearTimeout(watchdog); setBotThinking(false); };
  }, [session?.moves, session?.result, session?.id]); // eslint-disable-line

  /* premove execution: fires the moment the opponent's move lands */
  useEffect(() => {
    const pm = premoveRef.current;
    if (!pm || !session || session.result || !settingsRef.current.premoves) return;
    const { states } = replay(session.moves);
    const st = states[states.length - 1];
    if (st.turn !== session.userColor) return;
    premoveRef.current = null; setPremove(null);
    const legal = findMove(st, pm.from, pm.to, 'q');
    if (!legal) return; // premove no longer legal -> cancelled, like chess.com
    const movesAt = session.moves.length;
    const t = setTimeout(() => {
      const cur = sessionRef.current;
      if (cur && !cur.result && cur.moves.length === movesAt) applySessionMove(cur, legal, { animMs: 60 });
    }, 20);
    return () => clearTimeout(t);
  }, [session?.moves, session?.result, session?.id]); // eslint-disable-line

  /* clocks */
  useEffect(() => {
    if (!session || session.result || view !== 'game' || isNoTimer(session.tc)) return;
    const iv = setInterval(() => {
      const cur = sessionRef.current;
      if (!cur || cur.result) return;
      const { states } = replay(cur.moves);
      const turn = states[states.length - 1].turn;
      const clocks = { ...cur.clocks, [turn]: cur.clocks[turn] - 100 };
      if (clocks[turn] <= 0) {
        clocks[turn] = 0;
        const flagged = { ...cur, clocks };
        setSession(flagged);
        finishGame(flagged, turn === 'w' ? '0-1' : '1-0', 'Time out');
        return;
      }
      setSession({ ...cur, clocks });
    }, 100);
    return () => clearInterval(iv);
  }, [session?.id, session?.result, view]); // eslint-disable-line

  /* online sync: Supabase Realtime push (instant, if replication is enabled
     for app_records) + 450ms poll of ONLY this game record as fallback.
     Old code polled every 3000ms and downloaded every challenge = the delay. */
  useEffect(() => {
    if (!session || session.mode !== 'online' || session.result || !session.challengeId) return;
    const challengeId = session.challengeId;
    let busy = false;
    const applyRemote = (value: any) => {
      const cur = sessionRef.current;
      if (!cur || cur.result || !value) return;
      setChallenges(prev => prev.map(c => c.id === challengeId ? { ...c, value } : c));
      const moves: string[] = value.moves || [];
      if (moves.length > cur.moves.length) {
        const next = { ...cur, moves };
        setSession(next); setViewIdx(moves.length); playSound('move');
        const { states } = replay(moves);
        const status = gameStatus(states[states.length - 1]);
        if (status.over) finishGame(next, status.result, status.reason);
        else if (value.result) finishGame(next, value.result, value.reason || 'Resignation');
      } else if (value.result) {
        finishGame(cur, value.result, value.reason || 'Resignation');
      }
    };
    const poll = async () => {
      if (busy) return; busy = true;
      try { const ch = await getRec('challenges', challengeId); if (ch) applyRemote(ch.value); }
      catch { /* offline */ } finally { busy = false; }
    };
    poll();
    const iv = setInterval(poll, 450);
    let channel: any = null;
    try {
      channel = supabase.channel('game-' + challengeId)
        .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'app_records', filter: 'id=eq.' + challengeId },
          (payload: any) => applyRemote(payload.new?.value))
        .subscribe();
    } catch { /* realtime unavailable, polling covers it */ }
    return () => { clearInterval(iv); if (channel) supabase.removeChannel(channel); };
  }, [session?.id, session?.result]); // eslint-disable-line

  /* waiting room polling */
  useEffect(() => {
    if (!waitingId) return;
    let busy = false;
    const poll = async () => {
      if (busy) return; busy = true;
      try {
        const ch = await getRec('challenges', waitingId);
        if (ch && ch.value.status === 'active') {
          setChallenges(prev => prev.some(c => c.id === ch.id) ? prev.map(c => c.id === ch.id ? ch : c) : [...prev, ch]);
          setWaitingId(null); showToast('Opponent found!'); startOnlineGame(ch);
        }
      } catch { /* offline */ } finally { busy = false; }
    };
    poll();
    const iv = setInterval(poll, 800);
    return () => clearInterval(iv);
  }, [waitingId]); // eslint-disable-line

  /* ---- board interaction ---- */
  type Ctx = { state: CState; orientation: Color; moveColor: Color | 'both' | null; attempt: (from: number, to: number, promo: PT) => boolean; premoveColor?: Color };
  const gameAttempt = (from: number, to: number, promo: PT): boolean => {
    const cur = sessionRef.current; if (!cur || cur.result) return false;
    const { states } = replay(cur.moves);
    const st = states[states.length - 1];
    if (st.turn !== cur.userColor) return false;
    const m = findMove(st, from, to, promo);
    if (!m) { playSound('illegal'); return false; }
    if (settings.confirmMove) { setConfirmPending({ from, to, promo }); return true; }
    applySessionMove(cur, m);
    return true;
  };
  const solvePuzzle = () => {
    setPuzzleStatus('solved'); playSound('end');
    const already = me?.value.solvedPuzzleIds?.includes(puzzle.id);
    if (!puzzleFailedRef.current) setStreak(s => s + 1);
    if (me && !already) {
      const myRating = me.value.puzzleRating || 1000;
      const delta = puzzleFailedRef.current ? 0 : Math.max(4, Math.min(24, Math.round(12 + (puzzle.rating - myRating) / 40)));
      const solvedIds = [...(me.value.solvedPuzzleIds || []), puzzle.id].slice(-1000);
      updateMe({
        solvedPuzzleIds: solvedIds,
        puzzlesSolved: solvedIds.length,
        puzzleStreak: Math.max(me.value.puzzleStreak || 0, streak + 1),
        puzzleRating: myRating + delta,
      });
      if (delta) showToast(`Puzzle solved! Puzzle rating ${myRating} → ${myRating + delta}`);
    }
  };
  const puzzleAttempt = (from: number, to: number, promo: PT): boolean => {
    if (puzzleStatus !== 'playing') return false;
    const expected = puzzle.solution[puzzleStep];
    const m = findMove(puzzleState, from, to, promo);
    if (!m) return false;
    const attacker = parseFEN(puzzle.fen).turn;
    const ns = applyMove(puzzleState, m);
    const isMateNow = legalMoves(ns).length === 0 && inCheck(ns);
    let accepted = !!expected && (uciOf(m) === expected || (expected.length === 5 && uciOf(m).slice(0, 4) === expected.slice(0, 4)));
    let mateReply: string | null = null;
    if (!accepted && puzzle.mateIn && puzzle.mateIn > 1) {
      // Accept ANY move that still forces mate in the remaining moves.
      const pliesLeft = puzzle.mateIn * 2 - 1 - puzzleStep; // including this move
      if (isMateNow) accepted = true;
      else if (pliesLeft >= 3) {
        const line = findMate(ns, attacker, pliesLeft - 1);
        if (line && line.length >= 1) { accepted = true; mateReply = line[0]; }
      }
    }
    if (!accepted && isMateNow) accepted = true;
    if (accepted) {
      setPuzzleState(ns); playSound(m.promotion ? 'promote' : m.captured ? 'capture' : 'move');
      setPuzzleHintLevel(0);
      const nextStep = puzzleStep + 1;
      if (isMateNow || nextStep >= puzzle.solution.length) {
        setPuzzleStep(nextStep);
        solvePuzzle();
      } else {
        setPuzzleStep(nextStep + 1);
        const replyUci = mateReply || puzzle.solution[nextStep];
        setTimeout(() => {
          const reply = moveFromUci(ns, replyUci);
          if (reply) { setPuzzleState(applyMove(ns, reply)); playSound('move'); }
        }, 550);
      }
      return true;
    }
    if (!puzzleFailedRef.current) {
      puzzleFailedRef.current = true;
      setStreak(0);
      if (me && !me.value.solvedPuzzleIds?.includes(puzzle.id)) {
        const myRating = me.value.puzzleRating || 1000;
        const delta = Math.max(4, Math.min(20, Math.round(10 + (myRating - puzzle.rating) / 50)));
        updateMe({ puzzleRating: Math.max(100, myRating - delta) });
      }
    }
    setPuzzleStatus('failed'); playSound('illegal');
    return false;
  };
  const markLearned = useCallback((openingName: string, lineName: string) => {
    if (!me) return;
    const progress = { ...(me.value.openingProgress || {}) };
    const done: string[] = progress[openingName] || [];
    if (!done.includes(lineName)) {
      progress[openingName] = [...done, lineName];
      updateMe({ openingProgress: progress });
    }
  }, [me]); // eslint-disable-line
  const learnAttempt = (from: number, to: number, promo: PT): boolean => {
    if (learnTab === 'lines') return false;
    const m = findMove(learnState, from, to, promo);
    if (!m) return false;
    const uci = uciOf(m);
    const san = sanOf(learnState, m);
    if (learnTab === 'trainer') {
      if (learnState.turn !== learnOpening.side) return false;
      const expected = learnLineUcis[learnPath.length];
      if (uci !== expected) {
        setLearnMistakes(x => x + 1);
        setTrainerTries(t => t + 1);
        setTrainerScore(s => ({ ...s, wrong: s.wrong + 1, streak: 0 }));
        setLearnFlash({ kind: 'bad', key: Date.now() });
        setLearnMsg(trainerTries + 1 >= 2
          ? 'Not the book move — follow the green hint arrow.'
          : 'Not the book move. Think about the opening ideas and try again.');
        playSound('illegal');
        return false;
      }
      setTrainerTries(0);
      setTrainerScore(s => ({ correct: s.correct + 1, wrong: s.wrong, streak: s.streak + 1 }));
      setLearnFlash({ kind: 'good', key: Date.now() });
      setLearnPath([...learnPath, uci]);
      setLearnMsg(`✓ ${san} — ${explainBookMove(san, learnState, learnOpening)}`);
      playSound(m.promotion ? 'promote' : m.captured ? 'capture' : 'move');
      return true;
    }
    // Explore: either side may move, but only along book continuations of this opening.
    const inBook = learnOpening.lines.some(l => {
      const ucis = bookLineUcis(learnOpening, l);
      return ucis.length > learnPath.length && ucis[learnPath.length] === uci
        && learnPath.every((u, i) => ucis[i] === u);
    });
    if (!inBook) {
      setLearnFlash({ kind: 'bad', key: Date.now() });
      setLearnMsg(`${san} leaves the book — pick one of the continuations on the right.`);
      playSound('illegal');
      return false;
    }
    const newPath = [...learnPath, uci];
    const idx = learnOpening.lines.findIndex(l => {
      const ucis = bookLineUcis(learnOpening, l);
      return newPath.every((u, i) => ucis[i] === u);
    });
    if (idx >= 0) setLearnLineIdx(idx);
    setLearnPath(newPath);
    setLearnMsg(`${san} — ${explainBookMove(san, learnState, learnOpening)}`);
    playSound(m.promotion ? 'promote' : m.captured ? 'capture' : 'move');
    return true;
  };
  /* Opening trainer: auto-play the opponent's book reply; mark line complete. */
  useEffect(() => {
    if (view !== 'learn' || learnScreen !== 'detail' || learnTab !== 'trainer') return;
    if (learnPath.length >= learnLineUcis.length) {
      if (learnPath.length > 0) {
        setLearnMsg(`🏁 Line complete: ${learnOpening.name} — ${learnLine.name}. Pick another variation or play vs a bot from here!`);
        if (me) {
          const progress = { ...(me.value.openingProgress || {}) };
          const done: string[] = progress[learnOpening.name] || [];
          if (!done.includes(learnLine.name)) {
            progress[learnOpening.name] = [...done, learnLine.name];
            updateMe({ openingProgress: progress });
          }
        }
      }
      return;
    }
    if (learnState.turn === learnOpening.side) return;
    if (!learnPath.every((u, i) => learnLineUcis[i] === u)) return;
    const timer = setTimeout(() => {
      const nextUci = learnLineUcis[learnPath.length];
      const m = moveFromUci(learnState, nextUci);
      if (m) {
        setLearnPath([...learnPath, nextUci]);
        setLearnMsg(`${sanOf(learnState, m)} — ${explainBookMove(sanOf(learnState, m), learnState, learnOpening)}`);
        playSound(m.captured ? 'capture' : 'move');
      }
    }, 600);
    return () => clearTimeout(timer);
  }, [view, learnPath, learnLineIdx, learnOpeningIdx, learnScreen, learnTab]); // eslint-disable-line
  const analysisAttempt = (from: number, to: number, promo: PT): boolean => {
    const st = analysis.states[analysis.idx];
    const m = findMove(st, from, to, promo);
    if (!m) return false;
    const states = [...analysis.states.slice(0, analysis.idx + 1), applyMove(st, m)];
    const sans = [...analysis.sans.slice(0, analysis.idx), sanOf(st, m)];
    const ucis = [...analysis.ucis.slice(0, analysis.idx), uciOf(m)];
    setAnalysis({ states, sans, ucis, idx: analysis.idx + 1 });
    playSound(m.promotion ? 'promote' : m.castle ? 'castle' : m.captured ? 'capture' : 'move');
    return true;
  };
  const variationAttempt = (from: number, to: number, promo: PT): boolean => {
    if (!variation) return false;
    const st = variation.states[variation.idx];
    const m = findMove(st, from, to, promo);
    if (!m) return false;
    const states = [...variation.states.slice(0, variation.idx + 1), applyMove(st, m)];
    const sans = [...variation.sans.slice(0, variation.idx), sanOf(st, m)];
    setVariation({ states, sans, idx: variation.idx + 1 });
    playSound(m.promotion ? 'promote' : m.castle ? 'castle' : m.captured ? 'capture' : 'move');
    return true;
  };
  const getCtx = (): Ctx => {
    if (view === 'game' && session) {
      const atLive = displayIdx === session.moves.length;
      return {
        state: sessionStates[displayIdx], orientation,
        moveColor: atLive && !session.result && liveState.turn === session.userColor ? session.userColor : null,
        premoveColor: settings.premoves && atLive && !session.result && liveState.turn !== session.userColor ? session.userColor : undefined,
        attempt: gameAttempt,
      };
    }
    if (view === 'puzzles') return { state: puzzleState, orientation: parseFEN(puzzle.fen).turn, moveColor: puzzleState.turn, attempt: puzzleAttempt };
    if (view === 'learn') return {
      state: learnState,
      orientation: learnFlip ? opp(learnOpening.side) : learnOpening.side,
      moveColor: learnScreen !== 'detail' || learnTab === 'lines' ? null : learnTab === 'explore' ? 'both' : learnOpening.side,
      attempt: learnAttempt,
    };
    if (view === 'analysis') return { state: analysis.states[analysis.idx], orientation, moveColor: 'both', attempt: analysisAttempt };
    if (view === 'review' && review) {
      if (variation) return { state: variation.states[variation.idx], orientation, moveColor: 'both', attempt: variationAttempt };
      return { state: review.states[reviewIdx], orientation, moveColor: null, attempt: () => false };
    }
    return { state: startState(), orientation: 'w', moveColor: null, attempt: () => false };
  };
  const ctx = getCtx();
  const targets = useMemo(() => {
    if (selected === null) return [];
    const piece = ctx.state.board[selected];
    if (!piece) return [];
    if (ctx.moveColor && (ctx.moveColor === 'both' || piece.c === ctx.moveColor) && piece.c === ctx.state.turn)
      return legalMoves(ctx.state).filter(m => m.from === selected);
    if (ctx.premoveColor && piece.c === ctx.premoveColor)
      return pseudoMoves({ ...ctx.state, turn: piece.c }, piece.c).filter(m => m.from === selected);
    return [];
  }, [selected, ctx.state, ctx.moveColor, ctx.premoveColor]); // eslint-disable-line

  const dragRef = useRef<{
    from: number; piece: Piece | null; canDrag: boolean; active: boolean;
    startX: number; startY: number; rect: DOMRect | null; orient: Color;
    longTimer: any; longPressed: boolean; arrowFrom: number | null;
    el: HTMLElement | null; lastX: number; lastY: number;
  }>({ from: -1, piece: null, canDrag: false, active: false, startX: 0, startY: 0, rect: null, orient: 'w', longTimer: null, longPressed: false, arrowFrom: null, el: null, lastX: 0, lastY: 0 });
  const tryAttempt = (from: number, to: number, viaDrag = false) => {
    const piece = ctx.state.board[from];
    if (!piece) return false;
    const isPromo = piece.t === 'p' && (rankOf(to) === 0 || rankOf(to) === 7);
    if (ctx.premoveColor && piece.c === ctx.premoveColor && ctx.state.turn !== piece.c) {
      if (!targets.some(m => m.from === from && m.to === to)) return false;
      setPremove({ from, to }); setSelected(null); return true;
    }
    if (isPromo && (viaDrag || !settings.autoQueen)) { setPromoPending({ from, to }); return true; }
    const ok = ctx.attempt(from, to, 'q');
    if (ok) { setSelected(null); if (viaDrag) setSuppressAnimKey(k => k + 1); } // dragged drop lands instantly, no slide
    return ok;
  };
  const squareAt = (clientX: number, clientY: number, givenRect?: DOMRect): number | null => {
    const rect = givenRect || dragRef.current.rect;
    if (!rect) return null;
    const x = (clientX - rect.left) / rect.width, y = (clientY - rect.top) / rect.height;
    if (x < 0 || x >= 1 || y < 0 || y >= 1) return null;
    const cf = Math.floor(x * 8), cr = Math.floor(y * 8);
    const f = dragRef.current.orient === 'w' ? cf : 7 - cf;
    const r = dragRef.current.orient === 'w' ? cr : 7 - cr;
    return r * 8 + f;
  };
  const snapBack = () => {
    const d = dragRef.current;
    if (!d.piece) { setDrag(null); return; }
    const rect = d.el?.getBoundingClientRect() || d.rect;
    if (!rect) { setDrag(null); return; }
    const square = rect.width / 8;
    const f = d.orient === 'w' ? fileOf(d.from) : 7 - fileOf(d.from);
    const r = d.orient === 'w' ? rankOf(d.from) : 7 - rankOf(d.from);
    const ox = (f + 0.5) * square, oy = (r + 0.5) * square; // board-relative origin center
    const seq = ++snapSeqRef.current;
    setDrag(prev => prev ? { ...prev, x: d.lastX, y: d.lastY, size: square, returning: true } : null);
    requestAnimationFrame(() => {
      if (snapSeqRef.current !== seq) return;
      setDrag(prev => prev?.returning ? { ...prev, x: ox, y: oy } : prev);
      setTimeout(() => { if (snapSeqRef.current === seq) setDrag(prev => (prev?.returning ? null : prev)); }, 165);
    });
  };
  const onBoardDown = (sq: number, e: React.PointerEvent) => {
    e.preventDefault();
    try { (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId); } catch { /* ignore */ }
    if (e.button === 2) {
      if (premove) setPremove(null);
      dragRef.current.arrowFrom = sq;
      return;
    }
    if (e.button !== 0) return;
    setArrows([]); setHighlights([]);
    snapSeqRef.current++;
    if (drag?.returning) setDrag(null);
    const piece = ctx.state.board[sq];
    const canSelect = !!(piece && ((ctx.moveColor && (ctx.moveColor === 'both' || piece.c === ctx.moveColor) && piece.c === ctx.state.turn) || (ctx.premoveColor && piece.c === ctx.premoveColor)));
    // Click-to-move: a piece is already selected and this square is a legal target
    const selPiece = selected !== null ? ctx.state.board[selected] : null;
    if (selected !== null && sq !== selected && targets.some(m => m.to === sq) && !(canSelect && piece && selPiece && piece.c === selPiece.c)) {
      tryAttempt(selected, sq);
      dragRef.current = { ...dragRef.current, from: -1, piece: null, canDrag: false, active: false, arrowFrom: null };
      return;
    }
    if (premove && !canSelect) setPremove(null); // click elsewhere cancels premove
    const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
    dragRef.current = {
      from: sq, piece: canSelect ? piece : null, canDrag: canSelect, active: false,
      startX: e.clientX, startY: e.clientY, rect, orient: ctx.orientation,
      longTimer: null, longPressed: false, arrowFrom: null,
      el: e.currentTarget as HTMLElement, lastX: e.clientX - rect.left, lastY: e.clientY - rect.top,
    };
    if (e.pointerType === 'touch') {
      dragRef.current.longTimer = setTimeout(() => {
        if (!dragRef.current.active) {
          dragRef.current.longPressed = true;
          setHighlights(h => h.includes(sq) ? h.filter(x => x !== sq) : [...h, sq]);
        }
      }, 550);
    }
    if (canSelect) setSelected(sq); else setSelected(null);
  };
  const onBoardMove = (e: React.PointerEvent) => {
    const d = dragRef.current;
    if (!d.canDrag || !d.piece) return;
    // Board-relative coordinates, recomputed fresh every move: correct under
    // scroll, sidebar, zoom, DPR and board flip. Piece center = cursor.
    const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    const square = rect.width / 8;
    if (!d.active) {
      if (Math.hypot(e.clientX - d.startX, e.clientY - d.startY) < 4) return;
      d.active = true;
      if (d.longTimer) clearTimeout(d.longTimer);
      if (d.longPressed) { d.longPressed = false; setHighlights(h => h.filter(x => x !== d.from)); }
      d.rect = rect; d.lastX = x; d.lastY = y;
      setDrag({ piece: d.piece, x, y, from: d.from, size: square });
    } else {
      d.rect = rect; d.lastX = x; d.lastY = y;
      if (dragElRef.current) {
        // Direct DOM transform: no React re-render lag or position reset
        dragElRef.current.style.width = `${square}px`;
        dragElRef.current.style.height = `${square}px`;
        dragElRef.current.style.transform = `translate(${x - (square / 2) * 1.08}px,${y - (square / 2) * 1.08}px) scale(1.08)`;
      }
    }
    const hover = squareAt(e.clientX, e.clientY, rect);
    setDragHover(prev => (prev === hover ? prev : hover));
  };
  const endDrag = (sq: number) => {
    const d = dragRef.current;
    if (d.longTimer) clearTimeout(d.longTimer);
    const wasActive = d.active;
    const from = d.from;
    d.active = false; d.canDrag = false;
    setDragHover(null);
    if (!wasActive) return; // plain click: selection stays as-is
    if (sq >= 0 && sq !== from && targets.some(m => m.from === from && m.to === sq)) {
      if (tryAttempt(from, sq, true)) setDrag(null);
      else snapBack(); // e.g. wrong puzzle/learn move: glide home
    } else {
      snapBack(); // illegal square, same square, or off-board: glide home, keep selection
    }
  };
  const onBoardUp = (sq: number, e: React.PointerEvent) => {
    e.preventDefault();
    if (e.button === 2) {
      const from = dragRef.current.arrowFrom;
      if (from !== null && sq >= 0 && from !== sq) setArrows(a => a.some(x => x.from === from && x.to === sq) ? a.filter(x => !(x.from === from && x.to === sq)) : [...a, { from, to: sq }]);
      else if (from !== null && from === sq) setHighlights(h => h.includes(sq) ? h.filter(x => x !== sq) : [...h, sq]);
      dragRef.current.arrowFrom = null;
      return;
    }
    if (e.button !== 0) return;
    endDrag(sq);
  };
  const onBoardCancel = () => {
    if (dragRef.current.longTimer) clearTimeout(dragRef.current.longTimer);
    const wasActive = dragRef.current.active;
    dragRef.current.active = false; dragRef.current.canDrag = false;
    setDragHover(null);
    if (wasActive) snapBack(); else setDrag(null);
  };
  const boardProps = (state: CState, orient: Color, lastUci: string | null, moveCount: number, bestArrow: Arrow | null = null, badge: { sq: number; cls: Classif } | null = null) => ({
    state, orientation: orient, selected, targets, premove, arrows, highlights, bestArrow, badge,
    lastMove: lastUci ? { from: parseSq(lastUci.slice(0, 2)), to: parseSq(lastUci.slice(2, 4)) } : null,
    theme: settings.boardTheme, pieceSet: settings.pieceSet, coordinates: settings.coordinates,
    animMs: settings.animSpeed === 'instant' ? 0 : (animOverride ?? ANIM_MS[settings.animSpeed] ?? 180),
    moveCount, drag, dragHover, dragElRef, suppressKey: suppressAnimKey,
    onDown: onBoardDown, onUp: onBoardUp, onMove: onBoardMove, onCancel: onBoardCancel,
  });

  /* ---- review ---- */
  const runReview = async (moves: string[], whiteName: string, blackName: string, result: string, whiteRating?: number, blackRating?: number) => {
    if (!moves.length) { showToast('No moves to review yet.'); return; }
    setView('review'); setReview(null); setVariation(null); setReviewProgress(0);
    const { states, sans } = replay(moves);
    let reviews: MoveReview[] = [];
    let evals: number[] = [];
    let engineName = 'Stockfish (live, in your browser)';
    const sf = await buildStockfishReview(moves, states, sans, pct => setReviewProgress(pct)).catch(() => null);
    if (sf && sf.reviews.length) {
      reviews = sf.reviews; evals = sf.evals;
    } else {
      engineName = 'RelChess engine (Stockfish unavailable)';
      setReviewProgress(0);
      for (let i = 0; i < moves.length; i++) {
        const m = moveFromUci(states[i], moves[i]); if (!m) break;
        const { review: r, evalBeforeWhite } = analyzePosition(states[i], m, 6, i, sans);
        if (i === 0) evals.push(evalBeforeWhite);
        reviews.push(r); evals.push(r.evalAfter);
        setReviewProgress(Math.round(((i + 1) / moves.length) * 100));
        await new Promise(res => setTimeout(res, 0)); // yield so progress paints
      }
    }
    setReview({
      moves, sans, states, evals, reviews,
      accW: accuracyOf(reviews, 'w'), accB: accuracyOf(reviews, 'b'),
      whiteName, blackName, result, opening: openingName(sans), whiteRating, blackRating,
      engineDepth: Math.max(0, ...reviews.map(r => r.depth)),
      engineNodes: reviews.reduce((a, r) => a + r.nodes, 0),
      engineName,
    });
    setReviewIdx(moves.length); setReviewProgress(null); setSelected(null);
  };
  const reviewCurrentGame = () => {
    if (!session) return;
    const white = session.userColor === 'w' ? (me?.value.username || 'You') : session.opponentName;
    const black = session.userColor === 'b' ? (me?.value.username || 'You') : session.opponentName;
    const myRating = me ? me.value.ratings[catOfTc(session.tc)] : undefined;
    setGameOverOpen(false);
    runReview(session.moves, white, black, session.result || '*',
      session.userColor === 'w' ? myRating : session.opponentRating,
      session.userColor === 'b' ? myRating : session.opponentRating);
  };

  /* Keyboard move navigation — never scrolls the page. */
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT')) return;
      if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key)) return;
      if (view === 'review' && review && !variation) {
        e.preventDefault();
        setReviewIdx(i => e.key === 'ArrowLeft' ? Math.max(0, i - 1) : e.key === 'ArrowRight' ? Math.min(review.moves.length, i + 1) : e.key === 'Home' ? 0 : review.moves.length);
      } else if (view === 'game' && session) {
        e.preventDefault();
        setViewIdx(i => e.key === 'ArrowLeft' ? Math.max(0, i - 1) : e.key === 'ArrowRight' ? Math.min(session.moves.length, i + 1) : e.key === 'Home' ? 0 : session.moves.length);
      } else if (view === 'analysis') {
        e.preventDefault();
        setAnalysis(a => ({ ...a, idx: e.key === 'ArrowLeft' ? Math.max(0, a.idx - 1) : e.key === 'ArrowRight' ? Math.min(a.sans.length, a.idx + 1) : e.key === 'Home' ? 0 : a.sans.length }));
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [view, review, variation, session]);

  const copyText = (text: string, label: string) => {
    const ta = document.createElement('textarea');
    ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
    document.body.appendChild(ta); ta.select();
    try { document.execCommand('copy'); showToast(`${label} copied`); } catch { showToast('Copy failed — select the text manually.'); }
    document.body.removeChild(ta);
  };

  const navTo = (v: View) => { setView(v); setSelected(null); setArrows([]); setHighlights([]); setShowBell(false); setAnimOverride(null); };
  /* <main> is the app's scroll container (the host frame does not scroll the
     page), so reset its scroll position whenever the screen changes. */
  useEffect(() => { mainScrollRef.current?.scrollTo({ top: 0 }); }, [view]);
  const guestGate = (title: string) => (
    <div className={`${card} anim-fadeUp mx-auto max-w-md text-center`}>
      <div className="text-5xl">♟️</div>
      <h2 className="font-display mt-3 text-2xl font-extrabold">{title}</h2>
      <p className="mt-2 text-[var(--muted)]">Guests can play bots right away. Create a free profile to unlock online play, puzzles, friends, ratings and more.</p>
      <button className={`${btnGreen} mt-5 w-full`} onClick={() => navTo('profile')}>Create profile</button>
      <button className={`${btnGhost} mt-2 w-full`} onClick={() => navTo('bots')}>Play a bot instead</button>
    </div>
  );

  const myNotifications = notifications.filter(n => n.value.toId === meId).sort((a, b) => b.value.ts - a.value.ts);
  const unread = myNotifications.filter(n => !n.value.read).length;
  const incomingChallenges = challenges.filter(c => c.value.toId === meId && c.value.status === 'waiting');
  const openChallenges = challenges.filter(c => !c.value.toId && c.value.status === 'waiting' && c.value.fromId !== meId);
  const myActiveGames = challenges.filter(c => c.value.status === 'active' && (c.value.whiteId === meId || c.value.blackId === meId));
  const friendRelations = relations.filter(r => r.value.fromId === meId || r.value.toId === meId);
  const pendingIncoming = friendRelations.filter(r => r.value.status === 'pending' && r.value.toId === meId);
  const pendingOutgoing = friendRelations.filter(r => r.value.status === 'pending' && r.value.fromId === meId);
  const friendIds = friendRelations.filter(r => r.value.status === 'accepted').map(r => r.value.fromId === meId ? r.value.toId : r.value.fromId);
  const myGames = games.filter(g => g.value.whiteId === meId || g.value.blackId === meId).sort((a, b) => b.value.ts - a.value.ts);

  const NAV: { id: View; label: string; icon: any }[] = [
    { id: 'play', label: 'Play', icon: Play }, { id: 'bots', label: 'Bots', icon: Bot },
    { id: 'puzzles', label: 'Puzzles', icon: Puzzle }, { id: 'learn', label: 'Learn', icon: GraduationCap },
    { id: 'friends', label: 'Friends', icon: Users }, { id: 'leaderboard', label: 'Leaderboard', icon: Trophy },
    { id: 'profile', label: 'Profile', icon: User },
  ];
  const viewTitle: Record<string, string> = {
    play: 'Play', bots: 'Play Bots', puzzles: 'Puzzles', learn: 'Learn', friends: 'Friends',
    leaderboard: 'Leaderboard', profile: me ? me.value.username : 'Profile', settings: 'Settings',
    game: session ? `vs ${session.opponentName}` : 'Game', review: 'Game Review', analysis: 'Analysis',
  };

  return (
    <div data-safe-area-inset-root className="h-[100dvh] overflow-clip bg-[var(--bg)] text-[var(--text)]"
      style={{ boxSizing: 'border-box', paddingTop: 'var(--safe-area-inset-top)' }}>
      <div className="mx-auto flex h-full min-h-0 max-w-[1400px]">
        {/* Sidebar (desktop) */}
        <aside className="scroll-panel hidden min-h-0 w-[212px] shrink-0 flex-col overflow-y-auto bg-[var(--surface)] px-3 py-4 lg:flex">
          <div className="flex items-center gap-2 px-2">
            <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-[var(--green)] text-2xl text-white">♞</span>
            <span className="font-display text-[22px] font-black tracking-tight">Rel<span className="text-[var(--green)]">Chess</span></span>
          </div>
          <nav className="mt-6 flex flex-col gap-1">
            {NAV.map(n => (
              <button key={n.id} onClick={() => navTo(n.id)}
                className={`flex items-center gap-3 rounded-lg px-3 py-2.5 text-left font-bold transition hover:bg-[var(--surface3)] ${view === n.id || (n.id === 'play' && view === 'game') ? 'bg-[var(--surface3)] text-white' : 'text-[var(--muted)]'}`}>
                <n.icon className="h-5 w-5" />{n.label}
                {n.id === 'friends' && pendingIncoming.length > 0 && <span className="ml-auto rounded-full bg-[var(--red)] px-2 text-xs font-extrabold text-white">{pendingIncoming.length}</span>}
              </button>
            ))}
            <button onClick={() => navTo('analysis')} className={`flex items-center gap-3 rounded-lg px-3 py-2.5 text-left font-bold transition hover:bg-[var(--surface3)] ${view === 'analysis' ? 'bg-[var(--surface3)] text-white' : 'text-[var(--muted)]'}`}>
              <Brain className="h-5 w-5" />Analysis
            </button>
            <button onClick={() => navTo('settings')} className={`flex items-center gap-3 rounded-lg px-3 py-2.5 text-left font-bold transition hover:bg-[var(--surface3)] ${view === 'settings' ? 'bg-[var(--surface3)] text-white' : 'text-[var(--muted)]'}`}>
              <SettingsIcon className="h-5 w-5" />Settings
            </button>
          </nav>
          <div className="mt-auto">
            {me ? (
              <button onClick={() => navTo('profile')} className="flex w-full items-center gap-2.5 rounded-lg px-2 py-2 text-left hover:bg-[var(--surface3)]">
                {me.value.avatarUrl ? <img src={me.value.avatarUrl} alt="" className="h-10 w-10 rounded-lg object-cover" /> : <span className="flex h-10 w-10 items-center justify-center rounded-lg text-xl" style={{ background: me.value.banner || '#45423e' }}>{me.value.avatar}</span>}
                <span className="min-w-0">
                  <span className="block truncate font-bold [overflow-wrap:anywhere]">{me.value.username}</span>
                  <span className="block text-xs text-[var(--muted)]">Blitz {me.value.ratings.Blitz}{me.value.gamesCount.Blitz < 15 ? '?' : ''}</span>
                </span>
              </button>
            ) : (
              <button className={`${btnGreen} w-full`} onClick={() => navTo('profile')}>Create profile</button>
            )}
          </div>
        </aside>

        <main ref={mainScrollRef} className="h-full min-h-0 min-w-0 flex-1 touch-pan-y overflow-y-auto overscroll-contain px-3 pb-28 pt-3 sm:px-5 lg:pb-10 lg:pt-5">
          {/* Mobile header */}
          <header className="mb-3 flex items-center gap-2 lg:hidden">
            <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-[var(--green)] text-xl text-white">♞</span>
            <span className="font-display text-xl font-black">Rel<span className="text-[var(--green)]">Chess</span></span>
            <div className="ml-auto flex items-center gap-1">
              <button aria-label="Leaderboard" className="rounded-lg p-2 hover:bg-[var(--surface)]" onClick={() => navTo('leaderboard')}><Trophy className="h-5 w-5" /></button>
              <button aria-label="Settings" className="rounded-lg p-2 hover:bg-[var(--surface)]" onClick={() => navTo('settings')}><SettingsIcon className="h-5 w-5" /></button>
              <BellButton unread={unread} onClick={() => setShowBell(s => !s)} />
            </div>
          </header>
          <div className="mb-4 flex flex-wrap items-center gap-3">
            <h1 className="font-display text-[clamp(24px,5vw,34px)] font-black leading-tight [overflow-wrap:anywhere]">{viewTitle[view]}</h1>
            <div className="ml-auto hidden items-center gap-2 lg:flex">
              {offline && <span className="rounded-full bg-[#5a4632] px-3 py-1 text-xs font-bold text-[#f0c9a0]">Storage offline — bots & review still work</span>}
              <BellButton unread={unread} onClick={() => setShowBell(s => !s)} />
            </div>
          </div>
          {offline && <div className="mb-3 rounded-lg bg-[#5a4632] px-3 py-2 text-sm font-semibold text-[#f0c9a0] lg:hidden">Storage offline — bots & review still work.</div>}

          {showBell && (
            <div className={`${card} anim-pop relative z-30 mb-4`}>
              <div className="flex items-center justify-between">
                <h2 className="font-display text-lg font-extrabold">Notifications</h2>
                <button className="rounded p-1 hover:bg-[var(--surface3)]" aria-label="Close notifications" onClick={() => setShowBell(false)}><X className="h-5 w-5" /></button>
              </div>
              {!me && <p className="mt-2 text-sm text-[var(--muted)]">Create a profile to get notifications.</p>}
              {me && myNotifications.length === 0 && <p className="mt-2 text-sm text-[var(--muted)]">Nothing yet.</p>}
              <div className="mt-2 flex flex-col gap-1">
                {myNotifications.slice(0, 12).map(n => (
                  <button key={n.id} className={`rounded-lg px-3 py-2 text-left text-sm [overflow-wrap:anywhere] ${n.value.read ? 'text-[var(--muted)]' : 'bg-[var(--surface3)] font-semibold'}`}
                    onClick={async () => {
                      try { const rec = await replaceRec('notifications', n.id, { ...n.value, read: true }); setNotifications(p => p.map(x => x.id === n.id ? rec : x)); } catch { /* ignore */ }
                    }}>
                    {n.value.text}
                  </button>
                ))}
              </div>
            </div>
          )}

          {view === 'play' && <PlayView {...{ me, navTo, challenges, openChallenges, incomingChallenges, myActiveGames, users, waitingId, setWaitingId, reloadAll, startOnlineGame, showToast, notify, guestGate, settings, boardProps, startBotGame }} />}
          {view === 'bots' && <BotsView startBotGame={startBotGame} me={me} />}
          {view === 'game' && session && (
            <GameView {...{ session, sessionSans, sessionStates, displayIdx, setViewIdx, orientation, setOrientation, settings, boardProps, me, botThinking, premove, setPremove, confirmPending, setConfirmPending, applySessionMove, finishGame, showToast, navTo, reviewCurrentGame, copyText, startBotGame, setGameOverOpen, gameOverOpen, quickAcc, ratingDelta, challenges, setChallenges, notify, runReview }} />
          )}
          {view === 'game' && !session && (
            <div className={`${card} mx-auto max-w-md text-center`}>
              <p className="text-[var(--muted)]">No game in progress.</p>
              <button className={`${btnGreen} mt-4 w-full`} onClick={() => navTo('bots')}>Play a bot</button>
            </div>
          )}
          {view === 'review' && (
            <ReviewView {...{ review, reviewIdx, setReviewIdx, reviewProgress, coachId, setCoachId, variation, setVariation, boardProps, orientation, setOrientation, copyText, navTo, showToast, runReview }} />
          )}
          {view === 'analysis' && (
            <AnalysisView {...{ analysis, setAnalysis, boardProps, orientation, setOrientation, copyText, runReview, showToast }} />
          )}
          {view === 'puzzles' && (!me ? guestGate('Puzzles') : (
            <PuzzlesView {...{ puzzle, loadPuzzle, puzzleState, puzzleStep, puzzleStatus, setPuzzleStatus, puzzleHintLevel, setPuzzleHintLevel, streak, boardProps, me }} />
          ))}
          {view === 'learn' && (!me ? guestGate('Learn') : (
            <OpeningsView {...{ learnOpeningIdx, setLearnOpeningIdx, learnLineIdx, setLearnLineIdx, learnPath, setLearnPath, learnState, learnMsg, setLearnMsg, learnMistakes, setLearnMistakes, boardProps, setSelected, me, startBotGame, learnScreen, setLearnScreen, learnTab, setLearnTab, learnFlip, setLearnFlip, trainerScore, setTrainerScore, trainerTries, setTrainerTries, trainerRandom, setTrainerRandom, learnFlash, markLearned, setAnalysis, setOrientation, navTo, settings }} />
          ))}
          {view === 'friends' && (!me ? guestGate('Friends') : (
            <FriendsView {...{ me, users, relations, setRelations, friendIds, pendingIncoming, pendingOutgoing, showToast, notify, reloadAll, challenges, setChallenges }} />
          ))}
          {view === 'leaderboard' && (!me ? guestGate('Leaderboard') : <LeaderboardView users={users} meId={meId} loading={loading} />)}
          {view === 'profile' && (
            <ProfileView {...{ me, users, setMeId, reloadAll, showToast, updateMe, myGames, runReview, navTo, settings, changeSettings, offline }} />
          )}
          {view === 'settings' && <SettingsView settings={settings} changeSettings={changeSettings} me={me} />}
        </main>
      </div>

      {/* Bottom nav (mobile) */}
      <nav className="fixed bottom-0 left-0 right-0 z-40 flex border-t border-[var(--line)] bg-[var(--surface)] pb-[env(safe-area-inset-bottom)] lg:hidden">
        {NAV.filter(n => n.id !== 'leaderboard').map(n => (
          <button key={n.id} onClick={() => navTo(n.id)}
            className={`relative flex flex-1 flex-col items-center gap-0.5 py-2 text-[11px] font-bold ${view === n.id || (n.id === 'play' && view === 'game') ? 'text-[var(--green)]' : 'text-[var(--muted)]'}`}>
            <n.icon className="h-5 w-5" />{n.label}
            {n.id === 'friends' && pendingIncoming.length > 0 && <span className="absolute right-1/4 top-1 rounded-full bg-[var(--red)] px-1.5 text-[10px] font-extrabold text-white">{pendingIncoming.length}</span>}
          </button>
        ))}
      </nav>

      {promoPending && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-black/60 pt-[max(1rem,var(--safe-area-inset-top))]">
          <div className="flex min-h-full items-center justify-center p-4">
            <div className={`${card} anim-pop text-center`}>
              <h2 className="font-display text-xl font-extrabold">Promote to</h2>
              <div className="mt-4 flex gap-2">
                {(['q','r','b','n'] as PT[]).map(t => (
                  <button key={t} aria-label={`Promote to ${t}`} className="h-[72px] w-[72px] rounded-xl bg-[#eaeed2] p-1 transition hover:bg-[#baca2b]"
                    onClick={() => { const p = promoPending; setPromoPending(null); ctx.attempt(p.from, p.to, t); setSelected(null); }}>
                    <PieceIcon t={t} c={ctx.state.turn} />
                  </button>
                ))}
              </div>
              <button className={`${btnGhost} mt-4`} onClick={() => setPromoPending(null)}>Cancel</button>
            </div>
          </div>
        </div>
      )}
      {toast && (
        <div className="anim-pop fixed bottom-20 left-1/2 z-50 w-[calc(100%-2rem)] max-w-sm -translate-x-1/2 rounded-xl bg-[#1c1a18] px-4 py-3 text-center font-semibold shadow-2xl ring-1 ring-[var(--line)] lg:bottom-8">
          {toast}
        </div>
      )}
    </div>
  );
}
function BellButton({ unread, onClick }: { unread: number; onClick: () => void }) {
  return (
    <button aria-label="Notifications" onClick={onClick} className="relative rounded-lg bg-[var(--surface)] p-2.5 transition hover:bg-[var(--surface3)]">
      <Bell className="h-5 w-5" />
      {unread > 0 && <span className="absolute -right-1 -top-1 rounded-full bg-[var(--red)] px-1.5 text-[11px] font-extrabold text-white">{unread}</span>}
    </button>
  );
}

/* ============================== PLAY ============================== */
function PlayView(p: any) {
  const [tc, setTc] = useState('10+0');
  const [range, setRange] = useState(200);
  const [code, setCode] = useState('');
  const [joinCode, setJoinCode] = useState('');
  const [busy, setBusy] = useState(false);
  if (!p.me) {
    return (
      <div className="anim-fadeUp grid gap-4 lg:grid-cols-[minmax(0,560px)_1fr]">
        <div className="mx-auto w-full max-w-[560px]">
          <Board {...p.boardProps(startState(), 'w', null, 0)} />
          <p className="mt-2 text-center text-sm text-[var(--muted)]">The board is set. Your move.</p>
        </div>
        <div className="flex flex-col gap-4">
          <div className={card}>
            <h2 className="font-display text-2xl font-extrabold">Play chess online</h2>
            <p className="mt-1 text-[var(--muted)]">Guests can challenge 25 bots from 400 to 2600 right now — no profile needed. Create a free profile for online games, ratings, puzzles and friends.</p>
            <button className={`${btnGreen} mt-4 w-full text-lg`} onClick={() => p.navTo('bots')}>🤖 Play a bot</button>
            <button className={`${btnGhost} mt-2 w-full`} onClick={() => p.navTo('profile')}>Create free profile</button>
          </div>
          <div className={card}>
            <h3 className="font-display text-lg font-extrabold">Featured bots</h3>
            <div className="mt-3 flex flex-col gap-2">
              {[BOTS[0], BOTS[9], BOTS[19], BOTS[24]].map(b => (
                <button key={b.name + b.rating} onClick={() => p.startBotGame(b, 'random', '10+0')}
                  className="flex items-center gap-3 rounded-lg bg-[var(--surface2)] px-3 py-2.5 text-left transition hover:bg-[var(--surface3)]">
                  <span className="text-3xl">{b.emoji}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block font-bold">{b.name} <span className="text-[var(--muted)]">({b.rating})</span></span>
                    <span className="block truncate text-sm text-[var(--muted)]">{b.line}</span>
                  </span>
                  <Play className="h-5 w-5 text-[var(--green)]" />
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    );
  }
  const cat = catOfTc(tc);
  const myRating = p.me.value.ratings[cat];
  const createChallenge = async (opts: { toId?: string; code?: string; open?: boolean }) => {
    setBusy(true);
    try {
      const rec = await createRec('challenges', {
        fromId: p.me.id, toId: opts.toId || null, code: opts.code || null, tc, range,
        status: 'waiting', whiteId: null, blackId: null, moves: [], result: null, ts: Date.now(),
        fromName: p.me.value.username, fromRating: myRating,
      });
      if (opts.code) setCode(opts.code);
      if (opts.open) p.setWaitingId(rec.id);
      await p.reloadAll();
      p.showToast(opts.code ? `Private game created — code ${opts.code}` : 'Looking for an opponent…');
    } catch { p.showToast('Could not create game — storage unavailable.'); }
    setBusy(false);
  };
  const accept = async (ch: Rec) => {
    const creatorWhite = Math.random() < 0.5;
    try {
      const rec = await replaceRec('challenges', ch.id, {
        ...ch.value, status: 'active',
        whiteId: creatorWhite ? ch.value.fromId : p.me.id,
        blackId: creatorWhite ? p.me.id : ch.value.fromId,
      });
      p.notify(ch.value.fromId, `${p.me.value.username} accepted your ${ch.value.tc} challenge!`);
      await p.reloadAll();
      p.startOnlineGame(rec);
    } catch { p.showToast('Could not accept — try again.'); }
  };
  const decline = async (ch: Rec) => {
    try { await replaceRec('challenges', ch.id, { ...ch.value, status: 'declined' }); await p.reloadAll(); } catch { /* ignore */ }
  };
  const joinByCode = async () => {
    const data = await p.reloadAll();
    const ch = (data?.c || p.challenges).find((c: Rec) => c.value.code && c.value.code.toUpperCase() === joinCode.trim().toUpperCase() && c.value.status === 'waiting' && c.value.fromId !== p.me.id);
    if (!ch) { p.showToast('No waiting game with that code.'); return; }
    accept(ch);
  };
  const compatible = p.openChallenges.filter((c: Rec) => Math.abs((c.value.fromRating || 1200) - p.me.value.ratings[catOfTc(c.value.tc)]) <= (c.value.range || 9999));
  return (
    <div className="anim-fadeUp grid gap-4 lg:grid-cols-[minmax(0,560px)_1fr]">
      <div className="mx-auto w-full max-w-[560px]">
        <Board {...p.boardProps(startState(), 'w', null, 0)} />
        <button className={`${btnGreen} mt-3 w-full text-lg`} onClick={() => p.navTo('bots')}>🤖 Play a bot instead</button>
      </div>
      <div className="flex min-w-0 flex-col gap-4">
        <div className={card}>
          <h2 className="font-display text-xl font-extrabold">New game</h2>
          {TIME_CONTROLS.map(g => (
            <div key={g.cat} className="mt-3">
              <div className="mb-1.5 text-sm font-bold text-[var(--muted)]">{g.icon} {g.cat}</div>
              <div className="grid grid-cols-4 gap-1.5">
                {g.options.map(o => (
                  <button key={o} onClick={() => setTc(o)}
                    className={`rounded-lg py-2.5 font-extrabold transition ${tc === o ? 'bg-[var(--green)] text-white' : 'bg-[var(--surface2)] hover:bg-[var(--surface3)]'}`}>{o}</button>
                ))}
              </div>
            </div>
          ))}
          <label className="mt-4 block text-sm font-bold text-[var(--muted)]">
            Opponent rating range: ±{range} (your {cat}: {myRating})
          </label>
          <input type="range" min={50} max={600} step={50} value={range} onChange={e => setRange(Number(e.target.value))} className="w-full accent-[#81b64c]" />
          {p.waitingId ? (
            <div className="mt-3 rounded-lg bg-[var(--surface2)] p-4 text-center">
              <div className="mx-auto h-8 w-8 rounded-full border-4 border-[var(--surface3)] border-t-[var(--green)]" style={{ animation: 'spin 0.9s linear infinite' }} />
              <p className="mt-2 font-bold">Waiting for a {tc} opponent…</p>
              <p className="text-sm text-[var(--muted)]">Another player can accept from their Play screen.</p>
              <button className={`${btnGhost} mt-3`} onClick={async () => { try { await deleteRec('challenges', p.waitingId); } catch { /* ignore */ } p.setWaitingId(null); p.reloadAll(); }}>Cancel</button>
            </div>
          ) : (
            <button className={`${btnGreen} mt-3 w-full text-lg`} disabled={busy} onClick={() => createChallenge({ open: true })}>
              <Swords className="mr-2 inline h-5 w-5" />Find {tc} game
            </button>
          )}
          <div className="mt-4 grid gap-2 sm:grid-cols-2">
            <button className={btnGhost} disabled={busy} onClick={() => createChallenge({ code: uid().slice(0, 6).toUpperCase() })}>
              Create private game
            </button>
            <div className="flex gap-1.5">
              <input value={joinCode} onChange={e => setJoinCode(e.target.value)} placeholder="Enter code" className={inputCls} maxLength={8} />
              <button className={btnGhost} onClick={joinByCode}>Join</button>
            </div>
          </div>
          {code && <p className="mt-2 text-center font-bold">Your code: <span className="rounded bg-[var(--surface3)] px-2 py-0.5 tracking-widest text-[var(--green)]">{code}</span></p>}
        </div>

        {p.myActiveGames.length > 0 && (
          <div className={card}>
            <h3 className="font-display text-lg font-extrabold">Your active games</h3>
            {p.myActiveGames.map((ch: Rec) => {
              const oppId = ch.value.whiteId === p.me.id ? ch.value.blackId : ch.value.whiteId;
              const opp = p.users.find((u: Rec) => u.id === oppId);
              const turnWhite = (ch.value.moves || []).length % 2 === 0;
              const myTurn = (ch.value.whiteId === p.me.id) === turnWhite;
              return (
                <button key={ch.id} onClick={() => p.startOnlineGame(ch)} className="mt-2 flex w-full items-center gap-3 rounded-lg bg-[var(--surface2)] px-3 py-2.5 text-left hover:bg-[var(--surface3)]">
                  <span className="text-2xl">{opp?.value.avatar || '♟️'}</span>
                  <span className="flex-1 font-bold [overflow-wrap:anywhere]">vs {opp?.value.username || 'Opponent'} · {ch.value.tc}</span>
                  <span className={`rounded-full px-2 py-0.5 text-xs font-extrabold ${myTurn ? 'bg-[var(--green)] text-white' : 'bg-[var(--surface3)] text-[var(--muted)]'}`}>{myTurn ? 'Your move' : 'Their move'}</span>
                </button>
              );
            })}
          </div>
        )}
        {p.incomingChallenges.length > 0 && (
          <div className={card}>
            <h3 className="font-display text-lg font-extrabold">Incoming challenges</h3>
            {p.incomingChallenges.map((ch: Rec) => (
              <div key={ch.id} className="mt-2 flex flex-wrap items-center gap-2 rounded-lg bg-[var(--surface2)] px-3 py-2.5">
                <span className="min-w-0 flex-1 font-bold [overflow-wrap:anywhere]">{ch.value.fromName} ({ch.value.fromRating}) · {ch.value.tc}</span>
                <button className="rounded-lg bg-[var(--green)] px-3 py-1.5 font-extrabold text-white" onClick={() => accept(ch)}>Accept</button>
                <button className={btnGhost} onClick={() => decline(ch)}>Decline</button>
              </div>
            ))}
          </div>
        )}
        <div className={card}>
          <div className="flex items-center justify-between">
            <h3 className="font-display text-lg font-extrabold">Open challenges</h3>
            <button className="rounded-lg p-2 hover:bg-[var(--surface3)]" aria-label="Refresh challenges" onClick={() => p.reloadAll()}><RefreshCw className="h-4 w-4" /></button>
          </div>
          {compatible.length === 0 && <p className="mt-2 text-sm text-[var(--muted)]">No open challenges in your rating range right now. Create one above — or play a bot while you wait.</p>}
          {compatible.map((ch: Rec) => (
            <div key={ch.id} className="mt-2 flex flex-wrap items-center gap-2 rounded-lg bg-[var(--surface2)] px-3 py-2.5">
              <span className="min-w-0 flex-1 font-bold [overflow-wrap:anywhere]">{ch.value.fromName} ({ch.value.fromRating}) · {ch.value.tc} {ch.value.code ? '· private' : ''}</span>
              <button className="rounded-lg bg-[var(--green)] px-3 py-1.5 font-extrabold text-white" onClick={() => accept(ch)}>Play</button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

/* ============================== BOTS ============================== */
function BotsView({ startBotGame, me }: { startBotGame: any; me: Rec | null }) {
  const [selectedBot, setSelectedBot] = useState<Bot | null>(null);
  const [color, setColor] = useState<'w' | 'b' | 'random'>('random');
  const [tc, setTc] = useState('10+0');
  const [customMin, setCustomMin] = useState('7');
  const [customInc, setCustomInc] = useState('2');
  return (
    <div className="anim-fadeUp touch-pan-y pb-16 lg:pb-8">
      <p className="mb-4 max-w-2xl text-[var(--muted)]">25 personalities from first-game friendly to Witty Alien. Pick your opponent, color and time control — guests welcome.</p>
      <div className="grid touch-pan-y gap-2.5 sm:grid-cols-2 xl:grid-cols-3">
        {BOTS.map(b => (
          <button key={b.name + b.rating} onClick={() => setSelectedBot(b)}
            className="flex touch-pan-y items-center gap-3 rounded-xl bg-[var(--surface)] p-3.5 text-left shadow transition hover:bg-[var(--surface2)]">
            <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl bg-[var(--surface3)] text-[32px]">{b.emoji}</span>
            <span className="min-w-0 flex-1">
              <span className="block font-extrabold">{b.name} <span className="font-bold text-[var(--muted)]">({b.rating})</span>
                {b.variant && <span className="ml-1.5 rounded-full bg-[#5a4632] px-2 py-0.5 text-[11px] font-extrabold text-[#f0c9a0]">{b.variant}</span>}</span>
              <span className="block truncate text-sm text-[var(--muted)]">{b.line}</span>
              <span className="mt-0.5 block text-xs font-bold capitalize text-[var(--green)]">{b.style}</span>
            </span>
          </button>
        ))}
      </div>
      {selectedBot && (
        <div className="fixed inset-0 z-50 touch-pan-y overflow-y-auto overscroll-contain bg-black/60 pt-[max(1rem,var(--safe-area-inset-top))]">
          <div className="flex min-h-full items-center justify-center p-4">
            <div className={`${card} anim-pop w-full max-w-md`}>
              <div className="flex items-start gap-3">
                <span className="flex h-16 w-16 items-center justify-center rounded-xl bg-[var(--surface3)] text-4xl">{selectedBot.emoji}</span>
                <div className="min-w-0 flex-1">
                  <h2 className="font-display text-2xl font-extrabold">{selectedBot.name} <span className="text-[var(--muted)]">({selectedBot.rating})</span></h2>
                  <p className="text-sm text-[var(--muted)]">{selectedBot.line}</p>
                  <p className="mt-0.5 text-xs font-bold capitalize text-[var(--green)]">{selectedBot.style} style{selectedBot.variant ? ` · ${selectedBot.variant}` : ''}</p>
                </div>
                <button aria-label="Close" className="rounded p-1 hover:bg-[var(--surface3)]" onClick={() => setSelectedBot(null)}><X className="h-5 w-5" /></button>
              </div>
              <div className="mt-4 text-sm font-bold text-[var(--muted)]">Play as</div>
              <div className="mt-1.5 grid grid-cols-3 gap-1.5">
                {([['w', '♔ White'], ['random', '🎲 Random'], ['b', '♚ Black']] as const).map(([v, label]) => (
                  <button key={v} onClick={() => setColor(v)} className={`rounded-lg py-2.5 font-extrabold ${color === v ? 'bg-[var(--green)] text-white' : 'bg-[var(--surface2)] hover:bg-[var(--surface3)]'}`}>{label}</button>
                ))}
              </div>
              <div className="mt-4 text-sm font-bold text-[var(--muted)]">Time control</div>
              {TIME_CONTROLS.map(g => (
                <div key={g.cat} className="mt-2 flex items-center gap-2">
                  <span className="w-16 shrink-0 text-sm font-bold">{g.icon} {g.cat}</span>
                  <div className="grid flex-1 grid-cols-4 gap-1.5">
                    {g.options.map(o => (
                      <button key={o} onClick={() => setTc(o)} className={`rounded-lg py-2 font-extrabold ${tc === o ? 'bg-[var(--green)] text-white' : 'bg-[var(--surface2)] hover:bg-[var(--surface3)]'}`}>{o}</button>
                    ))}
                  </div>
                </div>
              ))}
              <div className="mt-2 flex items-center gap-2">
                <span className="w-16 shrink-0 text-sm font-bold">♾️ Casual</span>
                <button onClick={() => setTc(NO_TIMER)} className={`flex-1 rounded-lg py-2 font-extrabold ${isNoTimer(tc) ? 'bg-[var(--green)] text-white' : 'bg-[var(--surface2)] hover:bg-[var(--surface3)]'}`}>
                  No timer ∞ (unrated, never flag)
                </button>
              </div>
              <div className="mt-2 flex items-center gap-2">
                <span className="w-16 shrink-0 text-sm font-bold">⏱️ Custom</span>
                <input value={customMin} onChange={e => setCustomMin(e.target.value.replace(/\D/g, ''))} inputMode="numeric" aria-label="Custom minutes" className={`${inputCls} w-20 text-center`} />
                <span className="font-bold">min +</span>
                <input value={customInc} onChange={e => setCustomInc(e.target.value.replace(/\D/g, ''))} inputMode="numeric" aria-label="Custom increment seconds" className={`${inputCls} w-20 text-center`} />
                <span className="font-bold">sec</span>
                <button className={btnGhost} onClick={() => {
                  const m = Math.max(1, Math.min(180, parseInt(customMin) || 10));
                  const inc = Math.max(0, Math.min(60, parseInt(customInc) || 0));
                  setTc(`${m}+${inc}`);
                }}>Set</button>
              </div>
              <button className={`${btnGreen} mt-5 w-full text-lg`} onClick={() => startBotGame(selectedBot, color, tc)}>
                Play {selectedBot.name}{isNoTimer(tc) ? ' · no timer ∞' : me ? ` · ${tc} · your ${catOfTc(tc)} ${me.value.ratings[catOfTc(tc)]}` : ` · ${tc}`}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

/* ============================== GAME ============================== */
function GameView(p: any) {
  const sess: Session = p.session;
  const [tab, setTab] = useState<'moves' | 'share'>('moves');
  const [importText, setImportText] = useState('');
  const state: CState = p.sessionStates[p.displayIdx];
  const liveState: CState = p.sessionStates[p.sessionStates.length - 1];
  const topColor: Color = p.orientation === 'w' ? 'b' : 'w';
  const playerBar = (color: Color) => {
    const isUser = color === sess.userColor;
    const name = isUser ? (p.me?.value.username || 'Guest') : sess.opponentName;
    const rating = isUser ? (p.me ? p.me.value.ratings[catOfTc(sess.tc)] : '—') : sess.opponentRating;
    const avatar = isUser ? (p.me?.value.avatar || '♟️') : (sess.bot?.emoji || '♟️');
    const clock = sess.clocks[color];
    const active = !sess.result && liveState.turn === color;
    const low = clock < 20000;
    return (
      <div className="flex items-center gap-2.5 py-1.5">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[var(--surface)] text-[22px]">{avatar}</span>
        <div className="min-w-0 flex-1">
          <div className="truncate font-bold leading-tight [overflow-wrap:anywhere]">{name} <span className="font-semibold text-[var(--muted)]">({rating})</span>
            {!isUser && p.botThinking && <span className="ml-2 text-xs font-bold text-[var(--green)]" style={{ animation: 'pulseDot 1s infinite' }}>thinking…</span>}
          </div>
          <CapturedRow state={state} color={color} />
        </div>
        <div className={`rounded-lg px-3 py-1.5 font-mono text-xl font-extrabold tabular-nums ${active ? 'bg-white text-black' : 'bg-[var(--surface)] text-[var(--muted)]'} ${low && active && !isNoTimer(sess.tc) ? '!bg-[var(--red)] !text-white' : ''}`}>
          {isNoTimer(sess.tc) ? '∞' : fmtClock(clock)}
        </div>
      </div>
    );
  };
  const resign = () => {
    if (sess.result) return;
    p.finishGame(sess, sess.userColor === 'w' ? '0-1' : '1-0', 'Resignation');
  };
  const offerDraw = () => {
    if (sess.result) return;
    if (sess.mode === 'online') { p.showToast('Draw offers in online games: message your opponent — or play on!'); return; }
    const ev = evaluate(liveState);
    const botScore = sess.userColor === 'w' ? -ev : ev;
    const myRating = p.me ? p.me.value.ratings[catOfTc(sess.tc)] : 1000;
    const threshold = 60 + (myRating - sess.opponentRating) * 0.25;
    if (botScore <= threshold) p.finishGame(sess, '½-½', 'Draw by agreement');
    else p.showToast(`${sess.bot?.name} declines the draw. "I'm winning!"`);
  };
  const resultTitle = !sess.result ? '' : sess.result === '½-½' ? 'Draw' :
    (sess.result === '1-0') === (sess.userColor === 'w') ? 'You won!' : `${sess.opponentName} won`;
  const myAcc = p.quickAcc ? (sess.userColor === 'w' ? p.quickAcc.w : p.quickAcc.b) : null;
  const oppAcc = p.quickAcc ? (sess.userColor === 'w' ? p.quickAcc.b : p.quickAcc.w) : null;
  return (
    <div className="anim-fadeUp grid gap-4 lg:grid-cols-[minmax(0,640px)_minmax(300px,1fr)]">
      <div className="mx-auto w-full max-w-[640px] lg:sticky lg:self-start" style={{ top: '0.5rem' }}>
        {playerBar(topColor)}
        <Board {...p.boardProps(state, p.orientation, p.displayIdx > 0 ? sess.moves[p.displayIdx - 1] : null, p.displayIdx)} />
        {playerBar(p.orientation)}
        {p.confirmPending && (
          <div className="anim-pop mt-2 flex items-center gap-2 rounded-xl bg-[var(--surface)] p-3">
            <span className="flex-1 font-bold">Play {sqName(p.confirmPending.from)} → {sqName(p.confirmPending.to)}?</span>
            <button className="rounded-lg bg-[var(--green)] px-4 py-2 font-extrabold text-white" onClick={() => {
              const m = findMove(liveState, p.confirmPending.from, p.confirmPending.to, p.confirmPending.promo);
              p.setConfirmPending(null);
              if (m) p.applySessionMove(sess, m);
            }}>Confirm</button>
            <button className={btnGhost} onClick={() => p.setConfirmPending(null)}>Cancel</button>
          </div>
        )}
        {p.premove && <p className="mt-1 text-center text-sm font-bold text-[#ff9a9a]">Premove: {sqName(p.premove.from)} → {sqName(p.premove.to)} <button className="underline" onClick={() => p.setPremove(null)}>cancel</button></p>}
        <p className="mt-1 text-center text-xs text-[var(--faint)]">Drag or tap to move · right-click / long-press for arrows & highlights</p>
      </div>
      <div className={`${card} flex min-w-0 flex-col`}>
        <div className="flex items-center gap-2">
          <span className="rounded-full bg-[var(--surface3)] px-2.5 py-1 text-xs font-extrabold">{isNoTimer(sess.tc) ? 'No timer ∞ · unrated' : `${catOfTc(sess.tc)} ${sess.tc}`}</span>
          <span className="truncate text-sm font-semibold text-[var(--muted)] [overflow-wrap:anywhere]">{openingName(p.sessionSans)}</span>
          <button aria-label="Flip board" className="ml-auto rounded-lg bg-[var(--surface3)] p-2 hover:brightness-125" onClick={() => p.setOrientation(p.orientation === 'w' ? 'b' : 'w')}>
            <FlipVertical2 className="h-4 w-4" />
          </button>
        </div>
        {sess.result ? (
          <div className="mt-3 rounded-xl bg-[var(--surface2)] p-4 text-center">
            <div className="font-display text-2xl font-black">{resultTitle}</div>
            <div className="text-sm font-semibold text-[var(--muted)]">{sess.result} · {sess.reason}</div>
            {p.ratingDelta !== null && <div className={`mt-1 font-extrabold ${p.ratingDelta >= 0 ? 'text-[var(--green)]' : 'text-[var(--red)]'}`}>{catOfTc(sess.tc)} rating {p.ratingDelta >= 0 ? '+' : ''}{p.ratingDelta}</div>}
            <div className="mt-3 grid gap-2">
              <button className={btnGreen} onClick={p.reviewCurrentGame}><Eye className="mr-2 inline h-5 w-5" />Game Review</button>
              {sess.mode === 'bot' && <button className={btnGhost} onClick={() => p.startBotGame(sess.bot, sess.userColor, sess.tc)}><RefreshCw className="mr-2 inline h-4 w-4" />Rematch</button>}
              <button className={btnGhost} onClick={() => p.navTo(sess.mode === 'bot' ? 'bots' : 'play')}>New Game</button>
            </div>
          </div>
        ) : (
          <div className="mt-3 grid grid-cols-2 gap-2">
            <button className={btnGhost} onClick={offerDraw}><Handshake className="mr-1.5 inline h-4 w-4" />Draw</button>
            <button className={btnGhost} onClick={resign}><Flag className="mr-1.5 inline h-4 w-4" />Resign</button>
          </div>
        )}
        <div className="mt-3 flex gap-1 rounded-lg bg-[var(--surface2)] p-1">
          {(['moves', 'share'] as const).map(t => (
            <button key={t} onClick={() => setTab(t)} className={`flex-1 rounded-md py-1.5 font-bold capitalize ${tab === t ? 'bg-[var(--surface3)] text-white' : 'text-[var(--muted)]'}`}>{t === 'share' ? 'FEN / PGN' : 'Moves'}</button>
          ))}
        </div>
        {tab === 'moves' ? (
          <>
            <div className="mt-2 flex-1"><MoveList sans={p.sessionSans} current={p.displayIdx} onJump={p.setViewIdx} /></div>
            <div className="mt-2"><NavButtons current={p.displayIdx} total={sess.moves.length} onJump={p.setViewIdx} /></div>
          </>
        ) : (
          <div className="mt-3 flex flex-col gap-2">
            <label className="text-xs font-bold text-[var(--muted)]">FEN (current position)</label>
            <div className="flex gap-1.5">
              <input readOnly value={toFEN(state)} className={`${inputCls} font-mono text-xs`} onFocus={e => e.target.select()} />
              <button className={btnGhost} onClick={() => p.copyText(toFEN(state), 'FEN')}><Copy className="h-4 w-4" /></button>
            </div>
            <button className={btnGhost} onClick={() => p.copyText(pgnOf(p.sessionSans, sess.userColor === 'w' ? (p.me?.value.username || 'Guest') : sess.opponentName, sess.userColor === 'b' ? (p.me?.value.username || 'Guest') : sess.opponentName, sess.result || '*'), 'PGN')}>
              <Copy className="mr-2 inline h-4 w-4" />Copy PGN
            </button>
            <label className="mt-1 text-xs font-bold text-[var(--muted)]">Import PGN to review</label>
            <textarea value={importText} onChange={e => setImportText(e.target.value)} rows={4} placeholder="Paste PGN here…" className={`${inputCls} font-mono text-xs`} />
            <button className={btnGhost} onClick={() => {
              const moves = parsePGN(importText);
              if (!moves.length) { p.showToast('Could not read that PGN.'); return; }
              p.runReview(moves, 'White', 'Black', '*');
            }}>Review imported PGN</button>
          </div>
        )}
      </div>

      {p.gameOverOpen && sess.result && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-black/60 pt-[max(1rem,var(--safe-area-inset-top))]">
          <div className="flex min-h-full items-center justify-center p-4">
            <div className={`${card} anim-pop w-full max-w-sm text-center`}>
              <div className="text-6xl">{sess.result === '½-½' ? '🤝' : (sess.result === '1-0') === (sess.userColor === 'w') ? '🏆' : (sess.bot?.emoji || '♟️')}</div>
              <h2 className="font-display mt-2 text-3xl font-black">{resultTitle}</h2>
              <p className="font-semibold text-[var(--muted)]">{sess.result} · {sess.reason}</p>
              {myAcc !== null && (
                <div className="mt-4 grid grid-cols-2 gap-2">
                  <div className="rounded-xl bg-[var(--surface2)] p-3">
                    <div className="text-xs font-bold text-[var(--muted)]">Your accuracy</div>
                    <div className="font-display text-2xl font-black text-[var(--green)]">{myAcc}%</div>
                  </div>
                  <div className="rounded-xl bg-[var(--surface2)] p-3">
                    <div className="text-xs font-bold text-[var(--muted)] [overflow-wrap:anywhere]">{sess.opponentName}</div>
                    <div className="font-display text-2xl font-black">{oppAcc}%</div>
                  </div>
                </div>
              )}
              {p.ratingDelta !== null && <p className={`mt-3 font-extrabold ${p.ratingDelta >= 0 ? 'text-[var(--green)]' : 'text-[var(--red)]'}`}>{catOfTc(sess.tc)} rating {p.ratingDelta >= 0 ? '+' : ''}{p.ratingDelta}</p>}
              <div className="mt-4 grid gap-2">
                <button className={btnGreen} onClick={p.reviewCurrentGame}><Eye className="mr-2 inline h-5 w-5" />Game Review</button>
                {sess.mode === 'bot' && <button className={btnGhost} onClick={() => { p.setGameOverOpen(false); p.startBotGame(sess.bot, sess.userColor, sess.tc); }}><RefreshCw className="mr-2 inline h-4 w-4" />Rematch</button>}
                <button className={btnGhost} onClick={() => { p.setGameOverOpen(false); p.navTo(sess.mode === 'bot' ? 'bots' : 'play'); }}>New Game</button>
                <button className="py-1 text-sm font-bold text-[var(--muted)]" onClick={() => p.setGameOverOpen(false)}>View final position</button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

/* ============================== REVIEW ============================== */
function ReviewView(p: any) {
  const [paste, setPaste] = useState('');
  const review: ReviewData | null = p.review;
  const coach = COACHES.find(c => c.id === p.coachId) || COACHES[3];
  if (p.reviewProgress !== null) {
    return (
      <div className={`${card} anim-fadeUp mx-auto max-w-md text-center`}>
        <div className="text-5xl">🔍</div>
        <h2 className="font-display mt-2 text-2xl font-extrabold">Analyzing your game…</h2>
        <div className="mt-4 h-4 overflow-hidden rounded-full bg-[var(--surface3)]">
          <div className="h-full rounded-full bg-[var(--green)] transition-all" style={{ width: `${p.reviewProgress}%` }} />
        </div>
        <p className="mt-2 font-bold text-[var(--muted)]">{p.reviewProgress}%</p>
      </div>
    );
  }
  if (!review) {
    return (
      <div className={`${card} anim-fadeUp mx-auto max-w-lg`}>
        <h2 className="font-display text-xl font-extrabold">Review a game</h2>
        <p className="mt-1 text-sm text-[var(--muted)]">Finish a bot game and tap Game Review, open a saved game from your profile, or paste a PGN:</p>
        <textarea value={paste} onChange={e => setPaste(e.target.value)} rows={6} placeholder="1. e4 e5 2. Nf3 Nc6 …" className={`${inputCls} mt-3 font-mono text-sm`} />
        <button className={`${btnGreen} mt-3 w-full`} onClick={() => {
          const moves = parsePGN(paste);
          if (!moves.length) { p.showToast('Could not read that PGN.'); return; }
          p.runReview(moves, 'White', 'Black', '*');
        }}>Analyze PGN</button>
        <button className={`${btnGhost} mt-2 w-full`} onClick={() => p.navTo('bots')}>Play a bot first</button>
      </div>
    );
  }
  const idx = Math.min(p.reviewIdx, review.moves.length);
  const inVariation = !!p.variation;
  const state: CState = inVariation ? p.variation.states[p.variation.idx] : review.states[idx];
  const evalCp = inVariation ? evaluate(state) : review.evals[idx] ?? 0;
  const moveReview = idx > 0 ? review.reviews[idx - 1] : null;
  const bestArrow = !inVariation && moveReview && review.moves[idx - 1] !== moveReview.bestUci
    ? { from: parseSq(moveReview.bestUci.slice(0, 2)), to: parseSq(moveReview.bestUci.slice(2, 4)) } : null;
  const counts = (color: Color) => {
    const c: Partial<Record<Classif, number>> = {};
    review.reviews.forEach((r, i) => { if ((i % 2 === 0) === (color === 'w')) c[r.cls] = (c[r.cls] || 0) + 1; });
    return c;
  };
  const critical = review.reviews.map((r, i) => ({ r, i })).filter(x => ['Blunder', 'Miss', 'Brilliant', 'Mistake'].includes(x.r.cls)).slice(0, 6);
  const lines = inVariation ? rootLines(state, 2).slice(0, 3) : [];
  const graphPoints = review.evals.map((e, i) => {
    const x = review.evals.length > 1 ? (i / (review.evals.length - 1)) * 100 : 50;
    const y = 50 - Math.max(-50, Math.min(50, e / 20));
    return `${x},${y}`;
  }).join(' ');
  const jump = (i: number) => { p.setVariation(null); p.setReviewIdx(i); };
  return (
    <div className="anim-fadeUp grid gap-4 lg:grid-cols-[minmax(0,640px)_minmax(320px,1fr)]">
      <div className="mx-auto w-full max-w-[640px]">
        <div className="flex gap-2">
          <EvalBar cpWhite={evalCp} orientation={p.orientation} />
          <div className="min-w-0 flex-1">
            <Board {...p.boardProps(state, p.orientation, inVariation ? null : idx > 0 ? review.moves[idx - 1] : null, idx, bestArrow, !inVariation && moveReview && idx > 0 ? { sq: parseSq(review.moves[idx - 1].slice(2, 4)), cls: moveReview.cls } : null)} />
          </div>
        </div>
        <div className="mt-2 flex items-center gap-2">
          <button aria-label="Flip board" className="rounded-lg bg-[var(--surface)] p-2.5 hover:bg-[var(--surface3)]" onClick={() => p.setOrientation(p.orientation === 'w' ? 'b' : 'w')}><FlipVertical2 className="h-4 w-4" /></button>
          <div className="flex-1"><NavButtons current={inVariation ? p.variation.idx : idx} total={inVariation ? p.variation.sans.length : review.moves.length}
            onJump={i => inVariation ? p.setVariation({ ...p.variation, idx: i }) : jump(i)} /></div>
        </div>
        {/* Eval graph */}
        <div className="relative mt-3 overflow-hidden rounded-xl bg-[var(--surface)]">
          <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="h-20 w-full">
            <rect x="0" y="0" width="100" height="50" fill="#3a3733" />
            <rect x="0" y="50" width="100" height="50" fill="#1c1a18" />
            <polyline points={graphPoints} fill="none" stroke="#81b64c" strokeWidth="1.6" vectorEffect="non-scaling-stroke" />
          </svg>
          <div className="absolute inset-0 flex">
            {review.evals.map((_, i) => (
              <button key={i} aria-label={`Go to move ${i}`} className="h-full flex-1" style={i === idx ? { background: 'rgba(129,182,76,.25)' } : undefined} onClick={() => jump(i)} />
            ))}
          </div>
        </div>
        <p className="mt-1 text-center text-xs text-[var(--faint)]">Evaluation graph — tap to jump</p>
      </div>

      <div className="flex min-w-0 flex-col gap-4">
        <div className={card}>
          <div className="flex flex-wrap items-baseline gap-x-2">
            <span className="font-display text-lg font-extrabold [overflow-wrap:anywhere]">{review.whiteName} vs {review.blackName}</span>
            <span className="font-bold text-[var(--muted)]">{review.result}</span>
          </div>
          <p className="text-sm font-semibold text-[var(--muted)]">{review.opening}</p>
          {review.engineName && <p className="text-xs font-bold text-[var(--faint)]">⚙️ {review.engineName} · depth {review.engineDepth}</p>}
          <div className="mt-3 grid grid-cols-2 gap-2 text-center">
            <div className="rounded-xl bg-[var(--surface2)] p-3">
              <div className="truncate text-xs font-bold text-[var(--muted)] [overflow-wrap:anywhere]">♔ {review.whiteName}</div>
              <div className="font-display text-3xl font-black text-[var(--green)]">{review.accW}%</div>
              <div className="text-xs font-semibold text-[var(--muted)]">accuracy</div>
            </div>
            <div className="rounded-xl bg-[var(--surface2)] p-3">
              <div className="truncate text-xs font-bold text-[var(--muted)] [overflow-wrap:anywhere]">♚ {review.blackName}</div>
              <div className="font-display text-3xl font-black">{review.accB}%</div>
              <div className="text-xs font-semibold text-[var(--muted)]">accuracy</div>
            </div>
          </div>
          <div className="mt-3 grid grid-cols-2 gap-2 text-sm">
            {(['w', 'b'] as Color[]).map(color => (
              <div key={color}>
                {(Object.keys(CLASS_META) as Classif[]).filter(cls => counts(color)[cls]).map(cls => (
                  <div key={cls} className="flex items-center gap-1.5 py-0.5">
                    <span className="w-6 text-center font-extrabold" style={{ color: CLASS_META[cls].color }}>{CLASS_META[cls].icon}</span>
                    <span className="flex-1 text-[var(--muted)]">{cls}</span>
                    <span className="font-bold">{counts(color)[cls]}</span>
                  </div>
                ))}
              </div>
            ))}
          </div>
          {critical.length > 0 && (
            <div className="mt-3">
              <div className="text-sm font-extrabold">Critical moments</div>
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                {critical.map(({ r, i }) => (
                  <button key={i} onClick={() => jump(i + 1)} className="rounded-full bg-[var(--surface2)] px-2.5 py-1 text-sm font-bold hover:bg-[var(--surface3)]">
                    {Math.floor(i / 2) + 1}{i % 2 ? '…' : '.'} {review.sans[i]} <span style={{ color: CLASS_META[r.cls].color }}>{CLASS_META[r.cls].icon}</span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        <div className={card}>
          <div className="flex flex-wrap gap-1.5">
            {COACHES.map(c => (
              <button key={c.id} onClick={() => p.setCoachId(c.id)}
                className={`rounded-full px-3 py-1.5 text-sm font-extrabold transition ${p.coachId === c.id ? 'bg-[var(--green)] text-white' : 'bg-[var(--surface2)] hover:bg-[var(--surface3)]'}`}>
                {c.emoji} {c.name}
              </button>
            ))}
          </div>
          <div className="mt-3 flex items-start gap-3">
            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-[var(--surface3)] text-[26px]">{coach.emoji}</span>
            <div className="relative flex-1 rounded-xl rounded-tl-none bg-[var(--surface2)] p-3">
              <div className="text-xs font-extrabold text-[var(--muted)]">{coach.name} · {coach.desc}</div>
              <p className="mt-1 leading-snug [overflow-wrap:anywhere]">
                {inVariation
                  ? 'Exploring a variation — the engine lines below update live. Play any move for either side.'
                  : moveReview
                    ? coachText(p.coachId, review.sans[idx - 1], moveReview, review.moves[idx - 1] === moveReview.bestUci)
                    : 'Starting position. Step through the moves and I will explain each one.'}
              </p>
              {moveReview && !inVariation && (
                <p className="mt-1.5 text-sm font-bold">
                  <span style={{ color: CLASS_META[moveReview.cls].color }}>{CLASS_META[moveReview.cls].icon} {moveReview.cls}</span>
                  {review.moves[idx - 1] !== moveReview.bestUci && <span className="text-[var(--muted)]"> · Best was {moveReview.bestSan} (green arrow)</span>}
                </p>
              )}
            </div>
          </div>
          {inVariation ? (
            <div className="mt-3">
              <div className="text-sm font-extrabold">Engine lines {state.turn === 'w' ? '(White to move)' : '(Black to move)'}</div>
              {lines.map((l, i) => {
                const cpWhite = state.turn === 'w' ? l.score : -l.score;
                return (
                  <div key={i} className="mt-1.5 flex items-center gap-2 rounded-lg bg-[var(--surface2)] px-3 py-2">
                    <span className={`rounded px-1.5 py-0.5 font-mono text-sm font-extrabold ${cpWhite >= 0 ? 'bg-white text-black' : 'bg-black text-white'}`}>{fmtEval(cpWhite)}</span>
                    <span className="font-bold">{sanOf(state, l.move)}</span>
                  </div>
                );
              })}
              <p className="mt-2 text-sm text-[var(--muted)]">Variation: {p.variation.sans.join(' ') || '—'}</p>
              <button className={`${btnGhost} mt-2 w-full`} onClick={() => p.setVariation(null)}>Back to game</button>
            </div>
          ) : (
            <button className={`${btnGhost} mt-3 w-full`} onClick={() => p.setVariation({ states: [review.states[idx]], sans: [], idx: 0 })}>
              <Brain className="mr-2 inline h-4 w-4" />Explore from here
            </button>
          )}
        </div>

        <div className={card}>
          <MoveList sans={review.sans} current={idx} onJump={jump} reviews={review.reviews} />
          <button className={`${btnGhost} mt-3 w-full`} onClick={() => p.copyText(pgnOf(review.sans, review.whiteName, review.blackName, review.result), 'PGN')}>
            <Copy className="mr-2 inline h-4 w-4" />Copy PGN
          </button>
        </div>
      </div>
    </div>
  );
}

/* ============================== ANALYSIS ============================== */
function AnalysisView(p: any) {
  const [fen, setFen] = useState('');
  const [pgn, setPgn] = useState('');
  const state: CState = p.analysis.states[p.analysis.idx];
  const lines = useMemo(() => legalMoves(state).length ? rootLines(state, 2).slice(0, 3) : [], [state]); // eslint-disable-line
  const evalCp = lines.length ? (state.turn === 'w' ? lines[0].score : -lines[0].score) : evaluate(state);
  const bestArrow = lines.length ? { from: lines[0].move.from, to: lines[0].move.to } : null;
  return (
    <div className="anim-fadeUp grid gap-4 lg:grid-cols-[minmax(0,640px)_minmax(320px,1fr)]">
      <div className="mx-auto w-full max-w-[640px]">
        <div className="flex gap-2">
          <EvalBar cpWhite={evalCp} orientation={p.orientation} />
          <div className="min-w-0 flex-1">
            <Board {...p.boardProps(state, p.orientation, p.analysis.idx > 0 ? p.analysis.ucis[p.analysis.idx - 1] : null, p.analysis.idx, bestArrow)} />
          </div>
        </div>
        <div className="mt-2 flex items-center gap-2">
          <button aria-label="Flip board" className="rounded-lg bg-[var(--surface)] p-2.5 hover:bg-[var(--surface3)]" onClick={() => p.setOrientation(p.orientation === 'w' ? 'b' : 'w')}><FlipVertical2 className="h-4 w-4" /></button>
          <button className={btnGhost} onClick={() => p.setAnalysis({ states: [startState()], sans: [], ucis: [], idx: 0 })}><RotateCcw className="mr-1.5 inline h-4 w-4" />Reset</button>
          <div className="flex-1"><NavButtons current={p.analysis.idx} total={p.analysis.sans.length} onJump={i => p.setAnalysis({ ...p.analysis, idx: i })} /></div>
        </div>
        <p className="mt-1 text-center text-sm font-semibold text-[var(--muted)]">{state.turn === 'w' ? 'White' : 'Black'} to move · {openingName(p.analysis.sans)} · eval {fmtEval(evalCp)}</p>
      </div>
      <div className="flex min-w-0 flex-col gap-4">
        <div className={card}>
          <h2 className="font-display text-lg font-extrabold">Top engine lines</h2>
          {lines.length === 0 && <p className="mt-2 text-sm text-[var(--muted)]">Game over in this position.</p>}
          {lines.map((l, i) => {
            const cpWhite = state.turn === 'w' ? l.score : -l.score;
            return (
              <div key={i} className="mt-1.5 flex items-center gap-2 rounded-lg bg-[var(--surface2)] px-3 py-2">
                <span className={`rounded px-1.5 py-0.5 font-mono text-sm font-extrabold ${cpWhite >= 0 ? 'bg-white text-black' : 'bg-black text-white'}`}>{fmtEval(cpWhite)}</span>
                <span className="font-bold">{sanOf(state, l.move)}</span>
                {i === 0 && <span className="ml-auto text-xs font-bold text-[var(--green)]">best</span>}
              </div>
            );
          })}
          <div className="mt-3"><MoveList sans={p.analysis.sans} current={p.analysis.idx} onJump={i => p.setAnalysis({ ...p.analysis, idx: i })} /></div>
          {p.analysis.ucis.length > 0 && (
            <button className={`${btnGreen} mt-3 w-full`} onClick={() => p.runReview(p.analysis.ucis, 'White', 'Black', '*')}>Review this line</button>
          )}
        </div>
        <div className={card}>
          <h3 className="font-display text-lg font-extrabold">Import / export</h3>
          <label className="mt-2 block text-xs font-bold text-[var(--muted)]">FEN</label>
          <div className="flex gap-1.5">
            <input value={fen} onChange={e => setFen(e.target.value)} placeholder={toFEN(state)} className={`${inputCls} font-mono text-xs`} />
            <button className={btnGhost} onClick={() => {
              if (!fen.trim()) { p.copyText(toFEN(state), 'FEN'); return; }
              const s = parseFEN(fen);
              if (!s.board.some(x => x?.t === 'k')) { p.showToast('That FEN has no kings.'); return; }
              p.setAnalysis({ states: [s], sans: [], ucis: [], idx: 0 }); p.showToast('Position loaded');
            }}><Upload className="h-4 w-4" /></button>
          </div>
          <label className="mt-3 block text-xs font-bold text-[var(--muted)]">PGN</label>
          <textarea value={pgn} onChange={e => setPgn(e.target.value)} rows={4} placeholder="Paste PGN…" className={`${inputCls} font-mono text-xs`} />
          <div className="mt-2 grid grid-cols-2 gap-2">
            <button className={btnGhost} onClick={() => {
              const moves = parsePGN(pgn);
              if (!moves.length) { p.showToast('Could not read that PGN.'); return; }
              const { states, sans } = replay(moves);
              p.setAnalysis({ states, sans, ucis: moves, idx: moves.length });
            }}>Load PGN</button>
            <button className={btnGhost} onClick={() => p.copyText(pgnOf(p.analysis.sans, 'White', 'Black', '*'), 'PGN')}><Copy className="mr-1.5 inline h-4 w-4" />Copy PGN</button>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ============================== PUZZLES / LEARN ============================== */
function PuzzlesView(p: any) {
  const [showSolution, setShowSolution] = useState(false);
  const [themeFilter, setThemeFilter] = useState('All themes');
  const [diffFilter, setDiffFilter] = useState('All');
  const [jumpTo, setJumpTo] = useState('');
  const puzzle: Puzzle = p.puzzle;
  const turn = parseFEN(puzzle.fen).turn;
  const solvedIds: number[] = p.me?.value.solvedPuzzleIds || [];
  const myPuzzleRating = p.me?.value.puzzleRating || 1000;
  const expected = puzzle.solution[p.puzzleStep];
  const bp = p.boardProps(p.puzzleState, turn, null, p.puzzleStep);
  const hintFrom = expected ? parseSq(expected.slice(0, 2)) : -1;
  const hintTo = expected ? parseSq(expected.slice(2, 4)) : -1;
  const solutionSans = (() => {
    let s = parseFEN(puzzle.fen); const out: string[] = [];
    for (const u of puzzle.solution) { const m = moveFromUci(s, u); if (!m) break; out.push(sanOf(s, m)); s = applyMove(s, m); }
    return out;
  })();
  const matches = (id: number) => {
    const meta = puzzleMeta(id);
    if (themeFilter !== 'All themes' && meta.theme !== themeFilter) return false;
    if (diffFilter === 'Easy' && meta.rating >= 1000) return false;
    if (diffFilter === 'Medium' && (meta.rating < 1000 || meta.rating >= 1600)) return false;
    if (diffFilter === 'Hard' && meta.rating < 1600) return false;
    return true;
  };
  const nextMatching = (dir: 1 | -1) => {
    for (let i = 1; i <= PUZZLE_COUNT; i++) {
      const id = ((puzzle.id - 1 + dir * i) % PUZZLE_COUNT + PUZZLE_COUNT) % PUZZLE_COUNT + 1;
      if (matches(id)) { setShowSolution(false); p.loadPuzzle(id); return; }
    }
  };
  const dailyId = (() => {
    const d = new Date();
    const seed = d.getFullYear() * 372 + (d.getMonth() + 1) * 31 + d.getDate();
    return (seed * 37) % PUZZLE_COUNT + 1;
  })();
  return (
    <div className="anim-fadeUp grid gap-4 lg:grid-cols-[minmax(0,600px)_minmax(300px,1fr)]">
      <div className="mx-auto w-full max-w-[600px] lg:sticky lg:self-start" style={{ top: '1rem' }}>
        <Board {...bp}
          highlights={p.puzzleHintLevel >= 1 && hintFrom >= 0 ? [hintFrom] : bp.highlights}
          arrows={p.puzzleHintLevel >= 2 && hintFrom >= 0 ? [{ from: hintFrom, to: hintTo }] : bp.arrows} />
      </div>
      <div className="flex min-w-0 flex-col gap-4">
        <div className={card}>
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-full bg-[var(--surface3)] px-2.5 py-1 text-xs font-extrabold">Puzzle {puzzle.id}/{PUZZLE_COUNT}</span>
            <span className="rounded-full bg-[var(--surface3)] px-2.5 py-1 text-xs font-extrabold">Rating {puzzle.rating}</span>
            <span className="rounded-full bg-[#5a4632] px-2.5 py-1 text-xs font-extrabold text-[#f0c9a0]">🔥 Streak {p.streak}</span>
            <span className="rounded-full bg-[var(--surface3)] px-2.5 py-1 text-xs font-extrabold">Your puzzle rating {myPuzzleRating}</span>
            {solvedIds.includes(puzzle.id) && <span className="rounded-full bg-[#2e4a1e] px-2.5 py-1 text-xs font-extrabold text-[#b7e39a]">✓ Solved before</span>}
          </div>
          <h2 className="font-display mt-3 text-2xl font-extrabold">{puzzle.theme}</h2>
          <p className="mt-1 font-semibold text-[var(--muted)]">{turn === 'w' ? 'White' : 'Black'} to move{puzzle.mateIn ? ` and mate in ${puzzle.mateIn}` : ' and win'}.</p>
          <div className="mt-3">
            <div className="flex justify-between text-xs font-bold text-[var(--muted)]"><span>Progress</span><span>{solvedIds.length}/{PUZZLE_COUNT} solved</span></div>
            <div className="mt-1 h-2.5 overflow-hidden rounded-full bg-[var(--surface3)]">
              <div className="h-full bg-[var(--green)] transition-all" style={{ width: `${(solvedIds.length / PUZZLE_COUNT) * 100}%` }} />
            </div>
          </div>
          {p.puzzleStatus === 'solved' && <p className="anim-pop mt-3 rounded-lg bg-[#2e4a1e] px-3 py-2.5 font-extrabold text-[#b7e39a]">✓ Solved! Beautifully played.</p>}
          {p.puzzleStatus === 'failed' && (
            <div className="anim-pop mt-3 rounded-lg bg-[#5a2b2b] px-3 py-2.5">
              <p className="font-extrabold text-[#ffb3b3]">✕ Not the move.</p>
              <button className="mt-1.5 rounded-lg bg-white/15 px-3 py-1.5 font-extrabold text-white" onClick={() => p.setPuzzleStatus('playing')}>Retry from here</button>
            </div>
          )}
          {p.puzzleHintLevel >= 1 && <p className="mt-3 rounded-lg bg-[var(--surface2)] px-3 py-2.5 font-semibold">💡 {puzzle.hint}{p.puzzleHintLevel === 1 ? ' (piece highlighted — tap Hint again for the arrow)' : ''}</p>}
          <div className="mt-4 grid grid-cols-2 gap-2">
            <button className={btnGhost} onClick={() => p.setPuzzleHintLevel(Math.min(2, p.puzzleHintLevel + 1))}><Lightbulb className="mr-1.5 inline h-4 w-4" />Hint{p.puzzleHintLevel ? ` (${p.puzzleHintLevel}/2)` : ''}</button>
            <button className={btnGhost} onClick={() => { setShowSolution(false); p.loadPuzzle(puzzle.id); }}><RotateCcw className="mr-1.5 inline h-4 w-4" />Reset</button>
            <button className={btnGhost} onClick={() => nextMatching(-1)}>← Previous</button>
            <button className={p.puzzleStatus === 'solved' ? btnGreen : btnGhost} onClick={() => nextMatching(1)}>Next puzzle <ArrowRight className="ml-1 inline h-4 w-4" /></button>
          </div>
          <button className="mt-3 text-sm font-bold text-[var(--muted)] underline" onClick={() => setShowSolution(s => !s)}>
            {showSolution ? 'Hide solution' : 'Show solution'}
          </button>
          {showSolution && <span className="ml-2 font-extrabold text-[var(--green)] [overflow-wrap:anywhere]">{solutionSans.join(' ')}</span>}
        </div>
        <div className={card}>
          <h3 className="font-display text-lg font-extrabold">Find puzzles</h3>
          <div className="mt-2 grid gap-2 sm:grid-cols-2">
            <select value={themeFilter} onChange={e => setThemeFilter(e.target.value)} className="rounded-lg border border-[var(--line)] bg-[var(--bg)] px-2 py-2.5 font-bold">
              <option>All themes</option>
              {PUZZLE_THEMES.map(t => <option key={t}>{t}</option>)}
            </select>
            <select value={diffFilter} onChange={e => setDiffFilter(e.target.value)} className="rounded-lg border border-[var(--line)] bg-[var(--bg)] px-2 py-2.5 font-bold">
              {['All', 'Easy', 'Medium', 'Hard'].map(d => <option key={d} value={d}>{d}{d === 'Easy' ? ' (<1000)' : d === 'Medium' ? ' (1000–1600)' : d === 'Hard' ? ' (1600+)' : ' difficulties'}</option>)}
            </select>
          </div>
          <div className="mt-2 grid grid-cols-2 gap-2">
            <button className={btnGhost} onClick={() => nextMatching(1)}>Next matching</button>
            <button className={btnGhost} onClick={() => { setShowSolution(false); p.loadPuzzle(dailyId); }}>📅 Daily puzzle #{dailyId}</button>
          </div>
          <div className="mt-2 flex gap-1.5">
            <input value={jumpTo} onChange={e => setJumpTo(e.target.value.replace(/\D/g, ''))} placeholder="Puzzle # (1–1000)" inputMode="numeric" className={inputCls} />
            <button className={btnGhost} onClick={() => { const n = parseInt(jumpTo); if (n >= 1 && n <= 1000) { setShowSolution(false); p.loadPuzzle(n); } }}>Go</button>
          </div>
          <p className="mt-2 text-xs text-[var(--faint)]">1000 generated puzzles across 12 themes, each verified legal with a forced solution before serving.</p>
        </div>
      </div>
    </div>
  );
}
/* ============================== OPENINGS (rebuilt) ============================== */
const OPENING_DIFFICULTY: Record<string, { label: string; color: string }> = {
  "Queen's Gambit": { label: 'Intermediate', color: '#f0c040' },
  "King's Gambit": { label: 'Advanced', color: '#e05252' },
  'Vienna Game': { label: 'Beginner', color: '#81b64c' },
  'Fried Liver Attack': { label: 'Intermediate', color: '#f0c040' },
  'Alien Gambit': { label: 'Advanced', color: '#e05252' },
  'Caro-Kann Defense': { label: 'Beginner', color: '#81b64c' },
  "King's Indian Defense": { label: 'Advanced', color: '#e05252' },
  'Pirc Defense': { label: 'Intermediate', color: '#f0c040' },
  'Ruy Lopez': { label: 'Intermediate', color: '#f0c040' },
  'French Defense': { label: 'Beginner', color: '#81b64c' },
};
const fmtSans = (sans: string[], max = 999) =>
  sans.slice(0, max).map((s, i) => `${i % 2 === 0 ? `${i / 2 + 1}. ` : ''}${s}`).join(' ') + (sans.length > max ? ' …' : '');
function MiniBoard({ opening, theme }: { opening: OpeningBook; theme: string }) {
  const th = BOARD_THEMES[theme] || BOARD_THEMES.green;
  const ucis = bookLineUcis(opening, opening.lines[0]).slice(0, 8);
  const state = replay(ucis).states[ucis.length];
  const squares: number[] = [];
  for (let i = 0; i < 64; i++) {
    const r = opening.side === 'w' ? Math.floor(i / 8) : 7 - Math.floor(i / 8);
    const f = opening.side === 'w' ? i % 8 : 7 - (i % 8);
    squares.push(r * 8 + f);
  }
  return (
    <div className="pointer-events-none grid shrink-0 overflow-hidden rounded-md shadow" aria-hidden="true"
      style={{ width: 104, height: 104, gridTemplateColumns: 'repeat(8,minmax(0,1fr))', gridTemplateRows: 'repeat(8,minmax(0,1fr))' }}>
      {squares.map(sq => {
        const piece = state.board[sq];
        const isLight = (fileOf(sq) + rankOf(sq)) % 2 === 0;
        return (
          <div key={sq} className="flex min-w-0 items-center justify-center" style={{ background: isLight ? th.light : th.dark }}>
            {piece && <span className="block" style={{ width: '94%', height: '94%' }}><PieceIcon t={piece.t} c={piece.c} /></span>}
          </div>
        );
      })}
    </div>
  );
}
function OpeningsView(p: any) {
  const [lineQuery, setLineQuery] = useState('');
  const [lineFilter, setLineFilter] = useState<'all' | 'learned' | 'todo'>('all');
  const [watch, setWatch] = useState<{ line: number; playing: boolean } | null>(null);
  const [future, setFuture] = useState<{ key: string; moves: string[] }>({ key: '', moves: [] });
  const [botRating, setBotRating] = useState(1750);
  const opening: OpeningBook = OPENING_BOOK[p.learnOpeningIdx];
  const line = opening.lines[p.learnLineIdx] || opening.lines[0];
  const lineUcis = bookLineUcis(opening, line);
  const path: string[] = p.learnPath;
  const { sans } = replay(path);
  const progress: Record<string, string[]> = p.me?.value.openingProgress || {};
  const learnedHere: string[] = progress[opening.name] || [];
  const orient: Color = p.learnFlip ? opp(opening.side) : opening.side;

  const matching = opening.lines.filter(l => {
    const u = bookLineUcis(opening, l);
    return path.every((x, i) => u[i] === x);
  });
  const contGroups = new Map<string, { uci: string; san: string; names: string[] }>();
  for (const l of matching) {
    const u = bookLineUcis(opening, l);
    if (u.length <= path.length) continue;
    const next = u[path.length];
    const g = contGroups.get(next) || { uci: next, san: bookLineSans(l)[path.length] || next, names: [] };
    g.names.push(l.name);
    contGroups.set(next, g);
  }
  const continuations = [...contGroups.values()].sort((a, b) => b.names.length - a.names.length);
  const deepestName = path.length >= 2
    ? (matching.find(l => l.name === line.name)?.name || matching[0]?.name || opening.name)
    : opening.name;
  const trainerDone = p.learnTab === 'trainer' && path.length >= lineUcis.length && path.length > 0;
  const hintUci = p.learnTab === 'trainer' && p.trainerTries >= 2 ? lineUcis[path.length] : null;
  const hintArrow = hintUci ? { from: parseSq(hintUci.slice(0, 2)), to: parseSq(hintUci.slice(2, 4)) } : null;

  const resetPath = (msg: string) => {
    p.setLearnPath([]); p.setSelected(null); setFuture({ key: '', moves: [] }); setWatch(null);
    p.setTrainerTries(0); p.setLearnMsg(msg);
  };
  const openOpening = (i: number) => {
    const o = OPENING_BOOK[i];
    p.setLearnOpeningIdx(i); p.setLearnLineIdx(0); p.setLearnFlip(false);
    p.setLearnScreen('detail'); p.setLearnTab('explore');
    p.setLearnPath([]); p.setSelected(null); setFuture({ key: '', moves: [] }); setWatch(null);
    p.setLearnMsg(`${o.desc} ${o.ideas}`);
  };
  const chooseContinuation = (uci: string) => {
    const m = moveFromUci(p.learnState, uci);
    const newPath = [...path, uci];
    const idx = opening.lines.findIndex(l => newPath.every((u, i) => bookLineUcis(opening, l)[i] === u));
    if (idx >= 0) p.setLearnLineIdx(idx);
    if (m) p.setLearnMsg(`${sanOf(p.learnState, m)} — ${explainBookMove(sanOf(p.learnState, m), p.learnState, opening)}`);
    setFuture({ key: '', moves: [] });
    p.setLearnPath(newPath); p.setSelected(null);
  };
  const jumpTo = (i: number) => {
    setWatch(null);
    setFuture({ key: path.slice(0, i).join(','), moves: path.slice(i) });
    p.setLearnPath(path.slice(0, i)); p.setSelected(null);
  };
  const goForward = () => {
    if (future.key !== path.join(',') || !future.moves.length) return;
    const next = [...path, future.moves[0]];
    setFuture({ key: next.join(','), moves: future.moves.slice(1) });
    p.setLearnPath(next); p.setSelected(null);
  };
  const startTrainer = (lineIdx: number) => {
    p.setLearnLineIdx(lineIdx); p.setLearnTab('trainer'); p.setLearnMistakes(0);
    resetPath(`Trainer: ${opening.lines[lineIdx].name}. Play the book moves for ${opening.side === 'w' ? 'White' : 'Black'} — replies are automatic.`);
  };
  const nextTrainerLine = () => {
    const idx = p.trainerRandom
      ? (() => { let n = p.learnLineIdx; while (opening.lines.length > 1 && n === p.learnLineIdx) n = Math.floor(Math.random() * opening.lines.length); return n; })()
      : (p.learnLineIdx + 1) % opening.lines.length;
    startTrainer(idx);
  };
  const startWatch = (lineIdx: number) => {
    p.setLearnLineIdx(lineIdx); p.setLearnTab('lines');
    p.setLearnPath([]); p.setSelected(null); setFuture({ key: '', moves: [] });
    setWatch({ line: lineIdx, playing: true });
    p.setLearnMsg(`${opening.lines[lineIdx].name} — ${opening.ideas}`);
  };
  const watchStep = (dir: 1 | -1) => {
    if (!watch) return;
    const ucis = bookLineUcis(opening, opening.lines[watch.line]);
    if (dir === 1 && path.length < ucis.length) {
      const st = replay(path).states[path.length];
      const m = moveFromUci(st, ucis[path.length]);
      if (m) p.setLearnMsg(`${Math.floor(path.length / 2) + 1}${path.length % 2 ? '…' : '.'} ${sanOf(st, m)} — ${explainBookMove(sanOf(st, m), st, opening)}`);
      p.setLearnPath([...path, ucis[path.length]]);
    } else if (dir === -1 && path.length) {
      p.setLearnPath(path.slice(0, -1));
    }
  };
  /* Lines mode: animate through the chosen line step by step. */
  useEffect(() => {
    if (!watch?.playing || p.learnTab !== 'lines') return;
    const ucis = bookLineUcis(opening, opening.lines[watch.line]);
    if (path.length >= ucis.length) {
      setWatch(w => (w ? { ...w, playing: false } : w));
      p.markLearned(opening.name, opening.lines[watch.line].name);
      p.setLearnMsg(`🏁 ${opening.lines[watch.line].name} complete — marked as learned ✓. Play vs a bot from here or train it!`);
      return;
    }
    const t = setTimeout(() => watchStep(1), 900);
    return () => clearTimeout(t);
  }, [watch, path, p.learnTab]); // eslint-disable-line

  const botChoices = [650, 1050, 1350, 1750, 2050, 2300, 2600]
    .map(r => BOTS.find(b => b.rating === r)).filter(Boolean) as Bot[];
  const chosenBot = botChoices.find(b => b.rating === botRating) || botChoices[3];
  const playVsBot = (fromPath: string[]) =>
    p.startBotGame(chosenBot, opening.side, '10+0', fromPath, true);
  const analyzeHere = () => {
    const r = replay(path);
    p.setAnalysis({ states: r.states, sans: r.sans, ucis: path, idx: path.length });
    p.setOrientation(orient);
    p.navTo('analysis');
  };

  if (p.learnScreen === 'home') {
    return (
      <div className="anim-fadeUp touch-pan-y pb-16 lg:pb-8">
        <p className="mb-4 max-w-2xl text-[var(--muted)]">
          Ten openings, {OPENING_BOOK.reduce((a, o) => a + o.lines.length, 0)} named lines. Explore the variation tree,
          watch lines play out, then drill them in the trainer until they stick.
        </p>
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {OPENING_BOOK.map((o, i) => {
            const done = (progress[o.name] || []).filter(n => o.lines.some(l => l.name === n)).length;
            const diff = OPENING_DIFFICULTY[o.name];
            return (
              <button key={o.name} onClick={() => openOpening(i)}
                className="flex touch-pan-y gap-3 rounded-xl bg-[var(--surface)] p-3.5 text-left shadow transition hover:bg-[var(--surface2)]">
                <MiniBoard opening={o} theme={p.settings.boardTheme} />
                <span className="min-w-0 flex-1">
                  <span className="font-display block text-[17px] font-extrabold leading-tight [overflow-wrap:anywhere]">{o.name}</span>
                  <span className="mt-1 flex flex-wrap gap-1">
                    <span className="rounded-full bg-[var(--surface3)] px-2 py-0.5 text-[11px] font-extrabold">{o.eco}</span>
                    <span className="rounded-full px-2 py-0.5 text-[11px] font-extrabold text-black" style={{ background: diff.color }}>{diff.label}</span>
                    <span className="rounded-full bg-[var(--surface3)] px-2 py-0.5 text-[11px] font-extrabold">Play {o.side === 'w' ? 'White ♔' : 'Black ♚'}</span>
                  </span>
                  <span className="mt-1.5 block font-mono text-xs font-bold text-[var(--green)] [overflow-wrap:anywhere]">
                    {fmtSans(bookLineSans(o.lines[0]), 6)}
                  </span>
                  <span className="mt-1 line-clamp-2 block text-sm text-[var(--muted)]">{o.desc}</span>
                  <span className="mt-2 block">
                    <span className="flex justify-between text-[11px] font-bold text-[var(--muted)]">
                      <span>{o.lines.length} lines</span><span>{done}/{o.lines.length} learned</span>
                    </span>
                    <span className="mt-1 block h-2 overflow-hidden rounded-full bg-[var(--surface3)]">
                      <span className="block h-full bg-[var(--green)] transition-all" style={{ width: `${(done / o.lines.length) * 100}%` }} />
                    </span>
                  </span>
                </span>
              </button>
            );
          })}
        </div>
      </div>
    );
  }

  const diff = OPENING_DIFFICULTY[opening.name];
  const filteredLines = opening.lines.map((l, i) => ({ l, i })).filter(({ l }) => {
    if (lineFilter === 'learned' && !learnedHere.includes(l.name)) return false;
    if (lineFilter === 'todo' && learnedHere.includes(l.name)) return false;
    return l.name.toLowerCase().includes(lineQuery.toLowerCase());
  });
  return (
    <div className="anim-fadeUp">
      <button className="mb-3 font-bold text-[var(--muted)] hover:text-white" onClick={() => { setWatch(null); p.setLearnScreen('home'); }}>
        <ChevronLeft className="mr-1 inline h-4 w-4" />All openings
      </button>
      <div className="grid gap-4 lg:grid-cols-[minmax(0,600px)_minmax(320px,1fr)]">
        <div className="mx-auto w-full max-w-[600px] lg:sticky lg:self-start" style={{ top: '1rem' }}>
          <div key={p.learnFlash?.kind === 'bad' ? p.learnFlash.key : 'board'}
            className={`relative ${p.learnFlash?.kind === 'bad' ? 'shake-x' : ''}`}>
            <Board {...p.boardProps(p.learnState, orient, path.length ? path[path.length - 1] : null, path.length, hintArrow)} />
            {p.learnFlash?.kind === 'good' && (
              <div key={p.learnFlash.key} className="flash-good pointer-events-none absolute inset-0 z-30 rounded-lg" />
            )}
          </div>
          <p className="mt-2 text-center text-sm font-semibold text-[var(--muted)] [overflow-wrap:anywhere]">
            {p.learnTab === 'trainer'
              ? trainerDone ? '🏁 Line complete!'
                : p.learnState.turn === opening.side ? `Your move (${opening.side === 'w' ? 'White' : 'Black'}) — find the book move`
                : 'Opponent is replying…'
              : p.learnTab === 'lines'
                ? watch ? `Watching: ${opening.lines[watch.line].name} (${path.length}/${bookLineUcis(opening, opening.lines[watch.line]).length})` : 'Pick a line to watch it play out'
                : `${p.learnState.turn === 'w' ? 'White' : 'Black'} to move — drag a piece or tap a continuation`}
          </p>
          <div className="mt-2 flex items-center gap-2">
            <button aria-label="Flip board" className="rounded-lg bg-[var(--surface)] p-2.5 hover:bg-[var(--surface3)]" onClick={() => p.setLearnFlip(!p.learnFlip)}>
              <FlipVertical2 className="h-4 w-4" />
            </button>
            <div className="flex-1">
              <NavButtons current={path.length} total={path.length + (future.key === path.join(',') ? future.moves.length : 0)}
                onJump={i => (i < path.length ? jumpTo(i) : i > path.length ? goForward() : undefined)} />
            </div>
            <button className={btnGhost} onClick={() => resetPath(`${opening.name} reset. ${opening.ideas}`)}>
              <RotateCcw className="mr-1 inline h-4 w-4" />Reset
            </button>
          </div>
        </div>

        <div className="flex min-w-0 flex-col gap-4">
          <div className={card}>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="font-display text-2xl font-extrabold [overflow-wrap:anywhere]">{opening.name}</h2>
              <span className="rounded-full bg-[var(--surface3)] px-2 py-0.5 text-xs font-extrabold">{opening.eco}</span>
              <span className="rounded-full px-2 py-0.5 text-xs font-extrabold text-black" style={{ background: diff.color }}>{diff.label}</span>
              <span className="rounded-full bg-[var(--surface3)] px-2 py-0.5 text-xs font-extrabold">Play {opening.side === 'w' ? 'White ♔' : 'Black ♚'}</span>
            </div>
            <p className="mt-1 text-[var(--muted)]">{opening.desc}</p>
            <p className="mt-2 rounded-lg bg-[var(--surface2)] px-3 py-2.5 font-semibold">💡 {opening.ideas}</p>
            <div className="mt-3">
              <div className="flex justify-between text-xs font-bold text-[var(--muted)]">
                <span>Your progress</span><span>{learnedHere.filter(n => opening.lines.some(l => l.name === n)).length}/{opening.lines.length} lines learned</span>
              </div>
              <div className="mt-1 h-2.5 overflow-hidden rounded-full bg-[var(--surface3)]">
                <div className="h-full bg-[var(--green)] transition-all"
                  style={{ width: `${(learnedHere.filter(n => opening.lines.some(l => l.name === n)).length / opening.lines.length) * 100}%` }} />
              </div>
            </div>
            <div className="mt-3 flex flex-wrap items-center gap-1.5 text-sm">
              <span className="rounded-full bg-[var(--green-deep)] px-2.5 py-1 font-extrabold text-white [overflow-wrap:anywhere]">{deepestName}</span>
              <span className="font-mono font-semibold text-[var(--muted)] [overflow-wrap:anywhere]">{fmtSans(sans) || 'Starting position'}</span>
            </div>
            <p className="mt-2 font-bold [overflow-wrap:anywhere]">{p.learnMsg}</p>
            <div className="mt-3 flex gap-1 rounded-lg bg-[var(--surface2)] p-1">
              {([['explore', '🌳 Explore'], ['lines', '📖 Lines'], ['trainer', '🎯 Trainer']] as const).map(([t, label]) => (
                <button key={t}
                  onClick={() => {
                    if (t === 'trainer' && p.learnTab !== 'trainer') startTrainer(p.learnLineIdx);
                    else { setWatch(null); p.setLearnTab(t); }
                  }}
                  className={`flex-1 rounded-md py-2 font-extrabold ${p.learnTab === t ? 'bg-[var(--green)] text-white' : 'text-[var(--muted)] hover:text-white'}`}>
                  {label}
                </button>
              ))}
            </div>
          </div>

          {p.learnTab === 'explore' && (
            <div className={card}>
              <h3 className="font-display text-lg font-extrabold">
                Book continuations <span className="text-sm font-bold text-[var(--muted)]">({p.learnState.turn === 'w' ? 'White' : 'Black'} to move)</span>
              </h3>
              {continuations.length === 0 && (
                <p className="mt-2 text-sm text-[var(--muted)]">End of book for this line — play vs a bot from here, analyze it, or step back.</p>
              )}
              <div className="scroll-panel mt-2 flex max-h-80 flex-col gap-1.5 pr-1">
                {continuations.map(c => {
                  const m = moveFromUci(p.learnState, c.uci);
                  const ev = m ? evaluate(applyMove(p.learnState, m)) : 0;
                  const pct = matching.length ? Math.round((c.names.length / matching.length) * 100) : 0;
                  return (
                    <button key={c.uci} onClick={() => chooseContinuation(c.uci)}
                      className="rounded-lg bg-[var(--surface2)] px-3 py-2.5 text-left transition hover:bg-[var(--surface3)]">
                      <span className="flex flex-wrap items-center gap-2">
                        <span className="font-display text-lg font-black">{c.san}</span>
                        <span className={`rounded px-1.5 py-0.5 font-mono text-xs font-extrabold ${ev >= 0 ? 'bg-white text-black' : 'bg-black text-white'}`}>{fmtEval(ev)}</span>
                        <span className="min-w-0 flex-1 truncate text-sm font-semibold text-[var(--muted)] [overflow-wrap:anywhere]">{c.names.slice(0, 2).join(' · ')}</span>
                        <span className="text-sm font-extrabold text-[var(--green)]">{pct}%</span>
                      </span>
                      <span className="mt-1.5 block h-1.5 overflow-hidden rounded-full bg-[var(--surface3)]">
                        <span className="block h-full bg-[var(--green)]" style={{ width: `${pct}%` }} />
                      </span>
                      <span className="mt-1 block text-xs font-semibold text-[var(--faint)]">{c.names.length} of {matching.length} lines play this</span>
                    </button>
                  );
                })}
              </div>
              {sans.length > 0 && (
                <div className="mt-3 border-t border-[var(--line)] pt-2">
                  <MoveList sans={sans} current={path.length} onJump={jumpTo} />
                </div>
              )}
            </div>
          )}

          {p.learnTab === 'lines' && (
            <div className={card}>
              <h3 className="font-display text-lg font-extrabold">All lines ({opening.lines.length})</h3>
              <div className="relative mt-2">
                <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--faint)]" />
                <input value={lineQuery} onChange={e => setLineQuery(e.target.value)} placeholder="Search lines… (trap, gambit, main…)" className={`${inputCls} pl-9`} />
              </div>
              <div className="mt-2 flex gap-1 rounded-lg bg-[var(--surface2)] p-1">
                {([['all', 'All'], ['learned', '✓ Learned'], ['todo', 'To learn']] as const).map(([f, label]) => (
                  <button key={f} onClick={() => setLineFilter(f)}
                    className={`flex-1 rounded-md py-1.5 text-sm font-extrabold ${lineFilter === f ? 'bg-[var(--green)] text-white' : 'text-[var(--muted)]'}`}>{label}</button>
                ))}
              </div>
              {watch && (
                <div className="anim-pop mt-3 flex flex-wrap items-center gap-2 rounded-lg bg-[var(--surface2)] px-3 py-2.5">
                  <span className="min-w-0 flex-1 font-bold [overflow-wrap:anywhere]">▶ {opening.lines[watch.line].name}</span>
                  <button className={btnGhost} onClick={() => watchStep(-1)}>← Step</button>
                  <button className="rounded-lg bg-[var(--green)] px-3 py-2 font-extrabold text-white"
                    onClick={() => {
                      const ucis = bookLineUcis(opening, opening.lines[watch.line]);
                      if (path.length >= ucis.length) { p.setLearnPath([]); setWatch({ line: watch.line, playing: true }); }
                      else setWatch({ ...watch, playing: !watch.playing });
                    }}>
                    {watch.playing ? '⏸ Pause' : path.length >= bookLineUcis(opening, opening.lines[watch.line]).length ? '↻ Replay' : '▶ Play'}
                  </button>
                  <button className={btnGhost} onClick={() => { setWatch({ ...watch, playing: false }); watchStep(1); }}>Step →</button>
                </div>
              )}
              <div className="scroll-panel mt-2 flex max-h-[480px] flex-col gap-1.5 pr-1">
                {filteredLines.length === 0 && <p className="py-3 text-sm text-[var(--muted)]">No lines match.</p>}
                {filteredLines.map(({ l, i }) => (
                  <div key={l.name}
                    className={`rounded-lg px-3 py-2.5 ${watch?.line === i ? 'bg-[var(--green-deep)] text-white' : 'bg-[var(--surface2)]'}`}>
                    <button className="block w-full text-left" onClick={() => startWatch(i)}>
                      <span className="flex items-center gap-2 font-bold">
                        <span className="min-w-0 flex-1 [overflow-wrap:anywhere]">{l.name}</span>
                        {learnedHere.includes(l.name) && <span className="shrink-0 rounded-full bg-[#2e4a1e] px-2 py-0.5 text-[11px] font-extrabold text-[#b7e39a]">✓ learned</span>}
                        <span className="shrink-0 text-xs opacity-75">{Math.ceil(bookLineUcis(opening, l).length / 2)} moves</span>
                      </span>
                      <span className={`mt-0.5 block font-mono text-xs [overflow-wrap:anywhere] ${watch?.line === i ? 'text-white/85' : 'text-[var(--muted)]'}`}>
                        {fmtSans(bookLineSans(l))}
                      </span>
                    </button>
                    <span className="mt-1.5 flex gap-1.5">
                      <button className="rounded-md bg-white/10 px-2.5 py-1 text-xs font-extrabold hover:bg-white/20" onClick={() => startWatch(i)}>▶ Watch</button>
                      <button className="rounded-md bg-white/10 px-2.5 py-1 text-xs font-extrabold hover:bg-white/20" onClick={() => startTrainer(i)}>🎯 Train</button>
                      <button className="rounded-md bg-white/10 px-2.5 py-1 text-xs font-extrabold hover:bg-white/20"
                        onClick={() => playVsBot(bookLineUcis(opening, l))}>🤖 Bot from end</button>
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {p.learnTab === 'trainer' && (
            <div className={card}>
              <h3 className="font-display text-lg font-extrabold">Trainer</h3>
              <div className="mt-2 grid grid-cols-3 gap-2 text-center">
                <div className="rounded-xl bg-[var(--surface2)] p-2.5">
                  <div className="font-display text-2xl font-black text-[var(--green)]">{p.trainerScore.correct}</div>
                  <div className="text-xs font-bold text-[var(--muted)]">correct</div>
                </div>
                <div className="rounded-xl bg-[var(--surface2)] p-2.5">
                  <div className="font-display text-2xl font-black text-[var(--red)]">{p.trainerScore.wrong}</div>
                  <div className="text-xs font-bold text-[var(--muted)]">wrong</div>
                </div>
                <div className="rounded-xl bg-[var(--surface2)] p-2.5">
                  <div className="font-display text-2xl font-black">🔥 {p.trainerScore.streak}</div>
                  <div className="text-xs font-bold text-[var(--muted)]">streak</div>
                </div>
              </div>
              <label className="mt-3 block text-sm font-bold text-[var(--muted)]">Line to drill (you play {opening.side === 'w' ? 'White' : 'Black'})</label>
              <select value={p.learnLineIdx} onChange={e => startTrainer(Number(e.target.value))}
                className="mt-1 w-full rounded-lg border border-[var(--line)] bg-[var(--bg)] px-2 py-2.5 font-bold">
                {opening.lines.map((l, i) => (
                  <option key={l.name} value={i}>{learnedHere.includes(l.name) ? '✓ ' : ''}{l.name}</option>
                ))}
              </select>
              <div className="mt-2 h-2.5 overflow-hidden rounded-full bg-[var(--surface3)]">
                <div className="h-full bg-[var(--green)] transition-all" style={{ width: `${lineUcis.length ? (path.length / lineUcis.length) * 100 : 0}%` }} />
              </div>
              <p className="mt-1.5 font-mono text-sm text-[var(--muted)] [overflow-wrap:anywhere]">{fmtSans(sans) || '—'}</p>
              {trainerDone && (
                <p className="anim-pop mt-2 rounded-lg bg-[#2e4a1e] px-3 py-2.5 font-extrabold text-[#b7e39a]">
                  ✓ {line.name} learned{p.learnMistakes ? ` (${p.learnMistakes} mistake${p.learnMistakes === 1 ? '' : 's'})` : ' — flawless!'}
                </p>
              )}
              <div className="mt-3 grid grid-cols-2 gap-2">
                <button className={p.trainerRandom ? btnGreen : btnGhost} onClick={() => p.setTrainerRandom(!p.trainerRandom)}>
                  🎲 Random lines {p.trainerRandom ? 'ON' : 'OFF'}
                </button>
                <button className={btnGhost} disabled={trainerDone} onClick={() => p.setTrainerTries(2)}>
                  <Lightbulb className="mr-1.5 inline h-4 w-4" />Hint arrow
                </button>
                <button className={btnGhost} onClick={() => startTrainer(p.learnLineIdx)}>
                  <RotateCcw className="mr-1.5 inline h-4 w-4" />Restart line
                </button>
                <button className={trainerDone ? btnGreen : btnGhost} onClick={nextTrainerLine}>
                  Next line <ArrowRight className="ml-1 inline h-4 w-4" />
                </button>
              </div>
            </div>
          )}

          <div className={card}>
            <h3 className="font-display text-lg font-extrabold">From this position</h3>
            <label className="mt-2 block text-sm font-bold text-[var(--muted)]">Bot strength</label>
            <select value={botRating} onChange={e => setBotRating(Number(e.target.value))}
              className="mt-1 w-full rounded-lg border border-[var(--line)] bg-[var(--bg)] px-2 py-2.5 font-bold">
              {botChoices.map(b => <option key={b.rating} value={b.rating}>{b.emoji} {b.name} ({b.rating})</option>)}
            </select>
            <div className="mt-3 grid gap-2 sm:grid-cols-2">
              <button className={btnGreen} onClick={() => playVsBot(path)}>
                <Bot className="mr-2 inline h-5 w-5" />Play vs {chosenBot.name}
              </button>
              <button className={btnGhost} onClick={analyzeHere}>
                <Brain className="mr-2 inline h-4 w-4" />Analyze position
              </button>
            </div>
            <p className="mt-2 text-xs text-[var(--faint)]">Casual game from move {Math.floor(path.length / 2) + 1} — you play {opening.side === 'w' ? 'White' : 'Black'}.</p>
          </div>
        </div>
      </div>
    </div>
  );
}





/* ============================== FRIENDS / LEADERBOARD ============================== */
function FriendsView(p: any) {
  const [query, setQuery] = useState('');
  const [tc, setTc] = useState('10+0');
  const relWith = (otherId: string) => p.relations.find((r: Rec) =>
    (r.value.fromId === p.me.id && r.value.toId === otherId) || (r.value.fromId === otherId && r.value.toId === p.me.id));
  const results = p.users.filter((u: Rec) => u.id !== p.me.id && u.value.username.toLowerCase().includes(query.toLowerCase()));
  const sendRequest = async (u: Rec) => {
    try {
      const rec = await createRec('relations', { fromId: p.me.id, toId: u.id, status: 'pending', ts: Date.now() });
      p.setRelations((prev: Rec[]) => [...prev, rec]);
      p.notify(u.id, `${p.me.value.username} sent you a friend request.`);
      p.showToast(`Request sent to ${u.value.username}`);
    } catch { p.showToast('Could not send request.'); }
  };
  const setStatus = async (rel: Rec, status: string) => {
    try {
      if (status === 'delete') { await deleteRec('relations', rel.id); p.setRelations((prev: Rec[]) => prev.filter(r => r.id !== rel.id)); }
      else {
        const rec = await replaceRec('relations', rel.id, { ...rel.value, status });
        p.setRelations((prev: Rec[]) => prev.map(r => r.id === rel.id ? rec : r));
        if (status === 'accepted') p.notify(rel.value.fromId, `${p.me.value.username} accepted your friend request!`);
      }
    } catch { p.showToast('Something went wrong.'); }
  };
  const challenge = async (u: Rec) => {
    try {
      await createRec('challenges', {
        fromId: p.me.id, toId: u.id, code: null, tc, range: 9999, status: 'waiting',
        whiteId: null, blackId: null, moves: [], result: null, ts: Date.now(),
        fromName: p.me.value.username, fromRating: p.me.value.ratings[catOfTc(tc)],
      });
      p.notify(u.id, `${p.me.value.username} challenged you to a ${tc} game!`);
      p.showToast(`Challenge sent to ${u.value.username} (${tc})`);
      p.reloadAll();
    } catch { p.showToast('Could not send challenge.'); }
  };
  const userRow = (u: Rec, actions: React.ReactNode) => {
    const online = u.value.showOnline !== false && Date.now() - (u.value.lastSeen || 0) < 5 * 60000;
    return (
      <div key={u.id} className="flex flex-wrap items-center gap-2.5 rounded-lg bg-[var(--surface2)] px-3 py-2.5">
        <span className="relative flex h-11 w-11 shrink-0 items-center justify-center rounded-lg text-[22px]" style={{ background: u.value.banner || '#45423e' }}>
          {u.value.avatar}
          <span className="absolute -bottom-0.5 -right-0.5 h-3 w-3 rounded-full border-2 border-[var(--surface)]" style={{ background: online ? '#81b64c' : '#6b675f' }} />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate font-bold [overflow-wrap:anywhere]">{u.value.username} <span className="font-semibold text-[var(--muted)]">({u.value.ratings.Blitz})</span></span>
          <span className="block text-xs text-[var(--muted)]">{online ? 'Online now' : u.value.lastSeen ? `Last seen ${new Date(u.value.lastSeen).toLocaleDateString()}` : 'Member'}</span>
        </span>
        {actions}
      </div>
    );
  };
  return (
    <div className="anim-fadeUp grid touch-pan-y gap-4 pb-16 lg:grid-cols-2 lg:pb-8">
      <div className="flex min-w-0 flex-col gap-4">
        <div className={card}>
          <h2 className="font-display text-xl font-extrabold">Find players</h2>
          <div className="relative mt-3">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--faint)]" />
            <input value={query} onChange={e => setQuery(e.target.value)} placeholder="Search registered players…" className={`${inputCls} pl-9`} />
          </div>
          <div className="mt-3 flex flex-col gap-2">
            {results.length === 0 && <p className="text-sm text-[var(--muted)]">No other registered players yet. Invite a friend to create a profile!</p>}
            {results.slice(0, 12).map((u: Rec) => {
              const rel = relWith(u.id);
              return userRow(u, !rel ? (
                <button className="rounded-lg bg-[var(--green)] px-3 py-1.5 font-extrabold text-white" onClick={() => sendRequest(u)}><UserPlus className="mr-1 inline h-4 w-4" />Add</button>
              ) : rel.value.status === 'accepted' ? <span className="text-sm font-bold text-[var(--green)]">Friends ✓</span>
                : rel.value.fromId === p.me.id ? <span className="text-sm font-bold text-[var(--muted)]">Requested…</span>
                : <span className="text-sm font-bold text-[var(--gold)]">Wants to be friends ↓</span>);
            })}
          </div>
        </div>
        {p.pendingIncoming.length > 0 && (
          <div className={card}>
            <h3 className="font-display text-lg font-extrabold">Friend requests</h3>
            <div className="mt-2 flex flex-col gap-2">
              {p.pendingIncoming.map((rel: Rec) => {
                const u = p.users.find((x: Rec) => x.id === rel.value.fromId);
                if (!u) return null;
                return userRow(u, <>
                  <button className="rounded-lg bg-[var(--green)] px-3 py-1.5 font-extrabold text-white" onClick={() => setStatus(rel, 'accepted')}>Accept</button>
                  <button className={btnGhost} onClick={() => setStatus(rel, 'delete')}>Decline</button>
                </>);
              })}
            </div>
          </div>
        )}
        {p.pendingOutgoing.length > 0 && (
          <div className={card}>
            <h3 className="font-display text-lg font-extrabold">Sent requests</h3>
            <div className="mt-2 flex flex-col gap-2">
              {p.pendingOutgoing.map((rel: Rec) => {
                const u = p.users.find((x: Rec) => x.id === rel.value.toId);
                if (!u) return null;
                return userRow(u, <button className={btnGhost} onClick={() => setStatus(rel, 'delete')}>Cancel</button>);
              })}
            </div>
          </div>
        )}
      </div>
      <div className={card}>
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="font-display text-xl font-extrabold">Your friends ({p.friendIds.length})</h2>
          <select value={tc} onChange={e => setTc(e.target.value)} className="ml-auto rounded-lg border border-[var(--line)] bg-[var(--bg)] px-2 py-1.5 font-bold">
            {TIME_CONTROLS.flatMap(g => g.options).map(o => <option key={o} value={o}>{o} {catOfTc(o)}</option>)}
          </select>
        </div>
        <div className="mt-3 flex flex-col gap-2">
          {p.friendIds.length === 0 && <p className="text-sm text-[var(--muted)]">No friends yet — search for players on the left.</p>}
          {p.friendIds.map((id: string) => {
            const u = p.users.find((x: Rec) => x.id === id);
            if (!u) return null;
            const rel = relWith(id);
            return userRow(u, <>
              <button className="rounded-lg bg-[var(--green)] px-3 py-1.5 font-extrabold text-white" onClick={() => challenge(u)}><Swords className="mr-1 inline h-4 w-4" />Challenge</button>
              <button className={btnGhost} onClick={() => rel && setStatus(rel, 'delete')}>Remove</button>
            </>);
          })}
        </div>
      </div>
    </div>
  );
}
function LeaderboardView({ users, meId, loading }: { users: Rec[]; meId: string | null; loading: boolean }) {
  const [cat, setCat] = useState('Blitz');
  const sorted = [...users].sort((a, b) => (b.value.ratings?.[cat] || 0) - (a.value.ratings?.[cat] || 0));
  return (
    <div className={`${card} anim-fadeUp mx-auto mb-16 max-w-2xl touch-pan-y lg:mb-8`}>
      <div className="flex gap-1 rounded-lg bg-[var(--surface2)] p-1">
        {['Bullet', 'Blitz', 'Rapid'].map(c => (
          <button key={c} onClick={() => setCat(c)} className={`flex-1 rounded-md py-2 font-extrabold ${cat === c ? 'bg-[var(--green)] text-white' : 'text-[var(--muted)]'}`}>
            {c === 'Bullet' ? '🚀' : c === 'Blitz' ? '⚡' : '🕐'} {c}
          </button>
        ))}
      </div>
      <div className="mt-3 flex flex-col">
        {loading && <p className="py-4 text-center text-[var(--muted)]">Loading players…</p>}
        {!loading && sorted.length === 0 && <p className="py-4 text-center text-[var(--muted)]">No registered players yet — be the first!</p>}
        {sorted.map((u, i) => (
          <div key={u.id} className={`flex items-center gap-3 rounded-lg px-3 py-2.5 ${u.id === meId ? 'bg-[#2e4a1e]' : i % 2 ? 'bg-[var(--surface2)]' : ''}`}>
            <span className="w-8 text-center font-display text-lg font-black">{i === 0 ? '🥇' : i === 1 ? '🥈' : i === 2 ? '🥉' : i + 1}</span>
            {u.value.avatarUrl ? <img src={u.value.avatarUrl} alt="" className="h-10 w-10 rounded-lg object-cover" /> : <span className="flex h-10 w-10 items-center justify-center rounded-lg text-xl" style={{ background: u.value.banner || '#45423e' }}>{u.value.avatar}</span>}
            <span className="min-w-0 flex-1">
              <span className="block truncate font-bold [overflow-wrap:anywhere]">{u.value.username}{u.id === meId ? ' (you)' : ''}</span>
              <span className="block text-xs text-[var(--muted)]">{u.value.gamesCount?.[cat] || 0} {cat.toLowerCase()} games</span>
            </span>
            <span className="font-display text-xl font-black">{u.value.ratings?.[cat]}{(u.value.gamesCount?.[cat] || 0) < 15 ? '?' : ''}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

/* ============================== PROFILE / SETTINGS ============================== */
function ProfileView(p: any) {
  const [mode, setMode] = useState<'signup' | 'continue'>('signup');
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  useEffect(() => { if (!p.me && p.users.length) { supabase.auth.getSession().then(({ data }: any) => { const uid = data.session?.user?.id; const mine = uid && p.users.find((u: Rec) => u.value.authId === uid); if (mine) p.setMeId(mine.id); }); } }, [p.users.length]); // eslint-disable-line
  const [level, setLevel] = useState(800);
  const [busy, setBusy] = useState(false);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState<any>(null);
  const LEVELS = [
    { label: 'New to chess', rating: 400 }, { label: 'Beginner', rating: 800 },
    { label: 'Intermediate', rating: 1200 }, { label: 'Advanced', rating: 1600 }, { label: 'Expert', rating: 2000 },
  ];
  const signup = async () => {
    const name = username.trim();
    if (name.length < 3) { p.showToast('Username needs at least 3 characters.'); return; }
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email.trim())) { p.showToast('Enter a valid email.'); return; }
    if (password.length < 6) { p.showToast('Password needs at least 6 characters.'); return; }
    if (p.users.some((u: Rec) => u.value.username.toLowerCase() === name.toLowerCase())) { p.showToast('That username is taken — log in instead.'); setMode('continue'); return; }
    setBusy(true);
    try {
      let { data: authData, error: authErr } = await supabase.auth.signUp({ email: email.trim(), password, options: { data: { username: name } } });
      if (authErr && /already registered/i.test(authErr.message)) {
        const signIn = await supabase.auth.signInWithPassword({ email: email.trim(), password });
        if (signIn.error) throw new Error('That email is registered but the password is wrong — use Log in with the right password.');
        authData = signIn.data as any; authErr = null;
        const existing = (await listRecs('users')).find((u: Rec) => u.value.authId === authData.user?.id);
        if (existing) { await p.reloadAll(); p.setMeId(existing.id); p.showToast(`Welcome back, ${existing.value.username}!`); setBusy(false); return; }
      }
      if (authErr) throw authErr;
      if (!authData.session) { const signIn = await supabase.auth.signInWithPassword({ email: email.trim(), password }); if (!signIn.error) authData = signIn.data as any; }
      const rec = await createRec('users', {
        authId: authData.user?.id, username: name, email: email.trim(), displayName: name, avatar: '♟️', avatarUrl: '', bio: '', country: '',
        favOpening: '', favPlayer: '', banner: '#81b64c', showOnline: true,
        ratings: { Bullet: level, Blitz: level, Rapid: level },
        gamesCount: { Bullet: 0, Blitz: 0, Rapid: 0 },
        wins: 0, losses: 0, draws: 0, puzzleStreak: 0, puzzlesSolved: 0,
        settings: DEFAULT_SETTINGS, ratedGameIds: [], lastSeen: Date.now(), createdAt: Date.now(),
      });
      await p.reloadAll();
      p.setMeId(rec.id);
      p.showToast(`Welcome to RelChess, ${name}!`);
    } catch (e: any) { p.showToast(e?.message || 'Could not create profile.'); }
    setBusy(false);
  };
  const login = async () => {
    setBusy(true);
    try {
      const { data, error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
      if (error) throw error;
      const dataAll = await p.reloadAll();
      const all = dataAll?.users || p.users;
      const mine = all.find((u: Rec) => u.value.authId === data.user?.id);
      if (!mine) { p.showToast('No RelChess profile for this account yet — sign up first.'); }
      else { p.setMeId(mine.id); p.showToast(`Welcome back, ${mine.value.username}!`); }
    } catch (e: any) { p.showToast(e?.message || 'Login failed.'); }
    setBusy(false);
  };
  if (!p.me) {
    return (
      <div className={`${card} anim-fadeUp mx-auto max-w-md`}>
        <div className="text-center text-5xl">♞</div>
        <h2 className="font-display mt-2 text-center text-2xl font-extrabold">{mode === 'signup' ? 'Create your profile' : 'Log in'}</h2>
        <div className="mt-4 flex gap-1 rounded-lg bg-[var(--surface2)] p-1">
          <button onClick={() => setMode('signup')} className={`flex-1 rounded-md py-2 font-extrabold ${mode === 'signup' ? 'bg-[var(--green)] text-white' : 'text-[var(--muted)]'}`}>Sign up</button>
          <button onClick={() => setMode('continue')} className={`flex-1 rounded-md py-2 font-extrabold ${mode === 'continue' ? 'bg-[var(--green)] text-white' : 'text-[var(--muted)]'}`}>Log in</button>
        </div>
        {mode === 'signup' ? (
          <div className="mt-4 flex flex-col gap-3">
            <div>
              <label className="mb-1 block text-sm font-bold text-[var(--muted)]">Username</label>
              <input value={username} onChange={e => setUsername(e.target.value)} placeholder="e.g. KnightRider99" className={inputCls} maxLength={24} />
            </div>
            <div>
              <label className="mb-1 block text-sm font-bold text-[var(--muted)]">Email</label>
              <input value={email} onChange={e => setEmail(e.target.value)} placeholder="you@example.com" type="email" className={inputCls} />
            </div>
            <div>
              <label className="mb-1 block text-sm font-bold text-[var(--muted)]">Password</label>
              <input value={password} onChange={e => setPassword(e.target.value)} placeholder="At least 6 characters" type="password" className={inputCls} />
            </div>
            <div>
              <label className="mb-1.5 block text-sm font-bold text-[var(--muted)]">Your chess level</label>
              <div className="flex flex-col gap-1.5">
                {LEVELS.map(l => (
                  <button key={l.rating} onClick={() => setLevel(l.rating)}
                    className={`flex items-center justify-between rounded-lg px-3 py-2.5 font-bold transition ${level === l.rating ? 'bg-[var(--green)] text-white' : 'bg-[var(--surface2)] hover:bg-[var(--surface3)]'}`}>
                    <span>{l.label}</span><span>{l.rating}</span>
                  </button>
                ))}
              </div>
            </div>
            <button className={`${btnGreen} w-full text-lg`} disabled={busy} onClick={signup}>{busy ? 'Creating…' : 'Start playing'}</button>
            <button className="text-sm font-bold text-[var(--muted)]" onClick={() => p.navTo('bots')}>Continue as guest (bots only)</button>
          </div>
        ) : (
          <div className="mt-4 flex flex-col gap-3">
            <div>
              <label className="mb-1 block text-sm font-bold text-[var(--muted)]">Email</label>
              <input value={email} onChange={e => setEmail(e.target.value)} placeholder="you@example.com" type="email" className={inputCls} />
            </div>
            <div>
              <label className="mb-1 block text-sm font-bold text-[var(--muted)]">Password</label>
              <input value={password} onChange={e => setPassword(e.target.value)} placeholder="Your password" type="password" className={inputCls} onKeyDown={e => { if (e.key === 'Enter') login(); }} />
            </div>
            <button className={`${btnGreen} w-full text-lg`} disabled={busy} onClick={login}>{busy ? 'Logging in…' : 'Log in'}</button>
          </div>
        )}
      </div>
    );
  }
  const v = p.me.value;
  const totalGames = (v.wins || 0) + (v.losses || 0) + (v.draws || 0);
  const winRate = totalGames ? Math.round(((v.wins || 0) / totalGames) * 100) : 0;
  const startEdit = () => { setDraft({ ...v }); setEditing(true); };
  const saveEdit = async () => {
    await p.updateMe({
      displayName: draft.displayName, bio: draft.bio, country: draft.country, favOpening: draft.favOpening,
      favPlayer: draft.favPlayer, avatar: draft.avatar, avatarUrl: draft.avatarUrl || '', banner: draft.banner, showOnline: draft.showOnline,
    });
    setEditing(false); p.showToast('Profile saved');
  };
  return (
    <div className="anim-fadeUp mx-auto max-w-3xl">
      <div className="overflow-hidden rounded-xl bg-[var(--surface)] shadow-lg">
        <div className="h-20 sm:h-24" style={{ background: `linear-gradient(120deg, ${v.banner || '#45423e'}, #262421)` }} />
        <div className="px-4 pb-4 sm:px-5">
          <div className="-mt-9 flex flex-wrap items-end gap-3">
            {v.avatarUrl ? <img src={v.avatarUrl} alt="Profile" className="h-[72px] w-[72px] rounded-2xl border-4 border-[var(--surface)] object-cover" /> : <span className="flex h-[72px] w-[72px] items-center justify-center rounded-2xl border-4 border-[var(--surface)] text-4xl" style={{ background: v.banner || '#45423e' }}>{v.avatar}</span>}
            <div className="min-w-0 flex-1 pb-1">
              <div className="font-display truncate text-2xl font-black [overflow-wrap:anywhere]">{v.displayName || v.username}</div>
              <div className="text-sm font-semibold text-[var(--muted)]">@{v.username}{v.country ? ` · ${v.country}` : ''} · Member since {new Date(v.createdAt || Date.now()).toLocaleDateString()}</div>
            </div>
            {!editing && <button className={btnGhost} onClick={startEdit}>Edit profile</button>}
          </div>
          {v.bio && <p className="mt-2 [overflow-wrap:anywhere]">{v.bio}</p>}
          {(v.favOpening || v.favPlayer) && (
            <p className="mt-1 text-sm text-[var(--muted)]">
              {v.favOpening && <>❤️ {v.favOpening}</>}{v.favOpening && v.favPlayer ? ' · ' : ''}{v.favPlayer && <>⭐ {v.favPlayer}</>}
            </p>
          )}
          {editing && draft && (
            <div className="anim-pop mt-4 grid gap-3 rounded-xl bg-[var(--surface2)] p-4 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label className="mb-1.5 block text-sm font-bold text-[var(--muted)]">Profile picture</label>
                <div className="mb-3 flex items-center gap-3">
                  {draft.avatarUrl ? <img src={draft.avatarUrl} alt="Profile" className="h-16 w-16 rounded-2xl object-cover" /> : <span className="flex h-16 w-16 items-center justify-center rounded-2xl text-3xl" style={{ background: draft.banner || '#45423e' }}>{draft.avatar}</span>}
                  <label className={`${btnGhost} cursor-pointer`}>
                    Upload photo
                    <input type="file" accept="image/*" className="hidden" onChange={async e => {
                      const file = e.target.files?.[0]; if (!file) return;
                      if (file.size > 5 * 1024 * 1024) { p.showToast('Image must be under 5MB.'); return; }
                      const { data: sess } = await supabase.auth.getSession();
                      const uid = sess.session?.user?.id;
                      if (!uid) { p.showToast('Log in again to upload a photo.'); return; }
                      const ext = (file.name.split('.').pop() || 'jpg').toLowerCase();
                      const path = `${uid}/avatar.${ext}`;
                      const { error } = await supabase.storage.from('avatars').upload(path, file, { upsert: true, contentType: file.type });
                      if (error) { p.showToast(error.message); return; }
                      const { data: pub } = supabase.storage.from('avatars').getPublicUrl(path);
                      setDraft({ ...draft, avatarUrl: pub.publicUrl + '?v=' + Date.now() });
                      p.showToast('Photo uploaded — hit Save!');
                    }} />
                  </label>
                  {draft.avatarUrl && <button className={btnGhost} onClick={() => setDraft({ ...draft, avatarUrl: '' })}>Remove</button>}
                </div>
                <label className="mb-1.5 block text-sm font-bold text-[var(--muted)]">Or pick an avatar</label>
                <div className="flex flex-wrap gap-1.5">
                  {AVATARS.map(a => (
                    <button key={a} onClick={() => setDraft({ ...draft, avatar: a })}
                      className={`flex h-11 w-11 items-center justify-center rounded-lg text-[22px] ${draft.avatar === a ? 'bg-[var(--green)]' : 'bg-[var(--surface3)] hover:brightness-125'}`}>{a}</button>
                  ))}
                </div>
              </div>
              <div className="sm:col-span-2">
                <label className="mb-1.5 block text-sm font-bold text-[var(--muted)]">Banner color</label>
                <div className="flex flex-wrap gap-1.5">
                  {BANNERS.map(c => (
                    <button key={c} aria-label={`Banner ${c}`} onClick={() => setDraft({ ...draft, banner: c })}
                      className={`h-9 w-9 rounded-lg ${draft.banner === c ? 'ring-2 ring-white ring-offset-2 ring-offset-[var(--surface2)]' : ''}`} style={{ background: c }} />
                  ))}
                </div>
              </div>
              {([['displayName', 'Display name'], ['country', 'Country'], ['favOpening', 'Favorite opening'], ['favPlayer', 'Favorite player']] as const).map(([key, label]) => (
                <div key={key}>
                  <label className="mb-1 block text-sm font-bold text-[var(--muted)]">{label}</label>
                  <input value={draft[key] || ''} onChange={e => setDraft({ ...draft, [key]: e.target.value })} className={inputCls} maxLength={60} />
                </div>
              ))}
              <div className="sm:col-span-2">
                <label className="mb-1 block text-sm font-bold text-[var(--muted)]">Bio</label>
                <textarea value={draft.bio || ''} onChange={e => setDraft({ ...draft, bio: e.target.value })} rows={2} className={inputCls} maxLength={200} />
              </div>
              <div className="sm:col-span-2">
                <Toggle label="Show online status to friends" value={draft.showOnline !== false} onChange={val => setDraft({ ...draft, showOnline: val })} />
              </div>
              <div className="flex gap-2 sm:col-span-2">
                <button className={`${btnGreen} flex-1`} onClick={saveEdit}>Save</button>
                <button className={btnGhost} onClick={() => setEditing(false)}>Cancel</button>
              </div>
            </div>
          )}
        </div>
      </div>

      <div className="mt-4 grid grid-cols-3 gap-2.5">
        {(['Bullet', 'Blitz', 'Rapid'] as const).map(cat => (
          <div key={cat} className="rounded-xl bg-[var(--surface)] p-3.5 text-center shadow">
            <div className="text-sm font-bold text-[var(--muted)]">{cat === 'Bullet' ? '🚀' : cat === 'Blitz' ? '⚡' : '🕐'} {cat}</div>
            <div className="font-display text-[clamp(24px,6vw,34px)] font-black">{v.ratings[cat]}{v.gamesCount[cat] < 15 ? '?' : ''}</div>
            <div className="text-xs font-semibold text-[var(--muted)]">{v.gamesCount[cat]} games{v.gamesCount[cat] < 15 ? ' · provisional' : ''}</div>
          </div>
        ))}
      </div>
      <div className="mt-2.5 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        {[
          [`${v.wins || 0}W · ${v.draws || 0}D · ${v.losses || 0}L`, 'Record'],
          [`${winRate}%`, 'Win rate'],
          [`${totalGames}`, 'Games played'],
          [`🧩 ${v.puzzlesSolved || 0} · 🔥 ${v.puzzleStreak || 0}`, 'Puzzles · best streak'],
        ].map(([big, small]) => (
          <div key={small} className="rounded-xl bg-[var(--surface)] p-3.5 text-center shadow">
            <div className="font-display text-lg font-black">{big}</div>
            <div className="text-xs font-semibold text-[var(--muted)]">{small}</div>
          </div>
        ))}
      </div>

      <div className={`${card} mt-4`}>
        <h3 className="font-display text-lg font-extrabold">Recent games</h3>
        {p.myGames.length === 0 && <p className="mt-2 text-sm text-[var(--muted)]">No games yet — your finished games will appear here for review.</p>}
        <div className="mt-2 flex flex-col gap-1.5">
          {p.myGames.slice(0, 15).map((g: Rec) => {
            const iAmWhite = g.value.whiteId === p.me.id;
            const won = g.value.result !== '½-½' && (g.value.result === '1-0') === iAmWhite;
            const drew = g.value.result === '½-½';
            return (
              <button key={g.id} onClick={() => p.runReview(g.value.moves, g.value.whiteName, g.value.blackName, g.value.result)}
                className="flex flex-wrap items-center gap-2 rounded-lg bg-[var(--surface2)] px-3 py-2.5 text-left transition hover:bg-[var(--surface3)]">
                <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg font-black text-white ${drew ? 'bg-[#6b675f]' : won ? 'bg-[var(--green)]' : 'bg-[var(--red)]'}`}>{drew ? '½' : won ? 'W' : 'L'}</span>
                <span className="min-w-0 flex-1 font-bold [overflow-wrap:anywhere]">{g.value.whiteName} vs {g.value.blackName}</span>
                <span className="text-sm font-semibold text-[var(--muted)]">{g.value.tc} · {g.value.result} · {new Date(g.value.ts).toLocaleDateString()}</span>
                <Eye className="h-4 w-4 text-[var(--green)]" />
              </button>
            );
          })}
        </div>
      </div>
      <div className="mt-4 flex flex-wrap gap-2">
        <button className={btnGhost} onClick={() => p.navTo('leaderboard')}><Trophy className="mr-1.5 inline h-4 w-4" />Leaderboard</button>
        <button className={btnGhost} onClick={() => p.navTo('settings')}><SettingsIcon className="mr-1.5 inline h-4 w-4" />Settings</button>
        <button className={btnGhost} onClick={() => { p.setMeId(null); p.showToast('Switched to guest — bots only.'); }}>Switch profile</button>
      </div>
    </div>
  );
}
function SettingsView({ settings, changeSettings, me }: { settings: Settings; changeSettings: (p: Partial<Settings>) => void; me: Rec | null }) {
  return (
    <div className="anim-fadeUp mx-auto grid max-w-3xl gap-4 sm:grid-cols-2">
      <div className={card}>
        <h2 className="font-display text-lg font-extrabold">Gameplay</h2>
        <Toggle label="Sounds" value={settings.sound} onChange={v => changeSettings({ sound: v })} />
        <Toggle label="Premoves" value={settings.premoves} onChange={v => changeSettings({ premoves: v })} />
        <Toggle label="Move confirmation" value={settings.confirmMove} onChange={v => changeSettings({ confirmMove: v })} />
        <Toggle label="Auto-queen promotion" value={settings.autoQueen} onChange={v => changeSettings({ autoQueen: v })} />
        <Toggle label="Board coordinates" value={settings.coordinates} onChange={v => changeSettings({ coordinates: v })} />
        <label className="mt-2 block text-sm font-bold text-[var(--muted)]">Animation speed</label>
        <div className="mt-1.5 grid grid-cols-4 gap-1.5">
          {['instant', 'fast', 'normal', 'slow'].map(s => (
            <button key={s} onClick={() => changeSettings({ animSpeed: s })}
              className={`rounded-lg py-2 text-sm font-extrabold capitalize ${settings.animSpeed === s ? 'bg-[var(--green)] text-white' : 'bg-[var(--surface2)] hover:bg-[var(--surface3)]'}`}>{s}</button>
          ))}
        </div>
        {!me && <p className="mt-3 text-sm text-[var(--muted)]">Settings save to your profile once you create one.</p>}
      </div>
      <div className={card}>
        <h2 className="font-display text-lg font-extrabold">Board theme</h2>
        <div className="mt-3 grid grid-cols-2 gap-2">
          {Object.entries(BOARD_THEMES).map(([key, th]) => (
            <button key={key} onClick={() => changeSettings({ boardTheme: key })}
              className={`overflow-hidden rounded-xl text-left ${settings.boardTheme === key ? 'ring-2 ring-[var(--green)]' : 'ring-1 ring-[var(--line)]'}`}>
              <div className="grid grid-cols-4">
                {[0,1,2,3,4,5,6,7].map(i => (
                  <div key={i} className="flex aspect-square items-center justify-center text-lg" style={{ background: (Math.floor(i / 4) + i) % 2 === 0 ? th.light : th.dark }}>
                    {i === 1 ? '♞' : i === 6 ? '♟' : ''}
                  </div>
                ))}
              </div>
              <div className="bg-[var(--surface2)] px-3 py-1.5 font-bold">{th.name}</div>
            </button>
          ))}
        </div>
        <h3 className="font-display mt-4 text-lg font-extrabold">Piece set</h3>
        <div className="mt-2 grid grid-cols-2 gap-2">
          <button onClick={() => changeSettings({ pieceSet: 'neo' })}
            className={`flex items-center justify-center gap-1 rounded-lg px-2 py-2 font-bold ${settings.pieceSet !== 'classic' ? 'bg-[var(--green)] text-white' : 'bg-[var(--surface2)] hover:bg-[var(--surface3)]'}`}>
            <span className="flex rounded-md bg-[#eaeed2] p-0.5">
              <span className="block h-9 w-9"><PieceIcon t="n" c="w" /></span>
              <span className="block h-9 w-9"><PieceIcon t="q" c="b" /></span>
            </span>Neo
          </button>
          <button onClick={() => changeSettings({ pieceSet: 'classic' })}
            className={`rounded-lg py-3 text-lg font-bold ${settings.pieceSet === 'classic' ? 'bg-[var(--green)] text-white' : 'bg-[var(--surface2)] hover:bg-[var(--surface3)]'}`}>♔ ♕ Classic</button>
        </div>
      </div>
    </div>
  );
}
