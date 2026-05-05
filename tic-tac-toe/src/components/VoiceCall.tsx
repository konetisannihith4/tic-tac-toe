import React from 'react';
import { motion } from 'motion/react';
import { Mic, MicOff } from 'lucide-react';

export interface VoiceCallState {
  isActive: boolean;
  isMuted: boolean;
}

interface VoiceCallProps {
  callState: VoiceCallState;
  onToggleMute: () => void;
  remoteAudioRef: React.RefObject<HTMLAudioElement>;
}

export const VoiceCall: React.FC<VoiceCallProps> = ({
  callState,
  onToggleMute,
  remoteAudioRef
}) => {
  return (
    <>
      <audio ref={remoteAudioRef} autoPlay playsInline />

      {callState.isActive && (
        <motion.button
          initial={{ scale: 0 }}
          animate={{ scale: 1 }}
          whileHover={{ scale: 1.05 }}
          whileTap={{ scale: 0.95 }}
          onClick={onToggleMute}
          className={`fixed bottom-6 left-6 w-16 h-16 rounded-[1.3rem] flex items-center justify-center shadow-[0_20px_50px_rgba(0,0,0,0.15)] border-4 transition-all z-40 ${
            callState.isMuted
              ? 'bg-gradient-to-br from-red-500 to-rose-600 border-red-300 shadow-red-500/40'
              : 'bg-gradient-to-br from-emerald-500 to-green-600 border-emerald-300 shadow-emerald-500/40'
          }`}
          title={callState.isMuted ? 'Mic is off. Click to turn on.' : 'Mic is on. Click to mute.'}
        >
          {callState.isMuted ? (
            <MicOff className="w-8 h-8 text-white" />
          ) : (
            <Mic className="w-8 h-8 text-white" />
          )}
        </motion.button>
      )}
    </>
  );
};

export default VoiceCall;
