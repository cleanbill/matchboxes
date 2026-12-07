import { BoardState, Matchbox, MoveRecord, Player, GameResult } from './types';
import { getCanonicalRepresentation, canonicalMoveToActualMove } from './symmetry';
import { getValidMoves } from './boardUtils';

export interface SelectMoveResult {
  matchboxId: string;
  canonicalMoveIndex: number;
  actualBoardMoveIndex: number;
  resigned: boolean;
}

/**
 * Picks a uniformly random legal move, returning both the actual board index and
 * the canonical index so the move can still be recorded and reinforced.
 */
function selectRandomLegalMove(
  board: BoardState,
  canonicalId: string,
  transformMap: number[]
): SelectMoveResult {
  const validMoves = getValidMoves(board);
  if (validMoves.length === 0) {
    return {
      matchboxId: canonicalId,
      canonicalMoveIndex: 0,
      actualBoardMoveIndex: 0,
      resigned: true,
    };
  }

  const actualMove = validMoves[Math.floor(Math.random() * validMoves.length)];
  return {
    matchboxId: canonicalId,
    canonicalMoveIndex: transformMap.indexOf(actualMove),
    actualBoardMoveIndex: actualMove,
    resigned: false,
  };
}

/**
 * Selects a move for MENACE given the current board state and matchbox repository.
 * 1. Converts current board to canonical state.
 * 2. Fetches corresponding matchbox.
 * 3. Draws a random bead proportional to bead counts for available moves.
 * 4. Translates canonical move back to the actual board layout.
 *
 * If a matchbox has no beads left (e.g. legacy data from before bead counts were
 * floored at 1), it explores uniformly instead of resigning. This lets the box
 * recover through reinforcement instead of becoming permanently dead.
 */
export function selectMenaceMove(
  board: BoardState,
  matchboxes: Record<string, Matchbox>
): SelectMoveResult {
  const { canonicalId, transformMap } = getCanonicalRepresentation(board);
  const matchbox = matchboxes[canonicalId];

  if (!matchbox) {
    // Fallback if matchbox not found (e.g. unexpected board state)
    return selectRandomLegalMove(board, canonicalId, transformMap);
  }

  // Calculate total beads currently available
  const availableMoves = Object.keys(matchbox.beads)
    .map(Number)
    .filter((moveIdx) => matchbox.beads[moveIdx] > 0);

  const currentTotalBeads = availableMoves.reduce((sum, idx) => sum + matchbox.beads[idx], 0);

  // No beads left: explore uniformly so the matchbox can be reinforced again.
  if (currentTotalBeads <= 0 || availableMoves.length === 0) {
    return selectRandomLegalMove(board, canonicalId, transformMap);
  }

  // Roulette-wheel selection based on bead counts
  let randomVal = Math.random() * currentTotalBeads;
  let chosenCanonicalMove = availableMoves[0];

  for (const moveIdx of availableMoves) {
    const count = matchbox.beads[moveIdx];
    if (randomVal < count) {
      chosenCanonicalMove = moveIdx;
      break;
    }
    randomVal -= count;
  }

  const actualMove = canonicalMoveToActualMove(chosenCanonicalMove, transformMap);

  return {
    matchboxId: canonicalId,
    canonicalMoveIndex: chosenCanonicalMove,
    actualBoardMoveIndex: actualMove,
    resigned: false,
  };
}

const REWARD_MAP = {
  WIN: { reward: 3, type: 'wins' as const },
  DRAW: { reward: 1, type: 'draws' as const },
  LOSS: { reward: -1, type: 'losses' as const },
};

function getOutcomeReward(result: GameResult, player: Player) {
  if (result === player) return REWARD_MAP.WIN;
  if (result === 'DRAW') return REWARD_MAP.DRAW;
  return REWARD_MAP.LOSS;
}

/**
 * Reinforce matchboxes after a game completes based on Donald Michie's original rules:
 * - MENACE Wins: +3 beads of chosen color to each matchbox used
 * - Draw: +1 bead of chosen color to each matchbox used
 * - MENACE Loses: -1 bead of chosen color from each matchbox used
 *
 * Bead counts are floored at 1 so a matchbox can always be drawn from again.
 * (An empty box would resign forever and could never be reinforced.)
 */
export function reinforceMatchboxes(
  gameHistory: MoveRecord[],
  gameResult: GameResult,
  menacePlayer: Player, // Kept for signature compatibility, but we now use record.player
  matchboxes: Record<string, Matchbox>
): Record<string, Matchbox> {
  const updatedMatchboxes = { ...matchboxes };

  for (const record of gameHistory) {
    const { reward, type: resultType } = getOutcomeReward(gameResult, record.player);
    const matchbox = updatedMatchboxes[record.matchboxId];
    if (!matchbox) continue;

    const currentCount = matchbox.beads[record.moveIndex] ?? 0;
    // Keep at least one bead so a matchbox can never become permanently dead.
    // An empty box would always resign and therefore could never be reinforced.
    const newCount = Math.max(1, currentCount + reward);

    const newBeads = {
      ...matchbox.beads,
      [record.moveIndex]: newCount,
    };

    let newTotalBeads = Object.values(newBeads).reduce((a, b) => a + b, 0);

    // Normalization / Decay: Prevent unbounded growth.
    // If the total beads in the matchbox exceeds 500, scale all bead counts down
    // by 20%, keeping every move at a minimum of 1 bead.
    if (newTotalBeads > 500) {
      for (const moveIdx in newBeads) {
        newBeads[moveIdx] = Math.max(1, Math.floor(newBeads[moveIdx] * 0.8));
      }
      newTotalBeads = Object.values(newBeads).reduce((a, b) => a + b, 0);
    }

    updatedMatchboxes[record.matchboxId] = {
      ...matchbox,
      beads: newBeads,
      totalBeads: newTotalBeads,
      stats: {
        ...matchbox.stats,
        timesAccessed: matchbox.stats.timesAccessed + 1,
        [resultType]: matchbox.stats[resultType] + 1,
      },
    };
  }

  return updatedMatchboxes;
}
