import { apiUrl } from '../lib/api';
import { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  Brain,
  Hand,
  HelpCircle,
  Music,
  RotateCcw,
  Timer,
  Trophy,
} from 'lucide-react';
import { NiboViewport3D } from './NiboViewport3D';
import {
  type DifficultyLevel,
  type GameId,
  type GameScore,
  type NiboEmotion,
  type ServerStatus,
  type UserProfile,
} from '../types/nibo';
import { getText, isRtl } from '../i18n/translations';
import { playNiboChirp, playTone } from '../lib/sound';

interface GamesCenterProps {
  profile: UserProfile;
  scores: GameScore[];
  serverStatus: ServerStatus | null;
  onFinishGame: (
    gameId: GameId,
    difficulty: DifficultyLevel,
    score: number,
    xpEarned: number,
    outcome: 'win' | 'loss' | 'draw' | 'complete'
  ) => Promise<void>;
}

const WORD_BANK: Record<string, Array<{ word: string; clue: string }>> = {
  en: [
    { word: 'ROBOT', clue: 'A helpful machine with circuits and glowing eyes—like me!' },
    { word: 'STAR', clue: 'Shines brightly in the night sky far away.' },
    { word: 'MUSIC', clue: 'Melodies and beats that make me want to dance.' },
    { word: 'OCEAN', clue: 'Deep salty water covering most of Earth.' },
    { word: 'BOOK', clue: 'Pages full of stories, facts, or adventures.' },
  ],
  fr: [
    { word: 'ROBOT', clue: 'Une machine amicale avec des capteurs et des yeux brillants.' },
    { word: 'ETOILE', clue: 'Elle brille dans le ciel la nuit.' },
    { word: 'MUSIQUE', clue: 'Des rythmes et mélodies pour danser.' },
    { word: 'LIVRE', clue: 'Des pages remplies d’histoires.' },
  ],
  ar: [
    { word: 'روبوت', clue: 'آلة ذكية لطيفة لها عيون مضيئة مثلي.' },
    { word: 'نجمة', clue: 'تلمع في السماء ليلاً بعيداً عن الأرض.' },
    { word: 'كتاب', clue: 'صفحات مليئة بالقصص والمعرفة.' },
    { word: 'موسيقى', clue: 'أنغام وإيقاعات تجعلني أرقص.' },
  ],
  aeb: [
    { word: 'روبوت', clue: 'ماكينة صغيرة ومزيانة كيفي عندها عيون تضوي.' },
    { word: 'بحر', clue: 'ماء مالح وواسع نحبو نمشولو في الصيف.' },
    { word: 'كتاب', clue: 'أوراق فيها حكايات ومعلومات.' },
    { word: 'قمرة', clue: 'تضوي علينا في الليل في السماء.' },
  ],
};

