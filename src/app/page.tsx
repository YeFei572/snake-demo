"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";

const GRID_SIZE = 20;
const MIN_SPEED = 80;
const MAX_SPEED = 260;
const DEFAULT_SPEED_LEVEL = 5;
const INITIAL_SNAKE = [
  { x: 10, y: 10 },
  { x: 9, y: 10 },
  { x: 8, y: 10 },
];
const INITIAL_DIRECTION = { x: 1, y: 0 };

type Position = { x: number; y: number };
type RenderSegment = { x: number; y: number };
type GameStatus = "idle" | "running" | "paused" | "gameover";

const positionKey = (pos: Position) => `${pos.x}:${pos.y}`;

const randomFood = (occupied: Set<string>): Position => {
  const available: Position[] = [];
  for (let y = 0; y < GRID_SIZE; y += 1) {
    for (let x = 0; x < GRID_SIZE; x += 1) {
      const key = `${x}:${y}`;
      if (!occupied.has(key)) {
        available.push({ x, y });
      }
    }
  }

  if (available.length === 0) {
    return { x: 0, y: 0 };
  }

  return available[Math.floor(Math.random() * available.length)];
};

const randomFoodCount = () => Math.floor(Math.random() * 3) + 1;

const randomFoodSet = (occupied: Set<string>, count: number): Position[] => {
  const foods: Position[] = [];
  const updated = new Set(occupied);

  for (let i = 0; i < count; i += 1) {
    const next = randomFood(updated);
    updated.add(positionKey(next));
    foods.push(next);
  }

  return foods;
};

const refillFoods = (occupied: Set<string>, existing: Position[]) => {
  const targetCount = Math.max(existing.length, randomFoodCount());
  const updated = new Set(occupied);
  const foods = [...existing];
  foods.forEach((food) => updated.add(positionKey(food)));

  while (foods.length < targetCount) {
    const next = randomFood(updated);
    updated.add(positionKey(next));
    foods.push(next);
  }

  return foods;
};

