/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useCallback } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import Peer, { DataConnection } from 'peerjs';
import { 
  RotateCcw,
  Send,
  Copy,
  Share2,
  Link,
  MessageSquare,
  Smile,
  Globe, 
  User, 
  Cpu, 
  Undo2, 
  ChevronRight, 
  ArrowLeft,
  History,
  Settings2,
  X as CloseIcon,
  Circle as CircleIcon,
  Terminal,
  Zap,
  Activity,
  Play,
  LogOut,
  Lightbulb,
  Volume2,
  VolumeX,
  Phone,
  PhoneOff,
  Mic,
  MicOff
} from 'lucide-react';
import { Player, GameMode, Difficulty, GameState, ChatMessage, VoiceCallState } from './types';
import { calculateWinner, getBestMove } from './gameLogic';
import { GoogleGenAI } from "@google/genai";
import { Auth, LocalUser } from './components/Auth';
import { Chat } from './components/Chat';
import { VoiceCall } from './components/VoiceCall';

const aiClient = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY || "dummy_key" });
const INITIAL_SCORES = { X: 0, O: 0, Draws: 0 };

const getBaseUrl = () => {
  return window.location.origin;
};

const SOUND_URLS = {
  move: 'https://assets.mixkit.co/active_storage/sfx/2571/2571-preview.mp3',
  win: 'https://assets.mixkit.co/active_storage/sfx/1435/1435-preview.mp3',
  lose: 'https://assets.mixkit.co/active_storage/sfx/251/251-preview.mp3',
  draw: 'https://assets.mixkit.co/active_storage/sfx/232/232-preview.mp3'
};

const FALLBACK_COMMENTARY = [
  "Nice move! The game is getting interesting.",
  "Strategic placement! What's your next plan?",
  "Keep it up, you're doing great!",
  "A bold choice! Let's see how it plays out.",
  "Focus and precision are key in this match.",
  "The tension is rising with every single turn.",
  "Will this be the winning strategy?",
  "Great vision on that position!",
  "A solid move! The board is evolving fast.",
  "Interesting choice. It's anyone's game now!"
];

