/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useCallback, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Trophy, 
  RotateCcw, 
  Play, 
  Pause, 
  Clock, 
  Zap, 
  AlertTriangle,
  ChevronLeft,
  Settings,
  HelpCircle,
  Flame,
  Wind,
  Droplets,
  Mountain
} from 'lucide-react';
import confetti from 'canvas-confetti';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

// --- Utility ---
function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

// --- Constants ---
const COLS = 6;
const ROWS = 10;
const INITIAL_ROWS = 4;
const TARGET_MIN = 10;
const TARGET_MAX = 30;
const TIME_MODE_LIMIT = 15; // seconds

type GameMode = 'classic' | 'time';

interface Block {
  id: string;
  value: number;
  isSelected: boolean;
  type: 'fire' | 'wind' | 'water' | 'earth';
}

const ELEMENT_COLORS = {
  fire: 'bg-red-500',
  wind: 'bg-emerald-400',
  water: 'bg-blue-500',
  earth: 'bg-amber-700'
};

const ELEMENT_ICONS = {
  fire: <Flame size={14} />,
  wind: <Wind size={14} />,
  water: <Droplets size={14} />,
  earth: <Mountain size={14} />
};

// --- Components ---

export default function App() {
  const [gameState, setGameState] = useState<'menu' | 'playing' | 'gameover'>('menu');
  const [mode, setMode] = useState<GameMode>('classic');
  const [grid, setGrid] = useState<(Block | null)[][]>([]);
  const [target, setTarget] = useState(0);
  const [score, setScore] = useState(0);
  const [highScore, setHighScore] = useState(0);
  const [timeLeft, setTimeLeft] = useState(TIME_MODE_LIMIT);
  const [isPaused, setIsPaused] = useState(false);
  const [selectedIndices, setSelectedIndices] = useState<{ r: number; c: number }[]>([]);

  const timerRef = useRef<NodeJS.Timeout | null>(null);

  const getRandomElement = (): 'fire' | 'wind' | 'water' | 'earth' => {
    const elements: ('fire' | 'wind' | 'water' | 'earth')[] = ['fire', 'wind', 'water', 'earth'];
    return elements[Math.floor(Math.random() * elements.length)];
  };

  // Initialize Game
  const initGame = useCallback((selectedMode: GameMode) => {
    const newGrid: (Block | null)[][] = Array.from({ length: ROWS }, () => Array(COLS).fill(null));
    
    // Fill initial rows from the bottom
    for (let r = ROWS - 1; r >= ROWS - INITIAL_ROWS; r--) {
      for (let c = 0; c < COLS; c++) {
        newGrid[r][c] = {
          id: Math.random().toString(36).substr(2, 9),
          value: Math.floor(Math.random() * 9) + 1,
          isSelected: false,
          type: getRandomElement()
        };
      }
    }

    setGrid(newGrid);
    setMode(selectedMode);
    setScore(0);
    setGameState('playing');
    setIsPaused(false);
    setSelectedIndices([]);
    generateNewTarget(newGrid);
    if (selectedMode === 'time') setTimeLeft(TIME_MODE_LIMIT);
  }, []);

  // Generate a new target sum
  const generateNewTarget = (currentGrid: (Block | null)[][]) => {
    const newTarget = Math.floor(Math.random() * (TARGET_MAX - TARGET_MIN + 1)) + TARGET_MIN;
    setTarget(newTarget);
  };

  // Add a new row at the bottom
  const addNewRow = useCallback(() => {
    setGrid(prev => {
      if (prev[0].some(cell => cell !== null)) {
        setGameState('gameover');
        return prev;
      }

      const newGrid = prev.map((row, r) => {
        if (r === 0) return Array(COLS).fill(null);
        return [...prev[r]];
      });

      for (let r = 0; r < ROWS - 1; r++) {
        newGrid[r] = [...prev[r + 1]];
      }

      newGrid[ROWS - 1] = Array.from({ length: COLS }, () => ({
        id: Math.random().toString(36).substr(2, 9),
        value: Math.floor(Math.random() * 9) + 1,
        isSelected: false,
        type: getRandomElement()
      }));

      return newGrid;
    });

    if (mode === 'time') setTimeLeft(TIME_MODE_LIMIT);
  }, [mode]);

  // Handle block selection
  const handleBlockClick = (r: number, c: number) => {
    if (isPaused || gameState !== 'playing') return;
    const block = grid[r][c];
    if (!block) return;

    const isAlreadySelected = selectedIndices.some(idx => idx.r === r && idx.c === c);
    let newSelected: { r: number; c: number }[] = [];

    if (isAlreadySelected) {
      newSelected = selectedIndices.filter(idx => !(idx.r === r && idx.c === c));
    } else {
      newSelected = [...selectedIndices, { r, c }];
    }

    setSelectedIndices(newSelected);

    const currentSum = newSelected.reduce((sum, idx) => sum + (grid[idx.r][idx.c]?.value || 0), 0);

    if (currentSum === target) {
      handleSuccess(newSelected);
    } else if (currentSum > target) {
      setSelectedIndices([]);
    }
  };

  const handleSuccess = (indices: { r: number; c: number }[]) => {
    setScore(prev => prev + (indices.length * 10));
    
    setGrid(prev => {
      const nextGrid = prev.map(row => [...row]);
      indices.forEach(({ r, c }) => {
        nextGrid[r][c] = null;
      });
      
      for (let c = 0; c < COLS; c++) {
        let emptyRow = ROWS - 1;
        for (let r = ROWS - 1; r >= 0; r--) {
          if (nextGrid[r][c] !== null) {
            const temp = nextGrid[r][c];
            nextGrid[r][c] = null;
            nextGrid[emptyRow][c] = temp;
            emptyRow--;
          }
        }
      }
      return nextGrid;
    });

    setSelectedIndices([]);
    generateNewTarget(grid);

    if (mode === 'classic') {
      addNewRow();
    } else {
      setTimeLeft(TIME_MODE_LIMIT);
    }
  };

  useEffect(() => {
    if (gameState === 'playing' && mode === 'time' && !isPaused) {
      timerRef.current = setInterval(() => {
        setTimeLeft(prev => {
          if (prev <= 1) {
            addNewRow();
            return TIME_MODE_LIMIT;
          }
          return prev - 1;
        });
      }, 1000);
    } else {
      if (timerRef.current) clearInterval(timerRef.current);
    }
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [gameState, mode, isPaused, addNewRow]);

  useEffect(() => {
    const saved = localStorage.getItem('naruto-sum-highscore');
    if (saved) setHighScore(parseInt(saved));
  }, []);

  useEffect(() => {
    if (score > highScore) {
      setHighScore(score);
      localStorage.setItem('naruto-sum-highscore', score.toString());
    }
  }, [score, highScore]);

  useEffect(() => {
    if (gameState === 'gameover') {
      confetti({
        particleCount: 150,
        spread: 100,
        colors: ['#FF9800', '#1A237E', '#D32F2F'],
        origin: { y: 0.6 }
      });
    }
  }, [gameState]);

  const currentSum = selectedIndices.reduce((sum, idx) => sum + (grid[idx.r][idx.c]?.value || 0), 0);

  return (
    <div className="min-h-screen bg-[#E0C9A6] text-[#1A237E] font-ninja selection:bg-[#FF9800] selection:text-white overflow-hidden">
      {/* Background Decorative Elements */}
      <div className="fixed inset-0 opacity-[0.05] pointer-events-none overflow-hidden">
         <div className="absolute top-[-10%] left-[-10%] w-[40%] h-[40%] border-[20px] border-[#1A237E] rounded-full" />
         <div className="absolute bottom-[-10%] right-[-10%] w-[40%] h-[40%] border-[20px] border-[#FF9800] rounded-full" />
         <div className="absolute top-[20%] right-[5%] w-24 h-24 border-4 border-[#D32F2F] rotate-45" />
      </div>

      <main className="relative max-w-md mx-auto min-h-screen flex flex-col p-4">
        
        {/* Header */}
        <header className="flex justify-between items-center mb-6 border-b-4 border-[#1A237E] pb-4">
          <div className="flex flex-col">
            <span className="text-[12px] font-bold uppercase tracking-widest opacity-70">查克拉量 (Score)</span>
            <span className="text-3xl font-black leading-none text-[#FF9800] drop-shadow-sm">{score.toString().padStart(6, '0')}</span>
          </div>
          <div className="flex flex-col items-end">
            <span className="text-[12px] font-bold uppercase tracking-widest opacity-70">火影记录 (Best)</span>
            <span className="text-2xl font-black leading-none text-[#1A237E]">{highScore.toString().padStart(6, '0')}</span>
          </div>
        </header>

        {gameState === 'menu' && (
          <div className="flex-1 flex flex-col justify-center items-center space-y-8">
            <motion.div 
              initial={{ scale: 0.8, rotate: -5, opacity: 0 }}
              animate={{ scale: 1, rotate: 0, opacity: 1 }}
              className="text-center relative"
            >
              <div className="absolute -top-12 -left-8 opacity-20 rotate-12">
                 <img src="https://api.iconify.design/ri:cloud-line.svg?color=%231a237e" width="80" alt="cloud" />
              </div>
              <h1 className="text-7xl font-black uppercase tracking-tighter leading-none mb-2 text-[#1A237E] drop-shadow-[4px_4px_0px_#FF9800]">
                忍法<br/>数字秘术
              </h1>
              <p className="font-manga font-bold text-lg text-[#D32F2F] mt-4">燃烧你的小宇宙，结印吧！</p>
            </motion.div>

            <div className="w-full space-y-4">
              <button 
                onClick={() => initGame('classic')}
                className="w-full group relative overflow-hidden border-4 border-[#1A237E] bg-[#FF9800] text-white py-5 font-black text-xl uppercase tracking-widest transition-all hover:bg-[#E65100] shadow-[6px_6px_0px_#1A237E] active:translate-x-1 active:translate-y-1 active:shadow-none"
              >
                <span className="relative z-10 flex items-center justify-center gap-3">
                  <Zap size={24} /> 下忍修行 (经典)
                </span>
              </button>
              <button 
                onClick={() => initGame('time')}
                className="w-full group relative overflow-hidden border-4 border-[#1A237E] bg-white text-[#1A237E] py-5 font-black text-xl uppercase tracking-widest transition-all hover:bg-[#F5F5F5] shadow-[6px_6px_0px_#1A237E] active:translate-x-1 active:translate-y-1 active:shadow-none"
              >
                <span className="relative z-10 flex items-center justify-center gap-3">
                  <Clock size={24} /> 中忍考试 (计时)
                </span>
              </button>
            </div>

            <div className="grid grid-cols-2 gap-4 w-full">
              <div className="p-4 bg-white/50 border-2 border-[#1A237E] rounded-none rotate-1 shadow-[4px_4px_0px_#1A237E]">
                <HelpCircle className="mx-auto mb-2 text-[#D32F2F]" size={24} />
                <p className="text-[12px] uppercase font-black text-[#1A237E] mb-1">忍术指南</p>
                <p className="text-xs leading-tight font-manga font-bold">点击数字凑齐目标和。不要让卷轴堆满屏幕！</p>
              </div>
              <div className="p-4 bg-white/50 border-2 border-[#1A237E] rounded-none -rotate-1 shadow-[4px_4px_0px_#1A237E]">
                <Trophy className="mx-auto mb-2 text-[#FF9800]" size={24} />
                <p className="text-[12px] uppercase font-black text-[#1A237E] mb-1">修行目标</p>
                <p className="text-xs leading-tight font-manga font-bold">经典模式：成功即进阶。计时模式：生死时速。</p>
              </div>
            </div>
          </div>
        )}

        {gameState === 'playing' && (
          <div className="flex-1 flex flex-col">
            {/* Game Info Bar */}
            <div className="flex justify-between items-end mb-6">
              <div className="flex flex-col">
                <span className="text-[12px] font-black uppercase tracking-widest opacity-70">结印需求 (Target)</span>
                <div className="flex items-baseline gap-3">
                  <span className="text-6xl font-black text-[#D32F2F] drop-shadow-sm">{target}</span>
                  <span className={cn(
                    "text-2xl font-bold transition-colors",
                    currentSum > target ? "text-red-600 animate-bounce" : "text-[#1A237E]"
                  )}>
                    / {currentSum}
                  </span>
                </div>
              </div>
              
              <div className="flex flex-col items-end gap-3">
                {mode === 'time' && (
                  <div className="flex flex-col items-end">
                    <span className="text-[12px] font-black uppercase tracking-widest opacity-70">考试剩余</span>
                    <div className={cn(
                      "text-3xl font-black",
                      timeLeft <= 5 ? "text-red-600 animate-pulse" : "text-[#1A237E]"
                    )}>
                      {timeLeft}秒
                    </div>
                  </div>
                )}
                <button 
                  onClick={() => setIsPaused(!isPaused)}
                  className="p-3 border-4 border-[#1A237E] bg-white hover:bg-[#FF9800] hover:text-white transition-colors shadow-[4px_4px_0px_#1A237E]"
                >
                  {isPaused ? <Play size={24} fill="currentColor" /> : <Pause size={24} fill="currentColor" />}
                </button>
              </div>
            </div>

            {/* Progress Bar (Time Mode) */}
            {mode === 'time' && (
              <div className="w-full h-3 bg-[#1A237E]/10 mb-6 border-2 border-[#1A237E] overflow-hidden">
                <motion.div 
                  className="h-full bg-[#FF9800]"
                  initial={{ width: '100%' }}
                  animate={{ width: `${(timeLeft / TIME_MODE_LIMIT) * 100}%` }}
                  transition={{ duration: 1, ease: "linear" }}
                />
              </div>
            )}

            {/* Game Grid */}
            <div className="relative flex-1 bg-[#F5F5DC] border-4 border-[#1A237E] grid grid-cols-6 gap-1 p-1 overflow-hidden shadow-[8px_8px_0px_#1A237E]">
              {grid.map((row, r) => (
                row.map((block, c) => (
                  <div key={`${r}-${c}`} className="aspect-square relative">
                    <AnimatePresence mode="popLayout">
                      {block && (
                        <motion.button
                          layoutId={block.id}
                          initial={{ scale: 0.5, rotate: -45, opacity: 0 }}
                          animate={{ 
                            scale: 1, 
                            rotate: 0,
                            opacity: 1,
                            backgroundColor: selectedIndices.some(idx => idx.r === r && idx.c === c) 
                              ? '#FF9800' 
                              : '#FFFFFF'
                          }}
                          exit={{ scale: 0, rotate: 90, opacity: 0 }}
                          onClick={() => handleBlockClick(r, c)}
                          className={cn(
                            "absolute inset-0.5 flex flex-col items-center justify-center border-2 border-[#1A237E] transition-all",
                            selectedIndices.some(idx => idx.r === r && idx.c === c) 
                              ? "text-white shadow-inner scale-95" 
                              : "text-[#1A237E] hover:border-[#FF9800] hover:translate-y-[-2px]"
                          )}
                        >
                          <span className="text-xl font-black leading-none">{block.value}</span>
                          <div className={cn("mt-1 opacity-40", selectedIndices.some(idx => idx.r === r && idx.c === c) ? "text-white opacity-100" : "")}>
                             {ELEMENT_ICONS[block.type]}
                          </div>
                        </motion.button>
                      )}
                    </AnimatePresence>
                  </div>
                ))
              ))}

              {/* Pause Overlay */}
              <AnimatePresence>
                {isPaused && (
                  <motion.div 
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    className="absolute inset-0 bg-[#E0C9A6]/90 backdrop-blur-sm z-20 flex flex-col items-center justify-center"
                  >
                    <h2 className="text-5xl font-black uppercase mb-8 text-[#1A237E] drop-shadow-[2px_2px_0px_#FF9800]">修行暂停</h2>
                    <button 
                      onClick={() => setIsPaused(false)}
                      className="px-12 py-4 bg-[#FF9800] text-white font-black text-xl uppercase tracking-widest border-4 border-[#1A237E] shadow-[6px_6px_0px_#1A237E]"
                    >
                      继续修行
                    </button>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            {/* Footer Controls */}
            <div className="mt-8 flex justify-between items-center">
              <button 
                onClick={() => setGameState('menu')}
                className="flex items-center gap-2 text-sm font-black uppercase text-[#1A237E] hover:text-[#FF9800] transition-colors"
              >
                <ChevronLeft size={18} /> 返回木叶村
              </button>
              <button 
                onClick={() => initGame(mode)}
                className="flex items-center gap-2 text-sm font-black uppercase text-[#1A237E] hover:text-[#D32F2F] transition-colors"
              >
                <RotateCcw size={18} /> 重新修行
              </button>
            </div>
          </div>
        )}

        {gameState === 'gameover' && (
          <motion.div 
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            className="flex-1 flex flex-col justify-center items-center text-center"
          >
            <div className="mb-8 relative">
              <div className="absolute -top-16 left-1/2 -translate-x-1/2 opacity-20">
                 <img src="https://api.iconify.design/ri:skull-line.svg?color=%23d32f2f" width="120" alt="skull" />
              </div>
              <h2 className="text-6xl font-black uppercase tracking-tighter mb-4 text-[#D32F2F] drop-shadow-[4px_4px_0px_#1A237E]">任务失败</h2>
              <p className="font-manga font-black text-xl text-[#1A237E]">查克拉耗尽，修行尚未成功...</p>
            </div>

            <div className="w-full bg-white border-4 border-[#1A237E] p-8 mb-8 space-y-6 shadow-[10px_10px_0px_#1A237E]">
              <div className="flex justify-between items-center border-b-2 border-[#1A237E]/20 pb-4">
                <span className="text-sm font-black uppercase tracking-widest text-[#1A237E]/60">本次查克拉</span>
                <span className="text-4xl font-black text-[#FF9800]">{score}</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-sm font-black uppercase tracking-widest text-[#1A237E]/60">最高记录</span>
                <span className="text-2xl font-black text-[#1A237E]">{highScore}</span>
              </div>
            </div>

            <div className="w-full space-y-4">
              <button 
                onClick={() => initGame(mode)}
                className="w-full bg-[#FF9800] text-white py-5 font-black text-xl uppercase tracking-widest border-4 border-[#1A237E] shadow-[6px_6px_0px_#1A237E] hover:bg-[#E65100] transition-colors"
              >
                再次挑战
              </button>
              <button 
                onClick={() => setGameState('menu')}
                className="w-full bg-white text-[#1A237E] py-5 font-black text-xl uppercase tracking-widest border-4 border-[#1A237E] shadow-[6px_6px_0px_#1A237E] hover:bg-[#F5F5F5] transition-colors"
              >
                返回主页
              </button>
            </div>
          </motion.div>
        )}

      </main>

      <style dangerouslySetInnerHTML={{ __html: `
        @keyframes jutsu {
          0% { transform: scale(1); filter: brightness(1); }
          50% { transform: scale(1.05); filter: brightness(1.2); }
          100% { transform: scale(1); filter: brightness(1); }
        }
        .jutsu-active {
          animation: jutsu 0.5s ease-in-out infinite;
        }
      `}} />
    </div>
  );
}
