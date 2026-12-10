import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { WORDLISTS, WORD_MEANINGS } from "@/lib/word-data";

type WordLength = keyof typeof WORDLISTS;
type Difficulty = "easy" | "medium" | "tough";
type TileState = "correct" | "present" | "absent";
type Guess = { word: string; result: TileState[] };
type OwlMood = "watching" | "smug" | "offended";

const KEY_ROWS = ["qwertyuiop".split(""), "asdfghjkl".split(""), ["enter", ..."zxcvbnm".split(""), "back"]];

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "WhatTheWord — A little word game with attitude" },
      { name: "description", content: "Guess the word before the owl judges you. Pick your letter count and difficulty in this quirky little word game." },
      { property: "og:title", content: "WhatTheWord — A little word game with attitude" },
      { property: "og:description", content: "Guess the word before the owl judges you. Pick your letter count and difficulty in this quirky little word game." },
      { property: "og:type", content: "website" },
      { property: "og:url", content: "https://screenshot-mirror-704.lovable.app/" },
      { property: "og:image", content: "https://screenshot-mirror-704.lovable.app/__l5e/assets-v1/90d4b1f4-168d-4f4a-9e64-e82c59a07675/social-preview.png" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "twitter:image", content: "https://screenshot-mirror-704.lovable.app/__l5e/assets-v1/90d4b1f4-168d-4f4a-9e64-e82c59a07675/social-preview.png" },
    ],
    links: [
      { rel: "preconnect", href: "https://fonts.googleapis.com" },
      { rel: "preconnect", href: "https://fonts.gstatic.com", crossOrigin: "anonymous" },
      { rel: "stylesheet", href: "https://fonts.googleapis.com/css2?family=Baloo+2:wght@600;700;800&family=Nunito:wght@500;600;700;800&display=swap" },
    ],
  }),
  component: WhatTheWord,
});

function scoreGuess(guess: string, answer: string, length: number): TileState[] {
  const result: TileState[] = Array(length).fill("absent");
  const answerLetters = answer.split("");
  const guessLetters = guess.split("");
  const used = Array(length).fill(false);

  for (let i = 0; i < length; i++) {
    if (guessLetters[i] === answerLetters[i]) {
      result[i] = "correct";
      used[i] = true;
    }
  }
  for (let i = 0; i < length; i++) {
    if (result[i] === "correct") continue;
    const match = answerLetters.findIndex((letter, index) => letter === guessLetters[i] && !used[index]);
    if (match !== -1) {
      result[i] = "present";
      used[match] = true;
    }
  }
  return result;
}

function getWordList(length: WordLength, difficulty: Difficulty) {
  const list = [...new Set(WORDLISTS[length][difficulty].map((word) => word.trim().toLowerCase()))]
    .filter((word) => word.length === length);
  return list.length ? list : WORDLISTS[5].medium;
}

function pickComment(list: string[], avoid?: string): string {
  if (!list.length) return "Interesting choice...";
  if (list.length === 1) return list[0] ?? "Interesting choice...";
  let next: string = list[Math.floor(Math.random() * list.length)] ?? "Interesting choice...";
  let guard = 0;
  while (next === avoid && guard < 10) {
    next = list[Math.floor(Math.random() * list.length)] ?? "Interesting choice...";
    guard += 1;
  }
  return next;
}

const ALL_WRONG_COMMENTS = ["Did you close your eyes?", "Not even close!", "A bold detour!", "Did a pigeon help?", "The alphabet objects!", "Wild. Truly wild."];
const WRONG_SEATS_COMMENTS = ["Right letters, wrong seats.", "The letters showed up. The seats didn't.", "Right cast, wrong roles.", "Ooh, they exist! Just... elsewhere."];
const COOKING_COMMENTS = ["Now we're cooking.", "Ooh, getting warmer!", "I see a clue brewing.", "Now we're getting somewhere!", "My feathers are tingling.", "The word is nervous now."];
const ONE_OFF_COMMENTS = ["One letter off. Don't choke.", "One away. Breathe.", "So close I can hoot it!", "Careful now. No choking."];
const LAST_GUESS_COMMENTS = ["One left. Sweating yet?", "Last guess. No pressure. Okay, lots of pressure.", "This is it. I'm calm. Are you?", "Final shot. Make it count."];
const SHORT_COMMENTS = ["Half a word? Bold strategy.", "That's not even a full word.", "Fill it up first, chief.", "Missing letters. Nice try though."];
const WIN_COMMENTS = ["Obviously.", "Show-off.", "Fine. That was clean.", "Knew it. Maybe."];
const LOSE_COMMENTS = ["Unbelievable!", "I'm not even surprised.", "The owl remains undefeated.", "Told you I knew better."];

