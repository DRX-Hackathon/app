import { Ionicons } from "@expo/vector-icons";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Alert,
  Animated,
  PanResponder,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { useWalk } from "@/src/features/walk/walk-context";

type GameCardProps = {
  title: string;
  icon: keyof typeof Ionicons.glyphMap;
  onPress?: () => void;
};

type Direction = "up" | "down" | "left" | "right";

type Cell = {
  x: number;
  y: number;
};

type MemoryCard = {
  id: number;
  icon: keyof typeof Ionicons.glyphMap;
  isFlipped: boolean;
  isMatched: boolean;
};

type UnscrambleTile = {
  id: number;
  letter: string;
  homeX: number;
  homeY: number;
};

type DraggableLetterTileProps = {
  tile: UnscrambleTile;
  position: Animated.ValueXY;
  onDrop: (tileId: number, dragY: number) => void;
  disabled: boolean;
};

type UnscrambleRound = {
  word: string;
  nextUsedWords: string[];
  tiles: UnscrambleTile[];
  slots: (number | null)[];
};

const GRID_SIZE = 12;
const GAME_TICK_MS = 220;
const MEMORY_PAIR_COUNT = 8;
const MEMORY_MISMATCH_DELAY_MS = 700;
const MEMORY_MAX_ATTEMPTS = 14;
const UNSCRAMBLE_MAX_WORD_LENGTH = 8;
const UNSCRAMBLE_COLUMNS = 4;
const UNSCRAMBLE_TILE_SIZE = 58;
const UNSCRAMBLE_TILE_GAP = 10;
const UNSCRAMBLE_DROP_THRESHOLD = -50;
const UNSCRAMBLE_CANVAS_WIDTH =
  UNSCRAMBLE_COLUMNS * UNSCRAMBLE_TILE_SIZE +
  (UNSCRAMBLE_COLUMNS - 1) * UNSCRAMBLE_TILE_GAP;

const MEMORY_ICON_POOL: (keyof typeof Ionicons.glyphMap)[] = [
  "water",
  "leaf",
  "flame",
  "heart",
  "paw",
  "sunny",
  "moon",
  "barbell",
  "walk",
  "medkit",
  "happy",
  "star",
  "cafe",
  "bandage",
  "pulse",
  "planet",
];

const unscrambleWordsRaw =
  require("../../src/data/unscramble-words.json") as string[];
const UNSCRAMBLE_WORD_BANK = unscrambleWordsRaw
  .map((word) => word.trim().toUpperCase())
  .filter((word) => /^[A-ZÀ-ÖØ-Ý]+$/.test(word))
  .filter(
    (word) => word.length > 0 && word.length <= UNSCRAMBLE_MAX_WORD_LENGTH,
  );

function GameCard({ title, icon, onPress }: GameCardProps) {
  return (
    <Pressable style={styles.gameCard} onPress={onPress}>
      <View style={styles.gameCardLeft}>
        <Ionicons name={icon} size={26} color="#1f2b38" />
        <Text style={styles.gameCardTitle}>{title}</Text>
      </View>
      <Ionicons name="chevron-forward" size={24} color="#2e8a2f" />
    </Pressable>
  );
}

function DraggableLetterTile({
  tile,
  position,
  onDrop,
  disabled,
}: DraggableLetterTileProps) {
  const responder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => !disabled,
        onMoveShouldSetPanResponder: () => !disabled,
        onPanResponderGrant: () => {
          position.extractOffset();
        },
        onPanResponderMove: Animated.event(
          [null, { dx: position.x, dy: position.y }],
          {
            useNativeDriver: false,
          },
        ),
        onPanResponderRelease: (_, gestureState) => {
          position.flattenOffset();
          onDrop(tile.id, gestureState.dy);
        },
        onPanResponderTerminate: () => {
          position.flattenOffset();
          onDrop(tile.id, 0);
        },
      }),
    [disabled, onDrop, position, tile.id],
  );

  return (
    <Animated.View
      {...responder.panHandlers}
      style={[
        styles.unscrambleLetterTile,
        {
          transform: position.getTranslateTransform(),
        },
      ]}
    >
      <Text style={styles.unscrambleLetterText}>{tile.letter}</Text>
    </Animated.View>
  );
}

function randomApple(snake: Cell[]): Cell {
  const occupied = new Set(snake.map((part) => `${part.x}:${part.y}`));
  const free: Cell[] = [];

  for (let y = 0; y < GRID_SIZE; y += 1) {
    for (let x = 0; x < GRID_SIZE; x += 1) {
      const key = `${x}:${y}`;
      if (!occupied.has(key)) {
        free.push({ x, y });
      }
    }
  }

  if (!free.length) {
    return { x: 0, y: 0 };
  }

  return free[Math.floor(Math.random() * free.length)];
}

function isOppositeDirection(a: Direction, b: Direction) {
  return (
    (a === "up" && b === "down") ||
    (a === "down" && b === "up") ||
    (a === "left" && b === "right") ||
    (a === "right" && b === "left")
  );
}

function getNextHead(head: Cell, direction: Direction): Cell {
  if (direction === "up") return { x: head.x, y: head.y - 1 };
  if (direction === "down") return { x: head.x, y: head.y + 1 };
  if (direction === "left") return { x: head.x - 1, y: head.y };
  return { x: head.x + 1, y: head.y };
}

function shuffleArray<T>(array: T[]): T[] {
  const copy = [...array];

  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }

  return copy;
}

function shuffleWordLetters(word: string): string[] {
  const letters = word.split("");
  let shuffled = shuffleArray(letters);
  let attempts = 0;

  while (shuffled.join("") === word && attempts < 6) {
    shuffled = shuffleArray(letters);
    attempts += 1;
  }

  return shuffled;
}

