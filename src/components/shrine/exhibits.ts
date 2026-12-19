import * as T from "three";
import { makeChallenges } from "./challenges";
import cv from "@/data/cv.json";
import projects from "@/data/projects.json";

export const stops = [
  { name: "Project plaques", x: -5, z: -7 },
  { name: "Photo gallery", x: 5, z: -7 },
  { name: "About & skills", x: 0, z: -24.7 },
  { name: "Journal", x: -4.36, z: 9.4 },
  { name: "Contact bell", x: 4.36, z: 9.4 },
];
export const career = [...cv.experience].reverse();
export const lamps = career.map((_, i) => ({
  x: (i % 2 === 0 ? -1 : 1) * (i < 4 ? 2.52 : 2.61),
  z: [12.7, 5.6, 1, -2.3, -5.5][Math.floor(i / 2)],
}));
import { rise } from "./grounds";
export { rise } from "./grounds";
export type ExhibitState = {
  playing: boolean;
  id: number;
  item: number;
  count: number;
  action: string;
  lit: number;
  collected: number;
  taken: number;
};
type Leaf = { title: string; label: string; body: string };
type Print = {
  url: string;
  caption?: string;
  camera?: string;
  settings?: string;
  own?: boolean;
};
type Post = { title: string; date: string; content: string };
const wrap = (i: number, n: number) => ((i % n) + n) % n;
const ink = "#31251f",
  red = "#9e331d";

function pages(title: string, label: string, body: string): Leaf[] {
  const chunks: Leaf[] = [];
  let part = "";
  for (const word of body.split(/\s+/)) {
    if (part.length + word.length > 290) {
      chunks.push({ title, label, body: part });
      part = "";
    }
    part += (part ? " " : "") + word;
  }
  chunks.push({ title, label, body: part });
  return chunks;
}
function projectPages(i: number) {
  const p = projects[i];
  return [
    [p.year + "   /   " + p.category, p.description],
    ["Challenge", p.challenge],
    ["Solution", p.solution],
    ["Impact", p.impact],
    ["Tools", p.technologies.join("  ·  ")],
  ].flatMap(([label, text]) => pages(p.title, label, text));
}
const about = [
  ...pages(cv.personal.name, cv.personal.title, cv.personal.bio),
  ...Object.entries(cv.skills).flatMap(([key, list]) =>
    pages(
      key === "ai" ? "AI" : key[0].toUpperCase() + key.slice(1),
      "Skills",
      list.join("  ·  "),
    ),
  ),
  ...cv.education.map((e) => ({
    title: e.institution,
    label: "Education",
    body: e.degree + "   ·   " + e.startDate + " – " + e.endDate,
  })),
  {
    title: "Credentials",
    label: "Certification & languages",
    body: [...cv.certificates, ...cv.languages].join("   ·   "),
  },
];

function lettering(
  ctx: CanvasRenderingContext2D,
  text: string,
  y: number,
  width: number,
  size: number,
) {
  ctx.font = size + "px Georgia";
  let line = "";
  for (const word of text.split(" ")) {
    const next = line + " " + word;
    if (ctx.measureText(next).width > width && line) {
      ctx.fillText(line, 74, y, width);
      line = "";
      y += size * 1.24;
    }
    line += (line ? " " : "") + word;
  }
  ctx.fillText(line, 74, y, width);
}
function paper(
  ctx: CanvasRenderingContext2D,
  leaf: Leaf,
  index: number,
  total: number,
) {
  const wash = ctx.createLinearGradient(0, 0, 1250, 800);
  wash.addColorStop(0, "#f1d5a1");
  wash.addColorStop(0.45, "#fff1d5");
  wash.addColorStop(1, "#e8c28d");
  ctx.fillStyle = wash;
  ctx.fillRect(0, 0, 1260, 840);
  ctx.strokeStyle = "#b79668";
  ctx.lineWidth = 2;
  ctx.strokeRect(28, 28, 1204, 784);
  ctx.fillStyle = red;
  ctx.font = "bold 33px system-ui";
  ctx.fillText(leaf.label.toUpperCase(), 74, 102, 1000);
  ctx.fillStyle = ink;
  ctx.font = "74px Georgia";
  ctx.fillText(leaf.title, 72, 209, 1110);
  ctx.fillRect(74, 254, 1112, 2);
  lettering(ctx, leaf.body, 332, 1110, 42);
  ctx.font = "30px system-ui";
  ctx.fillStyle = red;
  ctx.fillText("MADUSHA   /   " + (index + 1) + "   OF   " + total, 74, 765);
  ctx.fillStyle = red;
  ctx.fillRect(1104, 698, 78, 78);
  ctx.fillStyle = "#fff1da";
  ctx.font = "39px Georgia";
  ctx.fillText("ML", 1113, 750);
}