function WhatTheWord() {
  const [length, setLength] = useState<WordLength>(5);
  const [difficulty, setDifficulty] = useState<Difficulty>("medium");
  const [answer, setAnswer] = useState<string>(() => {
    const list = getWordList(5, "medium");
    return list[Math.floor(Math.random() * list.length)] ?? "bloom";
  });
  const [guesses, setGuesses] = useState<Guess[]>([]);
  const [currentGuess, setCurrentGuess] = useState("");
  const [message, setMessage] = useState("");
  const [gameOver, setGameOver] = useState(false);
  const [owlMood, setOwlMood] = useState<OwlMood>("watching");
  const [celebrate, setCelebrate] = useState(false);
  const [owlComment, setOwlComment] = useState("Go on, then.");
  const [helpOpen, setHelpOpen] = useState(false);
  const helpDialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    let hasSeenGuide = false;
    try {
      hasSeenGuide = window.localStorage.getItem("whattheword-how-to-play-seen") === "true";
    } catch {
      hasSeenGuide = false;
    }
    if (!hasSeenGuide) setHelpOpen(true);
  }, []);

  useEffect(() => {
    const dialog = helpDialogRef.current;
    if (helpOpen && dialog && !dialog.open) dialog.showModal();
  }, [helpOpen]);

  const dismissHelp = () => {
    try {
      window.localStorage.setItem("whattheword-how-to-play-seen", "true");
    } catch {
      // The guide still closes if browser storage is unavailable.
    }
    setHelpOpen(false);
  };

  const keyboardStates = useMemo(() => {
    const states: Record<string, TileState> = {};
    const rank: Record<TileState, number> = { absent: 0, present: 1, correct: 2 };
    guesses.forEach(({ word, result }) => {
      [...word].forEach((letter, index) => {
        const next = result[index];
        if (letter && next && (!states[letter] || rank[next] > rank[states[letter]])) states[letter] = next;
      });
    });
    return states;
  }, [guesses]);

  const newGame = useCallback((nextLength = length, nextDifficulty = difficulty) => {
    const wordList = getWordList(nextLength, nextDifficulty);
    setLength(nextLength);
    setDifficulty(nextDifficulty);
    setAnswer(wordList[Math.floor(Math.random() * wordList.length)] ?? (nextLength === 4 ? "love" : nextLength === 6 ? "garden" : "bloom"));
    setGuesses([]);
    setCurrentGuess("");
    setMessage("");
    setGameOver(false);
    setOwlMood("watching");
    setCelebrate(false);
    setOwlComment("Go on, then.");
  }, [difficulty, length]);

  const handleKey = useCallback((key: string) => {
    if (gameOver) return;
    if (key === "enter") {
      if (currentGuess.length !== length) {
        setMessage("Not enough letters");
        setOwlComment((previous) => pickComment(SHORT_COMMENTS, previous));
        return;
      }
      const result = scoreGuess(currentGuess, answer, length);
      const nextGuesses = [...guesses, { word: currentGuess, result }];
      setGuesses(nextGuesses);
      setCurrentGuess("");
      setMessage("");
      if (currentGuess === answer) {
        setGameOver(true);
        setOwlMood("smug");
        setCelebrate(true);
        setOwlComment((previous) => pickComment(WIN_COMMENTS, previous));
        setMessage(`Nicely done! Solved in ${nextGuesses.length}/6`);
      } else if (nextGuesses.length === 6) {
        setGameOver(true);
        setOwlMood("offended");
        setOwlComment((previous) => pickComment(LOSE_COMMENTS, previous));
        setMessage("The owl had this one.");
      } else {
        setOwlMood("watching");
        const closeLetters = result.filter((tile) => tile !== "absent").length;
        const correctLetters = result.filter((tile) => tile === "correct").length;
        let comments: string[];
        if (nextGuesses.length === 5) comments = LAST_GUESS_COMMENTS;
        else if (correctLetters === length - 1) comments = ONE_OFF_COMMENTS;
        else if (closeLetters === 0) comments = ALL_WRONG_COMMENTS;
        else if (correctLetters === 0 && closeLetters > 0) comments = WRONG_SEATS_COMMENTS;
        else comments = COOKING_COMMENTS;
        setOwlComment((previous) => pickComment(comments, previous));
      }
      return;
    }
    if (key === "back") {
      setCurrentGuess((guess) => guess.slice(0, -1));
      setMessage("");
      return;
    }
    if (/^[a-z]$/.test(key)) {
      setCurrentGuess((guess) => guess.length < length ? guess + key : guess);
      setMessage("");
    }
  }, [answer, currentGuess, gameOver, guesses, length]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (helpOpen) return;
      if (event.metaKey || event.ctrlKey || event.altKey || event.target instanceof HTMLSelectElement) return;
      const key = event.key.toLowerCase();
      if (key === "enter") handleKey("enter");
      else if (key === "backspace") handleKey("back");
      else if (/^[a-z]$/.test(key)) handleKey(key);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [handleKey, helpOpen]);

  return (
    <main className={`game-shell ${celebrate ? "game-shell--celebrate" : ""}`}>
      {celebrate && <div className="confetti" aria-hidden="true">{Array.from({ length: 22 }, (_, index) => <i key={index} />)}</div>}
      <header className="masthead">
        <div className="title-lockup">
          <div className="eyebrow"><span className="eyebrow-dot" /> THE DAILY GUESSING GAME <span className="eyebrow-dot" /></div>
          <h1>WhatThe<span>Word</span><b aria-hidden="true">?</b></h1>
          <p className="tagline">Words you know. An owl who knows better.</p>
        </div>
        <button type="button" className="help-trigger" onClick={() => setHelpOpen(true)} aria-label="How to Play" title="How to Play">?</button>
        <div className={`owl-sticker owl-sticker--${owlMood}`} aria-live="polite" aria-label={owlMood === "smug" ? "Owl looks smug: you won" : owlMood === "offended" ? "Owl looks dramatically offended: game over" : "Owl is watching your guesses"}>
          <div className="owl-speech">{owlComment}</div>
          <svg className="owl-art" viewBox="0 0 140 154" role="img" aria-label="A judgmental little owl">
            <path className="owl-ear" d="M30 48 20 12l34 21M110 48l10-36-34 21" />
            <path className="owl-body" d="M23 54Q18 30 50 39Q70 23 90 39Q122 30 117 59L119 105Q112 137 70 139Q28 137 21 105Z" />
            <path className="owl-wing" d="M25 76Q9 87 20 116Q27 128 40 120L47 91M115 76Q131 87 120 116Q113 128 100 120L93 91" />
            <ellipse className="owl-face" cx="51" cy="70" rx="24" ry="26" />
            <ellipse className="owl-face" cx="89" cy="70" rx="24" ry="26" />
            <ellipse className="owl-eye" cx="57" cy="72" rx="5" ry="8" />
            <ellipse className="owl-eye" cx="83" cy="72" rx="5" ry="8" />
            <path className="owl-brow" d={owlMood === "offended" ? "m38 55 25 8m14-1 25-8" : owlMood === "smug" ? "m38 64 25-6m14 0 25 6" : "m39 59 22 4m18 0 22-4"} />
            <path className="owl-beak" d="m63 91 7-10 7 10-7 9Z" />
            <path className="owl-belly" d="M42 105Q70 91 98 105Q96 134 70 135Q44 134 42 105Z" />
            <path className="owl-feet" d="m57 137-5 9m5-9 5 9m21-9-5 9m5-9 5 9" />
          </svg>
          <span className="owl-caption">your tiny critic</span>
        </div>
      </header>

      <section className="game-controls" aria-label="Game settings">
        <label className="setting"><span>Letters</span><select aria-label="Letters" value={length} onChange={(event) => newGame(Number(event.target.value) as WordLength, difficulty)}><option value={4}>4 letters</option><option value={5}>5 letters</option><option value={6}>6 letters</option></select></label>
        <span className="setting-divider" aria-hidden="true">✳</span>
        <label className="setting"><span>Difficulty</span><select aria-label="Difficulty" value={difficulty} onChange={(event) => newGame(length, event.target.value as Difficulty)}><option value="easy">Easy does it</option><option value="medium">Medium</option><option value="tough">Tough stuff</option></select></label>
      </section>

      <section className={`play-area length-${length}`} aria-label="Word guessing game">
        <div className="board" role="grid" aria-label={`${length} letter word, ${6 - guesses.length} guesses remaining`}>
          {Array.from({ length: 6 }, (_, rowIndex) => {
            const guess = guesses[rowIndex];
            const letters = guess?.word ?? (rowIndex === guesses.length && !gameOver ? currentGuess : "");
            return <div className="guess-row" role="row" key={rowIndex}>
              {Array.from({ length }, (_, columnIndex) => {
                const tileState = guess?.result[columnIndex];
                return <div className={`tile ${tileState ? `tile--${tileState} tile--flip` : ""} ${!guess && letters[columnIndex] ? "tile--filled" : ""}`} role="gridcell" aria-label={letters[columnIndex] ? `${letters[columnIndex]}${tileState ? `, ${tileState}` : ""}` : "empty"} key={columnIndex} style={tileState ? { animationDelay: `${columnIndex * 75}ms` } : undefined}>{letters[columnIndex] ?? ""}</div>;
              })}
            </div>;
          })}
        </div>
      </section>

      <p className={`game-message ${message.includes("Nicely done") ? "game-message--win" : ""}`} aria-live="polite">{message || " "}</p>
      {gameOver && <div className="word-reveal" aria-live="polite"><span className="word-reveal-label">THE WORD WAS</span><strong>{answer.toUpperCase()}</strong><span className="word-reveal-meaning">{WORD_MEANINGS[answer]}</span></div>}

      <section id="keyboard" className="keyboard" aria-label="On-screen keyboard">
        {KEY_ROWS.map((keys, rowIndex) => <div className="keyboard-row" key={rowIndex}>{keys.map((key) => {
          const state = keyboardStates[key];
          const label = key === "enter" ? "Enter" : key === "back" ? "⌫" : key;
          return <button type="button" className={`key ${key === "enter" || key === "back" ? "key--wide" : ""} ${state ? `key--${state}` : ""}`} aria-label={key === "back" ? "Backspace" : label} key={key} onClick={() => handleKey(key)}>{label}</button>;
        })}</div>)}
      </section>

      <button type="button" className="new-game" onClick={() => newGame()}><span aria-hidden="true">↻</span> New game</button>
      <p className="footnote">A little word. A lot of nerve. · made by <b>Vidhi</b></p>

      {helpOpen && (
        <dialog
          ref={helpDialogRef}
          className="how-to-play-dialog"
          aria-labelledby="how-to-play-title"
          aria-describedby="how-to-play-summary"
          onCancel={(event) => {
            event.preventDefault();
            dismissHelp();
          }}
          onClick={(event) => {
            if (event.target === event.currentTarget) dismissHelp();
          }}
        >
          <div className="how-to-play-topline">
            <span>OWL'S QUICK GUIDE</span>
            <button type="button" className="how-to-play-close" onClick={dismissHelp} aria-label="Close How to Play">×</button>
          </div>
          <h2 id="how-to-play-title">How to Play</h2>
          <p id="how-to-play-summary" className="how-to-play-summary">Pick your word length (4, 5, or 6 letters) and difficulty, then guess the hidden word before you run out of attempts!</p>
          <div className="how-to-play-clues" aria-label="Color clues">
            <div className="how-to-play-clue">
              <span className="tile tile--correct how-to-play-tile" aria-hidden="true">G</span>
              <span><strong>Green tile</strong><small>Correct letter in the correct spot</small></span>
            </div>
            <div className="how-to-play-clue">
              <span className="tile tile--present how-to-play-tile" aria-hidden="true">Y</span>
              <span><strong>Yellow tile</strong><small>Correct letter, but in the wrong spot</small></span>
            </div>
            <div className="how-to-play-clue">
              <span className="tile tile--absent how-to-play-tile" aria-hidden="true">R</span>
              <span><strong>Red tile</strong><small>Letter isn't in the word</small></span>
            </div>
          </div>
          <button type="button" className="how-to-play-cta" onClick={dismissHelp}>Got it, let's play!</button>
        </dialog>
      )}
    </main>
  );
}