export default function App() {
  const [state, setState] = useState<GameState>({
    board: Array(9).fill(null),
    xIsNext: true,
    winner: null,
    winningLine: null,
    history: [],
    scores: INITIAL_SCORES,
    gameMode: 'PvAI',
    difficulty: 'Hard',
    isThinking: false,
    timeLeft: 15,
    userSymbol: 'X',
    gameStatus: 'setup',
    commentary: 'Warming up the game...',
    playerNames: { X: 'Player 1', O: 'Player 2' },
    suggestedMove: null,
    tipsRemaining: 1,
    stats: {
      gamesPlayed: 0,
      currentStreak: 0,
      bestStreak: 0,
    },
    soundEnabled: true,
  });

  const playSound = useCallback((type: keyof typeof SOUND_URLS) => {
    if (!state.soundEnabled) return;
    const audio = new Audio(SOUND_URLS[type]);
    audio.play().catch(() => {}); // Catch browser auto-play prevention
  }, [state.soundEnabled]);

  const [setupStep, setSetupStep] = useState<'mode' | 'names'>('mode');
  const [tempNames, setTempNames] = useState({ X: 'Player 1', O: 'Player 2' });
  const [user, setUser] = useState<LocalUser | null>(null);
  const [showForfeit, setShowForfeit] = useState(false);
  const aiThinkingRef = React.useRef(false);
  const [peer, setPeer] = useState<Peer | null>(null);
  const [connection, setConnection] = useState<DataConnection | null>(null);
  const [onlineRoomId, setOnlineRoomId] = useState<string | null>(null);
  const [isHost, setIsHost] = useState(false);
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
  const [chatInput, setChatInput] = useState('');
  const [isChatOpen, setIsChatOpen] = useState(false);
  const [unreadChatCount, setUnreadChatCount] = useState(0);
  const [toastMessage, setToastMessage] = useState<{sender: string, text: string} | null>(null);
  const [connectionStatus, setConnectionStatus] = useState<'disconnected'|'connecting'|'connected'>('disconnected');
  const [isLocalhostOrigin, setIsLocalhostOrigin] = useState(false);
  const connectionRef = React.useRef<DataConnection | null>(null);
  
  useEffect(() => {
    setIsLocalhostOrigin(window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1');
  }, []);
  
  // Voice call state
  const [callState, setCallState] = useState<VoiceCallState>({
    isActive: false,
    isMuted: false
  });
  const localStreamRef = React.useRef<MediaStream | null>(null);
  const remoteAudioRef = React.useRef<HTMLAudioElement | null>(null);
  const peerCallRef = React.useRef<any>(null);
  const [endReason, setEndReason] = useState<string | null>(null);
  const [replayTimeLeft, setReplayTimeLeft] = useState(0);
  const replayTimerRef = React.useRef<number | null>(null);

  const isLocalPlayerTurn = state.userSymbol !== null && state.userSymbol === (state.xIsNext ? 'X' : 'O');

  const generateCommentary = useCallback(async (board: Player[], lastMove: Player, isWinner: boolean) => {
    try {
      const boardStr = board.map((s, i) => `${i}:${s || '-'}`).join(', ');
      const aiName = state.playerNames.O;
      const prompt = `You are a professional and friendly game referee for a Tic-Tac-Toe match. 
      The current board state is: [${boardStr}]. 
      Player ${lastMove} just moved. 
      ${isWinner ? `Player ${lastMove} just won the game.` : `The match continues.`}
      Provide one short observation or a bit of friendly competitive banter.
      If the AI (${aiName}) is falling behind, be modest and ready for the next round. 
      If the AI is winning, be polite but confident.
      Keep it under 15 words. Avoid technical jargon.`;

      const response = await aiClient.models.generateContent({
        model: "gemini-3-flash-preview",
        contents: prompt,
      });

      if (response.text) {
        setState(prev => ({ ...prev, commentary: response.text! }));
      }
    } catch (error: any) {
      console.error("Commentary failed:", error);
      
      // Fallback logic for quota exhaustion or network issues
      let fallbackText = "Match in progress...";
      
      if (isWinner) {
        fallbackText = `Game Over! Excellent performance by ${state.playerNames[lastMove as Player]}!`;
      } else {
        // Pick a random fallback from our list
        fallbackText = FALLBACK_COMMENTARY[Math.floor(Math.random() * FALLBACK_COMMENTARY.length)];
      }

      setState(prev => ({ ...prev, commentary: fallbackText }));
      
      if (error && error.status === 429) {
        console.warn("Gemini API Quota exhausted. Using static commentary instead.");
      }
    }
  }, [state.playerNames]);

  const resetGame = useCallback((keepScores = true, isNetwork = false, xIsNextOverride?: boolean) => {
    const nextXIsNext = xIsNextOverride ?? (Math.random() < 0.5);
    if (!isNetwork && state.gameMode === 'PvP-Online' && connectionRef.current) {
      connectionRef.current.send({ type: 'RESTART', xIsNext: nextXIsNext });
    }
    if (replayTimerRef.current) {
      window.clearInterval(replayTimerRef.current);
      replayTimerRef.current = null;
    }
    setEndReason(null);
    setReplayTimeLeft(0);
    setState(prev => ({
      ...prev,
      board: Array(9).fill(null),
      xIsNext: nextXIsNext,
      winner: null,
      winningLine: null,
      history: [],
      isThinking: false,
      timeLeft: 15,
      scores: keepScores ? prev.scores : INITIAL_SCORES,
      gameStatus: 'playing',
      commentary: 'Game started! Good luck!',
      tipsRemaining: 1,
    }));
    setSetupStep('mode');
  }, [state.gameMode]);

  const terminateSession = () => {
    if (replayTimerRef.current) {
      window.clearInterval(replayTimerRef.current);
      replayTimerRef.current = null;
    }
    setReplayTimeLeft(0);
    setEndReason(null);
    setState(prev => ({
      ...prev,
      gameStatus: 'setup',
      board: Array(9).fill(null),
      history: [],
      winner: null,
      winningLine: null,
      timeLeft: 15,
      scores: INITIAL_SCORES,
    }));
    setSetupStep('mode');
  };

  useEffect(() => {
    if (state.gameStatus !== 'winner' && state.gameStatus !== 'draw') return;
    if (replayTimerRef.current) {
      window.clearInterval(replayTimerRef.current);
    }
    setReplayTimeLeft(15);
    replayTimerRef.current = window.setInterval(() => {
      setReplayTimeLeft(prev => {
        if (prev <= 1) {
          if (replayTimerRef.current) {
            window.clearInterval(replayTimerRef.current);
            replayTimerRef.current = null;
          }
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => {
      if (replayTimerRef.current) {
        window.clearInterval(replayTimerRef.current);
        replayTimerRef.current = null;
      }
    };
  }, [state.gameStatus]);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const room = params.get('room');
    if (room) {
      setSetupStep('names');
      setState(prev => ({ ...prev, gameMode: 'PvP-Online' }));
      setOnlineRoomId(room);
      setIsHost(false);
    }
  }, []);

  const handleUserChange = useCallback((u: LocalUser | null) => {
    setUser(u);
    if (u) {
      setTempNames(prev => ({ ...prev, X: u.displayName || 'Operator' }));
    }
  }, []);

  const handleMove = useCallback((idx: number, isDirectUserAction = false, isNetwork = false) => {
    setState(prev => {
      const currentTurnSymbol = prev.xIsNext ? 'X' : 'O';
      const isHumanTurn = prev.gameMode !== 'PvAI' || currentTurnSymbol === prev.userSymbol;
      
      if (isDirectUserAction && prev.gameMode === 'PvP-Online' && prev.userSymbol !== currentTurnSymbol) return prev;
      
      if (isDirectUserAction && !isHumanTurn && prev.gameMode !== 'PvP-Online') return prev;
      
      if (prev.board[idx] || prev.winner) return prev;

      if (!isNetwork && prev.gameMode === 'PvP-Online' && connectionRef.current) {
        connectionRef.current.send({ type: 'MOVE', index: idx });
      }

      const newBoard = [...prev.board];
      newBoard[idx] = currentTurnSymbol;

      const result = calculateWinner(newBoard);
      
      if (result) {
        if (result.winner === 'Draw') playSound('draw');
        else if (result.winner === prev.userSymbol) playSound('win');
        else playSound('lose');
      } else {
        playSound('move');
      }

      let nextStats = prev.stats;
      if (result) {
        const isUserWin = result.winner === prev.userSymbol;
        const isDraw = result.winner === 'Draw';
        
        const newPlayed = prev.stats.gamesPlayed + 1;
        const newStreak = isUserWin ? prev.stats.currentStreak + 1 : 0;
        const newBest = Math.max(prev.stats.bestStreak, newStreak);
        
        nextStats = {
          gamesPlayed: newPlayed,
          currentStreak: newStreak,
          bestStreak: newBest
        };
      }
      
      const nextScores = result ? {
        ...prev.scores,
        [result.winner === 'Draw' ? 'Draws' : result.winner]: prev.scores[result.winner === 'Draw' ? 'Draws' : result.winner as keyof typeof INITIAL_SCORES] + 1
      } : prev.scores;

      if (result || newBoard.filter(s => s).length % 3 === 0) {
        setTimeout(() => generateCommentary(newBoard, currentTurnSymbol, !!result), 0);
      }

      return {
        ...prev,
        board: newBoard,
        xIsNext: !prev.xIsNext,
        winner: result?.winner || null,
        winningLine: result?.line || null,
        history: [...prev.history, newBoard],
        scores: nextScores,
        stats: nextStats,
        timeLeft: 15,
        isThinking: false, // Ensure we clear thinking state on every move
        suggestedMove: null, // Clear tip on every move
        gameStatus: result ? (result.winner === 'Draw' ? 'draw' : 'winner') : 'playing'
      };
    });
  }, [generateCommentary]);

  const setupConnectionHandlers = (conn: DataConnection, hostSide: boolean) => {
    setConnection(conn);
    connectionRef.current = conn;

    conn.on('open', () => {
      setConnectionStatus('connected');
      const mySymbol = hostSide ? 'X' : 'O';
      setState(prev => ({
        ...prev,
        userSymbol: mySymbol,
        playerNames: {
          X: hostSide ? (user?.displayName || 'You') : 'Opponent',
          O: hostSide ? 'Opponent' : (user?.displayName || 'You')
        },
        gameStatus: hostSide ? prev.gameStatus : 'waiting'
      }));

      if (hostSide) {
        const startX = Math.random() < 0.5;
        setState(prev => ({ ...prev, xIsNext: startX, gameStatus: 'playing', commentary: 'Game started! Good luck!' }));
        conn.send({ type: 'SET_START', xIsNext: startX });
      }
    });

    conn.on('data', (data: any) => {
      if (data.type === 'MOVE') {
        handleMove(data.index, false, true);
      } else if (data.type === 'CHAT') {
        const newMessage: ChatMessage = {
          id: Date.now().toString(),
          sender: 'Opponent',
          text: data.text,
          timestamp: new Date(),
          type: 'message'
        };
        setChatMessages(prev => [...prev, newMessage]);
        if (!isChatOpen) {
          setUnreadChatCount(prev => prev + 1);
        }
        setToastMessage({ sender: 'Opponent', text: data.text });
        setTimeout(() => setToastMessage(null), 3000);
      } else if (data.type === 'RESTART') {
        resetGame(true, true, data.xIsNext);
      } else if (data.type === 'SET_START') {
        setState(prev => ({
          ...prev,
          xIsNext: data.xIsNext,
          gameStatus: 'playing',
          commentary: 'Game started! Good luck!'
        }));
      }
    });

    conn.on('close', () => {
      setConnectionStatus('disconnected');
      setConnection(null);
      connectionRef.current = null;
      // If game is in progress, declare win for remaining player
      setState(prev => {
        if (prev.gameStatus === 'playing') {
          playSound('win');
          setEndReason('Opponent disconnected mid-game. You win because they left the match.');
          return {
            ...prev,
            winner: prev.userSymbol,
            winningLine: null,
            gameStatus: 'winner',
            commentary: 'Opponent disconnected. You win!'
          };
        }
        return prev;
      });
    });
  };

  const sendChatMessage = (text: string) => {
    if (!text.trim() || !connection) return;
    
    const newMessage: ChatMessage = {
      id: Date.now().toString(),
      sender: user?.displayName || 'You',
      text: text,
      timestamp: new Date(),
      type: 'message'
    };
    
    connection.send({ type: 'CHAT', text });
    setChatMessages(prev => [...prev, newMessage]);
    setChatInput('');
  };

  const handleSendQuickChat = (text: string) => {
    const newMessage: ChatMessage = {
      id: Date.now().toString(),
      sender: user?.displayName || 'You',
      text: text,
      timestamp: new Date(),
      type: 'message'
    };
    
    if (connection) {
      connection.send({ type: 'CHAT', text });
    }
    setChatMessages(prev => [...prev, newMessage]);
    setToastMessage({ sender: user?.displayName || 'You', text });
    setTimeout(() => setToastMessage(null), 3000);
  };

  const copyInviteLink = async () => {
    if (!onlineRoomId) {
      setToastMessage({ sender: 'System', text: 'No room link available yet.' });
      return;
    }

    const url = new URL(getBaseUrl());
    url.searchParams.set('room', onlineRoomId);
    const inviteUrl = url.toString();

    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(inviteUrl);
      } else {
        const textarea = document.createElement('textarea');
        textarea.value = inviteUrl;
        textarea.style.position = 'fixed';
        textarea.style.top = '0';
        textarea.style.left = '0';
        textarea.style.opacity = '0';
        document.body.appendChild(textarea);
        textarea.focus();
        textarea.select();
        document.execCommand('copy');
        document.body.removeChild(textarea);
      }
      setToastMessage({ sender: 'System', text: 'Invite link copied to clipboard.' });
    } catch (err) {
      console.error('Copy failed:', err);
      setToastMessage({ sender: 'System', text: 'Unable to copy link. Please select it manually.' });
    }
  };

  const shareLink = async () => {
    if (!onlineRoomId) {
      setToastMessage({ sender: 'System', text: 'No room link available yet.' });
      return;
    }

    const url = new URL(getBaseUrl());
    url.searchParams.set('room', onlineRoomId);
    const shareUrl = url.toString();
    
    if (navigator.share) {
      try {
        await navigator.share({
          title: 'Tic-Tac-Toe Pro Match',
          text: 'I challenge you to a Tic-Tac-Toe match! Click to play:',
          url: shareUrl,
        });
      } catch (err) {
        console.error('Error sharing:', err);
      }
    } else {
      window.open(`https://api.whatsapp.com/send?text=${encodeURIComponent(`I challenge you to a Tic-Tac-Toe match! Click to play: ${shareUrl}`)}`, '_blank');
    }
  };

  const undoMove = () => {
    if (state.history.length === 0 || state.winner || state.isThinking) return;
    
    const stepsToUndo = state.gameMode === 'PvAI' ? 2 : 1;
    const newHistory = state.history.slice(0, -stepsToUndo);
    const lastBoard = newHistory.length > 0 ? newHistory[newHistory.length - 1] : Array(9).fill(null);
    
    setState(prev => ({
      ...prev,
      board: lastBoard,
      xIsNext: state.gameMode === 'PvAI' ? true : !prev.xIsNext,
      history: newHistory,
      winner: null,
      winningLine: null,
      isThinking: false, // Clear thinking on undo as well
      gameStatus: 'playing'
    }));
  };

  // Voice call handlers
  const requestMicrophonePermission = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true
        }
      });
      localStreamRef.current = stream;
      return stream;
    } catch (error) {
      console.error('Microphone permission denied:', error);
      alert('Microphone permission denied. Please allow access to use voice call.');
      return null;
    }
  };

  const endVoiceCall = useCallback(() => {
    if (peerCallRef.current) {
      peerCallRef.current.close();
    }
    if (localStreamRef.current) {
      localStreamRef.current.getTracks().forEach(track => track.stop());
      localStreamRef.current = null;
    }
    if (remoteAudioRef.current) {
      remoteAudioRef.current.srcObject = null;
    }
    setCallState({
      isActive: false,
      isMuted: false
    });
  }, []);

  const initiateVoiceCall = useCallback(async () => {
    if (!peer || !connection || callState.isActive) return;
    
    const stream = await requestMicrophonePermission();
    if (!stream) return;

    const call = peer.call(connection.peer, stream);
    peerCallRef.current = call;

    call.on('stream', (remoteStream: MediaStream) => {
      if (remoteAudioRef.current) {
        remoteAudioRef.current.srcObject = remoteStream;
        remoteAudioRef.current.play().catch(() => {});
      }
    });

    call.on('close', () => {
      endVoiceCall();
    });

    call.on('error', (err) => {
      console.error('Call error:', err);
    });

    setCallState({
      isActive: true,
      isMuted: false
    });
  }, [peer, connection, callState.isActive, endVoiceCall]);

  const setupPeerConnection = (isHostParam: boolean, providedRoomId?: string) => {
    if (peer) {
      peer.destroy();
    }

    const newPeer = new Peer();
    setPeer(newPeer);
    setIsHost(isHostParam);
    setConnectionStatus('connecting');

    newPeer.on('open', (id: string) => {
      if (isHostParam && id) {
        setOnlineRoomId(id);
      }
    });

    if (isHostParam) {
      newPeer.on('connection', (conn) => {
        setupConnectionHandlers(conn, true);
      });
    } else if (providedRoomId) {
      const conn = newPeer.connect(providedRoomId);
      setupConnectionHandlers(conn, false);
    }

    newPeer.on('call', (call) => {
      peerCallRef.current = call;

      requestMicrophonePermission().then(stream => {
        if (stream) {
          call.answer(stream);
          call.on('stream', (remoteStream: MediaStream) => {
            if (remoteAudioRef.current) {
              remoteAudioRef.current.srcObject = remoteStream;
              remoteAudioRef.current.play().catch(() => {});
            }
          });
          call.on('close', () => {
            endVoiceCall();
          });
          setCallState({
            isActive: true,
            isMuted: false
          });
        }
      });
    });

    newPeer.on('error', (err) => {
      console.error('PeerJS error:', err);
      setConnectionStatus('disconnected');
    });
  };

  const toggleMicrophone = useCallback(() => {
    if (localStreamRef.current) {
      localStreamRef.current.getAudioTracks().forEach(track => {
        track.enabled = !track.enabled;
      });
      setCallState(prev => ({
        ...prev,
        isMuted: !prev.isMuted
      }));
    }
  }, []);

  useEffect(() => {
    if (state.gameStatus !== 'playing') return;

    const timer = setInterval(() => {
      setState(prev => {
        if (prev.gameStatus !== 'playing') return prev;
        if (prev.timeLeft <= 0) return prev;
        return { ...prev, timeLeft: prev.timeLeft - 1 };
      });
    }, 1000);

    return () => clearInterval(timer);
  }, [state.gameStatus]);

  useEffect(() => {
    if (state.gameStatus === 'playing' && state.timeLeft === 0) {
      const currentTurnSymbol = state.xIsNext ? 'X' : 'O';
      const isHumanTurn = state.gameMode === 'PvP' || currentTurnSymbol === state.userSymbol;
      
      // Only trigger random move on timeout if it's a human's turn or PvP
      // This prevents the timer from forcing a random move while AI is thinking
      if (isHumanTurn) {
        const emptyCells = state.board.map((c, i) => c === null ? i : null).filter(c => c !== null) as number[];
        if (emptyCells.length > 0) {
          setShowForfeit(true);
          setTimeout(() => setShowForfeit(false), 2000);
          
          const randomIdx = emptyCells[Math.floor(Math.random() * emptyCells.length)];
          handleMove(randomIdx);
          
          setState(prev => ({
            ...prev,
            commentary: `${prev.playerNames[currentTurnSymbol]} exceeded time limit. Auto-selecting position.`
          }));
        }
      }
    }
  }, [state.timeLeft, state.gameStatus, state.board, state.gameMode, state.userSymbol, state.xIsNext, handleMove]);

  useEffect(() => {
    const currentTurnSymbol = state.xIsNext ? 'X' : 'O';
    const isHumanTurn = state.gameMode === 'PvP' || currentTurnSymbol === state.userSymbol;

    if (state.gameMode === 'PvAI' && !isHumanTurn && state.gameStatus === 'playing') {
      if (aiThinkingRef.current) return;
      
      aiThinkingRef.current = true;
      setState(prev => ({ ...prev, isThinking: true }));
      
      const thinkingTime = state.difficulty === 'Hard' ? 600 : 1000;
      
      const timer = setTimeout(() => {
        setState(prev => {
          const turn = prev.xIsNext ? 'X' : 'O';
          const human = prev.gameMode === 'PvP' || turn === prev.userSymbol;
          
          if (prev.gameStatus !== 'playing' || human) {
            aiThinkingRef.current = false;
            return { ...prev, isThinking: false };
          }

          const aiMove = getBestMove(prev.board, turn, prev.difficulty);
          if (aiMove !== -1) {
            const newBoard = [...prev.board];
            newBoard[aiMove] = turn;
            const result = calculateWinner(newBoard);

            if (result) {
              if (result.winner === 'Draw') playSound('draw');
              else if (result.winner === prev.userSymbol) playSound('win');
              else playSound('lose');
            } else {
              playSound('move');
            }

            let nextStats = prev.stats;
            if (result) {
              const isUserWin = result.winner === prev.userSymbol;
              const newPlayed = prev.stats.gamesPlayed + 1;
              const newStreak = isUserWin ? prev.stats.currentStreak + 1 : 0;
              const newBest = Math.max(prev.stats.bestStreak, newStreak);
              
              nextStats = {
                gamesPlayed: newPlayed,
                currentStreak: newStreak,
                bestStreak: newBest
              };
            }

            const nextScores = result ? {
              ...prev.scores,
              [result.winner === 'Draw' ? 'Draws' : result.winner]: prev.scores[result.winner === 'Draw' ? 'Draws' : result.winner as keyof typeof INITIAL_SCORES] + 1
            } : prev.scores;

            if (result || newBoard.filter(s => s).length % 3 === 0) {
              setTimeout(() => generateCommentary(newBoard, turn, !!result), 0);
            }

            aiThinkingRef.current = false;
            return {
              ...prev,
              board: newBoard,
              xIsNext: !prev.xIsNext,
              winner: result?.winner || null,
              winningLine: result?.line || null,
              history: [...prev.history, newBoard],
              scores: nextScores,
              stats: nextStats,
              timeLeft: 15,
              isThinking: false,
              suggestedMove: null, // Clear tip after AI moves
              gameStatus: result ? (result.winner === 'Draw' ? 'draw' : 'winner') : 'playing'
            };
          }
          aiThinkingRef.current = false;
          return { ...prev, isThinking: false };
        });
      }, thinkingTime);

      return () => {
        clearTimeout(timer);
      };
    } else {
      aiThinkingRef.current = false;
    }
  }, [state.xIsNext, state.gameMode, state.gameStatus, state.difficulty, state.userSymbol, generateCommentary]);

  const getTip = () => {
    const currentTurnSymbol = state.xIsNext ? 'X' : 'O';
    const isHumanTurn = state.gameMode === 'PvP' || currentTurnSymbol === state.userSymbol;
    
    if (isHumanTurn && state.gameStatus === 'playing' && state.tipsRemaining > 0) {
      const bestMove = getBestMove(state.board, currentTurnSymbol, 'Hard');
      if (bestMove !== -1) {
        setState(prev => ({ 
          ...prev, 
          suggestedMove: bestMove,
          tipsRemaining: prev.tipsRemaining - 1 
        }));
        // Clear tip after 2.5 seconds
        setTimeout(() => {
          setState(prev => ({ ...prev, suggestedMove: null }));
        }, 2500);
      }
    }
  };

  // Auto-initiate voice call when game starts
  useEffect(() => {
    if (state.gameStatus === 'playing' && state.gameMode === 'PvP-Online' && !callState.isActive && peer && connection) {
      const timer = setTimeout(() => {
        initiateVoiceCall();
      }, 500);
      return () => clearTimeout(timer);
    }
  }, [state.gameStatus, state.gameMode, peer, connection, callState.isActive, initiateVoiceCall]);

  useEffect(() => {
    if ((state.gameStatus === 'winner' || state.gameStatus === 'draw') && replayTimeLeft === 0) {
      terminateSession();
    }
  }, [replayTimeLeft, state.gameStatus]);

  return (
    <div className="h-[100dvh] grid-pattern flex flex-col items-center justify-center p-4 relative overflow-hidden">
      
      {user && (
        <div className="fixed top-6 right-6 z-[60]">
          <Auth 
            currentUser={user}
            onUserChange={handleUserChange} 
            stats={state.stats} 
            userWins={state.scores[state.userSymbol as 'X' | 'O']} 
          />
        </div>
      )}

      <AnimatePresence mode="wait">
        {!user ? (
          <motion.div 
            key="login-screen"
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.95 }}
            className="z-50 flex flex-col items-center gap-8 w-full max-w-md px-6"
          >
            <div className="relative w-full">
              <div className="absolute inset-0 bg-cyan-500/10 blur-[120px] rounded-full" />
              <div className="relative p-10 bg-[#121214] border border-white/5 rounded-[3rem] shadow-2xl flex flex-col items-center">
                <div className="w-20 h-20 bg-cyan-500/10 rounded-3xl flex items-center justify-center mb-8 border border-cyan-500/20 rotate-3 group-hover:rotate-6 transition-transform">
                  <Terminal className="w-10 h-10 text-cyan-400" />
                </div>
                
                <h1 className="text-4xl font-black text-white uppercase tracking-[0.1em] mb-2 text-center">
                  Tic-Tac-Toe <span className="text-cyan-400">Pro</span>
                </h1>
                <p className="text-slate-500 font-mono text-xs uppercase tracking-widest mb-10 text-center opacity-60">
                  Select a way to play
                </p>

                <div className="grid grid-cols-1 gap-4 w-full">
                  <div className="flex justify-center w-full">
                    <Auth onUserChange={handleUserChange} />
                  </div>
                </div>

                <div className="mt-10 flex flex-col items-center gap-3">
                  <p className="text-[10px] text-slate-600 font-mono text-center leading-relaxed">
                    By initializing, you accept our <br />
                    <span className="text-cyan-500/60 hover:text-cyan-500 cursor-pointer transition-colors">Neural Service Terms</span>
                  </p>
                </div>
              </div>
            </div>
          </motion.div>
        ) : (
          <motion.div 
            key="authenticated-content"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="w-full flex flex-col items-center"
          >
            <AnimatePresence>

              {state.gameStatus === 'waiting' && (
                <motion.div 
                  key="waiting"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  className="fixed inset-0 z-50 bg-[#0A0A0B]/95 backdrop-blur-xl flex flex-col items-center justify-center p-6 text-center"
                >
                  <div className="max-w-md w-full space-y-8 bg-[#121214] p-10 rounded-[3rem] border border-white/10 shadow-2xl relative overflow-hidden">
                     <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-transparent via-cyan-500 to-transparent animate-pulse" />
                     
                     <div className="w-20 h-20 bg-cyan-500/10 rounded-full mx-auto flex items-center justify-center mb-4">
                        <Globe className="w-10 h-10 text-cyan-400 animate-pulse" />
                     </div>
                     
                     <h2 className="text-2xl font-black text-white uppercase tracking-widest">Awaiting Connection</h2>
                     <p className="text-sm text-slate-400 font-mono">Send this secure link to your opponent to begin the match.</p>
                     
                     <div className="flex flex-col gap-2 bg-black/40 border border-white/5 p-4 rounded-2xl">
                        <div className="flex items-center gap-3">
                          <Link className="w-5 h-5 text-cyan-500 flex-shrink-0" />
                          <div className="flex-1 overflow-hidden text-left">
                             <span className="text-[10px] font-mono text-slate-300 truncate block">
                               {getBaseUrl()}/?room={onlineRoomId}
                             </span>
                          </div>
                        </div>
                        {isLocalhostOrigin && (
                          <p className="text-[10px] text-amber-400 font-mono leading-tight">
                            Note: If your friend is joining from a phone, use the PC's local network URL shown in the terminal (like <span className="font-semibold">http://192.168.x.x:3001</span>) instead of localhost.
                          </p>
                        )}
                        <div className="flex gap-2">
                          <button onClick={copyInviteLink} title="Copy Link" className="p-2 bg-white/5 hover:bg-white/10 rounded-xl transition-colors">
                             <Copy className="w-4 h-4 text-cyan-400" />
                          </button>
                          <button onClick={shareLink} title="Share App" className="p-2 bg-emerald-500/10 hover:bg-emerald-500/20 border border-emerald-500/20 rounded-xl transition-colors">
                             <Share2 className="w-4 h-4 text-emerald-400" />
                          </button>
                        </div>
                     </div>
                     
                     <div className="pt-6 border-t border-white/5">
                        <button onClick={terminateSession} className="text-[10px] font-mono text-rose-500 uppercase tracking-widest hover:text-rose-400 transition-colors">
                          Cancel Operation
                        </button>
                     </div>
                  </div>
                </motion.div>
              )}

              {state.gameStatus === 'setup' && (
                <motion.div 
                  key="setup"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  className="fixed inset-0 z-50 bg-[#0A0A0B]/95 backdrop-blur-xl flex flex-col items-center justify-start p-6 text-center overflow-y-auto"
                >
            <motion.div 
              initial={{ scale: 0.9, y: 30 }}
              animate={{ scale: 1, y: 0 }}
              className="max-w-md w-full space-y-10 my-auto py-12"
            >
              {setupStep === 'mode' ? (
                <div className="space-y-4">
                  <motion.div 
                    animate={{ rotate: 360 }}
                    transition={{ duration: 30, repeat: Infinity, ease: "linear" }}
                    className="mx-auto w-20 h-20 border-4 border-t-cyan-500 border-r-transparent border-b-rose-500 border-l-transparent rounded-full flex items-center justify-center mb-6"
                  >
                    <Cpu className="w-10 h-10 text-cyan-400" />
                  </motion.div>
                  <h1 className="text-6xl font-black italic tracking-tighter uppercase neon-blue">
                    Tic-Tac-Toe <span className="text-slate-500">Pro</span>
                  </h1>
                  <p className="text-slate-400 text-sm font-mono uppercase tracking-[0.2em] leading-relaxed">
                    The Best Strategy Challenge
                  </p>
                </div>
              ) : (
                <div className="space-y-1 pb-2">
                  <h1 className="text-3xl font-black italic tracking-tighter uppercase neon-blue">
                    Tic-Tac-Toe <span className="text-slate-500">Pro</span>
                  </h1>
                  <p className="text-slate-400 text-[10px] font-mono uppercase tracking-[0.2em]">
                    System Configuration
                  </p>
                </div>
              )}

              <AnimatePresence mode="wait">
                {setupStep === 'mode' ? (
                  <motion.div 
                    key="mode-selection"
                    initial={{ opacity: 0, x: -20 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: 20 }}
                    className="space-y-4 pt-12"
                  >
                    <button
                      onClick={() => { 
                        setState(prev => ({ ...prev, gameMode: 'PvP-Online' })); 
                        setSetupStep('names');
                        setTempNames({ X: user?.displayName || 'Player 1', O: 'Opponent' });
                      }}
                      className="group relative w-full p-px rounded-2xl bg-gradient-to-r from-rose-600 to-orange-600 transition-transform active:scale-95 shadow-[0_0_40px_rgba(244,63,94,0.1)] mb-4"
                    >
                      <div className="bg-[#0A0A0B] rounded-[15px] p-7 flex items-center gap-5 group-hover:bg-transparent transition-colors">
                        <div className="p-4 bg-rose-500/10 rounded-xl">
                          <Globe className="w-7 h-7 text-rose-400" />
                        </div>
                        <div className="text-left">
                          <div className="text-lg text-white font-black tracking-wide">PLAY ONLINE</div>
                          <div className="text-[10px] text-slate-500 font-mono uppercase">Invite a friend via link</div>
                        </div>
                        <Play className="w-5 h-5 ml-auto text-white opacity-0 group-hover:opacity-100 transition-all transform translate-x-4 group-hover:translate-x-0" />
                      </div>
                    </button>

                    <button
                      onClick={() => { 
                        setState(prev => ({ ...prev, gameMode: 'PvAI' })); 
                        setSetupStep('names');
                        setTempNames({ X: user?.displayName || 'Player 1', O: 'AI Robot' });
                      }}
                      className="group relative w-full p-px rounded-2xl bg-gradient-to-r from-cyan-600 to-indigo-600 transition-transform active:scale-95 shadow-[0_0_40px_rgba(6,182,212,0.1)]"
                    >
                      <div className="bg-[#0A0A0B] rounded-[15px] p-7 flex items-center gap-5 group-hover:bg-transparent transition-colors">
                        <div className="p-4 bg-cyan-500/10 rounded-xl">
                          <Cpu className="w-7 h-7 text-cyan-400" />
                        </div>
                        <div className="text-left">
                          <div className="text-lg text-white font-black tracking-wide">PLAY AGAINST AI</div>
                          <div className="text-[10px] text-slate-500 font-mono uppercase">Challenge the computer</div>
                        </div>
                        <Play className="w-5 h-5 ml-auto text-white opacity-0 group-hover:opacity-100 transition-all transform translate-x-4 group-hover:translate-x-0" />
                      </div>
                    </button>

                    <button
                      onClick={() => { 
                        setState(prev => ({ ...prev, gameMode: 'PvP' })); 
                        setSetupStep('names');
                        setTempNames({ X: 'Player 1', O: 'Player 2' });
                      }}
                      className="group relative w-full p-px rounded-2xl bg-white/10 transition-transform active:scale-95"
                    >
                      <div className="bg-[#0A0A0B] rounded-[15px] p-7 flex items-center gap-5 group-hover:bg-white/5 transition-colors">
                        <div className="p-4 bg-white/5 rounded-xl">
                          <User className="w-7 h-7 text-slate-400" />
                        </div>
                        <div className="text-left">
                          <div className="text-lg text-white font-black tracking-wide">PLAY WITH FRIEND</div>
                          <div className="text-[10px] text-slate-500 font-mono uppercase">Play together locally</div>
                        </div>
                        <Play className="w-5 h-5 ml-auto text-white opacity-0 group-hover:opacity-100 transition-all transform translate-x-4 group-hover:translate-x-0" />
                      </div>
                    </button>
                  </motion.div>
                ) : (
                  <motion.div 
                    key="name-entry"
                    initial={{ opacity: 0, x: 20 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: -20 }}
                    className="space-y-4 pt-2"
                  >
                    <div className="space-y-3">
                      <div className="space-y-1.5">
                        <label className="text-[10px] font-mono text-cyan-500 uppercase tracking-widest block text-left ml-2">Primary User Alias</label>
                        <input 
                          type="text"
                          value={tempNames.X}
                          onChange={(e) => setTempNames(prev => ({ ...prev, X: e.target.value }))}
                          placeholder="Identify yourself..."
                          className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-2.5 text-white font-mono text-sm focus:outline-none focus:border-cyan-500/50 focus:ring-1 focus:ring-cyan-500/20 transition-all"
                        />
                      </div>

                      {state.gameMode === 'PvP' && (
                        <motion.div 
                          initial={{ opacity: 0, y: 10 }}
                          animate={{ opacity: 1, y: 0 }}
                          className="space-y-1.5"
                        >
                          <label className="text-[10px] font-mono text-rose-500 uppercase tracking-widest block text-left ml-2">Secondary User Alias</label>
                          <input 
                            type="text"
                            value={tempNames.O}
                            onChange={(e) => setTempNames(prev => ({ ...prev, O: e.target.value }))}
                            placeholder="Identify opponent..."
                            className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-2.5 text-white font-mono text-sm focus:outline-none focus:border-rose-500/50 focus:ring-1 focus:ring-rose-500/20 transition-all"
                          />
                        </motion.div>
                      )}
                      
                      <div className="bg-[#121214] border border-white/5 rounded-2xl p-4 space-y-4 mt-2 text-left">
                        <div className="flex items-center justify-between">
                          <span className="text-[10px] font-mono text-slate-500 uppercase tracking-tighter">System Config</span>
                          <Settings2 className="w-3.5 h-3.5 text-slate-500" />
                        </div>
                        
                        <div className="space-y-4">
                          <div className="flex flex-col gap-2">
                            <div className="flex items-center justify-between">
                              <span className="text-[10px] font-mono text-slate-400 uppercase tracking-widest">Audio Link</span>
                              <button 
                                onClick={() => setState(prev => ({ ...prev, soundEnabled: !prev.soundEnabled }))}
                                className={`p-1.5 rounded-lg border transition-all ${state.soundEnabled ? 'bg-cyan-500/10 border-cyan-500/30 text-cyan-400' : 'bg-rose-500/10 border-rose-500/30 text-rose-500'}`}
                              >
                                {state.soundEnabled ? <Volume2 className="w-3 h-3" /> : <VolumeX className="w-3 h-3" />}
                              </button>
                            </div>
                          </div>

                          {state.gameMode !== 'PvP-Online' && (
                          <div className="flex flex-col gap-1.5">
                            <span className="text-[10px] font-mono text-slate-400 uppercase tracking-widest">Symbol Allocation</span>
                            <div className="grid grid-cols-2 gap-2">
                              {(['X', 'O'] as Player[]).map(p => (
                                <button
                                  key={p!}
                                  onClick={() => setState(prev => ({ ...prev, userSymbol: p }))}
                                  className={`py-2 border rounded-xl transition-all flex flex-col items-center gap-0.5 ${state.userSymbol === p ? 'bg-white/5 border-cyan-500/50 text-cyan-400 shadow-[0_0_20px_rgba(6,182,212,0.1)]' : 'border-white/5 text-slate-500 hover:bg-white/5'}`}
                                >
                                  <span className="text-xl font-black">{p}</span>
                                  <span className="text-[6px] uppercase tracking-widest font-mono">
                                    {p === 'X' ? 'Priority 01' : 'Priority 02'}
                                  </span>
                                </button>
                              ))}
                            </div>
                          </div>
                          )}

                          {state.gameMode === 'PvAI' && (
                            <div className="flex flex-col gap-1.5">
                              <span className="text-[10px] font-mono text-slate-400 uppercase tracking-widest">Neural Complexity</span>
                              <div className="flex flex-col gap-1.5 p-1.5 bg-black/40 rounded-xl">
                                {(['Easy', 'Medium', 'Hard'] as Difficulty[]).map(d => (
                                  <button
                                    key={d}
                                    onClick={() => setState(prev => ({ ...prev, difficulty: d }))}
                                    className={`w-full py-1.5 text-[9px] font-black rounded-lg transition-all uppercase tracking-widest ${state.difficulty === d ? 'bg-white/10 text-cyan-400 border border-white/5' : 'text-slate-500 hover:text-slate-300'}`}
                                  >
                                    {d === 'Hard' ? 'Terminal' : d}
                                  </button>
                                ))}
                              </div>
                            </div>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="flex gap-3 pt-2">
                      <button 
                        onClick={() => setSetupStep('mode')}
                        className="px-5 py-3 bg-white/5 hover:bg-white/10 text-slate-400 rounded-xl font-mono text-[10px] uppercase tracking-widest transition-all"
                      >
                        Back
                      </button>
                      <button 
                        onClick={() => {
                          const isOnline = state.gameMode === 'PvP-Online';
                          const isJoining = !!onlineRoomId && !isHost;
                          setState(prev => ({ ...prev, playerNames: tempNames, gameStatus: isOnline ? 'waiting' : 'playing', userSymbol: isOnline && isJoining ? 'O' : 'X' }));
                          if (isOnline) {
                            if (isJoining) {
                               setupPeerConnection(false, onlineRoomId);
                            } else {
                               setupPeerConnection(true);
                            }
                          }
                        }}
                        className="flex-1 py-3 bg-cyan-600 hover:bg-cyan-500 text-white font-black italic rounded-xl uppercase tracking-widest shadow-[0_0_30px_rgba(6,182,212,0.3)] transition-all active:scale-95 flex items-center justify-center gap-2 text-xs"
                      >
                        Initiate <ChevronRight className="w-4 h-4" />
                      </button>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="w-full h-full flex flex-col items-center justify-between z-10 py-6">
        
        {/* Top Header - Player Profiles */}
        <div className="w-full max-w-sm flex justify-between items-start px-4">
          
          {/* Player X (Left) */}
          <div className="flex flex-col items-center gap-2">
            <div className={`w-16 h-16 sm:w-20 sm:h-20 rounded-2xl bg-gradient-to-br from-cyan-400 to-blue-600 p-1 ${state.xIsNext && !state.winner ? 'ring-4 ring-cyan-500/70 ring-offset-2 ring-offset-[#0A0A0B]' : 'opacity-70'}`}>
               <div className="w-full h-full bg-[#121214] rounded-xl flex items-center justify-center overflow-hidden">
                 <User className="w-8 h-8 sm:w-10 sm:h-10 text-cyan-400" />
               </div>
            </div>
            <div className="flex flex-col items-center">
              <span className="text-[10px] sm:text-xs font-black text-cyan-300 uppercase tracking-widest truncate w-24 text-center">{state.playerNames.X}</span>
              <span className="text-xl sm:text-2xl font-black text-cyan-400 leading-none mt-1">{state.scores.X}</span>
            </div>
          </div>

          {/* VS / Score Indicator */}
          <div className="flex flex-col items-center justify-center pt-6">
            <span className="text-xl font-black italic text-slate-500">VS</span>
            <span className="text-[8px] font-mono uppercase tracking-[0.2em] text-slate-600 mt-2">{state.scores.Draws} Draws</span>
          </div>

          {/* Player O (Right) */}
          <div className="flex flex-col items-center gap-2">
            <div className={`w-16 h-16 sm:w-20 sm:h-20 rounded-2xl bg-gradient-to-br from-yellow-400 to-rose-600 p-1 ${!state.xIsNext && !state.winner ? 'ring-4 ring-rose-500/70 ring-offset-2 ring-offset-[#0A0A0B]' : 'opacity-70'}`}>
               <div className="w-full h-full bg-[#121214] rounded-xl flex items-center justify-center overflow-hidden">
                 <User className="w-8 h-8 sm:w-10 sm:h-10 text-rose-400" />
               </div>
            </div>
            <div className="flex flex-col items-center">
              <span className="text-[10px] sm:text-xs font-black text-rose-300 uppercase tracking-widest truncate w-24 text-center">{state.playerNames.O}</span>
              <span className="text-xl sm:text-2xl font-black text-rose-400 leading-none mt-1">{state.scores.O}</span>
            </div>
          </div>

        </div>

        {/* Middle Area - Board */}
        <div className="flex flex-col items-center justify-center w-full relative">
          {/* Winner Text Overlay */}
          <div className="absolute -top-12 sm:-top-16 w-full text-center h-12 flex items-center justify-center">
            <AnimatePresence mode="wait">
              {state.winner && (
                <motion.div 
                  key={state.winner}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -10 }}
                  className="text-lg sm:text-2xl font-black italic uppercase tracking-tight z-50"
                >
                  {state.winner === 'Draw' ? (
                    <span className="text-slate-300 bg-slate-900/90 px-6 py-2 rounded-full border border-slate-500/50 shadow-2xl backdrop-blur-md">
                      Network Stalemate
                    </span>
                  ) : (
                    <span className={`px-6 py-2 rounded-full border shadow-2xl backdrop-blur-md ${state.winner === 'X' ? 'text-cyan-400 bg-cyan-950/90 border-cyan-500/50' : 'text-rose-400 bg-rose-950/90 border-rose-500/50'}`}>
                      {state.winner === 'X' ? `${state.playerNames.X} Victory` : `${state.playerNames.O} Victory`}
                    </span>
                  )}
                  {endReason && (
                    <div className="mt-3 text-sm text-slate-300 tracking-wide">{endReason}</div>
                  )}
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {state.gameStatus === 'playing' && state.gameMode === 'PvP-Online' && (
            <div className="mb-4 text-center">
              <span className={`inline-flex items-center justify-center px-4 py-2 rounded-full text-sm font-semibold uppercase tracking-[0.2em] ${state.userSymbol === (state.xIsNext ? 'X' : 'O') ? 'bg-emerald-500/20 text-emerald-200 border border-emerald-500/30' : 'bg-slate-800/70 text-slate-300 border border-slate-600/40'}`}>
                {isLocalPlayerTurn ? 'Your turn' : "Opponent's turn"}
              </span>
            </div>
          )}

          <motion.div 
            animate={state.gameStatus === 'draw' ? { 
              x: [0, -2, 2, -2, 2, 0],
              filter: 'grayscale(0.8)'
            } : {}}
            transition={{ duration: 0.4 }}
            className="p-2 sm:p-3 bg-[#FFC107] rounded-2xl shadow-[0_0_40px_rgba(255,193,7,0.2)] relative z-10"
          >
            <div className="grid grid-cols-3 gap-2 sm:gap-3 bg-[#111]">
              {state.board.map((cell, i) => (
                <BoardCell 
                  key={`cell-${i}`}
                  value={cell}
                  onClick={() => handleMove(i, true)}
                  isWinning={state.winningLine?.includes(i)}
                  isSuggested={state.suggestedMove === i}
                  disabled={!!state.winner || !!cell || state.isThinking || (state.gameMode === 'PvAI' && (state.xIsNext ? 'X' : 'O') !== state.userSymbol)}
                />
              ))}
            </div>
          </motion.div>
        </div>

        {/* Bottom Section - Controls */}
        <div className="w-full max-w-sm flex items-center justify-between px-4 pb-4">
          <button 
            onClick={terminateSession}
            className="px-6 py-4 bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/20 text-rose-500 rounded-2xl flex items-center justify-center gap-2 text-[10px] font-black uppercase tracking-widest transition-all shadow-[0_0_20px_rgba(244,63,94,0.1)] active:scale-95"
          >
            <LogOut className="w-4 h-4" /> Leave Game
          </button>
          
          <button 
            onClick={() => resetGame()} 
            disabled={state.gameStatus !== 'playing' && replayTimeLeft <= 0}
            className={`px-6 py-4 border rounded-2xl flex items-center justify-center gap-2 text-[10px] font-black uppercase tracking-widest transition-all shadow-lg active:scale-95 ${state.gameStatus !== 'playing' ? (replayTimeLeft > 0 ? 'bg-gradient-to-r from-emerald-500 to-teal-500 text-white border-emerald-400 shadow-[0_0_20px_rgba(16,185,129,0.4)] scale-105 hover:scale-110' : 'bg-slate-700 text-slate-400 border-slate-600 cursor-not-allowed') : 'bg-white/5 hover:bg-white/10 border-white/5 text-slate-300'}`}
          >
            <RotateCcw className="w-4 h-4" /> {state.gameStatus !== 'playing' ? 'Play Again' : 'Next Round'}
          </button>
        </div>

        {state.gameStatus !== 'playing' && (
          <div className="w-full max-w-sm px-4 pb-2 text-center text-[10px] uppercase tracking-[0.2em] text-slate-400">
            {replayTimeLeft > 0 ? `Play again available for ${replayTimeLeft}s` : 'Play again window expired'}
          </div>
        )}
      </div>
    </motion.div>
    )}
  </AnimatePresence>

  {/* Chat Component - Only for Online PvP */}
  {state.gameMode === 'PvP-Online' && (
    <Chat
      messages={chatMessages}
      onSendMessage={sendChatMessage}
      currentUser={user?.displayName || 'You'}
      isOpen={isChatOpen}
      onToggle={() => setIsChatOpen(!isChatOpen)}
      unreadCount={unreadChatCount}
    />
  )}

  {/* Message Toast overlay */}
  <AnimatePresence>
    {toastMessage && (
      <motion.div 
        initial={{ opacity: 0, y: -20, scale: 0.9 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: -20, scale: 0.9 }}
        className="fixed top-24 left-1/2 -translate-x-1/2 z-50 pointer-events-none"
      >
        <div className="bg-black/80 backdrop-blur-md border border-white/10 rounded-full px-6 py-3 flex items-center gap-3 shadow-2xl">
          <span className={`w-2 h-2 rounded-full ${toastMessage.sender === 'You' ? 'bg-cyan-400' : 'bg-rose-400'}`} />
          <span className="text-white font-bold whitespace-nowrap">{toastMessage.sender}:</span>
          <span className="text-white/90 text-lg whitespace-nowrap">{toastMessage.text}</span>
        </div>
      </motion.div>
    )}
  </AnimatePresence>

  {/* Voice Call Component */}
  <VoiceCall
    callState={callState}
    onToggleMute={toggleMicrophone}
    remoteAudioRef={remoteAudioRef}
  />

</div>

);
}

function StatCard({ label, value, color, onRename }: { label: string, value: number, color: string, onRename?: (name: string) => void }) {
const [isEditing, setIsEditing] = useState(false);
const [val, setVal] = useState(label);

useEffect(() => {
  setVal(label);
}, [label]);

const colors = {
  cyan: 'text-cyan-400 border-cyan-500/20 bg-cyan-500/5',
  rose: 'text-rose-400 border-rose-500/20 bg-rose-500/5',
  slate: 'text-slate-400 border-slate-500/20 bg-slate-500/5'
};

return (
  <div className={`p-4 border rounded-2xl ${colors[color as keyof typeof colors]} flex flex-col items-center shadow-inner relative group`}>
    {onRename && !isEditing && (
      <button 
        onClick={() => setIsEditing(true)}
        className="absolute -top-1 -right-1 p-1 bg-black/50 rounded-full opacity-0 group-hover:opacity-100 transition-opacity"
      >
        <Settings2 className="w-2.5 h-2.5 text-white/40" />
      </button>
    )}
    
    {isEditing ? (
      <input 
        autoFocus
        className="bg-transparent border-b border-white/20 text-[8px] uppercase font-black tracking-widest text-center w-full focus:outline-none focus:border-white/50 mb-1"
        value={val}
        onChange={(e) => setVal(e.target.value)}
        onBlur={() => {
          setIsEditing(false);
          if (val.trim() && onRename) onRename(val);
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            setIsEditing(false);
            if (val.trim() && onRename) onRename(val);
          }
        }}
      />
    ) : (
      <span 
        className="text-[8px] uppercase font-black tracking-widest opacity-60 mb-1 truncate w-full text-center cursor-pointer"
        onClick={() => onRename && setIsEditing(true)}
      >
        {label}
      </span>
    )}
    <span className="text-2xl font-mono font-black leading-none">{value.toString().padStart(2, '0')}</span>
  </div>
);
}

function BoardCell({ value, onClick, isWinning, isSuggested, disabled }: { 
key?: string,
value: Player, 
onClick: () => void, 
isWinning?: boolean,
isSuggested?: boolean,
disabled: boolean
}) {
return (
    <motion.button
      whileHover={!value && !disabled ? { scale: 0.95 } : {}}
      whileTap={!value && !disabled ? { scale: 0.9 } : {}}
      onClick={onClick}
      disabled={disabled}
      className={`
        w-20 h-20 sm:w-32 sm:h-32 flex items-center justify-center relative overflow-hidden bg-[#1A1A1C] transition-all
        ${!value && !disabled ? 'cursor-pointer hover:bg-[#2A2A2D]' : 'cursor-default'}
        ${isSuggested ? 'ring-4 ring-yellow-400 ring-inset' : ''}
      `}
    >
      <AnimatePresence mode="wait">
        {value === 'X' && (
          <motion.div
            key="X"
            initial={{ scale: 0 }}
            animate={isWinning ? { scale: [1, 1.05, 1] } : { scale: 1 }}
            transition={isWinning ? { repeat: Infinity, duration: 1 } : { type: "spring" }}
            className={`absolute inset-1.5 sm:inset-2 rounded-xl bg-[#00A8CC] flex items-center justify-center border-t-[4px] border-t-white/30 border-b-[6px] sm:border-b-[8px] border-b-black/40 shadow-lg ${isWinning ? 'ring-4 ring-white' : ''}`}
          >
             <CloseIcon className="w-12 h-12 sm:w-20 sm:h-20 text-[#004B5E]" strokeWidth={3.5} />
          </motion.div>
        )}
        {value === 'O' && (
          <motion.div
            key="O"
            initial={{ scale: 0 }}
            animate={isWinning ? { scale: [1, 1.05, 1] } : { scale: 1 }}
            transition={isWinning ? { repeat: Infinity, duration: 1 } : { type: "spring" }}
            className={`absolute inset-1.5 sm:inset-2 rounded-xl bg-[#FF4500] flex items-center justify-center border-t-[4px] border-t-white/30 border-b-[6px] sm:border-b-[8px] border-b-black/40 shadow-lg ${isWinning ? 'ring-4 ring-white' : ''}`}
          >
             <CircleIcon className="w-10 h-10 sm:w-16 sm:h-16 text-[#8B0000]" strokeWidth={4} />
          </motion.div>
        )}
      </AnimatePresence>
    </motion.button>
);
}
