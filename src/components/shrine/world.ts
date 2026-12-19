import { atmosphere, bakeGround } from "./atmosphere";
import { makeSound } from "./sound";
import { Reflector } from "three/examples/jsm/objects/Reflector.js";
import * as T from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";

import { stops, rise, lamps, makeExhibits } from "./exhibits";
export { stops } from "./exhibits";
import { buildGrounds, clearing, inside, ground, viewpoints } from "./grounds";
export { viewpoints } from "./grounds";
export function createWorld(
  canvas: HTMLCanvasElement,
  ready: () => void,
  failed: () => void,
) {
  const renderer = new T.WebGLRenderer({
    canvas,
    antialias: true,
    powerPreference: "high-performance",
  });
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFSoftShadowMap;
  renderer.shadowMap.autoUpdate = false;
  renderer.shadowMap.needsUpdate = true;
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(61, 1, 0.045, 100);
  scene.fog = new T.FogExp2(0x60849c, 0.036);
  const manager = new T.LoadingManager(),
    loader = new T.TextureLoader(manager);
  const textures: T.Texture[] = [];
  function load(name: string, x = 1, y = 1) {
    const t = loader.load("/shrine/" + name + ".webp");
    if (!name.endsWith("N")) t.colorSpace = T.SRGBColorSpace;
    t.wrapS = t.wrapT = T.RepeatWrapping;
    t.repeat.set(x, y);
    t.anisotropy = 4;
    textures.push(t);
    return t;
  }
  const sky = load("sky");
  sky.mapping = T.EquirectangularReflectionMapping;
  scene.environment = sky;
  scene.background = new T.Color(0x60849c);
  scene.environmentIntensity = 0.55;
  const hemi = new T.HemisphereLight(0x9ad1ff, 0x577395, 1.8);
  scene.add(hemi);
  const lighting = bakeGround();
  textures.push(lighting.map);
  const sun = new T.DirectionalLight(0xffe3ba, 2.05);
  sun.position.set(-24, 53, 14);
  sun.target.position.set(0, 3, -36);
  scene.add(sun.target);
  sun.castShadow = true;
  Object.assign(sun.shadow.camera, {
    left: -42,
    right: 42,
    top: 57,
    bottom: -57,
    near: 0.5,
    far: 155,
  });
  sun.shadow.mapSize.set(3072, 3072);
  sun.shadow.normalBias = 0.025;
  scene.add(sun);
  let seed = 71;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const tau = Math.PI * 2;
  function surface(
    name: string,
    color: number,
    u = 1,
    v = 1,
    roughness = 0.75,
  ) {
    return new T.MeshStandardMaterial({
      color,
      map: load(name, u, v),
      normalMap: load(name + "N", u, v),
      roughness,
    });
  }
  const timber = surface("wood", 0xb68660),
    red = timber.clone(),
    black = timber.clone();
  red.color.set(0xff5b27);
  black.color.set(0x262934);
  const stone = surface("stone", 0x8795a5, 1, 1, 0.44),
    rock = surface("rock", 0x77866a),
    bark = surface("bark", 0x887568, 1, 6);
  const brass = new T.MeshStandardMaterial({
    color: 0xb17a3c,
    metalness: 0.65,
    roughness: 0.37,
  });
  const paper = new T.MeshStandardMaterial({ color: 0xffebc7 });
  const glow = new T.MeshBasicMaterial({ color: new T.Color(2.7, 0.66, 0.11) });
  const cube = new T.BoxGeometry(),
    bevel = new RoundedBoxGeometry(1, 1, 1, 1, 0.035),
    pole = new T.CylinderGeometry(0.5, 0.5, 1, 24);
  const boulder = new T.IcosahedronGeometry(1, 2);
  const vertices = boulder.attributes.position;
  for (let i = 0; i < vertices.count; i++) {
    const p = new T.Vector3().fromBufferAttribute(vertices, i);
    p.multiplyScalar(1 + 0.09 * Math.sin(p.x * 5 + p.z) * Math.cos(p.y * 6));
    vertices.setXYZ(i, p.x, p.y, p.z);
  }
  boulder.computeVertexNormals();
  // Batch fixed geometry by shape and material, including the small joinery.
  const batches = new Map<
    string,
    { g: T.BufferGeometry; m: T.Material; transforms: T.Matrix4[] }
  >();
  function put(
    g: T.BufferGeometry,
    m: T.Material,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    rx = 0,
    ry = 0,
    rz = 0,
  ) {
    // Divide the long approach into cullable bands.
    if (m === glow && h > 0.29) lighting.lamp(x, z, h > 1 ? 3.4 : 2.35);
    if (m === rock && g === boulder) lighting.shade(x, z, w * 1.5);
    if (g === pole && h > 2) lighting.shade(x, z, 0.88);
    const key = g.id + "-" + m.uuid + "-" + Math.floor((z + 10) / 26);
    if (!batches.has(key)) batches.set(key, { g, m, transforms: [] });
    batches
      .get(key)!
      .transforms.push(
        new T.Matrix4().compose(
          new T.Vector3(x, y, z),
          new T.Quaternion().setFromEuler(new T.Euler(rx, ry, rz, "YXZ")),
          new T.Vector3(w, h, d),
        ),
      );
  }
  seed = 71;
  const floor = new T.PlaneGeometry(84, 152, 112, 208)
    .rotateX(-Math.PI / 2)
    .translate(0, 0, -38);
  const pos = floor.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i),
      z = pos.getZ(i);
    pos.setY(i, ground(x, z) - 0.07 + rand() * 0.055);
  }
  floor.computeVertexNormals();
  put(floor, surface("floor", 0x777d63, 24, 43), 0, 0, 0, 1, 1, 1);
  const path = surface("path", 0xa2aeb9, 1, 2.8, 0.34);
  put(cube, path, 0, -0.06, 8.5, 3.9, 0.16, 11);
  put(cube, surface("path", 0x9299a0, 3, 2, 0.42), 0, 2.74, -8, 12, 0.16, 8);
  for (let i = 0; i < 16; i++) {
    const z = 3 - ((i + 0.5) * 7) / 16;
    for (const side of [-1, 1]) {
      put(
        bevel,
        stone,
        side * 1.02,
        rise(z) - 0.07,
        z,
        2.035,
        0.35,
        0.45,
        0,
        rand() * 0.008,
      );
      put(bevel, rock, side * 2.19, rise(z), z, 0.29, 0.53, 0.45);
    }
  }
  const walls: number[][] = [];
  function block(x: number, z: number, w: number, d: number) {
    walls.push([x, z, w / 2 + 0.25, d / 2 + 0.25]);
  }
  // Torii, curved cap, bronze shoes and twisted straw rope.
  const gate = 3.9;
  const fill = new T.DirectionalLight(0xc7e2ff, 1.22);
  fill.position.set(5, 6, 12);
  scene.add(fill);
  for (const s of [-1, 1]) {
    put(pole, red, s * 2.36, 2.85, gate, 0.52, 5.7, 0.52, 0, 0, s * 0.042);
    put(pole, black, s * 2.47, 0.42, gate, 0.56, 0.85, 0.56);
    put(pole, brass, s * 2.45, 0.85, gate, 0.57, 0.05, 0.57);
    put(bevel, stone, s * 2.47, 0.08, gate, 0.9, 0.25, 0.9);
    block(s * 2.47, gate, 0.85, 0.85);
  }
  put(bevel, red, 0, 4.41, gate, 6.6, 0.28, 0.27);
  put(cube, red, 0, 4.91, gate, 0.38, 0.8, 0.28);
  put(bevel, brass, 0, 4.93, gate + 0.18, 0.54, 0.82, 0.09);
  put(cube, black, 0, 4.93, gate + 0.23, 0.46, 0.74, 0.03);
  const crest = new T.TorusGeometry(0.137, 0.009, 6, 32);
  put(crest, brass, 0, 4.93, gate + 0.25, 1, 1, 1);
  for (let i = 0; i < 8; i++) {
    const a = (tau * i) / 8;
    put(
      boulder,
      brass,
      0.072 * Math.sin(a),
      4.93 + 0.072 * Math.cos(a),
      gate + 0.25,
      0.018,
      0.047,
      0.007,
      0,
      0,
      -a,
    );
  }
  for (let i = -20; i <= 20; i++) {
    const x = i * 0.19,
      y = 5.48 + 0.022 * x * x;
    put(cube, red, x, y, gate, 0.21, 0.33, 0.53, 0, 0, 0.044 * x);
    put(
      cube,
      black,
      x * 1.035,
      y + 0.23,
      gate,
      0.212,
      0.16,
      0.78,
      0,
      0,
      0.044 * x,
    );
  }
  function rope(z: number, height: number) {
    for (let i = -48; i <= 48; i++) {
      const x = i * 0.048;
      put(
        pole,
        brass,
        x,
        height + x * x * 0.096,
        z,
        0.108,
        0.056,
        0.108,
        0.35,
        0,
        Math.PI / 2 + x * 0.19,
      );
      if (i % 16 === 0 && Math.abs(i) < 48)
        for (let j = 0; j < 4; j++)
          put(
            cube,
            paper,
            x + (j % 2) * 0.042,
            height + x * x * 0.096 - 0.11 - j * 0.1,
            z,
            0.079,
            0.16,
            0.018,
            0,
            0.2,
            j % 2 ? -0.52 : 0.52,
          );
    }
  }
  rope(gate, 3.64);
  // Lantern halos are additive, with local lights at the gate and sanctuary.
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const ctx = c.getContext("2d")!,
    gradient = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  gradient.addColorStop(0, "#ffbf68");
  gradient.addColorStop(0.22, "#ff821d55");
  gradient.addColorStop(1, "#fa690000");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 128, 128);
  const halo = new T.CanvasTexture(c);
  textures.push(halo);
  const sprite = new T.SpriteMaterial({
    map: halo,
    blending: T.AdditiveBlending,
    depthWrite: false,
    opacity: 0.48,
  });
  function light(x: number, y: number, z: number, power = 0) {
    const h = new T.Sprite(sprite);
    h.position.set(x, y, z + 0.37);
    h.scale.setScalar(2.1);
    scene.add(h);
    if (power) lighting.lamp(x, z + 0.43, 3.75);
    if (power > 10) {
      const l = new T.PointLight(0xff812f, power * 0.66, 5, 2);
      l.position.set(x, y, z + 0.33);
      scene.add(l);
    }
  }
  const shadowCanvas = document.createElement("canvas");
  shadowCanvas.width = shadowCanvas.height = 64;
  const shade = shadowCanvas.getContext("2d")!,
    falloff = shade.createRadialGradient(32, 32, 0, 32, 32, 32);
  falloff.addColorStop(0, "#000e");
  falloff.addColorStop(0.42, "#0009");
  falloff.addColorStop(1, "#0000");
  shade.fillStyle = falloff;
  shade.fillRect(0, 0, 64, 64);
  const ambient = new T.CanvasTexture(shadowCanvas);
  textures.push(ambient);
  const occlusion = new T.MeshBasicMaterial({
    map: ambient,
    transparent: true,
    depthWrite: false,
  });
  const footprint = new T.PlaneGeometry().rotateX(-Math.PI / 2);
  function lantern(x: number, z: number, power = 0) {
    const y = rise(z);
    block(x, z, 0.62, 0.62);
    if (z > 3 || z < -4)
      put(footprint, occlusion, x, y + 0.031, z, 2.1, 1, 2.1);
    put(bevel, stone, x, y + 0.13, z, 0.76, 0.26, 0.76);
    put(pole, stone, x, y + 0.57, z, 0.32, 0.86, 0.32);
    put(bevel, stone, x, y + 0.98, z, 0.69, 0.16, 0.69);
    put(cube, glow, x, y + 1.3, z, 0.425, 0.5, 0.425);
    for (const side of [-1, 1]) {
      put(cube, black, x, y + 1.3, z + side * 0.22, 0.025, 0.5, 0.024);
      put(cube, black, x + side * 0.22, y + 1.3, z, 0.024, 0.5, 0.025);
    }
    for (const offset of [-0.16, 0.16])
      put(cube, black, x, y + 1.3 + offset, z, 0.45, 0.022, 0.45);
    for (const a of [-1, 1])
      for (const b of [-1, 1])
        put(
          cube,
          black,
          x + a * 0.22,
          y + 1.3,
          z + b * 0.22,
          0.059,
          0.53,
          0.059,
        );
    put(bevel, rock, x, y + 1.61, z, 0.79, 0.13, 0.79);
    put(pole, stone, x, y + 1.73, z, 0.41, 0.18, 0.41);
    put(boulder, stone, x, y + 1.89, z, 0.12, 0.15, 0.12);
    light(x, y + 1.3, z, power);
  }
  for (const s of [-1, 1]) {
    for (const z of [12.7, 5.6, 1, -2.3, -5.5])
      lantern(
        s * (z > 4 ? 2.52 : 2.61),
        z,
        z === 5.6 ? 15 : z === -2.3 ? 7 : 0,
      );
  }
  const base = 2.8;
  block(0, -27.6, 8, 5.3);
  put(bevel, stone, 0, base + 0.28, -27.6, 8, 0.64, 5);
  put(cube, timber, 0, base + 2, -28.0, 7, 3.3, 3.5);
  for (const s of [-1, 1]) {
    for (const x of [1.35, 3.55]) {
      put(pole, red, s * x, base + 2.25, -25.5, 0.36, 3.6, 0.36);
      put(bevel, black, s * x, base + 0.8, -25.5, 0.45, 0.43, 0.45);
      for (let j = 0; j < 3; j++)
        put(
          cube,
          red,
          s * x,
          base + 3.66 + j * 0.16,
          -25.5,
          0.56 + 0.26 * j,
          0.13,
          0.62 + 0.24 * j,
        );
    }
    put(cube, glow, s * 2.45, base + 2, -26.22, 1.54, 1.9, 0.08);
    for (let j = -4; j <= 4; j++)
      put(cube, timber, s * 2.45 + j * 0.18, base + 2, -26.15, 0.045, 2, 0.07);
    for (let j = -2; j <= 2; j++)
      put(cube, timber, s * 2.45, base + 2 + j * 0.43, -26.14, 1.6, 0.04, 0.08);
    put(pole, glow, s * 1.8, base + 2.78, -24.88, 0.48, 0.8, 0.48);
    for (let j = -4; j <= 4; j++)
      put(
        pole,
        black,
        s * 1.8,
        base + 2.78 + j * 0.1,
        -24.88,
        0.5,
        Math.abs(j) === 4 ? 0.1 : 0.011,
        0.5,
      );
    light(s * 1.8, base + 2.78, -24.88, 13);
  }
  for (let i = -10; i <= 10; i++)
    put(cube, timber, i * 0.119, base + 1.96, -26.15, 0.097, 2.7, 0.12);
  put(cube, red, 0, base + 3.78, -25.38, 8.8, 0.32, 0.55);
  rope(-25.03, base + 2.99);
  buildGrounds({
    put,
    block,
    cube,
    pole,
    boulder,
    bevel,
    red,
    black,
    brass,
    timber,
    stone,
    rock,
    glow,
    paper,
    lantern,
    textures,
    paving: surface("path", 0x9fa6ae, 6, 5, 0.46),
    path: surface("stone", 0x969ba3, 3, 0.39, 0.6),
  });
  // Each destination has a physical sign readable from the path.
  stops.forEach(({ x, z, name }, i) => {
    const y = rise(z);
    if (i === 2) return;
    block(x, z, 2.6, 0.6);
    put(footprint, occlusion, x, y + 0.03, z, 4, 1, 1.8);
    for (const s of [-1, 1])
      put(cube, timber, x + s * 1.09, y + 1.1, z, 0.16, 2.3, 0.16);
    put(bevel, black, x, y + 2.29, z, 2.85, 0.19, 0.95);
    for (const side of [-1, 1]) {
      put(
        cube,
        timber,
        x,
        y + 2.39,
        z + side * 0.26,
        2.9,
        0.1,
        0.65,
        side * 0.36,
      );
      put(pole, black, x, y + 2.54, z, 0.14, 2.96, 0.14, 0, 0, Math.PI / 2);
    }
    put(cube, timber, x, y + 1.24, z, 2.33, 1.45, 0.16);
    const board = document.createElement("canvas");
    board.width = 768;
    board.height = 160;
    const ink = board.getContext("2d")!;
    ink.fillStyle = "#301b14";
    ink.fillRect(0, 0, 768, 160);
    ink.fillStyle = "#ffe6bc";
    ink.font = "62px Georgia";
    ink.textAlign = "center";
    ink.fillText(name, 384, 104);
    const map = new T.CanvasTexture(board);
    map.colorSpace = T.SRGBColorSpace;
    textures.push(map);
    put(
      new T.PlaneGeometry(),
      new T.MeshBasicMaterial({ map }),
      x,
      y + 1.71,
      z + 0.09,
      2.12,
      0.44,
      1,
    );
    if (i === 3) {
      put(cube, paper, x, y + 1.07, z + 0.17, 1.25, 0.55, 0.025);
      for (const side of [-1, 1])
        put(
          pole,
          brass,
          x,
          y + 1.07 + side * 0.28,
          z + 0.17,
          0.065,
          1.36,
          0.065,
          0,
          0,
          Math.PI / 2,
        );
    }
  });
  const fernMap = load("fern", 0.212, 0.92);
  fernMap.offset.set(0.058, 0);
  const pineMap = load("pine", 0.24, 0.45);
  pineMap.offset.set(0, 0.55);
  const fern = new T.MeshStandardMaterial({
    map: fernMap,
    side: T.DoubleSide,
    alphaTest: 0.36,
    color: 0x9acc78,
  });
  const pine = new T.MeshBasicMaterial({
    map: pineMap,
    side: T.DoubleSide,
    alphaTest: 0.28,
    color: 0x65857b,
  });
  const frond = new T.PlaneGeometry(1, 1, 1, 5).translate(0, 0.5, 0);
  const fp = frond.attributes.position;
  for (let i = 0; i < fp.count; i++) fp.setZ(i, fp.getY(i) ** 2 * 0.65);
  frond.computeVertexNormals();
  const trunk = new T.CylinderGeometry(0.54, 1, 1, 12);
  const distantTrunk = new T.CylinderGeometry(0.54, 1, 1, 6, 1, true);
  const trees: T.Vector3[] = [];
  seed = 206;
  for (let i = 0; i < 1520; i++) {
    const x = rand() * 68 - 34,
      z = rand() * 139 - 110;
    if (
      clearing(x, z) < 1.45 ||
      (z <= -30 && z >= -37 && x > -22 && x < 15) ||
      (z <= -72 && z >= -77 && x > -14 && x < 15)
    )
      continue;
    const y = ground(x, z),
      r = 0.22 + rand() * 0.53;
    const lean = rand() * 0.04 - 0.02,
      rotation = rand() * tau,
      tilt = rand() * 0.04 - 0.02;
    lighting.shade(x, z, r * 2.9);
    put(
      clearing(x, z) > 6 ? distantTrunk : trunk,
      bark,
      x,
      y + 23,
      z,
      r,
      52,
      r,
      lean,
      rotation,
      tilt,
    );
    const axis = new T.Vector3(0, 1, 0).applyEuler(
      new T.Euler(lean, rotation, tilt, "YXZ"),
    );
    trees.push(new T.Vector3(x, y + 23, z).addScaledVector(axis, -18));
    if (clearing(x, z) > 7) continue;
    for (let j = 0; j < 10; j++) {
      const a = rand() * tau;
      put(
        frond,
        pine,
        x,
        y + 4 + rand() * 8,
        z,
        1.65,
        3.2,
        1,
        1.4 + rand() * 0.55,
        a,
      );
    }
  }
  for (let i = 0; i < 1250; i++) {
    const x = rand() * 49 - 26,
      z = rand() * 95 - 97;
    if (clearing(x, z) < 1.4 || clearing(x, z) > 4.9) continue;
    const y = ground(x, z),
      r = 0.35 + rand() * 0.82;
    if (i % 2)
      put(boulder, rock, x, y - 0.25, z, r, r * 0.8, r, rand(), rand());
    else
      for (let j = 0; j < 7; j++)
        put(frond, fern, x, y - 0.13, z, 0.32, r, r, rand(), j * 1.02);
  }
  for (let i = 0; i < 770; i++) {
    const z = rand() * 18 - 2;
    const edge = z < -4 ? 7 : z > 8 && z < 13 ? 6.9 : z > 3 ? 5.5 : 2.78;
    const x = (edge + rand() ** 2 * 7) * (rand() > 0.5 ? 1 : -1),
      y = ground(x, z);
    if (i % 4 === 0) {
      const r = 0.22 + rand() * 1.04;
      put(
        boulder,
        rock,
        x,
        y - 0.19,
        z,
        r,
        r * 0.88,
        r * 1.24,
        rand(),
        rand() * tau,
        rand(),
      );
    } else {
      for (let j = 0; j < 9; j++) {
        const size = 0.58 + rand() * 0.89;
        put(
          frond,
          fern,
          x,
          y - 0.09,
          z,
          size * 0.29,
          size,
          size,
          0.14 + rand() * 0.88,
          (j * tau) / 9 + rand() * 0.3,
        );
      }
    }
  }
  // Pendulous sprays of individually oriented leaves. Their shadows break up the light.
  const leafMap = load("leaf", 0.168, 0.51);
  leafMap.offset.set(0, 0.49);
  const leaves = new T.MeshStandardMaterial({
    map: leafMap,
    side: T.DoubleSide,
    alphaTest: 0.42,
    color: 0x86aa73,
  });
  const blade = new T.PlaneGeometry(1, 1).translate(0, 0.5, 0);
  const branch = new T.CylinderGeometry(0.5, 1, 1, 5);
  function twig(from: T.Vector3, to: T.Vector3, r: number) {
    const mid = from.clone().lerp(to, 0.5),
      delta = to.clone().sub(from);
    const length = delta.length();
    put(
      branch,
      bark,
      mid.x,
      mid.y,
      mid.z,
      r,
      length,
      r,
      Math.acos(delta.y / length),
      Math.atan2(delta.x, delta.z),
    );
  }
  for (let i = 0; i < 146; i++) {
    const side = rand() > 0.5 ? 1 : -1,
      z = rand() * 17 - 4;
    const x = side * (3 + rand() * 5),
      y = rise(z) + 3.4 + rand() * 6;
    const origin = new T.Vector3(x, y, z);
    const tree = trees.reduce((a, b) =>
      origin.distanceToSquared(a) < origin.distanceToSquared(b) ? a : b,
    );
    twig(tree, origin, 0.068);
    for (let j = 0; j < 6; j++) {
      const a = rand() * tau;
      let prev = origin;
      for (let k = 1; k <= 4; k++) {
        const l = k * 0.438;
        const end = new T.Vector3(
          x + Math.sin(a) * l,
          y - 0.24 * l * l,
          z + Math.cos(a) * l,
        );
        twig(prev, end, 0.018 - 0.002 * k);
        prev = end;
      }
      for (let k = 0; k < 14; k++) {
        const reach = k * 0.135;
        const size = 0.18 + rand() * 0.23;
        put(
          blade,
          leaves,
          x + Math.sin(a) * reach,
          y - 0.24 * reach * reach,
          z + Math.cos(a) * reach,
          size * 0.47,
          size,
          1,
          1 + rand() * 1.5,
          a + (k % 2 ? 1 : -1),
          rand(),
        );
      }
    }
  }
  for (let i = 0; i < 410; i++) {
    const x = (rand() - 0.5) * 4.8,
      z = rand() * 10 + 3.3;
    put(
      blade,
      leaves,
      x,
      0.032,
      z,
      0.045 + rand() * 0.045,
      0.09 + rand() * 0.1,
      1,
      Math.PI / 2,
      rand() * tau,
    );
  }
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const cycle = atmosphere(
    scene,
    sun,
    fill,
    hemi,
    glow,
    sprite,
    lighting,
    reduced,
  );
  for (const m of [fern, leaves, pine]) cycle.foliage(m);
  const regions: T.InstancedMesh[] = [];
  for (const { g, m, transforms } of batches.values()) {
    if (m instanceof T.MeshStandardMaterial && m !== fern && m !== leaves)
      lighting.apply(m);
    const mesh = new T.InstancedMesh(g, m, transforms.length);
    transforms.forEach((t, i) => mesh.setMatrixAt(i, t));
    mesh.castShadow = m !== glow && m !== pine && m !== fern;
    mesh.receiveShadow = true;
    mesh.computeBoundingSphere();
    // Small foliage and roof fittings disappear into fog sooner than silhouettes.
    mesh.userData.reach =
      m === fern || m === leaves || g === branch ? 29 : m === brass ? 38 : 52;
    regions.push(mesh);
    scene.add(mesh);
  }
  // A low-resolution planar reflection broken up by the paving normals.
  const puddle = new Reflector(new T.PlaneGeometry(3.88, 10.8), {
    textureWidth: 384,
    textureHeight: 240,
    multisample: 0,
    clipBias: 0.002,
  });
  puddle.rotation.x = -Math.PI / 2;
  puddle.position.set(0, 0.025, 8.5);
  const wet = puddle.material as T.ShaderMaterial;
  wet.transparent = true;
  wet.depthWrite = false;
  wet.uniforms.paving = { value: path.normalMap };
  wet.vertexShader =
    "varying vec2 stoneUv;" +
    wet.vertexShader.replace("vUv =", "stoneUv = uv; vUv =");
  wet.fragmentShader =
    "uniform sampler2D paving; varying vec2 stoneUv;" +
    wet.fragmentShader
      .replace(
        "texture2DProj( tDiffuse, vUv )",
        "texture2D(tDiffuse, vUv.xy/vUv.w + (texture2D(paving,stoneUv*vec2(1.,2.8)).rg-.5)*.17)",
      )
      .replace(
        "blendOverlay( base.rgb, color ), 1.0",
        "base.rgb, .42 * smoothstep(.0,.13,min(stoneUv.x,1.-stoneUv.x))",
      );
  // Scenery is fixed. Reproject when the viewpoint changes and refresh the
  // lighting periodically while the viewer stands still.
  const reflect = puddle.onBeforeRender.bind(puddle);
  const eye = new T.Matrix4(),
    projection = new T.Matrix4();
  let reflectedAt = -1000;
  puddle.onBeforeRender = (...args) => {
    const now = performance.now();
    // At walking speed the rough stone masks a frame of lag in the reflection.
    const refresh = eye.equals(camera.matrixWorld) ? 350 : 1000 / 30;
    if (
      projection.equals(camera.projectionMatrix) &&
      now - reflectedAt < refresh
    )
      return;
    eye.copy(camera.matrixWorld);
    projection.copy(camera.projectionMatrix);
    reflectedAt = now;
    reflect(...args);
  };
  scene.add(puddle);
  const motes = new T.BufferGeometry();
  motes.setAttribute(
    "position",
    new T.Float32BufferAttribute(
      Array.from({ length: 720 }, (_, i) =>
        i % 3 === 1 ? rand() * 9 : rand() * 30 - 15,
      ),
      3,
    ),
  );
  const dust = new T.Points(
    motes,
    new T.PointsMaterial({
      color: 0xffce75,
      size: 0.022,
      transparent: true,
      opacity: 0.76,
      depthWrite: false,
    }),
  );
  scene.add(dust);
  const keys = new Set<string>();
  let yaw = innerWidth < innerHeight ? -0.05 : 0.17,
    pitch = 0.18,
    x = -0.55,
    z = 11.45,
    walk = 0,
    forward = 0,
    strafe = 0;
  let running = false,
    disposed = false,
    active = false,
    near = -1,
    frame = 0,
    last = 0;
  let arrival: { time: number; yaw: number; finish: () => void } | null = null;
  const sound = makeSound();
  const exhibits = makeExhibits(scene, camera, canvas, reduced, sound);
  const coarse = matchMedia("(pointer:coarse)");
  let quality = 1,
    slowFrames = 0;
  function resize() {
    camera.aspect = canvas.clientWidth / canvas.clientHeight;
    camera.fov = camera.aspect < 1 ? 80 : 62;
    camera.updateProjectionMatrix();
    renderer.setPixelRatio(
      quality *
        Math.min(
          devicePixelRatio,
          1.5,
          Math.sqrt(2100000 / (canvas.clientWidth * canvas.clientHeight)),
        ),
    );
    renderer.setSize(canvas.clientWidth, canvas.clientHeight, false);
  }
  function canWalk(a: number, b: number) {
    if (!inside(a, b)) return false;
    return !walls.some(
      ([cx, cz, w, d]) => Math.abs(a - cx) < w && Math.abs(b - cz) < d,
    );
  }
  function draw(now: number) {
    if (disposed) return;
    if (!active && !arrival && now - last < 40) {
      frame = requestAnimationFrame(draw);
      return;
    }
    if (active && quality > 0.65) {
      slowFrames =
        now - last > 38 ? slowFrames + 1 : Math.max(0, slowFrames - 1);
      if (slowFrames > 35) {
        quality *= 0.8;
        slowFrames = 0;
        resize();
      }
    }
    const dt = Math.min((now - last) / 1000, 0.065);
    last = now;
    const held = (code: string) => Number(keys.has(code));
    const previousX = x,
      previousZ = z;
    if (arrival) {
      const progress = reduced
        ? 1
        : T.MathUtils.clamp((now - arrival.time) / 2100, 0, 1);
      const u = T.MathUtils.smootherstep(progress, 0, 1);
      yaw = T.MathUtils.lerp(
        arrival.yaw,
        0,
        T.MathUtils.smootherstep(progress, 0, 0.86),
      );
      pitch = T.MathUtils.lerp(0.18, 0.135, u) - 0.026 * Math.sin(u * Math.PI);
      x = T.MathUtils.lerp(-0.55, 0, u);
      z = T.MathUtils.lerp(11.45, 5.12, u);
      if (progress === 1) {
        const done = arrival.finish;
        arrival = null;
        done();
      }
    } else if (active && !exhibits.reading) {
      yaw += (held("ArrowLeft") - held("ArrowRight")) * dt * 1.65;
      const f =
        forward +
        held("KeyW") +
        held("ArrowUp") -
        held("KeyS") -
        held("ArrowDown");
      const s = strafe + held("KeyD") - held("KeyA");
      const v =
        (dt * (held("ShiftLeft") ? 4.8 : 2.65)) / Math.max(1, Math.hypot(f, s));
      const a = x + v * (s * Math.cos(yaw) - f * Math.sin(yaw)),
        b = z - v * (f * Math.cos(yaw) + s * Math.sin(yaw));
      const oldX = x,
        oldZ = z;
      if (canWalk(a, z)) x = a;
      if (canWalk(x, b)) z = b;
      walk += Math.hypot(x - oldX, z - oldZ) * 3.5;
    }
    const travelled = Math.hypot(x - previousX, z - previousZ);
    if (travelled > 0 && travelled < 1)
      sound.step(travelled, x, z, keys.has("ShiftLeft"));
    let closest = stops.findIndex((p) => Math.hypot(x - p.x, z - p.z) < 2.75);
    let best = closest < 0 ? 2.04 : 1.18;
    lamps.forEach((p, i) => {
      const distance = Math.hypot(x - p.x, z - p.z);
      if (distance < best) {
        best = distance;
        closest = 5 + i;
      }
    });
    if (closest !== near) {
      near = closest;
      canvas.dispatchEvent(new CustomEvent("near", { detail: near }));
    }
    camera.position.set(
      x,
      1.59 + rise(z) + (reduced ? 0 : Math.sin(walk) * 0.026),
      z,
    );
    camera.rotation.set(pitch, yaw, 0, "YXZ");
    if (!reduced) {
      dust.rotation.y = now * 0.000018;
      dust.position.y = Math.sin(now * 0.0005) * 0.3;
    }
    puddle.visible = z > 2.6 && !coarse.matches && quality > 0.65;
    exhibits.update(now);
    const { day, breeze } = cycle.update(now, camera);
    sound.update(
      camera.position.x,
      camera.position.z,
      camera.rotation.y,
      day,
      breeze,
      exhibits.reading,
    );
    dust.material.opacity = 0.23 + (1 - day) * 0.63;
    pine.color.set(0x65857b).multiplyScalar(0.16 + 0.84 * day);
    if (running)
      for (const region of regions) {
        const bounds = region.boundingSphere!;
        region.visible =
          Math.abs(bounds.center.z - camera.position.z) <
          bounds.radius + region.userData.reach;
      }
    renderer.render(scene, camera);
    if (!running) {
      running = true;
      ready();
    }
    frame = requestAnimationFrame(draw);
  }
  manager.onLoad = () => {
    if (!disposed) {
      resize();
      draw(performance.now());
    }
  };
  manager.onError = failed;
  window.addEventListener("resize", resize);
  return {
    keys,
    sound,
    cycle,
    exhibits,
    snapshot() {
      renderer.render(scene, camera);
      exhibits.capture();
    },
    play(value: boolean) {
      active = value;
      keys.clear();
      forward = strafe = 0;
    },
    look(dx: number, dy: number) {
      yaw -= dx * 0.0035;
      pitch = T.MathUtils.clamp(pitch - dy * 0.0035, -1.3, 1.25);
    },
    move(s: number, f: number) {
      strafe = s;
      forward = f;
    },
    teleport(i: number) {
      if (i >= 6) {
        const place = viewpoints[i - 6];
        x = place.x;
        z = place.z;
        yaw = place.yaw;
        pitch = place.pitch;
        return;
      }
      if (i === 5) {
        x = -1.13;
        z = 12.47;
        yaw = Math.PI / 2;
        pitch = -0.18;
        return;
      }
      const p = stops[i];
      x = p.x;
      z = p.z + 2.1;
      yaw = 0;
      pitch = 0;
    },
    arrive(finish: () => void) {
      walk = 0;
      arrival = { time: performance.now(), yaw, finish };
    },
    reset() {
      arrival = null;
      sound.start(0);
      walk = 0;
      x = -0.55;
      z = 11.45;
      yaw = camera.aspect < 1 ? -0.05 : 0.17;
      pitch = 0.18;
    },
    dispose() {
      cycle.dispose();
      sound.dispose();
      exhibits.dispose();
      disposed = true;
      cancelAnimationFrame(frame);
      window.removeEventListener("resize", resize);
      scene.traverse((o) => {
        if (o instanceof T.InstancedMesh) o.dispose();
      });
      batches.forEach(({ g, m }) => {
        g.dispose();
        m.dispose();
      });
      textures.forEach((t) => t.dispose());
      sprite.dispose();
      motes.dispose();
      dust.material.dispose();
      puddle.geometry.dispose();
      puddle.dispose();
      sun.shadow.dispose();
      renderer.dispose();
    },
  };
}
