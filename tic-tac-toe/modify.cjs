const fs = require('fs');

const content = fs.readFileSync('src/App.tsx', 'utf8');

const startMarker = '<div className="w-full max-w-6xl grid grid-cols-1 lg:grid-cols-12 gap-3 lg:gap-8 z-10">';
const endMarker = '      </div>\n    </motion.div>\n    )}\n  </AnimatePresence>\n</div>';

const startIndex = content.indexOf(startMarker);
const endIndex = content.indexOf(endMarker);

if (startIndex !== -1 && endIndex !== -1) {
  const newLayout = `
      <div className="w-full h-full flex flex-col items-center justify-between z-10 py-6">
        
        {/* Top Header - Player Profiles */}
        <div className="w-full max-w-sm flex justify-between items-start px-4">
          
          {/* Player X (Left) */}
          <div className="flex flex-col items-center gap-2">
            <div className={\`w-16 h-16 sm:w-20 sm:h-20 rounded-2xl bg-gradient-to-br from-cyan-400 to-blue-600 p-1 \${state.xIsNext && !state.winner ? 'ring-4 ring-white ring-offset-2 ring-offset-[#0A0A0B]' : 'opacity-70'}\`}>
               <div className="w-full h-full bg-[#121214] rounded-xl flex items-center justify-center overflow-hidden">
                 <User className="w-8 h-8 sm:w-10 sm:h-10 text-cyan-400" />
               </div>
            </div>
            <div className="flex flex-col items-center">
              <span className="text-[10px] sm:text-xs font-black text-white uppercase tracking-widest truncate w-24 text-center">{state.playerNames.X}</span>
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
            <div className={\`w-16 h-16 sm:w-20 sm:h-20 rounded-2xl bg-gradient-to-br from-yellow-400 to-rose-600 p-1 \${!state.xIsNext && !state.winner ? 'ring-4 ring-white ring-offset-2 ring-offset-[#0A0A0B]' : 'opacity-70'}\`}>
               <div className="w-full h-full bg-[#121214] rounded-xl flex items-center justify-center overflow-hidden">
                 <User className="w-8 h-8 sm:w-10 sm:h-10 text-rose-400" />
               </div>
            </div>
            <div className="flex flex-col items-center">
              <span className="text-[10px] sm:text-xs font-black text-white uppercase tracking-widest truncate w-24 text-center">{state.playerNames.O}</span>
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
                    <span className="text-slate-300 bg-slate-900/90 px-6 py-2 rounded-full border border-slate-500/50 shadow-2xl backdrop-blur-md">Network Stalemate</span>
                  ) : (
                    <span className={\`px-6 py-2 rounded-full border shadow-2xl backdrop-blur-md \${state.winner === 'X' ? 'text-cyan-400 bg-cyan-950/90 border-cyan-500/50' : 'text-rose-400 bg-rose-950/90 border-rose-500/50'}\`}>
                      {state.winner === 'X' ? \`\${state.playerNames.X} Victory\` : \`\${state.playerNames.O} Victory\`}
                    </span>
                  )}
                </motion.div>
              )}
            </AnimatePresence>
          </div>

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
                  key={\`cell-\${i}\`}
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
             className="px-6 py-4 bg-white/5 hover:bg-white/10 border border-white/5 text-slate-300 rounded-2xl flex items-center justify-center gap-2 text-[10px] font-black uppercase tracking-widest transition-all shadow-lg active:scale-95"
           >
             <RotateCcw className="w-4 h-4" /> Next Round
           </button>
        </div>

      </div>
    </motion.div>
    )}
  </AnimatePresence>
</div>
`;
  const modified = content.substring(0, startIndex) + newLayout.trimStart() + content.substring(endIndex + endMarker.length);
  const finalContent = modified.replace('className="min-h-screen grid-pattern flex flex-col', 'className="h-[100dvh] grid-pattern flex flex-col');
  fs.writeFileSync('src/App.tsx', finalContent);
  console.log('Successfully replaced layout block');
} else {
  console.log('Error finding markers');
  console.log('start', startIndex);
  console.log('end', endIndex);
}
