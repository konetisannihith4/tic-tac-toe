import { Player } from './types';

export const calculateWinner = (squares: Player[]) => {
  const lines = [
    [0, 1, 2],
    [3, 4, 5],
    [6, 7, 8],
    [0, 3, 6],
    [1, 4, 7],
    [2, 5, 8],
    [0, 4, 8],
    [2, 4, 6],
  ];
  for (let i = 0; i < lines.length; i++) {
    const [a, b, c] = lines[i];
    if (squares[a] && squares[a] === squares[b] && squares[a] === squares[c]) {
      return { winner: squares[a], line: lines[i] };
    }
  }
  if (!squares.includes(null)) {
    return { winner: 'Draw' as const, line: null };
  }
  return null;
};

const minimax = (
  squares: Player[],
  depth: number,
  isMaximizing: boolean,
  alpha: number,
  beta: number,
  aiPlayer: Player,
  humanPlayer: Player
): number => {
  const result = calculateWinner(squares);
  if (result) {
    if (result.winner === aiPlayer) return 100 - depth;
    if (result.winner === humanPlayer) return depth - 100;
    return 0;
  }

  if (isMaximizing) {
    let bestScore = -Infinity;
    for (let i = 0; i < 9; i++) {
      if (squares[i] === null) {
        squares[i] = aiPlayer;
        const score = minimax(squares, depth + 1, false, alpha, beta, aiPlayer, humanPlayer);
        squares[i] = null;
        bestScore = Math.max(score, bestScore);
        alpha = Math.max(alpha, bestScore);
        if (beta <= alpha) break;
      }
    }
    return bestScore;
  } else {
    let bestScore = Infinity;
    for (let i = 0; i < 9; i++) {
      if (squares[i] === null) {
        squares[i] = humanPlayer;
        const score = minimax(squares, depth + 1, true, alpha, beta, aiPlayer, humanPlayer);
        squares[i] = null;
        bestScore = Math.min(score, bestScore);
        beta = Math.min(beta, bestScore);
        if (beta <= alpha) break;
      }
    }
    return bestScore;
  }
};

export const getBestMove = (
  squares: Player[],
  aiPlayer: Player,
  difficulty: 'Easy' | 'Medium' | 'Hard'
): number => {
  const humanPlayer = aiPlayer === 'X' ? 'O' : 'X';
  const availableMoves = squares
    .map((sq, idx) => (sq === null ? idx : null))
    .filter((val): val is number => val !== null);

  if (availableMoves.length === 0) return -1;

  if (difficulty === 'Easy') {
    return availableMoves[Math.floor(Math.random() * availableMoves.length)];
  }

  if (difficulty === 'Medium' && Math.random() < 0.4) {
    return availableMoves[Math.floor(Math.random() * availableMoves.length)];
  }

  // Hard mode: Unbeatable Minimax with Alpha-Beta Pruning
  const boardCopy = [...squares];
  
  // Hardcoded first move for perfect play optimization and speed
  if (availableMoves.length === 9) {
    const centersAndCorners = [4, 0, 2, 6, 8];
    return centersAndCorners[Math.floor(Math.random() * centersAndCorners.length)];
  }

  let bestScore = -Infinity;
  let moves: number[] = [];

  for (let i = 0; i < 9; i++) {
    if (boardCopy[i] === null) {
      boardCopy[i] = aiPlayer;
      const score = minimax(boardCopy, 0, false, -Infinity, Infinity, aiPlayer, humanPlayer);
      boardCopy[i] = null;
      
      if (score > bestScore) {
        bestScore = score;
        moves = [i];
      } else if (score === bestScore) {
        moves.push(i);
      }
    }
  }
  
  return moves.length > 0 ? moves[Math.floor(Math.random() * moves.length)] : -1;
};
