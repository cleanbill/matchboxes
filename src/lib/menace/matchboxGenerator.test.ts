import { describe, it, expect } from 'vitest';
import { INITIAL_BEADS_PER_MOVE, generateMatchboxes, getInitialBeadCount } from './matchboxGenerator';
import { evaluateGame } from './boardUtils';
import { stringToBoard } from './symmetry';

// ─── getInitialBeadCount ─────────────────────────────────────────────────────

describe('getInitialBeadCount', () => {
  it('returns a flat initial bead count of 4 for equal early exploration', () => {
    expect(INITIAL_BEADS_PER_MOVE).toBe(4);
    expect(getInitialBeadCount()).toBe(4);
  });
});

// ─── generateMatchboxes ───────────────────────────────────────────────────────

describe('generateMatchboxes', () => {
  // Generate once and share across tests
  const matchboxes = generateMatchboxes();
  const entries = Object.entries(matchboxes);

  it('generates a non-empty set of matchboxes', () => {
    expect(entries.length).toBeGreaterThan(0);
  });

  it('every matchbox has at least one bead', () => {
    for (const [, box] of entries) {
      const total = Object.values(box.beads).reduce((a, b) => a + b, 0);
      expect(total).toBeGreaterThan(0);
    }
  });

  it('every matchbox bead key corresponds to an empty cell on the canonical board', () => {
    for (const [, box] of entries) {
      for (const idx of Object.keys(box.beads).map(Number)) {
        expect(box.canonicalBoard[idx]).toBeNull();
      }
    }
  });

  it('no matchbox exists for a terminal (won or drawn) board state', () => {
    for (const [id] of entries) {
      const b = stringToBoard(id);
      const { result } = evaluateGame(b);
      expect(result).toBeNull();
    }
  });

  it('matchbox totalBeads matches the sum of individual bead counts', () => {
    for (const [, box] of entries) {
      const computed = Object.values(box.beads).reduce((a, b) => a + b, 0);
      expect(box.totalBeads).toBe(computed);
    }
  });

  it('generates the 627 canonical non-terminal positions (both turn parities)', () => {
    expect(entries.length).toBe(627);

    // MENACE plays as O in human-vs-MENACE, so only the even-ply boxes are used.
    const menaceTurnBoxes = entries.filter(([, box]) => box.turn % 2 === 0);
    expect(menaceTurnBoxes.length).toBe(289);
  });

  it('each matchbox id matches its canonicalBoard string', () => {
    for (const [id, box] of entries) {
      const reconstructed = box.canonicalBoard.map((c) => c ?? '.').join('');
      expect(id).toBe(reconstructed);
    }
  });

  it('stats are initialised to zero for all matchboxes', () => {
    for (const [, box] of entries) {
      expect(box.stats.timesAccessed).toBe(0);
      expect(box.stats.wins).toBe(0);
      expect(box.stats.draws).toBe(0);
      expect(box.stats.losses).toBe(0);
    }
  });
});