export function makeExhibits(
  scene: T.Scene,
  camera: T.PerspectiveCamera,
  canvas: HTMLCanvasElement,
  reduced: boolean,
  sound: ReturnType<typeof import("./sound").makeSound>,
) {
  const root = new T.Group();
  scene.add(root);
  const box = new T.BoxGeometry(),
    plane = new T.PlaneGeometry();
  const timber = new T.MeshStandardMaterial({ color: 0x663623 }),
    brass = new T.MeshStandardMaterial({
      color: 0xca923d,
      metalness: 0.62,
      roughness: 0.36,
    });
  function mesh(
    parent: T.Object3D,
    g: T.BufferGeometry,
    m: T.Material,
    x: number,
    y: number,
    z: number,
    w = 1,
    h = 1,
    d = 1,
  ) {
    const obj = new T.Mesh(g, m);
    obj.position.set(x, y, z);
    obj.scale.set(w, h, d);
    parent.add(obj);
    return obj;
  }
  function art(w: number, h: number) {
    const c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    const map = new T.CanvasTexture(c);
    map.colorSpace = T.SRGBColorSpace;
    map.anisotropy = 4;
    const material = new T.MeshBasicMaterial({ map, toneMapped: false });
    return { ctx: c.getContext("2d")!, map, material };
  }
  const reader = new T.Group(),
    sheet = art(1260, 840);
  root.add(reader);
  reader.visible = false;
  const panel = mesh(reader, plane, sheet.material, 0, 0, 0.016, 1.8, 1.2);
  mesh(reader, box, timber, 0, 0, -0.015, 1.84, 1.23, 0.055);
  const rods = [-1, 1].map((s) => {
    const r = mesh(
      reader,
      new T.CylinderGeometry(0.038, 0.038, 1.99, 18),
      brass,
      0,
      s * 0.61,
      0,
    );
    r.rotation.z = Math.PI / 2;
    return r;
  });
  const bell = new T.Group();
  root.add(bell);
  bell.position.set(stops[4].x, 1.51, stops[4].z + 0.41);
  const profile = [
    [0.01, 0],
    [0.18, -0.08],
    [0.24, -0.22],
    [0.26, -0.44],
    [0.33, -0.54],
    [0.29, -0.57],
    [0.22, -0.44],
    [0.16, -0.19],
    [0.01, -0.12],
  ];
  mesh(
    bell,
    new T.LatheGeometry(
      profile.map(([x, y]) => new T.Vector2(x, y)),
      32,
    ),
    brass,
    0,
    0,
    0,
  );
  mesh(bell, new T.CylinderGeometry(0.024, 0.033, 0.39), timber, 0, -0.64, 0);
  const clapper = mesh(bell, new T.SphereGeometry(0.083), brass, 0, -0.83, 0);
  const markers = lamps.map(({ x, z }, i) => {
    const disc = art(144, 144),
      ctx = disc.ctx;
    ctx.fillStyle = "#352115";
    ctx.fillRect(0, 0, 144, 144);
    ctx.strokeStyle = "#e6b877";
    ctx.lineWidth = 5;
    ctx.strokeRect(6, 6, 132, 132);
    ctx.fillStyle = "#fff2c7";
    ctx.font = "72px Georgia";
    ctx.textAlign = "center";
    ctx.fillText(String(i + 1), 72, 96);
    const tag = mesh(
      root,
      plane,
      disc.material,
      x,
      rise(z) + 0.71,
      z,
      0.31,
      0.31,
    );
    tag.rotation.y = x < 0 ? Math.PI / 2 : -Math.PI / 2;
    tag.position.x -= Math.sign(x) * 0.19;
    return mesh(
      root,
      new T.SphereGeometry(0.084, 12, 8),
      new T.MeshBasicMaterial({ color: 0xff9a32 }),
      x,
      rise(z) + 2.17,
      z,
    );
  });
  const beacons = lamps.map(({ x, z }) => {
    const beam = mesh(
      root,
      new T.CylinderGeometry(0.026, 0.07, 0.5, 12),
      new T.MeshBasicMaterial({
        color: 0xffc459,
        transparent: true,
        opacity: 0.7,
      }),
      x,
      rise(z) + 2.23,
      z,
    );
    const torch = mesh(
      root,
      new T.SphereGeometry(0.13, 16, 10),
      new T.MeshBasicMaterial({ color: 0xffd984 }),
      x,
      rise(z) + 2.35,
      z,
    );
    return { beam, torch };
  });
  const plaques = projects.map((p, i) => {
    const face = art(300, 300),
      ctx = face.ctx;
    ctx.fillStyle = "#edc18a";
    ctx.fillRect(0, 0, 300, 300);
    ctx.fillStyle = ink;
    ctx.textAlign = "center";
    ctx.font = "bold 35px Georgia";
    ctx.fillText(p.title, 150, 253, 277);
    ctx.strokeStyle = red;
    ctx.lineWidth = 9;
    ctx.beginPath();
    if (i === 0) {
      ctx.moveTo(35, 185);
      ctx.lineTo(115, 65);
      ctx.lineTo(195, 185);
      ctx.lineTo(260, 105);
    }
    if (i === 1) {
      ctx.arc(150, 123, 74, 0.8, 5.6);
      ctx.moveTo(150, 123);
      ctx.lineTo(213, 38);
    }
    if (i === 2) {
      for (let a = 0; a <= 16; a++) {
        const r = a % 2 ? 47 : 89;
        ctx.lineTo(
          150 + Math.cos((a * Math.PI) / 8) * r,
          122 + Math.sin((a * Math.PI) / 8) * r,
        );
      }
    }
    if (i === 3) {
      ctx.rect(70, 49, 160, 143);
      ctx.moveTo(43, 118);
      ctx.lineTo(257, 118);
    }
    if (i === 4)
      for (let k = -4; k <= 4; k++) {
        const h = 24 + 56 * Math.cos(k * 0.91) ** 2;
        ctx.moveTo(150 + k * 24, 120 - h);
        ctx.lineTo(150 + k * 24, 120 + h);
      }
    if (i === 5)
      for (let k = 0; k < 3; k++) {
        ctx.moveTo(172 + k * 30, 86 + k * 34);
        ctx.arc(120 + k * 30, 86 + k * 34, 52, 0, Math.PI * 2);
      }
    ctx.stroke();
    const g = new T.Group();
    root.add(g);
    g.position.set(-5 + (i - 2.5) * 0.342, 2.8 + 1.49, -6.74);
    mesh(g, box, brass, 0, -0.12, 0, 0.012, 0.24, 0.014);
    mesh(g, box, timber, 0, -0.33, 0, 0.325, 0.335, 0.055);
    const hit = mesh(g, plane, face.material, 0, -0.33, 0.03, 0.31, 0.32);
    hit.userData.index = i;
    return hit;
  });
  const snapshots: Print[] = [];
  let photos: Print[] = Array.from({ length: 10 }, (_, i) => ({
    url: "/shrine/prints/" + i + ".jpg",
  }));
  const prints = () => [...snapshots, ...photos];
  const previews = [-1, 0, 1].map((s) => {
    const photo = art(360, 360);
    const pic = mesh(
      root,
      plane,
      photo.material,
      5 + s * 0.65,
      3.88,
      -6.83,
      0.58,
      0.58,
    );
    pic.rotation.z = -s * 0.07;
    pic.userData.index = s + 1;
    mesh(root, box, brass, 5 + s * 0.65, 4.24, -6.84, 0.055, 0.24, 0.025);
    return { pic, photo };
  });
  function develop(target: ReturnType<typeof art>, print: Print) {
    const { ctx, map } = target,
      { width: w, height: h } = ctx.canvas;
    ctx.fillStyle = "#fff6e5";
    ctx.fillRect(0, 0, w, h);
    map.needsUpdate = true;
    const img = new Image();
    img.crossOrigin = "anonymous";
    map.userData.source = print.url;
    img.onload = () => {
      if (disposed || map.userData.source !== print.url) return;
      const scale = Math.min((w * 0.96) / img.width, (h * 0.89) / img.height);
      ctx.drawImage(
        img,
        (w - img.width * scale) / 2,
        (h * 0.93 - img.height * scale) / 2,
        img.width * scale,
        img.height * scale,
      );
      ctx.fillStyle = ink;
      ctx.font = "italic " + h * 0.044 + "px Georgia";
      ctx.textAlign = "center";
      ctx.fillText(
        print.own
          ? "Your shrine photograph"
          : [print.caption || cv.personal.name, print.camera, print.settings]
              .filter(Boolean)
              .join("   ·   "),
        w / 2,
        h * 0.965,
        w * 0.94,
      );
      ctx.textAlign = "start";
      map.needsUpdate = true;
    };
    img.onerror = () => {
      if (map.userData.source === print.url && !disposed) {
        ctx.fillStyle = ink;
        ctx.font = "38px Georgia";
        ctx.fillText("Print unavailable", 40, h * 0.5, w - 80);
        map.needsUpdate = true;
      }
    };
    img.src = print.url;
  }
  function hang() {
    previews.forEach(({ photo }, i) =>
      develop(photo, prints()[i % prints().length]),
    );
  }
  let disposed = false;
  hang();
  let posts: Leaf[] = [
    { title: "Journal", label: "Writing", body: "Opening the journal…" },
  ];
  const lit = new Set<number>(),
    collected = new Set<number>();
  let id = -1,
    item = 0,
    page = 0,
    opened = 0,
    turn = 0,
    struck = -10000,
    action = "",
    count = 0;
  const note = sound.note;
  const game = makeChallenges(
    reader,
    () => {
      collected.add(item);
      notify();
    },
    note,
  );
  const notify = () =>
    canvas.dispatchEvent(
      new CustomEvent<ExhibitState>("exhibit", {
        detail: {
          playing: game.active,
          id,
          item,
          count,
          action,
          lit: lit.size,
          collected: collected.size,
          taken: snapshots.length,
        },
      }),
    );
  fetch("/api/photos")
    .then((r) => r.json() as Promise<Print[]>)
    .then((list: Print[]) => {
      if (!disposed && list.length) {
        photos = list;
        hang();
        if (id === 1) paint();
      }
    })
    .catch(() => {});
  fetch("/api/portfolio")
    .then((r) => r.json() as Promise<{ posts: Post[] }>)
    .then(({ posts: list }: { posts: Post[] }) => {
      posts = list.flatMap((p) =>
        p.content
          .split(/^## +/m)
          .filter((section) => section.trim())
          .flatMap((section) => {
            const [heading, ...rest] = section.trim().split("\n");
            const hasHeading = rest.length > 0 && heading.length < 70;
            const body = (hasHeading ? rest.join("\n") : section)
              .replace(/```\w*/g, "")
              .replace(/\*\*/g, "")
              .replace(/^- /gm, "• ");
            return pages(
              hasHeading ? heading : p.title,
              p.title + "   /   " + p.date,
              body,
            );
          }),
      );
      if (!posts.length) throw new Error();
    })
    .catch(() => {
      posts = [
        {
          title: "Journal",
          label: "Writing",
          body: "The journal is unavailable.",
        },
      ];
    })
    .finally(() => {
      if (id === 3 && !disposed) paint();
    });
  function ring() {
    struck = performance.now();
    sound.ring();
  }
  function paint() {
    if (id < 0) return;
    game.hide();
    turn = performance.now();
    let leaves: Leaf[] = [];
    action = "";
    if (id === 0) {
      leaves = projectPages(item);
      action = "Turn page";
      count = projects.length;
    }
    if (id === 1) {
      count = prints().length;
      item = wrap(item, count);
      develop(sheet, prints()[item]);
      action = "Save print";
    }
    if (id === 2) {
      leaves = about;
      count = leaves.length;
    }
    if (id === 3) {
      leaves = posts;
      count = leaves.length;
    }
    if (id === 4) {
      count = 3;
      action = ["Email", "LinkedIn", "GitHub"][item];
      leaves = [
        cv.personal.email,
        cv.personal.socials.linkedin,
        cv.personal.socials.github,
      ].map((body, i) => ({
        label: "Contact",
        title: ["Email", "LinkedIn", "GitHub"][i],
        body,
      }));
    }
    if (id === 5) {
      const e = career[item];
      count = career.length;
      leaves = [
        ...pages(
          e.position,
          e.company +
            "   /   " +
            e.startDate +
            " – " +
            (e.endDate || "Present"),
          e.description,
        ),
        ...e.achievements.flatMap((a) => pages(e.company, e.position, a)),
        ...pages(e.company, "Tools", e.technologies.join(" · ")),
      ];
      action = "Turn page";
    }
    if (leaves.length) {
      if (id !== 5 && id !== 0) page = item;
      page = wrap(page, leaves.length);
      sheet.map.userData.source = "";
      paper(sheet.ctx, leaves[page], page, leaves.length);
      sheet.map.needsUpdate = true;
    }
    notify();
  }
  function show(station: number, index = 0, play = true) {
    id = station;
    item = index;
    page = 0;
    opened = performance.now();
    reader.visible = true;
    rods.forEach((r) => (r.visible = id !== 1));

    if (id === 5 && !lit.has(item)) {
      lit.add(item);
      note(item % 6);
    }
    if (id === 4 && index === 0) ring();
    const p = id === 5 ? lamps[item] : stops[id];
    reader.rotation.y = id === 5 ? (-Math.sign(p.x) * Math.PI) / 2 : 0;
    reader.position.set(p.x, rise(p.z) + 1.42, p.z);
    reader.translateZ(
      id === 5 ? 0.54 : id === 4 ? 0.73 : id === 2 ? 0.28 : 0.44,
    );
    paint();
    if (id === 0 && play) challenge();
  }
  function challenge() {
    if (game.active) {
      paint();
      return;
    }
    action = "Case study";
    turn = performance.now();
    game.begin(item, sheet.map);
    notify();
  }
  function step(dir: number) {
    const playing = game.active;
    show(id, wrap(item + dir, count), playing);

    opened -= 1000;
  }
  function activate() {
    if (game.active) {
      paint();
      return;
    }
    if (id === 4) {
      if (item === 0) location.href = "mailto:" + cv.personal.email;
      else
        window.open(
          item === 1
            ? cv.personal.socials.linkedin
            : cv.personal.socials.github,
          "_blank",
          "noopener,noreferrer",
        );
    } else if (id === 1) {
      const link = document.createElement("a");
      link.href = sheet.ctx.canvas.toDataURL("image/jpeg", 0.93);
      link.download = "shrine-print-" + (item + 1) + ".jpg";
      link.click();
    } else if (id === 0 || id === 5) {
      page++;
      paint();
    } else step(1);
  }
  const ray = new T.Raycaster();
  function pick(px: number, py: number, near: number) {
    const rect = canvas.getBoundingClientRect();
    ray.setFromCamera(
      new T.Vector2(
        ((px - rect.left) / rect.width) * 2 - 1,
        1 - ((py - rect.top) / rect.height) * 2,
      ),
      camera,
    );
    if (game.active) {
      game.pick(ray);
      return;
    }
    if (id >= 0) {
      if (id !== 4 && id !== 1 && ray.intersectObject(panel).length) activate();
      return;
    }
    if (near < 0) return;
    if (near >= 5) {
      const p = lamps[near - 5];
      if (
        ray.ray.intersectsSphere(
          new T.Sphere(new T.Vector3(p.x, rise(p.z) + 1.3, p.z), 0.75),
        )
      )
        show(5, near - 5);
      return;
    }
    const target =
      near === 0
        ? plaques
        : near === 1
          ? previews.map((p) => p.pic)
          : near === 4
            ? [bell]
            : [];
    const hit = ray.intersectObjects(target, true)[0];
    if (hit) show(near, hit.object.userData.index ?? 0);
  }
  const origin = new T.Vector3(),
    orientation = new T.Quaternion();
  const sparks = new T.BufferGeometry();
  sparks.setAttribute(
    "position",
    new T.Float32BufferAttribute(
      Array.from({ length: 720 }, (_, i) =>
        i % 3 === 1 ? Math.random() * 3 : Math.random() * 5 - 2.5,
      ),
      3,
    ),
  );
  const fire = new T.Points(
    sparks,
    new T.PointsMaterial({
      color: 0xffbb50,
      size: 0.035,
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
    }),
  );
  root.add(fire);
  function update(now: number) {
    game.update(now);
    const time = Math.max(0, (now - struck) / 1000);
    bell.rotation.z = reduced
      ? 0
      : Math.sin(time * 8) * Math.exp(-time * 1.4) * 0.63;
    clapper.rotation.z = bell.rotation.z;
    const complete =
      lit.size === 9 &&
      collected.size === projects.length &&
      snapshots.length > 0;
    fire.visible = !reduced && (time < 5 || complete);
    fire.position.set(
      complete ? 0 : bell.position.x,
      complete ? 3 : time * 0.45,
      complete ? -22 : bell.position.z,
    );
    fire.rotation.y = now * 0.0005;
    fire.material.opacity = complete ? 0.92 : Math.max(0, 1 - time / 5);
    markers.forEach((m, i) => {
      const { beam, torch } = beacons[i];
      beam.visible = torch.visible = lit.has(i);
      torch.scale.y = reduced ? 1.35 : 1.4 + 0.18 * Math.sin(now * 0.006 + i);
      m.position.y =
        rise(lamps[i].z) +
        2.16 +
        (reduced ? 0 : 0.06 * Math.sin(now * 0.003 + i));
      m.scale.setScalar(lit.has(i) ? 1.6 : 0.66);
      (m.material as T.MeshBasicMaterial).color.set(
        lit.has(i) ? 0xffdc69 : 0xff8542,
      );
    });
    plaques.forEach((hit, i) => {
      const g = hit.parent!;
      g.rotation.z = reduced ? 0 : Math.sin(now * 0.0015 + i) * 0.04;
      (hit.material as T.MeshBasicMaterial).color.set(
        collected.has(i) ? 0xffab60 : 0xffffff,
      );
    });
    if (id < 0) return;
    const t = reduced ? 1 : T.MathUtils.smoothstep(now - opened, 0, 520);
    if (id === 4 && !reduced)
      reader.scale.x = Math.min(1, (now - opened) / 580);
    else reader.scale.x = 1;
    reader.scale.y = reduced
      ? 1
      : 0.03 + 0.97 * T.MathUtils.smoothstep(now - turn, 0, 330);
    const distance =
      Math.max(0.99, 1.02 / camera.aspect) /
      Math.tan((camera.fov * Math.PI) / 360);
    origin
      .set(0, 0, distance)
      .applyQuaternion(reader.quaternion)
      .add(reader.position);
    orientation.copy(reader.quaternion);
    camera.position.lerp(origin, t);
    camera.quaternion.slerp(orientation, t);
  }
  return {
    show,
    step,
    challenge,
    press: game.press,
    use: activate,
    pick,
    update,
    get reading() {
      return id >= 0;
    },
    close() {
      game.hide();
      id = -1;
      reader.visible = false;
      notify();
    },
    capture() {
      if (snapshots.length === 12) snapshots.pop();
      snapshots.unshift({
        url: canvas.toDataURL("image/jpeg", 0.89),
        own: true,
      });
      hang();
      notify();
    },
    dispose() {
      disposed = true;

      root.traverse((o) => {
        if (o instanceof T.Mesh || o instanceof T.Points) {
          o.geometry.dispose();
          o.material.map?.dispose();
          o.material.dispose();
        }
      });
      scene.remove(root);
    },
  };
}
