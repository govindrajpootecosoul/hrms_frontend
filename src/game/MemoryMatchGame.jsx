'use client';

import { useCallback, useEffect, useState } from 'react';
import { Clock, Move, RotateCcw, Trophy } from 'lucide-react';
import Button from '@/components/common/Button';
import Confetti from './Confetti';
import MemoryCard from './MemoryCard';
import { CARD_SYMBOLS, FLIP_BACK_DELAY_MS, GRID_COLS } from './constants';
import { createDeck, formatTime, getBestScore, saveBestScore } from './utils';
import './memory-match.css';

export default function MemoryMatchGame({ storageKey = 'memoryMatch_best' }) {
  const [cards, setCards] = useState(() => createDeck(CARD_SYMBOLS));
  const [isLocked, setIsLocked] = useState(false);
  const [moves, setMoves] = useState(0);
  const [seconds, setSeconds] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [hasWon, setHasWon] = useState(false);
  const [bestScore, setBestScore] = useState(null);

  useEffect(() => {
    setBestScore(getBestScore(storageKey));
  }, [storageKey]);

  useEffect(() => {
    if (!isPlaying || hasWon) return undefined;
    const timerId = setInterval(() => {
      setSeconds((prev) => prev + 1);
    }, 1000);
    return () => clearInterval(timerId);
  }, [isPlaying, hasWon]);

  useEffect(() => {
    if (moves === 0 || hasWon) return;
    if (!cards.every((card) => card.isMatched)) return;

    setHasWon(true);
    setIsPlaying(false);
    const updatedBest = saveBestScore(storageKey, moves, seconds);
    setBestScore(updatedBest);
  }, [cards, moves, seconds, hasWon, storageKey]);

  const resetGame = useCallback(() => {
    setCards(createDeck(CARD_SYMBOLS));
    setIsLocked(false);
    setMoves(0);
    setSeconds(0);
    setIsPlaying(false);
    setHasWon(false);
  }, []);

  const handleCardClick = useCallback(
    (clickedId) => {
      if (isLocked || hasWon) return;

      setCards((prev) => {
        const clicked = prev.find((card) => card.id === clickedId);
        if (!clicked || clicked.isMatched || clicked.isFlipped) return prev;

        const openCards = prev.filter((card) => card.isFlipped && !card.isMatched);
        if (openCards.length >= 2) return prev;

        const next = prev.map((card) =>
          card.id === clickedId ? { ...card, isFlipped: true } : card
        );

        const flipped = next.filter((card) => card.isFlipped && !card.isMatched);

        if (flipped.length === 1) {
          setIsPlaying(true);
        }

        if (flipped.length === 2) {
          setIsLocked(true);
          setMoves((m) => m + 1);

          const [first, second] = flipped;

          setTimeout(() => {
            if (first.symbol === second.symbol) {
              setCards((current) =>
                current.map((card) =>
                  card.id === first.id || card.id === second.id
                    ? { ...card, isMatched: true, isFlipped: true }
                    : card
                )
              );
            } else {
              setCards((current) =>
                current.map((card) =>
                  card.id === first.id || card.id === second.id
                    ? { ...card, isFlipped: false }
                    : card
                )
              );
            }
            setIsLocked(false);
          }, FLIP_BACK_DELAY_MS);
        }

        return next;
      });
    },
    [isLocked, hasWon]
  );

  return (
    <div className="relative">
      <Confetti active={hasWon} />

      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700">
            <Move className="h-3.5 w-3.5 text-indigo-500" />
            Moves: {moves}
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700">
            <Clock className="h-3.5 w-3.5 text-indigo-500" />
            Time: {formatTime(seconds)}
          </span>
        </div>

        <Button
          size="sm"
          onClick={resetGame}
          className="bg-slate-100 text-slate-800 hover:bg-slate-200"
          icon={<RotateCcw className="h-4 w-4" />}
        >
          New game
        </Button>
      </div>

      {bestScore && (
        <div className="mb-4 flex items-center gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-medium text-amber-800">
          <Trophy className="h-4 w-4 shrink-0" />
          Best: {bestScore.moves} moves in {formatTime(bestScore.timeSeconds)}
        </div>
      )}

      {hasWon && (
        <div className="memory-win-banner mb-4 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-center text-sm font-semibold text-emerald-800">
          You won in {moves} moves and {formatTime(seconds)}!
        </div>
      )}

      <div
        className="grid gap-2 sm:gap-3"
        style={{ gridTemplateColumns: `repeat(${GRID_COLS}, minmax(0, 1fr))` }}
      >
        {cards.map((card) => (
          <MemoryCard
            key={card.id}
            card={card}
            onClick={handleCardClick}
            disabled={isLocked || hasWon}
          />
        ))}
      </div>

      <p className="mt-4 text-center text-xs text-slate-500">
        Flip two cards at a time. Match all pairs with the fewest moves.
      </p>
    </div>
  );
}
