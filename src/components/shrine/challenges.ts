import * as T from "three";
import projects from "@/data/projects.json";

const prompts = [
  "Follow the route from the lowest elevation to the highest.",
  "Strike when the moving light reaches the flag.",
  "Find three matching pairs of rewards.",
  "Scan the tags and pick the different code, three times.",
  "Watch the notes light up, then repeat the melody.",
  "Connect everyone. Each press flips a row and column.",
];
function shuffled(values: number[]) {
  const a = [...values];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// Six raised, individually selectable keys share a wooden backboard.
export function makeChallenges(
  parent: T.Group,
  finish: () => void,
  playNote: (key: number) => void,
) {
  const tray = new T.Group();
  parent.add(tray);
  tray.visible = false;
  const shape = new T.BoxGeometry(0.48, 0.292, 0.065);
  const keys = Array.from({ length: 6 }, (_, i) => {
    const c = document.createElement("canvas");
    c.width = 400;
    c.height = 248;
    const map = new T.CanvasTexture(c);
    map.colorSpace = T.SRGBColorSpace;
    const key = new T.Mesh(
      shape,
      new T.MeshBasicMaterial({ map, toneMapped: false }),
    );
    key.position.set(((i % 3) - 1) * 0.54, i < 3 ? 0.07 : -0.275, 0.082);
    key.userData.index = i;
    tray.add(key);
    return key;
  });
  let project = 0,
    start = 0,
    turn = 0,
    target = 0,
    pressed = -1,
    pressTime = 0;
  let values: number[] = [],
    picked: number[] = [],
    message = "",
    solved = false,
    lit = -1;
  let ctx: CanvasRenderingContext2D, texture: T.CanvasTexture;
  const pairs = ["◆", "✿", "★"],
    notes = ["Do", "Re", "Mi", "Fa", "Sol", "La"];
  function redraw() {
    ctx.fillStyle = "#33251d";
    ctx.fillRect(0, 0, 1260, 840);
    ctx.textAlign = "center";
    ctx.fillStyle = "#f4d4a2";
    ctx.font = "56px Georgia";
    ctx.fillText(projects[project].title, 630, 96, 1150);
    ctx.font = "39px Georgia";
    ctx.fillStyle = "#fff2dc";
    ctx.fillText(
      solved
        ? "Seal earned   ·   " + projects[project].title
        : prompts[project],
      630,
      168,
      1140,
    );
    ctx.font = "32px system-ui";
    ctx.fillStyle = "#e6ba82";
    ctx.fillText(
      solved
        ? "Use the arrows to try another project"
        : message || "Tap a tile or use keys 1 – 6",
      630,
      795,
      1140,
    );
    ctx.textAlign = "start";
    texture.needsUpdate = true;
    keys.forEach((key, i) => {
      const tex = key.material.map!,
        pen = tex.image.getContext("2d") as CanvasRenderingContext2D;
      let text = "",
        on = solved || lit === i || picked.includes(i);
      if (project === 0) text = values[i] + " m";
      if (project === 1) text = i === target ? "⚑" : "·";
      if (project === 2) text = on ? pairs[values[i]] : "?";
      if (project === 3)
        text =
          i === target
            ? ["4838", "1363", "5656"][turn % 3]
            : ["4888", "1383", "5666"][turn % 3];
      if (project === 4) text = notes[i];
      if (project === 5) {
        on = !!values[i];
        text = on ? "●" : "○";
      }
      pen.fillStyle = on ? "#f9bd62" : "#f6e4c6";
      pen.fillRect(0, 0, 400, 248);
      pen.strokeStyle = "#bb8657";
      pen.lineWidth = 4;
      pen.strokeRect(9, 9, 382, 230);
      pen.fillStyle = "#945032";
      pen.font = "32px Georgia";
      pen.textAlign = "left";
      pen.fillText(String(i + 1), 28, 49);
      pen.fillStyle = "#3e271a";
      pen.font = "85px Georgia";
      pen.textAlign = "center";
      pen.fillText(text, 200, 157, 345);
      tex.needsUpdate = true;
    });
  }
  function flip(i: number) {
    values = values.map((v, j) =>
      Math.floor(i / 3) === Math.floor(j / 3) || i % 3 === j % 3 ? 1 - v : v,
    );
  }
  function begin(index: number, map: T.CanvasTexture) {
    project = index;
    texture = map;
    ctx = map.image.getContext("2d");
    tray.visible = true;
    solved = false;
    turn = 0;
    lit = -1;
    message = "";
    picked = [];
    pressed = -1;
    target = 1 + Math.floor(Math.random() * 4);
    start = performance.now();
    values = shuffled([120, 280, 340, 570, 820, 960]);
    if (project === 2) values = shuffled([0, 0, 1, 1, 2, 2]);
    if (project === 4) {
      values = shuffled([0, 1, 2, 3, 4, 5]).slice(0, 4);
      message = "Listen and watch…";
    }
    if (project === 5) {
      values = [1, 1, 1, 1, 1, 1];
      shuffled([0, 1, 2, 3, 4, 5]).slice(0, 2).forEach(flip);
    }
    redraw();
  }
  function press(i: number) {
    if (solved || !tray.visible || i < 0 || i > 5) return;
    const now = performance.now();
    if (project === 4 && now - start < 3000) return;
    pressTime = now;
    pressed = i;
    playNote(i);
    if (project === 0) {
      if (picked.includes(i)) return;
      if (
        values[i] === Math.min(...values.filter((_, k) => !picked.includes(k)))
      ) {
        picked.push(i);
        message = "Checkpoint " + picked.length + " of 6";
      } else message = "Look for a lower unvisited point";
      solved = picked.length === 6;
    }
    if (project === 1) {
      solved = lit === target && i === target;
      message = "Tap the flag itself as it turns gold";
    }
    if (project === 2) {
      if (
        picked.length >= 2 &&
        picked.length % 2 === 0 &&
        values[picked[picked.length - 1]] !== values[picked[picked.length - 2]]
      )
        picked.splice(-2);
      if (picked.includes(i)) return;
      picked.push(i);
      const match =
        picked.length % 2 === 0 &&
        values[i] === values[picked[picked.length - 2]];
      message =
        picked.length % 2
          ? "Choose its pair"
          : match
            ? "Match found"
            : "Try a different pair";
      solved = match && picked.length === 6;
    }
    if (project === 3) {
      if (i === target) {
        solved = ++turn === 3;
        target = (target + 1 + Math.floor(Math.random() * 5)) % 6;
        message = turn + " of 3 scanned";
      } else message = "Check the digits again";
    }
    if (project === 4) {
      if (i === values[turn]) {
        picked.push(i);
        solved = ++turn === 4;
        message = turn + " of 4 notes";
      } else {
        start = now;
        turn = 0;
        picked = [];
        message = "Watch the sequence again";
      }
    }
    if (project === 5) {
      flip(i);
      solved = values.every(Boolean);
      message = values.filter(Boolean).length + " of 6 connected";
    }
    redraw();
    if (solved) finish();
  }
  function update(now: number) {
    if (!tray.visible) return;
    keys.forEach(
      (key, i) =>
        (key.position.z =
          i === pressed && now - pressTime < 160 ? 0.054 : 0.082),
    );
    if (solved) return;
    const elapsed = now - start;
    if (project === 1) {
      const next = 5 - Math.abs(5 - (Math.floor(elapsed / 420) % 10));
      if (next !== lit) {
        lit = next;
        redraw();
      }
    }
    if (project === 4) {
      const next =
        elapsed < 2800 && elapsed % 700 < 510
          ? values[Math.floor(elapsed / 700)]
          : -1;
      if (next !== lit) {
        lit = next;
        if (lit >= 0) playNote(lit);
        redraw();
      }
      if (elapsed >= 3000 && !turn && message !== "Your turn") {
        message = "Your turn";
        redraw();
      }
    }
  }
  return {
    begin,
    press,
    update,
    hide() {
      tray.visible = false;
    },
    get active() {
      return tray.visible;
    },
    pick(ray: T.Raycaster) {
      const hit = ray.intersectObjects(keys)[0];
      if (hit) press(hit.object.userData.index);
    },
  };
}
