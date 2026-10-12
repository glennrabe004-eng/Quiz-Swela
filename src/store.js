import { generateId } from "./utils.js";

const STORAGE_KEY = "flashdeck.v1";

const sampleDecks = () => [
  {
    id: generateId(),
    name: "Spanish Basics",
    studyModeType: "flashcard",
    createdAt: Date.now(),
    cards: [
      { id: generateId(), front: "the house", back: "la casa", known: false },
      { id: generateId(), front: "to eat", back: "comer", known: false },
      { id: generateId(), front: "yesterday", back: "ayer", known: false },
      { id: generateId(), front: "friendly", back: "amable", known: false },
      { id: generateId(), front: "I would like...", back: "me gustaría...", known: false },
    ],
  },
  {
    id: generateId(),
    name: "Cell Biology",
    studyModeType: "flashcard",
    createdAt: Date.now(),
    cards: [
      { id: generateId(), front: "Powerhouse of the cell", back: "Mitochondria", known: false },
      { id: generateId(), front: "Controls the cell's activities", back: "Nucleus", known: false },
      { id: generateId(), front: "Site of protein synthesis", back: "Ribosome", known: false },
    ],
  },
];

function load() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const seeded = sampleDecks();
      save(seeded);
      return seeded;
    }
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) throw new Error("bad shape");
    return parsed;
  } catch {
    const seeded = sampleDecks();
    save(seeded);
    return seeded;
  }
}

function save(decks) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(decks));
  } catch {
    // storage unavailable (private mode, quota) — fail quietly, state stays in memory
  }
}

export function createStore() {
  let decks = load();
  const listeners = new Set();

  function notify() {
    save(decks);
    listeners.forEach((fn) => fn(decks));
  }

  return {
    subscribe(fn) {
      listeners.add(fn);
      fn(decks);
      return () => listeners.delete(fn);
    },
    getDecks() {
      return decks;
    },
    getDeck(deckId) {
      return decks.find((d) => d.id === deckId) || null;
    },
    addDeck(name, studyModeType = "flashcard", timerConfig = null) {
      let modeType = "flashcard";
      let tConfig = null;
      if (typeof studyModeType === "object" && studyModeType !== null) {
        tConfig = studyModeType;
      } else if (typeof studyModeType === "string" && studyModeType) {
        modeType = studyModeType;
        tConfig = timerConfig;
      }
      const deck = {
        id: generateId(),
        name,
        studyModeType: modeType,
        createdAt: Date.now(),
        cards: [],
        timerConfig: tConfig || { enabled: false, hours: 0, minutes: 0, seconds: 30, totalSeconds: 30 }
      };
      decks = [...decks, deck];
      notify();
      return deck;
    },
    updateDeckMode(deckId, studyModeType) {
      decks = decks.map((d) => (d.id === deckId ? { ...d, studyModeType } : d));
      notify();
    },
    updateDeck(deckId, updates) {
      decks = decks.map((d) => (d.id === deckId ? { ...d, ...updates } : d));
      notify();
    },
    updateDeckTimer(deckId, timerConfig) {
      decks = decks.map((d) => (d.id === deckId ? { ...d, timerConfig } : d));
      notify();
    },
    renameDeck(deckId, name) {
      decks = decks.map((d) => (d.id === deckId ? { ...d, name } : d));
      notify();
    },
    deleteDeck(deckId) {
      decks = decks.filter((d) => d.id !== deckId);
      notify();
    },
    addCard(deckId, front, back) {
      decks = decks.map((d) =>
        d.id === deckId
          ? { ...d, cards: [...d.cards, { id: generateId(), front, back, known: false }] }
          : d
      );
      notify();
    },
    addCardsBatch(deckId, cardsArray) {
      decks = decks.map((d) =>
        d.id === deckId
          ? {
            ...d,
            cards: [
              ...d.cards,
              ...cardsArray.map((c) => ({
                id: c.id || generateId(),
                front: c.front,
                back: c.back,
                known: false,
                type: c.type || "qa",
                choices: c.choices || [],
                correctIndex: c.correctIndex || 0
              }))
            ]
          }
          : d
      );
      notify();
    },
    updateCard(deckId, cardId, patch) {
      decks = decks.map((d) =>
        d.id === deckId
          ? { ...d, cards: d.cards.map((c) => (c.id === cardId ? { ...c, ...patch } : c)) }
          : d
      );
      notify();
    },
    deleteCard(deckId, cardId) {
      decks = decks.map((d) =>
        d.id === deckId ? { ...d, cards: d.cards.filter((c) => c.id !== cardId) } : d
      );
      notify();
    },
    setKnown(deckId, cardId, known) {
      this.updateCard(deckId, cardId, { known });
    },
    deleteAllDecks() {
      decks = [];
      notify();
    },
    resetProgress(deckId) {
      decks = decks.map((d) =>
        d.id === deckId ? { ...d, cards: d.cards.map((c) => ({ ...c, known: false })) } : d
      );
      notify();
    },
  };
}
