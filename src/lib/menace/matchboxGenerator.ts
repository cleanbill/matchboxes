import { BoardState, Matchbox } from './types';
import { getCanonicalRepresentation } from './symmetry';
import { createEmptyBoard, evaluateGame, getTurnNumber, getValidMoves } from './boardUtils';

/**
 * Flat initial bead count per legal move.
 *
 * This deliberately differs from Michie's original 4/3/2/1 schedule: giving every
 * position the same amount of early exploration makes the simulation less sensitive
 * to the exact opening schedule and keeps late-game boxes trainable.
 */
export const INITIAL_BEADS_PER_MOVE = 4;

export function getInitialBeadCount(): number {
  return INITIAL_BEADS_PER_MOVE;
}

function registerMatchbox(board: BoardState, map: Record<string, Matchbox>): void {
  const { canonicalId, canonicalBoard } = getCanonicalRepresentation(board);
  if (map[canonicalId]) return;

  const initialBeads = getInitialBeadCount();
  const beads: Record<number, number> = {};
  let totalBeads = 0;

  canonicalBoard.forEach((cell, idx) => {
    if (cell !== null) return;
    beads[idx] = initialBeads;
    totalBeads += initialBeads;
  });

  map[canonicalId] = {
    id: canonicalId,
    canonicalBoard,
    turn: getTurnNumber(canonicalBoard),
    beads,
    totalBeads,
    stats: { timesAccessed: 0, wins: 0, draws: 0, losses: 0 },
  };
}

/**
 * Generates all reachable, non-terminal canonical matchbox states for both players.
 *
 * Both turn parities are generated so the same repository can drive Human-vs-MENACE,
 * MENACE-vs-Random, MENACE-vs-Perfect and self-play. For a single side only half of
 * the boxes would ever be visited.
 */
export function generateMatchboxes(): Record<string, Matchbox> {
  const matchboxMap: Record<string, Matchbox> = {};

  function dfs(currentBoard: BoardState) {
    const { result } = evaluateGame(currentBoard);
    if (result !== null) return;

    // Generate matchboxes for ALL non-terminal states to support Self-Play
    registerMatchbox(currentBoard, matchboxMap);

    const validMoves = getValidMoves(currentBoard);
    const countX = currentBoard.filter((cell) => cell === 'X').length;
    const countO = currentBoard.filter((cell) => cell === 'O').length;
    const nextPlayerToMove = countX === countO ? 'X' : 'O';

    for (const move of validMoves) {
      const nextBoard = [...currentBoard];
      nextBoard[move] = nextPlayerToMove;
      dfs(nextBoard);
    }
  }

  const startBoard = createEmptyBoard();
  dfs(startBoard);

  return matchboxMap;
}