function buildUnscrambleTiles(
  letters: string[],
  baseId: number,
): UnscrambleTile[] {
  return letters.map((letter, index) => {
    const row = Math.floor(index / UNSCRAMBLE_COLUMNS);
    const rowStartIndex = row * UNSCRAMBLE_COLUMNS;
    const rowCount = Math.min(
      UNSCRAMBLE_COLUMNS,
      letters.length - rowStartIndex,
    );
    const col = index % UNSCRAMBLE_COLUMNS;
    const rowWidth =
      rowCount * UNSCRAMBLE_TILE_SIZE + (rowCount - 1) * UNSCRAMBLE_TILE_GAP;
    const rowOffsetX = (UNSCRAMBLE_CANVAS_WIDTH - rowWidth) / 2;

    return {
      id: baseId + index,
      letter,
      homeX: rowOffsetX + col * (UNSCRAMBLE_TILE_SIZE + UNSCRAMBLE_TILE_GAP),
      homeY: row * (UNSCRAMBLE_TILE_SIZE + UNSCRAMBLE_TILE_GAP),
    };
  });
}

function createUnscrambleRound(previousUsedWords: string[]): UnscrambleRound {
  if (!UNSCRAMBLE_WORD_BANK.length) {
    const fallback = "SAUDE";
    const fallbackTiles = buildUnscrambleTiles(
      shuffleWordLetters(fallback),
      Date.now(),
    );

    return {
      word: fallback,
      nextUsedWords: [fallback],
      tiles: fallbackTiles,
      slots: Array(fallback.length).fill(null),
    };
  }

  let usedWords = previousUsedWords;
  let available = UNSCRAMBLE_WORD_BANK.filter(
    (word) => !usedWords.includes(word),
  );

  if (!available.length) {
    usedWords = [];
    available = [...UNSCRAMBLE_WORD_BANK];
  }

  const word = available[Math.floor(Math.random() * available.length)];
  const shuffled = shuffleWordLetters(word);
  const baseId = Date.now();
  const tiles = buildUnscrambleTiles(shuffled, baseId);

  return {
    word,
    nextUsedWords: [...usedWords, word],
    tiles,
    slots: Array(word.length).fill(null),
  };
}

function createMemoryDeck(): MemoryCard[] {
  const selectedIcons = shuffleArray(MEMORY_ICON_POOL).slice(
    0,
    MEMORY_PAIR_COUNT,
  );
  const pairs = selectedIcons.flatMap((icon) => [icon, icon]);

  return shuffleArray(pairs).map((icon, index) => ({
    id: index + 1,
    icon,
    isFlipped: false,
    isMatched: false,
  }));
}

