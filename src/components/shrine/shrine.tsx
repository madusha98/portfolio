"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { ArrowRight, Compass, X, MapPin, ArrowUpRight } from "lucide-react";
import type { ExhibitState } from "./exhibits";
import {
  Volume2,
  VolumeX,
  Camera,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import type { createWorld } from "./world";
import "./shrine.css";

export default function Shrine({ children }: { children: ReactNode }) {
  const [classic, setClassic] = useState(false);
  useEffect(() => {
    const check = () => setClassic(!!location.hash);
    check();
    window.addEventListener("hashchange", check);
    return () => window.removeEventListener("hashchange", check);
  }, []);
  useEffect(() => {
    if (classic)
      document.getElementById(location.hash.slice(1))?.scrollIntoView();
  }, [classic]);
  return classic ? (
    <>
      {children}
      <a
        href="#"
        onClick={() => setClassic(false)}
        className="fixed bottom-5 right-5 z-50 bg-neutral-900 px-5 py-3 text-sm text-white"
      >
        Enter shrine
      </a>
    </>
  ) : (
    <Game />
  );
}

type GameWorld = ReturnType<typeof createWorld>;
function Game() {
  const ref = useRef<HTMLCanvasElement>(null);
  const nearest = useRef(-1);
  const game = useRef<GameWorld | null>(null);
  const [names, setNames] = useState<string[]>([]);
  const [ready, setReady] = useState(false),
    [error, setError] = useState(false);
  const [volume, setVolume] = useState(0.68);
  const [time, setTime] = useState<number | null>(null);
  const previousVolume = useRef(0.68);
  function changeVolume(v: number) {
    if (v > 0) previousVolume.current = v;
    setVolume(v);
    if (started) game.current?.sound.start(v);
  }
  const [arriving, setArriving] = useState(false);
  const [places, setPlaces] = useState<string[]>([]);
  const [started, start] = useState(false),
    [near, setNear] = useState(-1);
  const [view, setView] = useState<ExhibitState>({
    playing: false,
    id: -1,
    item: 0,
    count: 0,
    action: "",
    lit: 0,
    collected: 0,
    taken: 0,
  });
  const [flash, setFlash] = useState(false);
  const reading = view.id >= 0;
  const [panel, open] = useState<number | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const playing = started && panel === null;
  const inspect = (i: number) => {
    if (i < 0) return;
    game.current?.exhibits.show(Math.min(5, i), Math.max(0, i - 5));
  };
  const shoot = () => {
    game.current?.snapshot();
    setFlash(true);
  };
  useEffect(() => {
    if (!flash) return;
    const t = setTimeout(() => setFlash(false), 1800);
    return () => clearTimeout(t);
  }, [flash]);
  useEffect(() => {
    let dead = false;
    const el = ref.current!;
    const proximity = (e: Event) =>
      setNear((nearest.current = (e as CustomEvent).detail));
    function exhibit(e: Event) {
      const state = (e as CustomEvent<ExhibitState>).detail;
      if (state.id >= 0 && document.pointerLockElement === el)
        document.exitPointerLock();
      setView(state);
    }
    el.addEventListener("exhibit", exhibit);
    el.addEventListener("near", proximity);
    import("./world")
      .then(({ createWorld, stops, viewpoints }) => {
        if (dead) return;
        setPlaces(viewpoints.map((p) => p.name));
        setNames(stops.map((p) => p.name));
        game.current = createWorld(
          el,
          () => setReady(true),
          () => setError(true),
        );
      })
      .catch(() => setError(true));
    return () => {
      dead = true;
      el.removeEventListener("near", proximity);
      el.removeEventListener("exhibit", exhibit);
      game.current?.dispose();
      game.current = null;
    };
  }, []);
  useEffect(() => {
    if (panel !== null) dialog.current?.showModal();
    else dialog.current?.close();
    game.current?.play(playing);
    if (!playing) return;
    const g = game.current!,
      el = ref.current!;
    let moved = 0,
      pointer = -1,
      px = 0,
      py = 0;
    function down(e: PointerEvent) {
      moved = 0;
      pointer = e.pointerId;
      px = e.clientX;
      py = e.clientY;
      el.setPointerCapture(pointer);
    }
    function move(e: PointerEvent) {
      if (g.exhibits.reading) return;
      if (document.pointerLockElement === el) g.look(e.movementX, e.movementY);
      else if (pointer === e.pointerId) {
        moved += Math.hypot(e.clientX - px, e.clientY - py);
        g.look(e.clientX - px, e.clientY - py);
        px = e.clientX;
        py = e.clientY;
      }
    }
    function up() {
      pointer = -1;
    }
    function key(e: KeyboardEvent) {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.code.startsWith("Arrow")) e.preventDefault();
      if (g.exhibits.reading) {
        if (e.repeat) return;
        if (e.code === "Escape" || e.code === "KeyQ") g.exhibits.close();
        if (e.code === "ArrowRight" || e.code === "KeyD") g.exhibits.step(1);
        if (e.code === "ArrowLeft" || e.code === "KeyA") g.exhibits.step(-1);
        if (e.code === "KeyE") g.exhibits.use();
        if (e.code.startsWith("Digit"))
          g.exhibits.press(Number(e.code.slice(5)) - 1);
        return;
      }
      if (e.code === "KeyC" && !e.repeat) shoot();
      g.keys.add(e.code);
      if (e.code === "KeyE" && nearest.current >= 0) inspect(nearest.current);
      if (e.code === "KeyM" || e.code === "Escape") open(-1);
    }
    function release(e: KeyboardEvent) {
      g.keys.delete(e.code);
    }
    function clear() {
      g.keys.clear();
      g.move(0, 0);
    }
    el.onpointerdown = down;
    el.onpointermove = move;
    el.onpointerup = (e) => {
      if (moved < 6 && pointer === e.pointerId && !document.pointerLockElement)
        g.exhibits.pick(e.clientX, e.clientY, nearest.current);
    };
    el.onlostpointercapture = up;
    el.ondblclick = () => {
      if (!g.exhibits.reading) el.requestPointerLock?.()?.catch(() => {});
    };
    window.addEventListener("keydown", key);
    window.addEventListener("keyup", release);
    window.addEventListener("blur", clear);
    return () => {
      if (document.pointerLockElement === el) document.exitPointerLock();
      el.onpointerup =
        el.onpointerdown =
        el.onpointermove =
        el.onlostpointercapture =
        el.ondblclick =
          null;
      window.removeEventListener("keydown", key);
      window.removeEventListener("keyup", release);
      window.removeEventListener("blur", clear);
    };
  }, [playing, panel]);
  const enter = () => {
    setArriving(false);
    start(true);
    open(null);
    ref.current?.focus();
  };
  return (
    <div
      className={
        "shrine " +
        (started ? "walking" : arriving ? "arrival entering" : "arrival")
      }
    >
      <canvas ref={ref} tabIndex={-1} aria-label="Walkable mountain shrine" />
      <div className="shade" />
      {!reading && (
        <div className="topline" inert={arriving}>
          <button
            className="signature"
            aria-label="Return to entrance"
            onClick={() => {
              start(false);
              game.current?.reset();
            }}
          >
            <span>ML</span> <b>Madusha Lakruwan</b>
          </button>
          <div>
            <a href="#home">
              Classic site <ArrowUpRight size={15} />
            </a>
            <button
              className="sound"
              aria-label={volume ? "Mute sound" : "Enable sound"}
              onClick={() => changeVolume(volume ? 0 : previousVolume.current)}
            >
              {volume ? <Volume2 size={19} /> : <VolumeX size={19} />}
            </button>
            <button onClick={() => open(-1)}>
              <Compass size={18} /> Guide
            </button>
          </div>
        </div>
      )}
      {!started ? (
        <div className="title">
          <div className="eyebrow">
            Staff Engineer <i /> Colombo, Sri Lanka
          </div>
          <h1>
            Madusha
            <br />
            Lakruwan
          </h1>
          {error ? (
            <a className="enter" href="#home">
              Open classic portfolio <ArrowRight />
            </a>
          ) : (
            <button
              className="enter"
              disabled={!ready || arriving}
              onClick={() => {
                setArriving(true);
                game.current?.sound.start(volume);
                game.current?.arrive(enter);
              }}
            >
              {ready ? "Enter shrine" : "Loading shrine…"}{" "}
              <ArrowRight size={21} />
            </button>
          )}
          {error && <p>The 3D scene couldn’t load on this device.</p>}
        </div>
      ) : reading ? (
        <>
          <div className="readingHead">
            <button onClick={() => game.current?.exhibits.close()}>
              {" "}
              <X size={17} /> Walk away
            </button>
            <span>
              {view.id === 5 ? "Career lanterns" : names[view.id]}　
              {view.item + 1} / {view.count}
            </span>
          </div>
          <div className="readingControls">
            <button
              aria-label="Previous"
              onClick={() => game.current?.exhibits.step(-1)}
            >
              <ChevronLeft />
            </button>
            {view.id === 0 && !view.playing && (
              <button onClick={() => game.current?.exhibits.challenge()}>
                Play
              </button>
            )}
            {view.action && (
              <button
                className="use"
                onClick={() => game.current?.exhibits.use()}
              >
                {view.action}
              </button>
            )}
            <button
              aria-label="Next"
              onClick={() => game.current?.exhibits.step(1)}
            >
              <ChevronRight />
            </button>
          </div>
        </>
      ) : (
        <>
          <div className="reticle" />
          <button
            className="shutter"
            aria-label="Photograph the shrine"
            onClick={shoot}
          >
            <Camera size={19} /> <kbd>C</kbd>
          </button>
          {flash && (
            <div className="toast" role="status">
              Print hung in the photo gallery
            </div>
          )}
          <div className="quest">
            {view.lit === 9 && view.collected === 6 && view.taken
              ? "Fireflies awakened at the main hall"
              : view.lit +
                " / 9 lanterns　 " +
                view.collected +
                " / 6 seals　 " +
                (view.taken ? "✓" : "0 / 1") +
                " photo"}
          </div>
          <div className="walkHelp">
            <span>
              WASD to walk　·　Drag to look　·　Double-click for mouse
              look　·　M for guide
            </span>
            <b>Drag to look</b>
          </div>
          <div
            className="stick"
            onPointerDown={(e) =>
              e.currentTarget.setPointerCapture(e.pointerId)
            }
            onPointerMove={(e) => {
              const pad = e.currentTarget;
              if (!pad.hasPointerCapture(e.pointerId)) return;
              const r = pad.getBoundingClientRect(),
                x = e.clientX - r.left - r.width / 2,
                y = e.clientY - r.top - r.height / 2,
                scale = Math.max(32, Math.hypot(x, y));
              game.current?.move(x / scale, -y / scale);
              pad.style.setProperty(
                "--stick",
                "translate(" +
                  (x / scale) * 32 +
                  "px," +
                  (y / scale) * 32 +
                  "px)",
              );
            }}
            onLostPointerCapture={(e) => {
              game.current?.move(0, 0);
              e.currentTarget.style.removeProperty("--stick");
            }}
          >
            <i />
          </div>
          {near >= 0 && (
            <button className="engage" onClick={() => inspect(near)}>
              <kbd>E</kbd>{" "}
              {near >= 5
                ? "Light lantern " + (near - 4)
                : near === 4
                  ? "Ring bell"
                  : names[near]}{" "}
              <ArrowRight size={17} />
            </button>
          )}
        </>
      )}
      <dialog ref={dialog} onCancel={() => open(null)}>
        <button className="close" aria-label="Close" onClick={() => open(null)}>
          <X />
        </button>
        <div className="eyebrow">Madusha Lakruwan</div>
        <h2>Shrine guide</h2>
        <section className="ambience" aria-label="Atmosphere">
          <label>
            Sound{" "}
            <input
              aria-label="Sound volume"
              type="range"
              min="0"
              max="1"
              step=".01"
              value={volume}
              onChange={(e) => changeVolume(+e.target.value)}
            />{" "}
            {Math.round(volume * 100)}%
          </label>
          <div>
            {["Cycle", "Dawn", "Day", "Dusk", "Night"].map((name, i) => {
              const value = [null, 6, 12, 18.5, 0][i];
              return (
                <button
                  key={name}
                  disabled={!ready}
                  aria-pressed={time === value}
                  onClick={() => {
                    game.current?.cycle.set(value);
                    setTime(value);
                  }}
                >
                  {name}
                </button>
              );
            })}
          </div>
          <small>
            {time === null
              ? "One full day passes in eight minutes."
              : "Time is paused. Choose Cycle to resume."}
          </small>
        </section>
        <p>Fushimi Inari Taisha · Kyoto</p>
        <p>
          Pass through the Rōmon gate. Bear right at the main hall to climb the
          twin torii paths. Return on the forest trail past the pond.
        </p>
        {panel === -1 && (
          <>
            <p>
              Walk with WASD or the touch stick. Drag to look around. Approach a
              destination and press E or tap its name. Light nine career
              lanterns, play the challenges on all six project plaques and take
              a photo with C to summon fireflies at the main hall. Your prints
              stay in this visit. Use ← → to browse, E to interact and Esc to
              leave.
            </p>
            {[...names, "Career lanterns", ...places].map((name, i) => (
              <button
                className="row"
                key={name}
                disabled={!ready || error}
                onClick={() => {
                  game.current?.sound.start(volume);
                  game.current?.teleport(i);
                  enter();
                }}
              >
                <MapPin size={16} />
                {name}
                <ArrowRight size={18} />
              </button>
            ))}
            <a className="row" href="#home">
              Classic portfolio <ArrowUpRight />
            </a>
          </>
        )}
      </dialog>
    </div>
  );
}