export default function Home() {
  const [snake, setSnake] = useState<Position[]>(INITIAL_SNAKE);
  const [foods, setFoods] = useState<Position[]>(() =>
    randomFoodSet(new Set(INITIAL_SNAKE.map(positionKey)), randomFoodCount())
  );
  const [score, setScore] = useState(0);
  const [status, setStatus] = useState<GameStatus>("running");
  const [speedLevel, setSpeedLevel] = useState(DEFAULT_SPEED_LEVEL);
  const directionRef = useRef(INITIAL_DIRECTION);
  const previousSnakeRef = useRef<Position[]>(INITIAL_SNAKE);
  const [renderSnake, setRenderSnake] = useState<RenderSegment[]>(INITIAL_SNAKE);
  const canTurnRef = useRef(true);
  const cellSize = 100 / GRID_SIZE;
  const spriteTextureUrl =
    "https://opengameart.org/sites/default/files/preview_1166.png";

  const resetGame = useCallback(() => {
    setSnake(INITIAL_SNAKE);
    const occupied = new Set(INITIAL_SNAKE.map(positionKey));
    setFoods(randomFoodSet(occupied, randomFoodCount()));
    setScore(0);
    setSpeedLevel(DEFAULT_SPEED_LEVEL);
    directionRef.current = INITIAL_DIRECTION;
    previousSnakeRef.current = INITIAL_SNAKE;
    setRenderSnake(INITIAL_SNAKE);
    canTurnRef.current = true;
    setStatus("running");
  }, []);

  const setDirection = useCallback((next: Position) => {
    if (!canTurnRef.current) {
      return;
    }

    const current = directionRef.current;
    const isHorizontal = current.x !== 0;
    const isVertical = current.y !== 0;

    if (isHorizontal && next.x !== 0) {
      return;
    }

    if (isVertical && next.y !== 0) {
      return;
    }

    directionRef.current = next;
    canTurnRef.current = false;
  }, []);

  useEffect(() => {
    const handleKey = (event: KeyboardEvent) => {
      switch (event.key) {
        case "ArrowUp":
        case "w":
        case "W":
          setDirection({ x: 0, y: -1 });
          break;
        case "ArrowDown":
        case "s":
        case "S":
          setDirection({ x: 0, y: 1 });
          break;
        case "ArrowLeft":
        case "a":
        case "A":
          setDirection({ x: -1, y: 0 });
          break;
        case "ArrowRight":
        case "d":
        case "D":
          setDirection({ x: 1, y: 0 });
          break;
        case " ":
          setStatus((prev) => (prev === "running" ? "paused" : "running"));
          break;
        case "r":
        case "R":
          resetGame();
          break;
        default:
          break;
      }
    };

    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [resetGame, setDirection]);

  const tickMs = useMemo(() => {
    const ratio = (speedLevel - 1) / 9;
    return Math.round(MAX_SPEED - ratio * (MAX_SPEED - MIN_SPEED));
  }, [speedLevel]);

  useEffect(() => {
    if (status !== "running") {
      return;
    }

    const interval = window.setInterval(() => {
      setSnake((prevSnake) => {
        previousSnakeRef.current = prevSnake;
        const head = prevSnake[0];
        const direction = directionRef.current;
        const next = { x: head.x + direction.x, y: head.y + direction.y };

        if (
          next.x < 0 ||
          next.x >= GRID_SIZE ||
          next.y < 0 ||
          next.y >= GRID_SIZE
        ) {
          setStatus("gameover");
          return prevSnake;
        }

        const nextKey = positionKey(next);
        const body = prevSnake.slice(0, -1);
        if (body.some((segment) => positionKey(segment) === nextKey)) {
          setStatus("gameover");
          return prevSnake;
        }

        let nextSnake = [next, ...prevSnake];
        const foodIndex = foods.findIndex(
          (foodItem) => foodItem.x === next.x && foodItem.y === next.y
        );
        if (foodIndex >= 0) {
          setScore((prev) => prev + 1);
          const occupied = new Set(nextSnake.map(positionKey));
          const remainingFoods = foods.filter((_, index) => index !== foodIndex);
          setFoods(refillFoods(occupied, remainingFoods));
        } else {
          nextSnake = nextSnake.slice(0, -1);
        }

        canTurnRef.current = true;
        return nextSnake;
      });
    }, tickMs);

    return () => window.clearInterval(interval);
  }, [foods, status, tickMs]);

  useEffect(() => {
    let rafId = 0;
    let lastTime = performance.now();

    const animate = (time: number) => {
      const delta = Math.min(time - lastTime, tickMs);
      const alpha = tickMs === 0 ? 1 : delta / tickMs;
      lastTime = time;

      const currentSnake = snake;
      if (status === "paused" || status === "gameover") {
        setRenderSnake(currentSnake);
        rafId = window.requestAnimationFrame(animate);
        return;
      }
      const previousSnake = previousSnakeRef.current;
      const length = currentSnake.length;
      const interpolated: RenderSegment[] = [];

      for (let i = 0; i < length; i += 1) {
        const current = currentSnake[i];
        const previous = previousSnake[i] ?? current;
        interpolated.push({
          x: previous.x + (current.x - previous.x) * alpha,
          y: previous.y + (current.y - previous.y) * alpha,
        });
      }

      setRenderSnake(interpolated);
      rafId = window.requestAnimationFrame(animate);
    };

    rafId = window.requestAnimationFrame(animate);
    return () => window.cancelAnimationFrame(rafId);
  }, [snake, status, tickMs]);

  const cells = useMemo(
    () => Array.from({ length: GRID_SIZE * GRID_SIZE }, () => "empty"),
    []
  );

  return (
    <div className="min-h-screen bg-[#0b0f0f] text-white">
      <main className="mx-auto flex min-h-screen w-full max-w-6xl flex-col justify-center px-6 py-16 sm:px-10">
        <header className="flex flex-col gap-4 border border-emerald-400/30 bg-[#0f1c17] px-6 py-5 sm:px-8">
          <p className="text-xs uppercase tracking-[0.4em] text-emerald-300/80">
            Arcade Mode
          </p>
          <div className="flex flex-wrap items-end justify-between gap-4">
            <h1 className="text-3xl font-semibold tracking-tight text-emerald-200 sm:text-4xl">
              Snake Protocol
            </h1>
            <div className="flex items-center gap-6 text-sm text-emerald-200/70">
              <div className="flex flex-col text-right">
                <span className="text-[11px] uppercase tracking-[0.2em] text-emerald-300/60">
                  High Score
                </span>
                <span className="text-lg font-semibold text-emerald-100">12,840</span>
              </div>
              <div className="h-10 w-px bg-emerald-400/30" />
              <div className="flex flex-col text-right">
                <span className="text-[11px] uppercase tracking-[0.2em] text-emerald-300/60">
                  Speed
                </span>
                <span className="text-lg font-semibold text-emerald-100">
                  Level {speedLevel}
                </span>
              </div>
            </div>
          </div>
        </header>

        <section className="mt-10 grid gap-10 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,0.8fr)]">
          <div className="flex flex-col gap-6">
            <div className="flex items-center justify-between border border-emerald-400/30 bg-[#0f1c17] px-5 py-4 text-sm uppercase tracking-[0.2em] text-emerald-200/80">
              <span>Run Status</span>
              <span className="text-emerald-300">
                {status === "running"
                  ? "Running"
                  : status === "paused"
                  ? "Paused"
                  : status === "gameover"
                  ? "Game Over"
                  : "Ready"}
              </span>
            </div>

            <div className="relative aspect-square w-full overflow-hidden border border-emerald-400/50 bg-[#07110d] shadow-[0_0_50px_rgba(16,185,129,0.2)]">
              <div
                className="absolute inset-0 grid gap-px bg-emerald-500/5"
                style={{
                  gridTemplateColumns: `repeat(${GRID_SIZE}, minmax(0, 1fr))`,
                }}
              >
                {cells.map((cell, index) => (
                  <div
                    key={index}
                    className={
                      cell === "empty" ? "bg-[#0b1913]" : "bg-[#0b1913]"
                    }
                  />
                ))}
              </div>
              <div
                className="absolute inset-0 pointer-events-none"
                aria-hidden="true"
              >
                <div
                  className="absolute inset-0 opacity-15 mix-blend-screen"
                  style={{
                    backgroundImage: `url(${spriteTextureUrl})`,
                    backgroundSize: "220%",
                    backgroundPosition: "center",
                  }}
                />
                <div className="absolute inset-0">
                  {foods.map((foodItem) => (
                    <div
                      key={positionKey(foodItem)}
                      className="absolute rounded-full bg-gradient-to-br from-lime-200 via-lime-300 to-emerald-200 shadow-[0_0_18px_rgba(190,242,100,0.75)] ring-2 ring-lime-200/60 animate-pulse"
                      style={{
                        left: `${(foodItem.x / GRID_SIZE) * 100}%`,
                        top: `${(foodItem.y / GRID_SIZE) * 100}%`,
                        width: `${cellSize}%`,
                        height: `${cellSize}%`,
                        backgroundImage: `url(${spriteTextureUrl})`,
                        backgroundSize: "180%",
                        backgroundPosition: "center",
                      }}
                    />
                  ))}
                </div>
                <div className="absolute inset-0">
                  {renderSnake.map((segment, index) => {
                    const isHead = index === 0;
                    return (
                      <div
                        key={`segment-${index}`}
                        className={
                          isHead
                            ? "absolute rounded-[0.6rem] bg-gradient-to-br from-emerald-100 via-emerald-300 to-emerald-500 shadow-[0_0_22px_rgba(110,231,183,0.75)] ring-2 ring-emerald-200/60"
                            : "absolute rounded-[0.5rem] bg-gradient-to-br from-emerald-300/90 via-emerald-400/80 to-emerald-600/70 shadow-[0_0_14px_rgba(16,185,129,0.55)]"
                        }
                        style={{
                          left: `${(segment.x / GRID_SIZE) * 100}%`,
                          top: `${(segment.y / GRID_SIZE) * 100}%`,
                          width: `${cellSize}%`,
                          height: `${cellSize}%`,
                          backgroundImage: `url(${spriteTextureUrl})`,
                          backgroundSize: isHead ? "200%" : "160%",
                          backgroundPosition: "center",
                        }}
                      />
                    );
                  })}
                </div>
              </div>
              {status === "gameover" && (
                <div className="absolute inset-0 flex items-center justify-center bg-black/60 text-center">
                  <div className="space-y-3 border border-emerald-400/40 bg-[#0f1c17] px-8 py-6">
                    <p className="text-sm uppercase tracking-[0.35em] text-emerald-200/80">
                      Game Over
                    </p>
                    <p className="text-2xl font-semibold text-emerald-100">
                      Score {score}
                    </p>
                    <button
                      className="border border-emerald-400/40 bg-[#091814] px-4 py-2 text-xs uppercase tracking-[0.25em] text-emerald-100"
                      onClick={resetGame}
                    >
                      Restart
                    </button>
                  </div>
                </div>
              )}
            </div>

            <div className="grid gap-4 sm:grid-cols-3">
              <article className="border border-emerald-400/30 bg-[#0f1c17] px-4 py-4">
                <p className="text-[11px] uppercase tracking-[0.2em] text-emerald-300/70">
                  Score
                </p>
                <p className="mt-2 text-2xl font-semibold text-emerald-100">
                  {score}
                </p>
                <p className="mt-1 text-xs text-emerald-200/60">Current run</p>
              </article>
              <article className="border border-emerald-400/30 bg-[#0f1c17] px-4 py-4">
                <p className="text-[11px] uppercase tracking-[0.2em] text-emerald-300/70">
                  Length
                </p>
                <p className="mt-2 text-2xl font-semibold text-emerald-100">
                  {snake.length}
                </p>
                <p className="mt-1 text-xs text-emerald-200/60">Segments</p>
              </article>
              <article className="border border-emerald-400/30 bg-[#0f1c17] px-4 py-4">
                <p className="text-[11px] uppercase tracking-[0.2em] text-emerald-300/70">
                  Fuel</p>
                <div className="mt-3 h-2 w-full bg-emerald-200/10">
                  <div className="h-full w-3/4 bg-emerald-300" />
                </div>
                <p className="mt-2 text-xs text-emerald-200/60">Boost ready</p>
              </article>
            </div>
          </div>

          <aside className="flex flex-col gap-6">
            <section className="border border-emerald-400/30 bg-[#0f1c17] px-6 py-6">
              <h2 className="text-sm uppercase tracking-[0.3em] text-emerald-200/80">
                Controls
              </h2>
              <div className="mt-5 grid grid-cols-3 gap-3 text-center text-xs uppercase tracking-[0.25em] text-emerald-100">
                <div />
                <button
                  className="border border-emerald-400/40 bg-[#091814] py-3"
                  onClick={() => setDirection({ x: 0, y: -1 })}
                >
                  Up
                </button>
                <div />
                <button
                  className="border border-emerald-400/40 bg-[#091814] py-3"
                  onClick={() => setDirection({ x: -1, y: 0 })}
                >
                  Left
                </button>
                <button
                  className="border border-emerald-400/40 bg-[#091814] py-3"
                  onClick={() => setDirection({ x: 0, y: 1 })}
                >
                  Down
                </button>
                <button
                  className="border border-emerald-400/40 bg-[#091814] py-3"
                  onClick={() => setDirection({ x: 1, y: 0 })}
                >
                  Right
                </button>
              </div>
              <div className="mt-6 flex flex-wrap gap-3 text-xs text-emerald-200/70">
                <span className="border border-emerald-400/30 px-3 py-2">Space = Pause</span>
                <span className="border border-emerald-400/30 px-3 py-2">R = Restart</span>
              </div>
            </section>

            <section className="border border-emerald-400/30 bg-[#0f1c17] px-6 py-6">
              <div className="flex items-center justify-between text-sm uppercase tracking-[0.3em] text-emerald-200/80">
                <h2>Speed Control</h2>
                <span className="text-xs tracking-[0.2em] text-emerald-300">
                  {speedLevel}
                </span>
              </div>
              <p className="mt-3 text-xs text-emerald-200/60">
                Tune the tempo without interrupting the run.
              </p>
              <div className="mt-5 space-y-3">
                <label className="flex items-center justify-between text-xs uppercase tracking-[0.25em] text-emerald-200/70">
                  <span>Tempo</span>
                  <span className="text-emerald-300">Level {speedLevel}</span>
                </label>
                <input
                  type="range"
                  min={1}
                  max={10}
                  step={1}
                  value={speedLevel}
                  onChange={(event) => setSpeedLevel(Number(event.target.value))}
                  className="h-2 w-full cursor-pointer appearance-none rounded-full bg-emerald-200/10 accent-emerald-300"
                />
                <div className="flex items-center justify-between text-[11px] uppercase tracking-[0.25em] text-emerald-200/60">
                  <span>Glide</span>
                  <span>Hyper</span>
                </div>
              </div>
            </section>

            <section className="border border-emerald-400/30 bg-[#0f1c17] px-6 py-6">
              <h2 className="text-sm uppercase tracking-[0.3em] text-emerald-200/80">
                Status
              </h2>
              <div className="mt-4 space-y-3 text-sm text-emerald-100/80">
                <div className="flex items-center justify-between">
                  <span>System</span>
                  <span className="text-emerald-300">Online</span>
                </div>
                <div className="flex items-center justify-between">
                  <span>Mode</span>
                  <span className="text-emerald-300">Survival</span>
                </div>
                <div className="flex items-center justify-between">
                  <span>Next Drop</span>
                  <span className="text-emerald-300">00:18</span>
                </div>
              </div>
            </section>
          </aside>
        </section>
      </main>
    </div>
  );
}
