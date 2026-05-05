export type Player = 'X' | 'O' | null;

export type GameMode = 'PvP' | 'PvAI' | 'PvP-Online';

export type Difficulty = 'Easy' | 'Medium' | 'Hard';

export type GameStatus = 'setup' | 'waiting' | 'playing' | 'winner' | 'draw';

export interface ChatMessage {
  id: string;
  sender: string;
  text: string;
  timestamp: Date;
  type: 'message';
}

export interface VoiceCallState {
  isActive: boolean;
  isMuted: boolean;
}

export interface GameState {
  board: Player[];
  xIsNext: boolean;
  winner: Player | 'Draw';
  winningLine: number[] | null;
  history: Player[][];
  scores: {
    X: number;
    O: number;
    Draws: number;
  };
  gameMode: GameMode;
  difficulty: Difficulty;
  isThinking: boolean;
  timeLeft: number;
  userSymbol: Player;
  gameStatus: GameStatus;
  commentary: string;
  playerNames: {
    X: string;
    O: string;
  };
  tipsRemaining: number;
  stats: {
    gamesPlayed: number;
    currentStreak: number;
    bestStreak: number;
  };
  soundEnabled: boolean;
}
