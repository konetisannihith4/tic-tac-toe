import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  LogOut, 
  User as UserIcon, 
  ShieldCheck, 
  ChevronRight,
  Camera
} from 'lucide-react';

export interface LocalUser {
  uid: string;
  email: string;
  displayName: string;
  photoURL: string | null;
}

interface AuthProps {
  onUserChange: (user: LocalUser | null) => void;
  currentUser?: LocalUser | null;
  stats?: {
    gamesPlayed: number;
    currentStreak: number;
    bestStreak: number;
  };
  userWins?: number;
}

export function Auth({ onUserChange, currentUser = null, stats, userWins = 0 }: AuthProps) {
  const [userState, setUserState] = useState<LocalUser | null>(null);
  const user = currentUser || userState;
  const [customPhoto, setCustomPhoto] = useState<string | null>(null);
  const [showDropdown, setShowDropdown] = useState(false);
  const fileInputRef = React.useRef<HTMLInputElement>(null);
  
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [mode, setMode] = useState<'signin' | 'signup'>('signin');

  const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        setCustomPhoto(reader.result as string);
      };
      reader.readAsDataURL(file);
    }
  };

  const activePhoto = customPhoto || user?.photoURL;

  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccess(null);
    if (!email.trim() || !password.trim()) return;
    
    const users = JSON.parse(localStorage.getItem('mock_db_users') || '{}');

    if (mode === 'signup') {
      if (users[email]) {
        setError('An account with this email already exists.');
        return;
      }
      
      users[email] = {
        password, // In a real app, passwords would be hashed
        displayName: email.split('@')[0],
        uid: `local_${Date.now()}`
      };
      
      localStorage.setItem('mock_db_users', JSON.stringify(users));
      setSuccess('Account created successfully! Please sign in.');
      setMode('signin');
      setPassword('');
    } else {
      // Sign In mode
      const userRecord = users[email];
      
      if (!userRecord) {
        setError('No account found with this email.');
        return;
      }
      
      if (userRecord.password !== password) {
        setError('Incorrect password.');
        return;
      }
      
      const newUser: LocalUser = {
        uid: userRecord.uid,
        email,
        displayName: userRecord.displayName,
        photoURL: null
      };
      
      setUserState(newUser);
      onUserChange(newUser);
    }
  };

  const logout = () => {
    setUserState(null);
    onUserChange(null);
    setShowDropdown(false);
    setEmail('');
    setPassword('');
  };

  return (
    <div className="relative z-50 w-full">
      <AnimatePresence mode="wait">
        {!user ? (
          <motion.form
            key="login"
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            onSubmit={handleSubmit}
            className="flex flex-col gap-4 w-full"
          >
            <div className="flex bg-white/5 rounded-2xl p-1 mb-2">
              <button
                type="button"
                onClick={() => { setMode('signin'); setError(null); setSuccess(null); }}
                className={`flex-1 py-2 text-xs font-black uppercase tracking-widest rounded-xl transition-all ${mode === 'signin' ? 'bg-cyan-500/20 text-cyan-400' : 'text-slate-500 hover:text-slate-300'}`}
              >
                Sign In
              </button>
              <button
                type="button"
                onClick={() => { setMode('signup'); setError(null); setSuccess(null); }}
                className={`flex-1 py-2 text-xs font-black uppercase tracking-widest rounded-xl transition-all ${mode === 'signup' ? 'bg-cyan-500/20 text-cyan-400' : 'text-slate-500 hover:text-slate-300'}`}
              >
                Sign Up
              </button>
            </div>
            
            <AnimatePresence>
              {error && (
                <motion.div initial={{ opacity: 0, y: -5 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -5 }} className="px-4 py-2 bg-rose-500/10 border border-rose-500/20 rounded-xl text-xs font-mono text-rose-400 text-center">
                  {error}
                </motion.div>
              )}
              {success && (
                <motion.div initial={{ opacity: 0, y: -5 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -5 }} className="px-4 py-2 bg-emerald-500/10 border border-emerald-500/20 rounded-xl text-xs font-mono text-emerald-400 text-center">
                  {success}
                </motion.div>
              )}
            </AnimatePresence>

            <div className="space-y-3">
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Email Address"
                className="w-full bg-white/5 border border-white/10 rounded-2xl px-6 py-4 text-white font-mono focus:outline-none focus:border-cyan-500/50 focus:ring-1 focus:ring-cyan-500/20 transition-all"
                required
              />
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Password"
                className="w-full bg-white/5 border border-white/10 rounded-2xl px-6 py-4 text-white font-mono focus:outline-none focus:border-cyan-500/50 focus:ring-1 focus:ring-cyan-500/20 transition-all"
                required
              />
            </div>
            <button
              type="submit"
              className="flex items-center justify-center gap-4 w-full px-6 py-4 bg-cyan-600 hover:bg-cyan-500 border border-cyan-500/20 rounded-2xl text-white transition-all active:scale-95 group shadow-[0_0_30px_rgba(6,182,212,0.2)]"
            >
              <span className="text-sm font-black uppercase tracking-widest text-white">
                {mode === 'signin' ? 'Sign In' : 'Sign Up'}
              </span>
            </button>


          </motion.form>
        ) : (
          <div className="relative flex justify-end">
            <motion.button
              key="user-profile"
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              onClick={() => setShowDropdown(!showDropdown)}
              className="flex items-center gap-3 p-1.5 pr-4 bg-[#121214] border border-white/10 rounded-full hover:border-cyan-500/30 transition-all group"
            >
              {activePhoto ? (
                <img src={activePhoto} alt={user.displayName || ''} className="w-8 h-8 rounded-full border border-white/10" referrerPolicy="no-referrer" />
              ) : (
                <div className="w-8 h-8 rounded-full bg-cyan-500/20 flex items-center justify-center border border-cyan-500/30">
                  <UserIcon className="w-4 h-4 text-cyan-400" />
                </div>
              )}
              <div className="flex flex-col items-start">
                <span className="text-[10px] font-black tracking-widest text-white uppercase truncate max-w-[100px]">
                  {user.displayName || 'Player'}
                </span>
                <div className="flex items-center gap-1">
                  <div className="w-1 h-1 rounded-full bg-cyan-400 animate-pulse" />
                  <span className="text-[8px] font-mono text-cyan-400/60 uppercase">Local Session</span>
                </div>
              </div>
            </motion.button>

            <AnimatePresence>
              {showDropdown && (
                <>
                  <div className="fixed inset-0" onClick={() => setShowDropdown(false)} />
                  <motion.div
                    initial={{ opacity: 0, y: 10, scale: 0.95 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: 10, scale: 0.95 }}
                    className="absolute right-0 mt-3 w-64 bg-[#121214] border border-white/10 rounded-2xl p-4 shadow-2xl backdrop-blur-xl overflow-hidden"
                  >
                    <div className="absolute top-0 left-0 w-full h-[1px] bg-gradient-to-r from-transparent via-cyan-500/50 to-transparent" />
                    
                    <div className="mb-4 flex items-center gap-3">
                      <ShieldCheck className="w-4 h-4 text-cyan-400" />
                      <span className="text-[10px] font-mono text-slate-500 uppercase tracking-[0.2em]">Local Profile</span>
                    </div>

                    <div className="space-y-4">
                      {/* Avatar Upload Section */}
                      <div className="flex flex-col items-center gap-3 py-2">
                        <div 
                          className="relative group cursor-pointer"
                          onClick={() => fileInputRef.current?.click()}
                        >
                          {activePhoto ? (
                            <img src={activePhoto} alt="Profile" className="w-20 h-20 rounded-full border-2 border-cyan-500/30 object-cover shadow-xl transition-all group-hover:border-cyan-500 group-hover:scale-105" />
                          ) : (
                            <div className="w-20 h-20 rounded-full bg-cyan-500/10 border-2 border-cyan-500/30 flex items-center justify-center transition-all group-hover:border-cyan-500">
                              <UserIcon className="w-10 h-10 text-cyan-400" />
                            </div>
                          )}
                          <div className="absolute inset-0 bg-black/40 rounded-full opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity">
                            <Camera className="w-6 h-6 text-white" />
                          </div>
                          <input 
                            type="file" 
                            ref={fileInputRef} 
                            onChange={handlePhotoUpload} 
                            accept="image/*" 
                            className="hidden" 
                          />
                        </div>
                        <div className="flex flex-col items-center">
                          <span className="text-xs font-black text-white uppercase tracking-widest">{user.displayName}</span>
                          <span className="text-[8px] font-mono text-slate-500 uppercase">Click to change avatar</span>
                        </div>
                      </div>

                      {stats && (
                        <div className="grid grid-cols-2 gap-2">
                          <div className="p-3 bg-white/[0.02] border border-white/5 rounded-xl flex flex-col items-center">
                            <span className="text-[7px] font-mono text-slate-500 uppercase tracking-widest mb-1">Wins</span>
                            <span className="text-sm font-black text-cyan-400">{userWins}</span>
                          </div>
                          <div className="p-3 bg-white/[0.02] border border-white/5 rounded-xl flex flex-col items-center">
                            <span className="text-[7px] font-mono text-slate-500 uppercase tracking-widest mb-1">Win Rate</span>
                            <span className="text-sm font-black text-slate-100">
                              {stats.gamesPlayed > 0 ? Math.round((userWins / stats.gamesPlayed) * 100) : 0}%
                            </span>
                          </div>
                          <div className="p-3 bg-white/[0.02] border border-white/5 rounded-xl flex flex-col items-center">
                            <span className="text-[7px] font-mono text-slate-500 uppercase tracking-widest mb-1">Current Streak</span>
                            <span className="text-sm font-black text-yellow-500">{stats.currentStreak}</span>
                          </div>
                          <div className="p-3 bg-white/[0.02] border border-white/5 rounded-xl flex flex-col items-center">
                            <span className="text-[7px] font-mono text-slate-500 uppercase tracking-widest mb-1">Best Streak</span>
                            <span className="text-sm font-black text-emerald-400">{stats.bestStreak}</span>
                          </div>
                        </div>
                      )}

                      <div className="p-3 bg-white/[0.02] border border-white/5 rounded-xl">
                        <div className="text-[10px] text-slate-400 mb-1">Local Email</div>
                        <div className="text-xs font-mono text-white truncate opacity-60">
                          {user.email}
                        </div>
                      </div>

                      <button
                        onClick={logout}
                        className="w-full flex items-center justify-between p-3 bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/20 rounded-xl text-rose-500 text-[10px] font-black uppercase tracking-widest transition-all group"
                      >
                        <div className="flex items-center gap-2">
                          <LogOut className="w-4 h-4" />
                          <span>Log Out</span>
                        </div>
                        <ChevronRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
                      </button>
                    </div>
                  </motion.div>
                </>
              )}
            </AnimatePresence>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
