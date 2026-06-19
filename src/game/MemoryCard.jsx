'use client';

import Image from 'next/image';
import { CARD_BACK } from './constants';

export default function MemoryCard({ card, onClick, disabled }) {
  const isFaceUp = card.isFlipped || card.isMatched;
  const isInteractive = !disabled && !card.isMatched && !card.isFlipped;
  const faceLabel = card.label || card.pairKey || 'card';

  return (
    <button
      type="button"
      onClick={() => onClick(card.id)}
      disabled={!isInteractive}
      className={[
        'memory-card-scene aspect-square w-full rounded-2xl outline-none',
        'focus-visible:ring-2 focus-visible:ring-indigo-400 focus-visible:ring-offset-2',
        isInteractive ? 'cursor-pointer' : 'cursor-default',
        card.isMatched ? 'opacity-90' : '',
      ].join(' ')}
      aria-label={isFaceUp ? `Matched card ${faceLabel}` : 'Hidden card'}
    >
      <div
        className={[
          'memory-card-inner h-full w-full',
          isFaceUp ? 'flipped' : '',
          card.isMatched ? 'matched' : '',
        ].join(' ')}
      >
        <div className="memory-card-face memory-card-back">
          {CARD_BACK.image ? (
            <Image
              src={CARD_BACK.image}
              alt=""
              width={80}
              height={80}
              className="memory-card-image"
              aria-hidden
            />
          ) : (
            <span className="text-2xl font-bold text-indigo-500/80 sm:text-3xl">
              {CARD_BACK.emoji || '?'}
            </span>
          )}
        </div>
        <div className="memory-card-face memory-card-front">
          {card.image ? (
            <Image
              src={card.image}
              alt={faceLabel}
              width={96}
              height={96}
              className="memory-card-image"
            />
          ) : (
            <span className="text-3xl sm:text-4xl" role="img" aria-hidden="true">
              {card.emoji}
            </span>
          )}
        </div>
      </div>
    </button>
  );
}