export default function MiniGamesScreen() {
  const { addCredits } = useWalk();

  const buildInitialSnake = useCallback(
    (): Cell[] => [
      { x: 4, y: 3 },
      { x: 3, y: 3 },
      { x: 2, y: 3 },
    ],
    [],
  );

  const [screenMode, setScreenMode] = useState<
    "menu" | "snake" | "memory" | "unscramble"
  >("menu");
  const [snake, setSnake] = useState<Cell[]>(() => buildInitialSnake());
  const [apple, setApple] = useState<Cell>({ x: 8, y: 4 });
  const [direction, setDirection] = useState<Direction>("right");
  const [nextDirection, setNextDirection] = useState<Direction>("right");
  const [gameStatus, setGameStatus] = useState<"idle" | "running" | "over">(
    "idle",
  );
  const [applesCollected, setApplesCollected] = useState(0);
  const [runRewardGiven, setRunRewardGiven] = useState(false);
  const [memoryDeck, setMemoryDeck] = useState<MemoryCard[]>(() =>
    createMemoryDeck(),
  );
  const [memoryFirstCardId, setMemoryFirstCardId] = useState<number | null>(
    null,
  );
  const [memoryLocked, setMemoryLocked] = useState(false);
  const [memoryMatches, setMemoryMatches] = useState(0);
  const [memoryAttemptsUsed, setMemoryAttemptsUsed] = useState(0);
  const [memoryResult, setMemoryResult] = useState<"win" | "lose" | null>(null);
  const [memoryStatusText, setMemoryStatusText] =
    useState("Encontre os pares!");
  const [unscrambleWord, setUnscrambleWord] = useState("");
  const [unscrambleTiles, setUnscrambleTiles] = useState<UnscrambleTile[]>([]);
  const [unscrambleSlots, setUnscrambleSlots] = useState<(number | null)[]>([]);
  const [, setUnscrambleUsedWords] = useState<string[]>([]);
  const [unscrambleStatusText, setUnscrambleStatusText] = useState(
    "Arraste as letras para montar a palavra.",
  );
  const [unscrambleLocked, setUnscrambleLocked] = useState(false);

  const directionRef = useRef<Direction>("right");
  const nextDirectionRef = useRef<Direction>("right");
  const mismatchTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const unscrambleRoundTimerRef = useRef<ReturnType<typeof setTimeout> | null>(
    null,
  );
  const unscrambleTilePositionsRef = useRef<Record<number, Animated.ValueXY>>(
    {},
  );

  useEffect(() => {
    directionRef.current = direction;
  }, [direction]);

  useEffect(() => {
    nextDirectionRef.current = nextDirection;
  }, [nextDirection]);

  const applyReward = useCallback(
    (reason: "exit" | "finish") => {
      if (runRewardGiven || applesCollected <= 0) {
        return;
      }

      addCredits(applesCollected);
      setRunRewardGiven(true);

      Alert.alert(
        "XP ganho",
        `${applesCollected} XP recebido${reason === "finish" ? " ao finalizar a partida" : ""}.`,
      );
    },
    [addCredits, applesCollected, runRewardGiven],
  );

  const resetSnakeGame = useCallback(
    (nextStatus: "idle" | "running" = "idle") => {
      const initialSnake = buildInitialSnake();

      setSnake(initialSnake);
      const initialDirection: Direction = "right";
      setDirection(initialDirection);
      setNextDirection(initialDirection);
      directionRef.current = initialDirection;
      nextDirectionRef.current = initialDirection;
      setApple(randomApple(initialSnake));
      setApplesCollected(0);
      setRunRewardGiven(false);
      setGameStatus(nextStatus);
    },
    [buildInitialSnake],
  );

  const startSnake = () => {
    resetSnakeGame("running");
  };

  const handleDirection = (next: Direction) => {
    const current = directionRef.current;
    const queued = nextDirectionRef.current;

    if (
      isOppositeDirection(current, next) ||
      isOppositeDirection(queued, next)
    ) {
      return;
    }

    setNextDirection(next);
  };

  const exitSnake = () => {
    if (gameStatus !== "idle") {
      applyReward("exit");
    }

    resetSnakeGame("idle");
    setScreenMode("menu");
  };

  useEffect(() => {
    if (screenMode !== "snake" || gameStatus !== "running") {
      return;
    }

    const interval = setInterval(() => {
      setSnake((prevSnake) => {
        if (!prevSnake.length) {
          return prevSnake;
        }

        const resolvedDirection = nextDirectionRef.current;
        setDirection(resolvedDirection);
        directionRef.current = resolvedDirection;

        const currentHead = prevSnake[0];
        const nextHead = getNextHead(currentHead, resolvedDirection);

        const hitWall =
          nextHead.x < 0 ||
          nextHead.y < 0 ||
          nextHead.x >= GRID_SIZE ||
          nextHead.y >= GRID_SIZE;

        const hitSelf = prevSnake.some(
          (part) => part.x === nextHead.x && part.y === nextHead.y,
        );

        if (hitWall || hitSelf) {
          setGameStatus("over");
          setTimeout(() => {
            applyReward("finish");
          }, 0);
          return prevSnake;
        }

        const ateApple = nextHead.x === apple.x && nextHead.y === apple.y;
        const nextSnake = ateApple
          ? [nextHead, ...prevSnake]
          : [nextHead, ...prevSnake.slice(0, -1)];

        if (ateApple) {
          setApplesCollected((prev) => prev + 1);
          setApple(randomApple(nextSnake));
        }

        return nextSnake;
      });
    }, GAME_TICK_MS);

    return () => clearInterval(interval);
  }, [apple.x, apple.y, applyReward, gameStatus, screenMode]);

  const snakeBodySet = useMemo(
    () => new Set(snake.map((part) => `${part.x}:${part.y}`)),
    [snake],
  );
  const snakeHeadKey = snake.length ? `${snake[0].x}:${snake[0].y}` : "";

  useEffect(
    () => () => {
      if (mismatchTimeoutRef.current) {
        clearTimeout(mismatchTimeoutRef.current);
      }
      if (unscrambleRoundTimerRef.current) {
        clearTimeout(unscrambleRoundTimerRef.current);
      }
    },
    [],
  );

  const resetMemoryGame = useCallback(() => {
    if (mismatchTimeoutRef.current) {
      clearTimeout(mismatchTimeoutRef.current);
      mismatchTimeoutRef.current = null;
    }

    setMemoryDeck(createMemoryDeck());
    setMemoryFirstCardId(null);
    setMemoryLocked(false);
    setMemoryMatches(0);
    setMemoryAttemptsUsed(0);
    setMemoryResult(null);
    setMemoryStatusText("Encontre os pares!");
  }, []);

  const handleMemoryCardPress = useCallback(
    (cardId: number) => {
      if (memoryLocked || memoryResult) {
        return;
      }

      const tappedCard = memoryDeck.find((card) => card.id === cardId);
      if (!tappedCard || tappedCard.isFlipped || tappedCard.isMatched) {
        return;
      }

      if (memoryFirstCardId === null) {
        setMemoryDeck((prev) =>
          prev.map((card) =>
            card.id === cardId ? { ...card, isFlipped: true } : card,
          ),
        );
        setMemoryFirstCardId(cardId);
        setMemoryStatusText("Escolha a segunda carta.");
        return;
      }

      const firstCard = memoryDeck.find(
        (card) => card.id === memoryFirstCardId,
      );
      if (!firstCard) {
        setMemoryFirstCardId(null);
        return;
      }

      setMemoryDeck((prev) =>
        prev.map((card) =>
          card.id === cardId ? { ...card, isFlipped: true } : card,
        ),
      );
      const nextAttemptsUsed = memoryAttemptsUsed + 1;
      const attemptsLeft = MEMORY_MAX_ATTEMPTS - nextAttemptsUsed;
      setMemoryAttemptsUsed(nextAttemptsUsed);

      if (firstCard.icon === tappedCard.icon) {
        const nextMatches = memoryMatches + 1;
        setMemoryDeck((prev) =>
          prev.map((card) =>
            card.id === memoryFirstCardId || card.id === cardId
              ? { ...card, isMatched: true, isFlipped: true }
              : card,
          ),
        );
        setMemoryFirstCardId(null);
        setMemoryMatches(nextMatches);
        if (nextMatches === MEMORY_PAIR_COUNT) {
          setMemoryResult("win");
          setMemoryStatusText("Parabéns! Você venceu.");
        } else {
          setMemoryStatusText(
            `Par encontrado! Restam ${attemptsLeft} tentativas.`,
          );
        }
        return;
      }

      if (attemptsLeft <= 0) {
        setMemoryLocked(true);
        setMemoryStatusText("Fim das tentativas.");
        const firstId = memoryFirstCardId;
        mismatchTimeoutRef.current = setTimeout(() => {
          setMemoryDeck((prev) =>
            prev.map((card) =>
              card.id === firstId || card.id === cardId
                ? { ...card, isFlipped: false }
                : card,
            ),
          );
          setMemoryFirstCardId(null);
          setMemoryLocked(false);
          setMemoryResult("lose");
          mismatchTimeoutRef.current = null;
        }, MEMORY_MISMATCH_DELAY_MS);
        return;
      }

      setMemoryLocked(true);
      setMemoryStatusText("Não foi dessa vez...");
      const firstId = memoryFirstCardId;
      mismatchTimeoutRef.current = setTimeout(() => {
        setMemoryDeck((prev) =>
          prev.map((card) =>
            card.id === firstId || card.id === cardId
              ? { ...card, isFlipped: false }
              : card,
          ),
        );
        setMemoryFirstCardId(null);
        setMemoryLocked(false);
        setMemoryStatusText("Encontre os pares!");
        mismatchTimeoutRef.current = null;
      }, MEMORY_MISMATCH_DELAY_MS);
    },
    [
      memoryAttemptsUsed,
      memoryDeck,
      memoryFirstCardId,
      memoryLocked,
      memoryMatches,
      memoryResult,
    ],
  );

  const beginUnscrambleRound = useCallback((resetProgress: boolean) => {
    if (unscrambleRoundTimerRef.current) {
      clearTimeout(unscrambleRoundTimerRef.current);
      unscrambleRoundTimerRef.current = null;
    }

    setUnscrambleLocked(false);
    setUnscrambleStatusText("Arraste as letras para montar a palavra.");

    setUnscrambleUsedWords((prevUsedWords) => {
      const usedWords = resetProgress ? [] : prevUsedWords;
      const round = createUnscrambleRound(usedWords);
      const nextPositions: Record<number, Animated.ValueXY> = {};

      round.tiles.forEach((tile) => {
        nextPositions[tile.id] = new Animated.ValueXY({
          x: tile.homeX,
          y: tile.homeY,
        });
      });

      unscrambleTilePositionsRef.current = nextPositions;
      setUnscrambleWord(round.word);
      setUnscrambleTiles(round.tiles);
      setUnscrambleSlots(round.slots);
      return round.nextUsedWords;
    });
  }, []);

  const snapUnscrambleTileHome = useCallback(
    (tileId: number) => {
      const tile = unscrambleTiles.find((item) => item.id === tileId);
      const position = unscrambleTilePositionsRef.current[tileId];

      if (!tile || !position) {
        return;
      }

      Animated.spring(position, {
        toValue: { x: tile.homeX, y: tile.homeY },
        useNativeDriver: false,
        speed: 20,
        bounciness: 6,
      }).start();
    },
    [unscrambleTiles],
  );

  const handleUnscrambleDrop = useCallback(
    (tileId: number, dragY: number) => {
      if (unscrambleLocked) {
        snapUnscrambleTileHome(tileId);
        return;
      }

      if (dragY > UNSCRAMBLE_DROP_THRESHOLD) {
        snapUnscrambleTileHome(tileId);
        return;
      }

      let placed = false;
      setUnscrambleSlots((prev) => {
        if (prev.includes(tileId)) {
          return prev;
        }

        const firstEmptyIndex = prev.findIndex((slot) => slot === null);
        if (firstEmptyIndex === -1) {
          return prev;
        }

        placed = true;
        const next = [...prev];
        next[firstEmptyIndex] = tileId;
        return next;
      });

      if (!placed) {
        snapUnscrambleTileHome(tileId);
      }
    },
    [snapUnscrambleTileHome, unscrambleLocked],
  );

  const handleUnscrambleSlotPress = useCallback(
    (slotIndex: number) => {
      if (unscrambleLocked) {
        return;
      }

      setUnscrambleSlots((prev) => {
        const tileId = prev[slotIndex];
        if (tileId === null) {
          return prev;
        }

        const next = [...prev];
        next[slotIndex] = null;
        setTimeout(() => {
          snapUnscrambleTileHome(tileId);
        }, 0);

        return next;
      });
    },
    [snapUnscrambleTileHome, unscrambleLocked],
  );

  const unscrambleTileById = useMemo(() => {
    const map: Record<number, UnscrambleTile> = {};
    unscrambleTiles.forEach((tile) => {
      map[tile.id] = tile;
    });
    return map;
  }, [unscrambleTiles]);

  const usedUnscrambleTileIds = useMemo(
    () =>
      new Set(
        unscrambleSlots.filter((slotId): slotId is number => slotId !== null),
      ),
    [unscrambleSlots],
  );

  useEffect(() => {
    if (!memoryResult) {
      return;
    }

    const rating =
      memoryResult === "win"
        ? memoryAttemptsUsed <= 9
          ? "Excelente"
          : memoryAttemptsUsed <= 12
            ? "Muito bom"
            : "Bom"
        : memoryMatches >= 6
          ? "Quase lá"
          : memoryMatches >= 4
            ? "Regular"
            : "Iniciante";

    const message =
      memoryResult === "win"
        ? `Você encontrou todos os pares em ${memoryAttemptsUsed} tentativas. Desempenho: ${rating}.`
        : `Você fez ${memoryMatches} de ${MEMORY_PAIR_COUNT} pares em ${MEMORY_MAX_ATTEMPTS} tentativas. Desempenho: ${rating}.`;

    Alert.alert("Resultado do jogo", message);
  }, [memoryAttemptsUsed, memoryMatches, memoryResult]);

  useEffect(() => {
    if (screenMode !== "unscramble") {
      if (unscrambleRoundTimerRef.current) {
        clearTimeout(unscrambleRoundTimerRef.current);
        unscrambleRoundTimerRef.current = null;
      }
      return;
    }

    if (!unscrambleWord || !unscrambleTiles.length || unscrambleLocked) {
      return;
    }

    if (unscrambleSlots.some((slotId) => slotId === null)) {
      return;
    }

    const answer = unscrambleSlots
      .map((slotId) => {
        if (slotId === null) {
          return "";
        }

        return unscrambleTileById[slotId]?.letter ?? "";
      })
      .join("");

    if (answer !== unscrambleWord) {
      setUnscrambleStatusText(
        "Ainda não. Toque nos slots para ajustar as letras.",
      );
      return;
    }

    const xpEarned = unscrambleWord.length;
    setUnscrambleLocked(true);
    setUnscrambleStatusText(`Acertou! +${xpEarned} XP`);
    addCredits(xpEarned);
    Alert.alert("XP ganho", `+${xpEarned} XP por acertar "${unscrambleWord}".`);

    unscrambleRoundTimerRef.current = setTimeout(() => {
      beginUnscrambleRound(false);
    }, 800);
  }, [
    addCredits,
    beginUnscrambleRound,
    screenMode,
    unscrambleLocked,
    unscrambleSlots,
    unscrambleTileById,
    unscrambleTiles.length,
    unscrambleWord,
  ]);

  if (screenMode === "unscramble") {
    return (
      <SafeAreaView style={styles.safeArea} edges={["top"]}>
        <View style={styles.unscrambleContainer}>
          <View style={styles.unscrambleHeaderRow}>
            <View style={styles.unscrambleHeaderTextWrap}>
              <Text style={styles.unscrambleTitle}>Jogo Desembaralhe</Text>
              <Text style={styles.unscrambleSubtitle}>Desafio de Cognição</Text>
            </View>

            <Pressable
              style={styles.exitButton}
              onPress={() => setScreenMode("menu")}
            >
              <Text style={styles.exitButtonText}>SAIR</Text>
            </Pressable>
          </View>

          <View style={styles.unscrambleGameCenter}>
            <View style={styles.unscrambleAnswerCard}>
              <Text style={styles.unscrambleAnswerTitle}>
                ARRASTE AQUI SUA RESPOSTA
              </Text>
              <View style={styles.unscrambleSlotsWrap}>
                {unscrambleSlots.map((slotId, index) => {
                  const tile =
                    slotId !== null ? unscrambleTileById[slotId] : null;

                  return (
                    <Pressable
                      key={`${index}-${slotId ?? "empty"}`}
                      style={styles.unscrambleSlot}
                      onPress={() => handleUnscrambleSlotPress(index)}
                    >
                      <Text style={styles.unscrambleSlotText}>
                        {tile?.letter ?? " "}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
              <Text style={styles.unscrambleAnswerHint}>
                Arraste as letras e clique nas letras para remover
              </Text>
            </View>

            <View style={styles.unscrambleLettersCard}>
              <Text style={styles.unscrambleLettersTitle}>
                LETRAS DISPONIVEIS
              </Text>
              <View style={styles.unscrambleLettersCanvas}>
                {unscrambleTiles
                  .filter((tile) => !usedUnscrambleTileIds.has(tile.id))
                  .map((tile) => {
                    const position =
                      unscrambleTilePositionsRef.current[tile.id];
                    if (!position) {
                      return null;
                    }

                    return (
                      <DraggableLetterTile
                        key={tile.id}
                        tile={tile}
                        position={position}
                        onDrop={handleUnscrambleDrop}
                        disabled={unscrambleLocked}
                      />
                    );
                  })}
              </View>
            </View>

            <Text style={styles.unscrambleStatusText}>
              {unscrambleStatusText}
            </Text>
          </View>
        </View>
      </SafeAreaView>
    );
  }

  if (screenMode === "memory") {
    return (
      <SafeAreaView style={styles.safeArea} edges={["top"]}>
        <View style={styles.memoryContainer}>
          <View style={styles.memoryHeaderRow}>
            <View>
              <Text style={styles.memoryTitle}>Jogo da Memória</Text>
              <Text style={styles.memorySubtitle}>Desafio Cognitivo</Text>
            </View>

            <Pressable
              style={styles.exitButton}
              onPress={() => setScreenMode("menu")}
            >
              <Text style={styles.exitButtonText}>SAIR</Text>
            </Pressable>
          </View>

          <View style={styles.memoryInfoRow}>
            <View style={styles.memoryInfoCard}>
              <Text style={styles.memoryInfoLabel}>ACERTOS</Text>
              <Text style={styles.memoryInfoValue}>{memoryMatches}</Text>
            </View>
            <View style={styles.memoryInfoCard}>
              <Text style={styles.memoryInfoLabel}>TENTATIVAS</Text>
              <Text style={styles.memoryAttemptsValue}>
                {Math.max(0, MEMORY_MAX_ATTEMPTS - memoryAttemptsUsed)}
              </Text>
            </View>
          </View>

          <View style={styles.memoryInfoRow}>
            <View style={[styles.memoryInfoCard, styles.memoryStatusCard]}>
              <Text style={styles.memoryInfoLabel}>STATUS</Text>
              <Text style={styles.memoryStatusText}>{memoryStatusText}</Text>
            </View>
          </View>

          <View style={styles.memoryGridCard}>
            <View style={styles.memoryGrid}>
              {memoryDeck.map((card) => (
                <Pressable
                  key={card.id}
                  style={[
                    styles.memoryCell,
                    card.isFlipped || card.isMatched
                      ? styles.memoryCellFlipped
                      : null,
                    card.isMatched ? styles.memoryCellMatched : null,
                  ]}
                  onPress={() => handleMemoryCardPress(card.id)}
                >
                  <View style={styles.memoryCellContent}>
                    {card.isFlipped || card.isMatched ? (
                      <Ionicons
                        name={card.icon}
                        size={24}
                        color={card.isMatched ? "#35bf1d" : "#4f7c60"}
                        style={styles.memoryIcon}
                      />
                    ) : (
                      <View style={styles.memoryCellDot} />
                    )}
                  </View>
                </Pressable>
              ))}
            </View>
          </View>

          <Pressable
            style={styles.memoryRestartButton}
            onPress={resetMemoryGame}
          >
            <Ionicons name="refresh" size={22} color="#15202b" />
            <Text style={styles.memoryRestartText}>Reiniciar Jogo</Text>
          </Pressable>
        </View>
      </SafeAreaView>
    );
  }

  if (screenMode === "snake") {
    return (
      <SafeAreaView style={styles.safeArea} edges={["top"]}>
        <View style={styles.snakeContainer}>
          <View style={styles.snakeHeaderRow}>
            <View>
              <Text style={styles.snakeTitle}>Jogo da Cobrinha</Text>
              <Text style={styles.snakeSubtitle}>Estímulo Motor</Text>
            </View>

            <Pressable style={styles.exitButton} onPress={exitSnake}>
              <Text style={styles.exitButtonText}>SAIR</Text>
            </Pressable>
          </View>

          <View style={styles.appleScoreCard}>
            <View style={styles.appleScoreLeft}>
              <Ionicons name="leaf" size={18} color="#35bf1d" />
              <Text style={styles.appleScoreLabel}>Maçãs Coletadas</Text>
            </View>
            <Text style={styles.appleScoreValue}>{applesCollected}</Text>
          </View>

          <View style={styles.gameBoardCard}>
            <View style={styles.gameGrid}>
              {Array.from({ length: GRID_SIZE * GRID_SIZE }).map((_, index) => {
                const x = index % GRID_SIZE;
                const y = Math.floor(index / GRID_SIZE);
                const key = `${x}:${y}`;
                const isApple = apple.x === x && apple.y === y;
                const isSnake = snakeBodySet.has(key);
                const isHead = key === snakeHeadKey;

                return (
                  <View
                    key={key}
                    style={[
                      styles.cell,
                      isSnake ? styles.cellSnake : null,
                      isHead ? styles.cellHead : null,
                      isApple ? styles.cellApple : null,
                    ]}
                  />
                );
              })}
            </View>

            {gameStatus !== "running" ? (
              <View style={styles.startOverlay}>
                <Pressable style={styles.startGameButton} onPress={startSnake}>
                  <Text style={styles.startGameButtonText}>
                    {gameStatus === "over" ? "JOGAR DE NOVO" : "COMEÇAR"}
                  </Text>
                </Pressable>
              </View>
            ) : null}
          </View>

          <View style={styles.controlsCard}>
            <Pressable
              style={styles.controlButton}
              onPress={() => handleDirection("up")}
            >
              <Ionicons name="chevron-up" size={34} color="#1f2b38" />
            </Pressable>

            <View style={styles.controlsRow}>
              <Pressable
                style={styles.controlButton}
                onPress={() => handleDirection("left")}
              >
                <Ionicons name="chevron-back" size={34} color="#1f2b38" />
              </Pressable>
              <Pressable
                style={styles.controlButton}
                onPress={() => handleDirection("down")}
              >
                <Ionicons name="chevron-down" size={34} color="#1f2b38" />
              </Pressable>
              <Pressable
                style={styles.controlButton}
                onPress={() => handleDirection("right")}
              >
                <Ionicons name="chevron-forward" size={34} color="#1f2b38" />
              </Pressable>
            </View>

            <Text style={styles.controlsLabel}>CONTROLES</Text>
          </View>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safeArea} edges={["top"]}>
      <View style={styles.container}>
        <Text style={styles.title}>Mini Games</Text>
        <Text style={styles.subtitle}>Diversão e Estímulo</Text>

        <View style={styles.infoCard}>
          <View style={styles.infoIconWrap}>
            <Ionicons name="barbell" size={24} color="#5b8a79" />
          </View>
          <View style={styles.infoTextWrap}>
            <Text style={styles.infoTitle}>Mantenha a mente ativa</Text>
            <Text style={styles.infoSubtitle}>
              Escolha um jogo para começar seu treino diário.
            </Text>
          </View>
        </View>

        <View style={styles.gamesList}>
          <GameCard
            title="Desembaralhe"
            icon="extension-puzzle"
            onPress={() => {
              beginUnscrambleRound(true);
              setScreenMode("unscramble");
            }}
          />
          <GameCard
            title="Jogo da Memória"
            icon="grid"
            onPress={() => {
              resetMemoryGame();
              setScreenMode("memory");
            }}
          />
          <GameCard
            title="Cobrinha"
            icon="game-controller"
            onPress={() => {
              resetSnakeGame("idle");
              setScreenMode("snake");
            }}
          />
        </View>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: "#eef3ef",
  },
  container: {
    flex: 1,
    paddingHorizontal: 16,
    paddingTop: 12,
  },
  title: {
    fontSize: 48,
    lineHeight: 50,
    fontWeight: "800",
    color: "#1f2b38",
  },
  subtitle: {
    marginTop: 4,
    fontSize: 28,
    lineHeight: 30,
    fontWeight: "700",
    color: "#5b8a79",
  },
  infoCard: {
    marginTop: 16,
    borderRadius: 28,
    borderWidth: 1,
    borderColor: "#d7e0da",
    backgroundColor: "#e6ece7",
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  infoIconWrap: {
    width: 54,
    height: 54,
    borderRadius: 27,
    backgroundColor: "#d9e5df",
    alignItems: "center",
    justifyContent: "center",
  },
  infoTextWrap: {
    flex: 1,
  },
  infoTitle: {
    fontSize: 30,
    lineHeight: 32,
    fontWeight: "800",
    color: "#1f2b38",
  },
  infoSubtitle: {
    marginTop: 2,
    fontSize: 18,
    lineHeight: 22,
    color: "#5a6771",
    fontWeight: "600",
  },
  gamesList: {
    marginTop: 18,
    gap: 12,
  },
  gameCard: {
    borderRadius: 24,
    backgroundColor: "#53df1c",
    minHeight: 92,
    paddingHorizontal: 16,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    shadowColor: "#000",
    shadowOpacity: 0.12,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 4 },
    elevation: 3,
  },
  gameCardLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    flex: 1,
  },
  gameCardTitle: {
    fontSize: 18,
    lineHeight: 22,
    fontWeight: "800",
    color: "#1f2b38",
    flexShrink: 1,
  },
  snakeContainer: {
    flex: 1,
    marginHorizontal: 12,
    marginTop: 10,
    marginBottom: 8,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "#c8d7cb",
    backgroundColor: "#eef3ef",
    paddingHorizontal: 12,
    paddingTop: 12,
    paddingBottom: 10,
  },
  snakeHeaderRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  snakeTitle: {
    fontSize: 28,
    lineHeight: 32,
    color: "#3f6347",
    fontWeight: "800",
    flexShrink: 1,
  },
  snakeSubtitle: {
    marginTop: 2,
    fontSize: 14,
    lineHeight: 18,
    color: "#70947b",
    fontWeight: "700",
  },
  exitButton: {
    height: 34,
    paddingHorizontal: 12,
    borderRadius: 17,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#d5ddd8",
    flexShrink: 0,
  },
  exitButtonText: {
    fontSize: 13,
    color: "#4b5a65",
    fontWeight: "800",
    letterSpacing: 0.6,
  },
  appleScoreCard: {
    marginTop: 10,
    height: 58,
    borderRadius: 29,
    borderWidth: 1,
    borderColor: "#9ce58f",
    backgroundColor: "#d8f3d6",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 14,
  },
  appleScoreLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  appleScoreLabel: {
    fontSize: 16,
    lineHeight: 20,
    color: "#3f6347",
    fontWeight: "800",
  },
  appleScoreValue: {
    fontSize: 32,
    lineHeight: 34,
    color: "#30bf48",
    fontWeight: "800",
  },
  gameBoardCard: {
    marginTop: 10,
    borderRadius: 24,
    borderWidth: 2,
    borderColor: "#bfd3c3",
    backgroundColor: "#f5f8f6",
    minHeight: 300,
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
  },
  gameGrid: {
    width: 240,
    height: 240,
    flexDirection: "row",
    flexWrap: "wrap",
    backgroundColor: "#eef3ef",
    borderRadius: 8,
    overflow: "hidden",
  },
  cell: {
    width: `${100 / GRID_SIZE}%`,
    height: `${100 / GRID_SIZE}%`,
    borderWidth: 0.5,
    borderColor: "#edf1ee",
    backgroundColor: "#f7f9f8",
  },
  cellSnake: {
    backgroundColor: "#42d61b",
  },
  cellHead: {
    backgroundColor: "#29b90f",
  },
  cellApple: {
    backgroundColor: "#ff8f8f",
  },
  startOverlay: {
    position: "absolute",
    inset: 0,
    alignItems: "center",
    justifyContent: "center",
  },
  startGameButton: {
    height: 56,
    minWidth: 150,
    paddingHorizontal: 24,
    borderRadius: 28,
    backgroundColor: "#42d61b",
    alignItems: "center",
    justifyContent: "center",
    shadowColor: "#000",
    shadowOpacity: 0.18,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 4 },
    elevation: 4,
  },
  startGameButtonText: {
    fontSize: 20,
    lineHeight: 24,
    fontWeight: "900",
    color: "#1f2b38",
    letterSpacing: 0.5,
  },
  controlsCard: {
    marginTop: 10,
    borderRadius: 26,
    borderWidth: 1,
    borderColor: "#c8d7cb",
    backgroundColor: "#e6ebe7",
    paddingTop: 10,
    paddingBottom: 8,
    alignItems: "center",
    gap: 8,
  },
  controlsRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  controlButton: {
    width: 74,
    height: 74,
    borderRadius: 14,
    backgroundColor: "#dbe2dd",
    borderWidth: 1,
    borderColor: "#bccac0",
    alignItems: "center",
    justifyContent: "center",
  },
  controlsLabel: {
    fontSize: 12,
    letterSpacing: 1.4,
    color: "#6b8674",
    fontWeight: "800",
  },
  memoryContainer: {
    flex: 1,
    marginHorizontal: 12,
    marginTop: 10,
    marginBottom: 8,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "#c8d7cb",
    backgroundColor: "#eef3ef",
    paddingHorizontal: 12,
    paddingTop: 12,
    paddingBottom: 10,
  },
  memoryHeaderRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  memoryTitle: {
    fontSize: 34,
    lineHeight: 38,
    color: "#2f4f36",
    fontWeight: "800",
    flexShrink: 1,
  },
  memorySubtitle: {
    marginTop: 2,
    fontSize: 14,
    lineHeight: 18,
    color: "#70947b",
    fontWeight: "700",
  },
  memoryInfoRow: {
    marginTop: 12,
    flexDirection: "row",
    gap: 10,
  },
  memoryInfoCard: {
    flex: 1,
    minHeight: 80,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: "#bbcec0",
    backgroundColor: "#dce8dc",
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 10,
    paddingVertical: 8,
    gap: 6,
  },
  memoryStatusCard: {
    backgroundColor: "#c9e7c5",
  },
  memoryInfoLabel: {
    fontSize: 12,
    lineHeight: 14,
    fontWeight: "800",
    letterSpacing: 1.2,
    color: "#639462",
  },
  memoryInfoValue: {
    fontSize: 44,
    lineHeight: 46,
    color: "#1c2a36",
    fontWeight: "900",
  },
  memoryAttemptsValue: {
    fontSize: 34,
    lineHeight: 36,
    color: "#1c2a36",
    fontWeight: "900",
  },
  memoryStatusText: {
    fontSize: 18,
    lineHeight: 22,
    color: "#1f2b38",
    fontWeight: "800",
    textAlign: "center",
  },
  memoryGridCard: {
    marginTop: 12,
    borderRadius: 24,
    borderWidth: 2,
    borderColor: "#bfd3c3",
    backgroundColor: "#f5f8f6",
    paddingHorizontal: 10,
    paddingVertical: 12,
  },
  memoryGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    gap: 8,
  },
  memoryCell: {
    width: "23%",
    aspectRatio: 1,
    borderRadius: 16,
    backgroundColor: "#d6e2d5",
    borderWidth: 1,
    borderColor: "#cfddcf",
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
  },
  memoryCellContent: {
    width: "100%",
    height: "100%",
    alignItems: "center",
    justifyContent: "center",
  },
  memoryCellFlipped: {
    backgroundColor: "#f4f8f3",
    borderColor: "#93e381",
    borderWidth: 2,
  },
  memoryCellMatched: {
    backgroundColor: "#e2f6df",
  },
  memoryCellDot: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: "#dbe7db",
  },
  memoryIcon: {
    lineHeight: 24,
    includeFontPadding: false,
    textAlignVertical: "center",
    transform: [{ translateY: -1 }],
  },
  memoryRestartButton: {
    marginTop: 14,
    borderRadius: 22,
    minHeight: 62,
    backgroundColor: "#42d61b",
    borderWidth: 1,
    borderColor: "#36b616",
    alignItems: "center",
    justifyContent: "center",
    flexDirection: "row",
    gap: 8,
  },
  memoryRestartText: {
    fontSize: 31,
    lineHeight: 34,
    color: "#15202b",
    fontWeight: "900",
  },
  unscrambleContainer: {
    flex: 1,
    marginHorizontal: 12,
    marginTop: 10,
    marginBottom: 8,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "#c8d7cb",
    backgroundColor: "#eef3ef",
    paddingHorizontal: 12,
    paddingTop: 12,
    paddingBottom: 10,
  },
  unscrambleHeaderRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  unscrambleHeaderTextWrap: {
    flex: 1,
    minWidth: 0,
    paddingRight: 8,
  },
  unscrambleTitle: {
    fontSize: 30,
    lineHeight: 34,
    color: "#2f4f36",
    fontWeight: "800",
    flexShrink: 1,
  },
  unscrambleSubtitle: {
    marginTop: 2,
    fontSize: 14,
    lineHeight: 18,
    color: "#70947b",
    fontWeight: "700",
  },
  unscrambleGameCenter: {
    flex: 1,
    justifyContent: "center",
  },
  unscrambleAnswerCard: {
    borderRadius: 22,
    borderWidth: 1.5,
    borderStyle: "dashed",
    borderColor: "#b7c8b8",
    backgroundColor: "#edf3ec",
    paddingHorizontal: 10,
    paddingTop: 10,
    paddingBottom: 12,
  },
  unscrambleAnswerTitle: {
    fontSize: 15,
    lineHeight: 19,
    color: "#62855e",
    fontWeight: "900",
    letterSpacing: 1.1,
    textAlign: "center",
  },
  unscrambleAnswerHint: {
    marginTop: 8,
    fontSize: 13,
    lineHeight: 16,
    color: "#70947b",
    fontWeight: "700",
    textAlign: "center",
  },
  unscrambleSlotsWrap: {
    marginTop: 10,
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "center",
    gap: 8,
  },
  unscrambleSlot: {
    width: 52,
    height: 52,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "#c1d0c1",
    backgroundColor: "#f7faf7",
    alignItems: "center",
    justifyContent: "center",
  },
  unscrambleSlotText: {
    fontSize: 30,
    lineHeight: 32,
    color: "#1f2b38",
    fontWeight: "900",
  },
  unscrambleLettersCard: {
    marginTop: 14,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: "#d2dfd1",
    backgroundColor: "#e0e8df",
    paddingHorizontal: 10,
    paddingTop: 10,
    paddingBottom: 12,
  },
  unscrambleLettersTitle: {
    fontSize: 13,
    lineHeight: 16,
    color: "#637b70",
    fontWeight: "900",
    letterSpacing: 1.5,
    textAlign: "center",
  },
  unscrambleLettersCanvas: {
    marginTop: 10,
    width: UNSCRAMBLE_CANVAS_WIDTH,
    alignSelf: "center",
    minHeight: 140,
    position: "relative",
  },
  unscrambleLetterTile: {
    position: "absolute",
    width: UNSCRAMBLE_TILE_SIZE,
    height: UNSCRAMBLE_TILE_SIZE,
    borderRadius: 12,
    backgroundColor: "#53df1c",
    borderWidth: 1,
    borderColor: "#47ba1c",
    alignItems: "center",
    justifyContent: "center",
    shadowColor: "#000",
    shadowOpacity: 0.12,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 3 },
    elevation: 3,
  },
  unscrambleLetterText: {
    fontSize: 34,
    lineHeight: 36,
    color: "#15202b",
    fontWeight: "900",
  },
  unscrambleStatusText: {
    marginTop: 12,
    textAlign: "center",
    fontSize: 17,
    lineHeight: 21,
    color: "#4f6d58",
    fontWeight: "700",
    minHeight: 42,
  },
});