export function GamesCenterScreen({ profile, scores, serverStatus, onFinishGame }: GamesCenterProps) {
  const [activeGame, setActiveGame] = useState<GameId | null>(null);
  const [difficulty, setDifficulty] = useState<DifficultyLevel>('easy');
  const [emotion, setEmotion] = useState<NiboEmotion>('happy');
  const [result, setResult] = useState<{ score: number; xp: number; outcome: 'win' | 'loss' | 'draw' | 'complete'; note: string } | null>(null);
  const t = (k: string) => getText(profile.language, k);
  const rtl = isRtl(profile.language);

  const finalize = async (
    gameId: GameId,
    score: number,
    xp: number,
    outcome: 'win' | 'loss' | 'draw' | 'complete',
    note: string
  ) => {
    setResult({ score, xp, outcome, note });
    setEmotion(outcome === 'loss' ? 'curious' : 'excited');
    playNiboChirp(outcome === 'loss' ? 'miss' : 'win');
    await onFinishGame(gameId, difficulty, score, xp, outcome);
  };

  const resetToHub = () => {
    setActiveGame(null);
    setResult(null);
    setEmotion('happy');
  };

  const GAMES: Array<{ id: GameId; title: string; desc: string; icon: typeof Hand }> = [
    { id: 'rps', title: t('game_rps'), desc: t('game_rps_desc'), icon: Hand },
    { id: 'memory', title: t('game_memory'), desc: t('game_memory_desc'), icon: Brain },
    { id: 'guess_word', title: t('game_guess_word'), desc: t('game_guess_word_desc'), icon: HelpCircle },
    { id: 'reaction', title: t('game_reaction'), desc: t('game_reaction_desc'), icon: Timer },
    { id: 'rhythm', title: t('game_rhythm'), desc: t('game_rhythm_desc'), icon: Music },
  ];

  const bestFor = (id: GameId) =>
    scores.filter((s) => s.gameId === id).reduce((max, s) => Math.max(max, s.score), 0);

  return (
    <div dir={rtl ? 'rtl' : 'ltr'} className="w-full max-w-6xl mx-auto px-4 py-5 pb-24 lg:pb-10 space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight">{t('games_title')}</h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">{t('games_subtitle')}</p>
        </div>
        {!activeGame ? (
          <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-200/70 dark:bg-slate-800/80">
            {(['easy', 'medium', 'hard'] as DifficultyLevel[]).map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => setDifficulty(d)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium capitalize transition-colors ${
                  difficulty === d
                    ? 'bg-white dark:bg-[#111827] text-[#0B1220] dark:text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                {d}
              </button>
            ))}
          </div>
        ) : (
          <button
            type="button"
            onClick={resetToHub}
            className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-medium flex items-center gap-2 hover:bg-slate-100 dark:hover:bg-slate-800 min-h-[40px]"
          >
            <ArrowLeft className={`w-4 h-4 ${rtl ? 'rotate-180' : ''}`} />
            {t('games_back')}
          </button>
        )}
      </div>

      {!activeGame ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {GAMES.map((g) => {
            const Icon = g.icon;
            const best = bestFor(g.id);
            return (
              <div
                key={g.id}
                className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-3xl p-6 flex flex-col justify-between gap-5"
              >
                <div>
                  <div className="w-11 h-11 rounded-2xl bg-[#06B6D4]/12 text-[#0891B2] dark:text-[#22D3EE] flex items-center justify-center">
                    <Icon className="w-5 h-5" />
                  </div>
                  <h2 className="font-display text-lg font-semibold mt-4">{g.title}</h2>
                  <p className="text-sm text-slate-600 dark:text-slate-400 mt-1 leading-relaxed">{g.desc}</p>
                </div>
                <div className="flex items-center justify-between pt-3 border-t border-slate-100 dark:border-slate-800">
                  <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                    Best: {best}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setActiveGame(g.id);
                      setResult(null);
                      setEmotion('curious');
                    }}
                    className="px-4 py-2 rounded-xl bg-[#0891B2] hover:bg-[#06B6D4] text-white text-xs font-semibold min-h-[40px] transition-colors"
                  >
                    {t('games_play')}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
          {/* Side 3D Reaction Window */}
          <div className="lg:col-span-4 h-56 lg:h-[420px] rounded-3xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827]">
            <NiboViewport3D
              emotion={emotion}
              bodyColor={profile.equippedBodyColor}
              accentColor={profile.equippedAccentColor}
              hat={profile.equippedHat}
              glasses={profile.equippedGlasses}
              accessory={profile.equippedAccessory}
              outfit={profile.equippedOutfit}
              roomTheme={profile.activeRoom}
              roomLighting={profile.roomLighting}
              roomFurniture={profile.roomFurniture}
              compact
              interactive={false}
              cameraPreset="closeup"
            />
          </div>

          {/* Active Game Panel */}
          <div className="lg:col-span-8 bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-3xl p-6 flex flex-col justify-between min-h-[360px]">
            {result ? (
              <div className="flex-1 flex flex-col items-center justify-center text-center py-6 space-y-4">
                <div className="w-14 h-14 rounded-2xl bg-[#06B6D4]/15 text-[#0891B2] dark:text-[#22D3EE] flex items-center justify-center">
                  <Trophy className="w-7 h-7" />
                </div>
                <h2 className="font-display text-2xl font-bold capitalize">{result.outcome}</h2>
                <p className="text-sm text-slate-600 dark:text-slate-300 max-w-md">{result.note}</p>
                <div className="flex items-center gap-6 text-sm font-medium tabular-nums pt-2">
                  <span>{t('games_score')}: {result.score}</span>
                  <span aria-hidden="true">·</span>
                  <span className="text-[#0891B2] dark:text-[#22D3EE]">+{result.xp} XP</span>
                </div>
                <div className="flex items-center gap-3 pt-4">
                  <button
                    type="button"
                    onClick={() => {
                      setResult(null);
                      setEmotion('curious');
                    }}
                    className="px-5 py-2.5 rounded-xl bg-[#0891B2] hover:bg-[#06B6D4] text-white text-sm font-semibold flex items-center gap-2 min-h-[44px]"
                  >
                    <RotateCcw className="w-4 h-4" />
                    {t('games_replay')}
                  </button>
                  <button
                    type="button"
                    onClick={resetToHub}
                    className="px-5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-medium min-h-[44px]"
                  >
                    {t('games_back')}
                  </button>
                </div>
              </div>
            ) : (
              <>
                {activeGame === 'rps' && (
                  <RockPaperScissorsGame
                    difficulty={difficulty}
                    onEmotion={setEmotion}
                    onDone={(s, xp, o, n) => void finalize('rps', s, xp, o, n)}
                  />
                )}
                {activeGame === 'memory' && (
                  <MemorySequenceGame
                    difficulty={difficulty}
                    onEmotion={setEmotion}
                    onDone={(s, xp, o, n) => void finalize('memory', s, xp, o, n)}
                  />
                )}
                {activeGame === 'guess_word' && (
                  <GuessWordGame
                    language={profile.language}
                    difficulty={difficulty}
                    aiConfigured={Boolean(serverStatus?.geminiConfigured)}
                    onEmotion={setEmotion}
                    onDone={(s, xp, o, n) => void finalize('guess_word', s, xp, o, n)}
                  />
                )}
                {activeGame === 'reaction' && (
                  <ReactionChallengeGame
                    difficulty={difficulty}
                    onEmotion={setEmotion}
                    onDone={(s, xp, o, n) => void finalize('reaction', s, xp, o, n)}
                  />
                )}
                {activeGame === 'rhythm' && (
                  <RhythmDanceGame
                    difficulty={difficulty}
                    onEmotion={setEmotion}
                    onDone={(s, xp, o, n) => void finalize('rhythm', s, xp, o, n)}
                  />
                )}
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

// === Game 1: Rock Paper Scissors ===
function RockPaperScissorsGame({
  difficulty,
  onEmotion,
  onDone,
}: {
  difficulty: DifficultyLevel;
  onEmotion: (e: NiboEmotion) => void;
  onDone: (score: number, xp: number, outcome: 'win' | 'loss' | 'draw', note: string) => void;
}) {
  const choices = ['rock', 'paper', 'scissors'] as const;
  const [round, setRound] = useState(1);
  const [userWins, setUserWins] = useState(0);
  const [niboWins, setNiboWins] = useState(0);
  const [lastSummary, setLastSummary] = useState('Pick Rock, Paper, or Scissors. Best of 3 rounds!');

  const play = (pick: (typeof choices)[number]) => {
    const niboPick = choices[Math.floor(Math.random() * 3)];
    let uNext = userWins;
    let nNext = niboWins;
    let msg = '';
    if (pick === niboPick) {
      msg = `Tie! We both chose ${pick}.`;
      onEmotion('surprised');
      playNiboChirp('tap');
    } else if (
      (pick === 'rock' && niboPick === 'scissors') ||
      (pick === 'paper' && niboPick === 'rock') ||
      (pick === 'scissors' && niboPick === 'paper')
    ) {
      uNext += 1;
      msg = `You beat my ${niboPick} with ${pick}!`;
      onEmotion('laughing');
      playNiboChirp('happy');
    } else {
      nNext += 1;
      msg = `My ${niboPick} beat your ${pick}!`;
      onEmotion('excited');
      playNiboChirp('curious');
    }
    setUserWins(uNext);
    setNiboWins(nNext);
    setLastSummary(msg);

    if (round >= 3) {
      const mult = difficulty === 'hard' ? 2 : difficulty === 'medium' ? 1.5 : 1;
      const outcome = uNext > nNext ? 'win' : uNext < nNext ? 'loss' : 'draw';
      const score = uNext * 50 + (outcome === 'win' ? 50 : 0);
      const xp = Math.round((outcome === 'win' ? 40 : outcome === 'draw' ? 25 : 15) * mult);
      setTimeout(() => onDone(score, xp, outcome, `Final score: You ${uNext} — NIBO ${nNext}. ${msg}`), 650);
    } else {
      setRound((r) => r + 1);
    }
  };

  return (
    <div className="flex flex-col justify-between h-full space-y-6">
      <div>
        <h2 className="font-display text-xl font-bold">Rock Paper Scissors</h2>
        <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">Round {round} of 3 · You {userWins} — NIBO {niboWins}</p>
        <p className="mt-5 text-base font-medium">{lastSummary}</p>
      </div>
      <div className="grid grid-cols-3 gap-3">
        {choices.map((c) => (
          <button
            key={c}
            type="button"
            onClick={() => play(c)}
            className="py-5 px-3 rounded-2xl border border-slate-200 dark:border-slate-700 hover:border-[#06B6D4] hover:bg-[#06B6D4]/8 text-sm font-semibold capitalize transition-colors min-h-[72px]"
          >
            {c}
          </button>
        ))}
      </div>
    </div>
  );
}

// === Game 2: Memory Challenge ===
function MemorySequenceGame({
  difficulty,
  onEmotion,
  onDone,
}: {
  difficulty: DifficultyLevel;
  onEmotion: (e: NiboEmotion) => void;
  onDone: (score: number, xp: number, outcome: 'win' | 'loss', note: string) => void;
}) {
  const pads = [
    { id: 0, label: 'Cyan', color: 'bg-[#06B6D4]', freq: 392 },
    { id: 1, label: 'Purple', color: 'bg-[#7C3AED]', freq: 493.88 },
    { id: 2, label: 'Navy', color: 'bg-[#334155]', freq: 587.33 },
    { id: 3, label: 'Sky', color: 'bg-[#38BDF8]', freq: 659.25 },
  ];
  const targetLen = difficulty === 'hard' ? 6 : difficulty === 'medium' ? 5 : 4;
  const [seq, setSeq] = useState<number[]>([]);
  const [inputIdx, setInputIdx] = useState(0);
  const [litPad, setLitPad] = useState<number | null>(null);
  const [phase, setPhase] = useState<'idle' | 'showing' | 'input'>('idle');
  const [round, setRound] = useState(0);

  const showSequence = (nextSeq: number[]) => {
    setPhase('showing');
    onEmotion('thinking');
    const stepMs = difficulty === 'hard' ? 480 : 620;
    nextSeq.forEach((padId, i) => {
      setTimeout(() => {
        setLitPad(padId);
        playTone(pads[padId].freq, 0.22, 'sine', 0.08);
        setTimeout(() => setLitPad(null), stepMs * 0.55);
      }, i * stepMs + 250);
    });
    setTimeout(() => {
      setPhase('input');
      setInputIdx(0);
      onEmotion('listening');
    }, nextSeq.length * stepMs + 350);
  };

  const startRound = (prev: number[]) => {
    const next = [...prev, Math.floor(Math.random() * 4)];
    setSeq(next);
    setRound(next.length);
    showSequence(next);
  };

  const handlePad = (id: number) => {
    if (phase !== 'input') return;
    setLitPad(id);
    playTone(pads[id].freq, 0.16, 'sine', 0.08);
    setTimeout(() => setLitPad(null), 160);

    if (seq[inputIdx] !== id) {
      const score = Math.max(0, (round - 1) * 40);
      onDone(score, Math.max(10, (round - 1) * 12), 'loss', `Reached sequence length ${round}.`);
      return;
    }

    if (inputIdx + 1 === seq.length) {
      if (seq.length >= targetLen) {
        onDone(targetLen * 60, 45 + targetLen * 5, 'win', `Cleared all ${targetLen} memory steps!`);
      } else {
        setTimeout(() => startRound(seq), 450);
      }
    } else {
      setInputIdx((x) => x + 1);
    }
  };

  return (
    <div className="flex flex-col justify-between h-full space-y-5">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h2 className="font-display text-xl font-bold">Memory Challenge</h2>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            {phase === 'idle'
              ? `Repeat a glowing sequence up to ${targetLen} steps.`
              : phase === 'showing'
                ? 'Watch carefully...'
                : `Your turn! Step ${inputIdx + 1} of ${seq.length}`}
          </p>
        </div>
        {phase === 'idle' && (
          <button
            type="button"
            onClick={() => startRound([])}
            className="px-4 py-2 rounded-xl bg-[#0891B2] text-white text-xs font-semibold min-h-[40px]"
          >
            Start
          </button>
        )}
      </div>
      <div className="grid grid-cols-2 gap-3 flex-1">
        {pads.map((p) => (
          <button
            key={p.id}
            type="button"
            disabled={phase !== 'input'}
            onClick={() => handlePad(p.id)}
            className={`rounded-2xl text-white font-semibold text-sm transition-all min-h-[92px] ${p.color} ${
              litPad === p.id ? 'brightness-125 scale-[0.97] ring-4 ring-white/70' : 'opacity-80 hover:opacity-100'
            } disabled:cursor-default`}
          >
            {p.label}
          </button>
        ))}
      </div>
    </div>
  );
}

// === Game 3: Guess the Word ===
function GuessWordGame({
  language,
  difficulty,
  aiConfigured,
  onEmotion,
  onDone,
}: {
  language: string;
  difficulty: DifficultyLevel;
  aiConfigured: boolean;
  onEmotion: (e: NiboEmotion) => void;
  onDone: (score: number, xp: number, outcome: 'win' | 'loss', note: string) => void;
}) {
  const bank = WORD_BANK[language] || WORD_BANK.en;
  const [target] = useState(() => bank[Math.floor(Math.random() * bank.length)]);
  const [clue, setClue] = useState(target.clue);
  const [guess, setGuess] = useState('');
  const [triesLeft, setTriesLeft] = useState(difficulty === 'hard' ? 3 : 4);
  const [feedback, setFeedback] = useState('');
  const [loadingHint, setLoadingHint] = useState(false);

  const askAiHint = async () => {
    setLoadingHint(true);
    try {
      const res = await fetch(apiUrl('/api/word-clue'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ word: target.word, language, difficulty }),
      });
      if (res.ok) {
        const d = (await res.json()) as { clue?: string };
        if (d.clue) setClue(d.clue);
      }
    } finally {
      setLoadingHint(false);
    }
  };

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = guess.trim().toUpperCase();
    if (!clean) return;
    setGuess('');
    if (clean === target.word.toUpperCase()) {
      onDone(triesLeft * 50 + 50, 45, 'win', `You guessed "${target.word}" with ${triesLeft} tries left!`);
    } else {
      const rem = triesLeft - 1;
      setTriesLeft(rem);
      onEmotion('thinking');
      playNiboChirp('miss');
      if (rem <= 0) {
        onDone(10, 15, 'loss', `The secret word was "${target.word}".`);
      } else {
        setFeedback(`Not quite! First letter is "${target.word[0]}". ${rem} tries left.`);
      }
    }
  };

  return (
    <form onSubmit={submit} className="flex flex-col justify-between h-full space-y-5">
      <div className="space-y-3">
        <div className="flex items-center justify-between gap-3">
          <h2 className="font-display text-xl font-bold">Guess the Word</h2>
          <span className="text-xs text-slate-500 tabular-nums">{triesLeft} tries left</span>
        </div>
        <p className="text-base text-slate-700 dark:text-slate-200 leading-relaxed bg-slate-50 dark:bg-slate-900 p-4 rounded-2xl border border-slate-200/70 dark:border-slate-800">
          {clue}
        </p>
        <p className="text-xs text-slate-500">Word length: {target.word.length} letters</p>
        {feedback && <p className="text-sm text-amber-600 dark:text-amber-400">{feedback}</p>}
      </div>
      <div className="space-y-3">
        <div className="flex gap-2">
          <input
            type="text"
            value={guess}
            onChange={(e) => setGuess(e.target.value)}
            placeholder="Type your guess..."
            className="flex-1 px-4 py-3 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-sm"
          />
          <button
            type="submit"
            className="px-5 py-3 rounded-xl bg-[#0891B2] text-white text-sm font-semibold min-h-[44px]"
          >
            Guess
          </button>
        </div>
        {aiConfigured && (
          <button
            type="button"
            disabled={loadingHint}
            onClick={() => void askAiHint()}
            className="text-xs text-[#0891B2] dark:text-[#22D3EE] underline"
          >
            {loadingHint ? 'Thinking of a fresh clue...' : 'Ask NIBO for a live Gemini clue'}
          </button>
        )}
      </div>
    </form>
  );
}

// === Game 4: Reaction Challenge ===
function ReactionChallengeGame({
  difficulty,
  onEmotion,
  onDone,
}: {
  difficulty: DifficultyLevel;
  onEmotion: (e: NiboEmotion) => void;
  onDone: (score: number, xp: number, outcome: 'win' | 'complete', note: string) => void;
}) {
  const [stage, setStage] = useState<'idle' | 'waiting' | 'go'>('idle');
  const [times, setTimes] = useState<number[]>([]);
  const [message, setMessage] = useState('Tap Start, wait for Cyan, then tap immediately! (3 rounds)');
  const goAtRef = useRef(0);
  const timerRef = useRef<number | null>(null);

  useEffect(() => () => { if (timerRef.current) clearTimeout(timerRef.current); }, []);

  const scheduleNext = () => {
    setStage('waiting');
    onEmotion('listening');
    setMessage('Wait for the cyan signal...');
    const delay = 1100 + Math.random() * (difficulty === 'hard' ? 1800 : 2400);
    timerRef.current = window.setTimeout(() => {
      goAtRef.current = performance.now();
      setStage('go');
      onEmotion('surprised');
      playTone(880, 0.08, 'sine', 0.07);
      setMessage('TAP NOW!');
    }, delay);
  };

  const handleTap = () => {
    if (stage === 'idle') {
      scheduleNext();
      return;
    }
    if (stage === 'waiting') {
      if (timerRef.current) clearTimeout(timerRef.current);
      setStage('idle');
      setMessage('Too early! Tap to try this round again.');
      playNiboChirp('miss');
      return;
    }
    const ms = Math.round(performance.now() - goAtRef.current);
    playNiboChirp('tap');
    const nextTimes = [...times, ms];
    setTimes(nextTimes);
    if (nextTimes.length >= 3) {
      const avg = Math.round(nextTimes.reduce((a, b) => a + b, 0) / nextTimes.length);
      const score = Math.max(20, 600 - avg);
      const xp = avg < 320 ? 50 : avg < 480 ? 35 : 22;
      onDone(score, xp, avg < 380 ? 'win' : 'complete', `Average reaction: ${avg} ms (${nextTimes.join(' / ')} ms).`);
    } else {
      setMessage(`${ms} ms! Round ${nextTimes.length + 1} coming up...`);
      setStage('waiting');
      timerRef.current = window.setTimeout(() => scheduleNext(), 700);
    }
  };

  return (
    <div className="flex flex-col justify-between h-full space-y-5">
      <div>
        <h2 className="font-display text-xl font-bold">Reaction Challenge</h2>
        <p className="text-sm text-slate-500 dark:text-slate-400 mt-1 tabular-nums">
          Round {Math.min(3, times.length + 1)} / 3
          {times.length > 0 ? ` · Last: ${times[times.length - 1]} ms` : ''}
        </p>
      </div>
      <button
        type="button"
        onClick={handleTap}
        className={`w-full flex-1 min-h-[200px] rounded-3xl text-lg font-display font-bold transition-colors ${
          stage === 'go'
            ? 'bg-[#06B6D4] text-white'
            : stage === 'waiting'
              ? 'bg-slate-800 text-slate-200'
              : 'bg-slate-100 dark:bg-slate-800 text-[#0B1220] dark:text-white border-2 border-dashed border-slate-300 dark:border-slate-600'
        }`}
      >
        {message}
      </button>
    </div>
  );
}

// === Game 5: Rhythm & Dance ===
function RhythmDanceGame({
  difficulty,
  onEmotion,
  onDone,
}: {
  difficulty: DifficultyLevel;
  onEmotion: (e: NiboEmotion) => void;
  onDone: (score: number, xp: number, outcome: 'win' | 'complete', note: string) => void;
}) {
  const lanes = [
    { id: 0, label: 'Left', note: 261.63 },
    { id: 1, label: 'Hop', note: 329.63 },
    { id: 2, label: 'Spin', note: 392.0 },
    { id: 3, label: 'Wave', note: 523.25 },
  ];
  const totalBeats = difficulty === 'hard' ? 12 : difficulty === 'medium' ? 10 : 8;
  const tempoMs = difficulty === 'hard' ? 560 : difficulty === 'medium' ? 680 : 820;

  const [running, setRunning] = useState(false);
  const [beatIndex, setBeatIndex] = useState(0);
  const [activeLane, setActiveLane] = useState<number | null>(null);
  const [hits, setHits] = useState(0);
  const scoredBeatRef = useRef(-1);
  const intervalRef = useRef<number | null>(null);

  useEffect(() => () => { if (intervalRef.current) clearInterval(intervalRef.current); }, []);

  const start = () => {
    setRunning(true);
    setHits(0);
    setBeatIndex(0);
    scoredBeatRef.current = -1;
    onEmotion('dancing');
    let step = 0;

    const triggerBeat = () => {
      if (step >= totalBeats) {
        if (intervalRef.current) clearInterval(intervalRef.current);
        setRunning(false);
        setActiveLane(null);
        return;
      }
      const lane = Math.floor(Math.random() * 4);
      setActiveLane(lane);
      setBeatIndex(step + 1);
      playTone(lanes[lane].note, 0.14, 'triangle', 0.06);
      step += 1;
    };

    triggerBeat();
    intervalRef.current = window.setInterval(triggerBeat, tempoMs);
  };

  useEffect(() => {
    if (!running && beatIndex >= totalBeats) {
      const score = hits * 35;
      const ratio = hits / totalBeats;
      onDone(score, Math.max(15, Math.round(ratio * 55)), ratio >= 0.7 ? 'win' : 'complete', `Hit ${hits} of ${totalBeats} dance beats!`);
    }
  }, [running, beatIndex, totalBeats, hits]);

  const hitLane = (id: number) => {
    if (!running || activeLane === null) return;
    if (scoredBeatRef.current === beatIndex) return;
    scoredBeatRef.current = beatIndex;
    if (id === activeLane) {
      setHits((h) => h + 1);
      playTone(lanes[id].note * 1.5, 0.12, 'sine', 0.09);
      onEmotion('excited');
    } else {
      playTone(180, 0.1, 'sawtooth', 0.04);
      onEmotion('curious');
    }
  };

  return (
    <div className="flex flex-col justify-between h-full space-y-5">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h2 className="font-display text-xl font-bold">Rhythm & Dance</h2>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1 tabular-nums">
            {running ? `Beat ${beatIndex} / ${totalBeats} · Hits: ${hits}` : 'Tap each lit pad on beat while NIBO dances!'}
          </p>
        </div>
        {!running && (
          <button
            type="button"
            onClick={start}
            className="px-4 py-2 rounded-xl bg-[#7C3AED] hover:bg-[#6D28D9] text-white text-xs font-semibold min-h-[40px]"
          >
            Start Dance
          </button>
        )}
      </div>
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 flex-1">
        {lanes.map((lane) => {
          const isLit = activeLane === lane.id;
          return (
            <button
              key={lane.id}
              type="button"
              onClick={() => hitLane(lane.id)}
              className={`rounded-2xl font-display text-base font-bold min-h-[120px] transition-all border ${
                isLit
                  ? 'bg-[#7C3AED] text-white border-[#A78BFA] scale-[0.98]'
                  : 'bg-slate-50 dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
              }`}
            >
              {lane.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}
