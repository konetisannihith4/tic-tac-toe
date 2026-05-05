import React, { useState, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Send, MessageSquare, X as CloseIcon, Smile } from 'lucide-react';

export interface ChatMessage {
  id: string;
  sender: string;
  text: string;
  timestamp: Date;
  type: 'message' | 'system';
}

interface ChatProps {
  messages: ChatMessage[];
  onSendMessage: (text: string) => void;
  currentUser: string;
  isOpen: boolean;
  onToggle: () => void;
  unreadCount: number;
}

const QUICK_MESSAGES = ['Good luck! 🍀', 'Nice move! 👍', 'Well played! ⭐', 'Amazing strategy! 🎯', 'Got you! 🎮', 'Wow 😲'];
const QUICK_EMOJIS = ['😊', '🎮', '😂', '🔥', '👍', '🎯', '🚀', '💪', '😎', '🤔'];

export const Chat: React.FC<ChatProps> = ({
  messages,
  onSendMessage,
  currentUser,
  isOpen,
  onToggle,
  unreadCount
}) => {
  const [inputValue, setInputValue] = useState('');
  const [showEmojiPicker, setShowEmojiPicker] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const handleSendMessage = () => {
    if (inputValue.trim()) {
      onSendMessage(inputValue);
      setInputValue('');
    }
  };

  const handleQuickMessage = (message: string) => {
    onSendMessage(message);
  };

  const handleEmojiClick = (emoji: string) => {
    onSendMessage(emoji);
  };

  const handleKeyPress = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSendMessage();
    }
  };

  return (
    <div className="fixed bottom-4 right-4 z-50">
      {/* Chat Button - Closed State */}
      {!isOpen && (
        <motion.button
          initial={{ scale: 0 }}
          animate={{ scale: 1 }}
          whileHover={{ scale: 1.1 }}
          onClick={onToggle}
          className="relative bg-gradient-to-br from-orange-500 to-yellow-500 text-white p-4 rounded-full shadow-lg hover:shadow-xl transition-shadow border-2 border-yellow-400"
        >
          <MessageSquare size={24} />
          {unreadCount > 0 && (
            <motion.span
              initial={{ scale: 0 }}
              animate={{ scale: 1 }}
              className="absolute -top-2 -right-2 bg-red-600 text-white text-xs rounded-full w-6 h-6 flex items-center justify-center font-bold border-2 border-white"
            >
              {unreadCount > 9 ? '9+' : unreadCount}
            </motion.span>
          )}
        </motion.button>
      )}

      {/* Chat Window - Open State */}
      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ opacity: 0, scale: 0.8, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.8, y: 20 }}
            className="absolute bottom-0 right-0 w-80 max-h-[600px] bg-gradient-to-b from-amber-900 to-amber-950 rounded-3xl shadow-2xl flex flex-col border-2 border-amber-700 overflow-hidden"
          >
            {/* Header */}
            <div className="bg-gradient-to-r from-orange-600 to-yellow-600 text-white p-4 flex justify-between items-center border-b-2 border-orange-700">
              <div>
                <h3 className="font-bold text-lg">Game Chat</h3>
                <p className="text-xs opacity-90">Quick reactions & messages</p>
              </div>
              <button
                onClick={onToggle}
                className="hover:bg-white hover:bg-opacity-20 p-1 rounded-lg transition-colors"
              >
                <CloseIcon size={22} />
              </button>
            </div>

            {/* Messages Container */}
            <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-amber-900/50">
              <AnimatePresence>
                {messages.length === 0 ? (
                  <div className="flex items-center justify-center h-full text-amber-300 text-center text-sm">
                    <p>Send a quick message! 💬</p>
                  </div>
                ) : (
                  messages.map((msg) => (
                    <motion.div
                      key={msg.id}
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -10 }}
                      className={`flex ${msg.sender === currentUser ? 'justify-end' : 'justify-start'}`}
                    >
                      <div
                        className={`max-w-xs px-4 py-2 rounded-2xl text-sm break-words ${
                          msg.sender === currentUser
                            ? 'bg-gradient-to-r from-yellow-500 to-orange-500 text-white rounded-br-none font-semibold'
                            : 'bg-amber-800/70 text-amber-100 rounded-bl-none border border-amber-700'
                        }`}
                      >
                        {msg.type === 'message' && msg.sender !== currentUser && (
                          <p className="text-xs font-bold mb-1 opacity-80">{msg.sender}</p>
                        )}
                        <p className="text-base">{msg.text}</p>
                      </div>
                    </motion.div>
                  ))
                )}
              </AnimatePresence>
              <div ref={messagesEndRef} />
            </div>

            {/* Quick Message Buttons */}
            <div className="border-t-2 border-amber-700 bg-amber-900/50 p-3 space-y-2">
              <div className="grid grid-cols-2 gap-2">
                {QUICK_MESSAGES.map((msg, idx) => (
                  <motion.button
                    key={idx}
                    whileHover={{ scale: 1.05 }}
                    whileTap={{ scale: 0.95 }}
                    onClick={() => handleQuickMessage(msg)}
                    className="px-3 py-2 bg-amber-700 hover:bg-amber-600 border border-amber-600 text-white text-xs font-semibold rounded-xl transition-all"
                  >
                    {msg}
                  </motion.button>
                ))}
              </div>
            </div>

            {/* Quick Emoji Reactions */}
            <div className="border-t-2 border-amber-700 bg-amber-900/50 p-3">
              <p className="text-xs text-amber-300 font-semibold mb-2 uppercase tracking-wider">React with Emoji</p>
              <div className="grid grid-cols-5 gap-2">
                {QUICK_EMOJIS.map((emoji, idx) => (
                  <motion.button
                    key={idx}
                    whileHover={{ scale: 1.2 }}
                    whileTap={{ scale: 0.9 }}
                    onClick={() => handleEmojiClick(emoji)}
                    className="text-2xl hover:bg-amber-700/50 p-2 rounded-lg transition-all"
                  >
                    {emoji}
                  </motion.button>
                ))}
              </div>
            </div>

            {/* Input Area */}
            <div className="border-t-2 border-amber-700 bg-amber-900/80 p-3 space-y-2">
              <div className="flex gap-2">
                <input
                  type="text"
                  value={inputValue}
                  onChange={(e) => setInputValue(e.target.value)}
                  onKeyPress={handleKeyPress}
                  placeholder="Custom message..."
                  className="flex-1 px-4 py-2 border-2 border-amber-700 bg-amber-800 text-white rounded-xl focus:outline-none focus:ring-2 focus:ring-yellow-500 focus:border-transparent text-sm placeholder-amber-400"
                />
                <motion.button
                  whileHover={{ scale: 1.05 }}
                  whileTap={{ scale: 0.95 }}
                  onClick={handleSendMessage}
                  disabled={!inputValue.trim()}
                  className="px-4 py-2 bg-gradient-to-r from-yellow-500 to-orange-500 text-white rounded-xl hover:shadow-lg disabled:opacity-50 disabled:cursor-not-allowed transition-all font-semibold border-2 border-yellow-400"
                >
                  <Send size={18} />
                </motion.button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default Chat;
