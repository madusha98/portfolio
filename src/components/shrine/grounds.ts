import * as T from "three";

// Metres, with the mountain in the negative Z direction. Both the collision
// corridors and the mesh placements use the same centre lines.
export const rise = (z: number) =>
  T.MathUtils.clamp((3 - z) * 0.4, 0, 2.8) +
  T.MathUtils.clamp((-34 - z) * 0.18, 0, 7.2);
const bend = (z: number) => Math.sin(((-34 - z) * Math.PI) / 20);
const east = (z: number) => 7 + 0.84 * bend(z);
const west = (z: number) => -9 + 1.25 * bend(z);
export const viewpoints = [
  { name: "Rōmon gate", x: 0, z: -3.8, yaw: 0, pitch: 0.38 },
  { name: "Main courtyard", x: 0, z: -15, yaw: 0, pitch: 0.22 },
  { name: "Senbon Torii", x: 5.4, z: -30, yaw: 0, pitch: 0.09 },
  { name: "Okusha Hōhaisho", x: 4.9, z: -74.7, yaw: -0.11, pitch: 0.2 },
  { name: "Forest trail", x: -9, z: -74, yaw: Math.PI, pitch: -0.15 },
  { name: "Pond pavilion", x: -9, z: -29, yaw: 2.2, pitch: -0.07 },
];
export function inside(x: number, z: number) {
  if (z > 13 || z < -90) return false;
  if (z > 3) return Math.abs(x) <= 5;
  if (z > -4) return Math.abs(x) <= 1.8;
  if (z > -14) return Math.abs(x) <= 8.6;
  if (z >= -34)
    return (
      x >= -20 &&
      x <= 13.5 &&
      ((x + 14.8) / 4.35) ** 2 + ((z + 27) / 5.05) ** 2 >= 1
    );
  if (z > -74)
    return (
      Math.abs(x - west(z)) < 2.4 ||
      Math.abs(Math.abs(x - east(z)) - 1.6) < 1.13
    );
  return x >= -12 && x <= 13;
}
export function clearing(x: number, z: number) {
  if (z > -4) return Math.max(Math.abs(x) - (z > 3 ? 5 : 2.3), z - 13);
  if (z > -14) return Math.abs(x) - 9;
  if (z >= -34) return Math.max(x - 14, -21 - x);
  if (z > -74)
    return Math.min(Math.abs(x - west(z)) - 2.55, Math.abs(x - east(z)) - 3.3);
  return Math.max(x - 14, -13 - x, -91 - z);
}
export function ground(x: number, z: number) {
  // Limit the hillside gradient at the boundaries between broad courts and narrow trails.
  const slope = Math.max(
    0,
    Math.min(
      clearing(x, z) - 0.6,
      Math.max(x - 14, -21 - x, -34 - z, z + 14),
      Math.max(x - 14, -13 - x, z + 74, -91 - z),
      Math.max(Math.abs(x) - 9, -14 - z, z + 4),
      Math.max(Math.abs(x) - 5, z - 13, 3 - z),
    ),
  );
  const basin =
    z <= -14
      ? Math.max(0, 1 - ((x + 14.8) / 4.5) ** 2 - ((z + 27) / 5.2) ** 2)
      : 0;
  return rise(z) + slope * (0.36 + 0.13 * Math.sin(z * 0.91 + x)) - basin * 1.8;
}
type Put = (
  g: T.BufferGeometry,
  m: T.Material,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  d: number,
  rx?: number,
  ry?: number,
  rz?: number,
) => void;
type Kit = {
  put: Put;
  block: (x: number, z: number, w: number, d: number) => void;
  cube: T.BufferGeometry;
  pole: T.BufferGeometry;
  boulder: T.BufferGeometry;
  bevel: T.BufferGeometry;
  red: T.Material;
  black: T.Material;
  brass: T.Material;
  timber: T.Material;
  stone: T.Material;
  rock: T.Material;
  glow: T.Material;
  paper: T.Material;
  lantern: (x: number, z: number) => void;
  textures: T.Texture[];
  paving: T.Material;
  path: T.Material;
};
export function buildGrounds(k: Kit) {
  const {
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
    paving,
    path,
  } = k;
  const sides = [-1, 1],
    half = Math.PI / 2;
  const vermilion = new T.MeshStandardMaterial({
    color: 0xcf3a15,
    roughness: 0.53,
  });
  const green = new T.MeshStandardMaterial({
    color: 0x21504c,
    roughness: 0.56,
  });
  const slate = new T.MeshStandardMaterial({
    color: 0x28242b,
    roughness: 0.54,
  });
  const roofSkin = (timber as T.MeshStandardMaterial).clone();
  roofSkin.side = T.DoubleSide;
  roofSkin.color.set(0x855b44);
  roofSkin.roughness = 0.88;
  const slim = new T.CylinderGeometry(0.5, 0.5, 1, 10);
  const cross = (
    m: T.Material,
    x: number,
    y: number,
    z: number,
    length: number,
    r: number,
  ) => put(slim, m, x, y, z, r, length, r, 0, 0, half);
  function sign(text: string, x: number, z: number, angle = 0) {
    const c = document.createElement("canvas");
    c.width = 1024;
    c.height = 208;
    const ctx = c.getContext("2d")!;
    ctx.fillStyle = "#33221c";
    ctx.fillRect(0, 0, 1024, 208);
    ctx.strokeStyle = "#ca9854";
    ctx.lineWidth = 6;
    ctx.strokeRect(14, 14, 996, 180);
    ctx.textAlign = "center";
    ctx.font = "76px Georgia";
    ctx.fillStyle = "#ffedc7";
    ctx.fillText(text, 512, 131, 950);
    const map = new T.CanvasTexture(c);
    map.colorSpace = T.SRGBColorSpace;
    textures.push(map);
    const y = rise(z);
    put(cube, timber, x, y + 0.78, z, 0.12, 1.6, 0.12);
    put(cube, timber, x, y + 1.46, z, 2.24, 0.49, 0.14, 0, angle);
    put(
      new T.PlaneGeometry(),
      new T.MeshBasicMaterial({ map }),
      x + Math.sin(angle) * 0.075,
      y + 1.46,
      z + Math.cos(angle) * 0.075,
      2.2,
      0.45,
      1,
      0,
      angle,
    );
    block(x, z, 2.2, 0.2);
  }
  // The eaves curve up at the corners and steepen towards the ridge.
  function roof(
    x: number,
    y: number,
    z: number,
    w: number,
    d: number,
    h: number,
  ) {
    const nx = 36,
      nz = 18;
    // Recessed soffit, exposed beams and stepped brackets beneath the roof.
    put(cube, timber, x, y - 0.16, z, w * 0.824, 0.24, d * 0.83);
    for (const side of sides) {
      put(cube, red, x, y - 0.33, z + side * d * 0.394, w * 0.83, 0.18, 0.26);
      put(cube, red, x + side * w * 0.385, y - 0.33, z, 0.25, 0.2, d * 0.84);
      for (let j = -6; j <= 6; j++) {
        const bx = x + j * w * 0.06;
        put(
          cube,
          vermilion,
          bx,
          y - 0.37,
          z + side * d * 0.39,
          0.15,
          0.16,
          0.68,
        );
        put(
          cube,
          paper,
          bx,
          y - 0.37,
          z + side * (d * 0.39 + 0.349),
          0.114,
          0.115,
          0.021,
        );
      }
      for (let j = -3; j <= 3; j++) {
        const bx = x + j * w * 0.111;
        put(cube, red, bx, y - 0.52, z + side * d * 0.325, 0.51, 0.14, 0.64);
        put(
          cube,
          brass,
          bx,
          y - 0.52,
          z + side * (d * 0.325 + 0.33),
          0.11,
          0.1,
          0.036,
        );
      }
    }
    const skin = new T.PlaneGeometry(w, d, nx, nz).rotateX(-half);
    const pos = skin.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const u = (pos.getX(i) * 2) / w,
        v = Math.min(1, (Math.abs(pos.getZ(i)) * 2) / d);
      pos.setX(i, u * w * 0.5 * (0.78 + 0.22 * v));
      pos.setY(i, h * ((1 - v) ** 1.68 + 0.28 * u ** 4 * (0.25 + 0.75 * v)));
    }
    skin.computeVertexNormals();
    put(skin, roofSkin, x, y, z, 1, 1, 1);
    for (const side of sides) {
      for (let j = 0; j < nx; j++) {
        const u = ((j + 0.5) * 2) / nx - 1,
          px = x + u * w * 0.5,
          py = y + h * 0.28 * u ** 4,
          pz = z + (side * d) / 2;
        const tilt = Math.atan((2.24 * h * u ** 3) / w);
        put(
          cube,
          slate,
          px,
          py - 0.075,
          pz,
          (w / nx) * 1.16,
          0.21,
          0.24,
          0,
          0,
          tilt,
        );
        put(
          cube,
          brass,
          px,
          py - 0.14,
          pz + side * 0.124,
          (w / nx) * 1.16,
          0.027,
          0.024,
          0,
          0,
          tilt,
        );
        put(
          cube,
          red,
          px,
          py - 0.21,
          pz - side * 0.43,
          0.098,
          0.12,
          0.86,
          side * 0.14,
        );
      }
      for (let j = 0; j < nz; j++) {
        const v = (j + 0.5) / nz,
          xx = x + side * w * 0.5 * (0.78 + 0.22 * v),
          yy = y + h * ((1 - v) ** 1.68 + 0.28 * (0.25 + 0.75 * v));
        for (const s of sides)
          put(
            cube,
            black,
            xx,
            yy,
            z + d * 0.5 * v * s,
            0.2,
            0.24,
            d / nz,
            Math.atan((s * 2 * h * (1.68 * (1 - v) ** 0.68 - 0.21)) / d),
          );
      }
      put(pole, brass, x + side * w * 0.39, y + h * 1.1, z, 0.24, 0.41, 0.24);
    }
    cross(slate, x, y + h + 0.07, z, w * 0.81, 0.32);
  }
  // Rōmon. Keep the central bay open through both sets of columns.
  const y = rise(-12),
    z = -11.8;
  for (const side of sides) {
    put(cube, paper, side * 7.51, y + 1.27, z, 5.05, 2.55, 0.35);
    put(cube, stone, side * 7.51, y + 0.37, z, 5.1, 0.75, 0.48);
    put(cube, black, side * 7.51, y + 2.6, z, 5.22, 0.25, 0.86);
    block(side * 7.51, z, 5.05, 0.35);
    const x = side * 3.36;
    block(x, z, 3.38, 3.4);
    put(cube, stone, x, y + 0.23, z, 3.26, 0.48, 3.32);
    put(cube, paper, x, y + 1.92, z, 3.08, 2.86, 2.62);
    for (const face of sides) {
      put(cube, green, x, y + 1.22, z + face * 1.39, 3.07, 1.32, 0.09);
      for (let j = -7; j <= 7; j++)
        put(
          cube,
          red,
          x + j * 0.19,
          y + 1.75,
          z + face * 1.48,
          0.062,
          2.65,
          0.075,
        );
      for (const height of [0.62, 1.89, 3.13])
        put(cube, vermilion, x, y + height, z + face * 1.5, 3.24, 0.14, 0.19);
      for (const offset of [1.74, 4.93]) {
        const col = side * offset;
        put(pole, vermilion, col, y + 1.96, z + face * 1.54, 0.43, 3.92, 0.43);
        put(pole, black, col, y + 0.23, z + face * 1.54, 0.48, 0.47, 0.48);
        for (let j = 0; j < 3; j++)
          put(
            cube,
            red,
            col,
            y + 3.18 + j * 0.25,
            z + face * 1.54,
            0.76 + j * 0.34,
            0.2,
            0.65 + j * 0.36,
          );
      }
    }
    // Paired stone fox guardians with vermilion bibs.
    const fx = side * 4.36,
      fz = -8.96;
    block(fx, fz, 1.14, 1.14);
    put(bevel, stone, fx, y + 0.55, fz, 1.08, 1.1, 1.06);
    put(bevel, rock, fx, y + 1.12, fz, 1.28, 0.17, 1.25);
    put(boulder, stone, fx, y + 1.84, fz, 0.33, 0.73, 0.36, -0.1);
    put(boulder, stone, fx, y + 2.46, fz + 0.1, 0.35, 0.31, 0.35);
    put(
      boulder,
      stone,
      fx - side * 0.08,
      y + 2.43,
      fz + 0.38,
      0.17,
      0.13,
      0.28,
      0.15,
    );
    put(
      boulder,
      black,
      fx - side * 0.08,
      y + 2.45,
      fz + 0.62,
      0.065,
      0.05,
      0.06,
    );
    put(boulder, vermilion, fx, y + 2.14, fz + 0.1, 0.36, 0.21, 0.36);
    put(
      boulder,
      stone,
      fx + side * 0.34,
      y + 1.73,
      fz - 0.31,
      0.17,
      0.64,
      0.2,
      0.42,
      0,
      -side * 0.3,
    );
    for (const s of sides) {
      put(
        new T.ConeGeometry(0.14, 0.39, 6),
        stone,
        fx + s * 0.2,
        y + 2.78,
        fz,
        0.96,
        1,
        0.8,
        0,
        0,
        -s * 0.23,
      );
      put(
        boulder,
        black,
        fx + s * 0.18,
        y + 2.53,
        fz + 0.37,
        0.05,
        0.028,
        0.025,
        0,
        0,
        s * 0.26,
      );
      put(slim, stone, fx + s * 0.14, y + 1.58, fz + 0.26, 0.16, 0.84, 0.19);
    }
  }
  put(cube, red, 0, y + 3.75, z, 10.7, 0.36, 3.8);
  put(cube, paper, 0, y + 5.34, z, 9.42, 2.84, 2.86);
  for (const face of sides) {
    for (const height of [3.99, 4.7, 5.19, 6.31, 6.74])
      put(cube, vermilion, 0, y + height, z + face * 1.54, 10.38, 0.2, 0.28);
    for (let j = -3; j <= 3; j++) {
      put(cube, red, j * 1.54, y + 5.4, z + face * 1.54, 0.24, 2.98, 0.25);
      for (let a = 0; a < 3; a++)
        put(
          cube,
          vermilion,
          j * 1.54,
          y + 6.55 + a * 0.18,
          z + face * (1.69 + a * 0.26),
          0.52 + a * 0.3,
          0.15,
          0.72,
        );
    }
    put(cube, red, 0, y + 4, z + face * 2, 11.57, 0.22, 0.88);
    for (let a = 0; a < 2; a++)
      put(
        cube,
        vermilion,
        0,
        y + 4.31 + a * 0.52,
        z + face * 2.36,
        11.48,
        0.11,
        0.13,
      );
    for (let j = -14; j <= 14; j++)
      put(cube, red, j * 0.39, y + 4.49, z + face * 2.36, 0.078, 0.86, 0.09);
    put(cube, brass, 0, y + 5.89, z + face * 2.41, 1.03, 1.73, 0.14);
    put(cube, black, 0, y + 5.89, z + face * 2.5, 0.88, 1.59, 0.07);
    for (let j = -1; j <= 1; j++)
      put(
        pole,
        brass,
        0,
        y + 5.9 + j * 0.43,
        z + face * 2.55,
        0.26,
        0.05,
        0.26,
        half,
      );
  }
  roof(0, y + 7.28, z, 14.45, 6.9, 2.4);
  roof(0, y + 4.37, -27.4, 10.9, 8.2, 2.67);
  // Courtyard, perimeter railings and the Honden's enclosed rear.
  put(cube, paving, 0, y - 0.068, -22.5, 23, 0.16, 21);
  for (const s of sides) {
    for (const f of sides) {
      put(cube, red, s * 3.5, y + 2, -27.64 + f * 1.39, 0.31, 3.9, 0.31);
    }
    for (let j = 0; j <= 12; j++)
      put(
        cube,
        vermilion,
        s * 4.45,
        y + 0.58,
        -25 - j * 0.47,
        0.086,
        1.14,
        0.086,
      );
    for (const h of [0.3, 0.91, 1.16])
      put(cube, red, s * 4.45, y + h, -27.82, 0.15, 0.095, 5.88);
    block(s * 4.45, -27.82, 0.17, 5.88);
    for (let j = 0; j <= 17; j++)
      put(cube, red, s * (0.13 + j * 0.25), y + 0.58, -30.68, 0.08, 1.16, 0.08);
  }
  for (const h of [0.31, 0.91, 1.16])
    put(cube, red, 0, y + h, -30.68, 9, 0.1, 0.14);
  block(0, -30.68, 9, 0.14);
  // Paper lanterns are instanced along with the buildings. Their positions
  // also stamp warm light into the shared ground texture.
  function festivalLamp(x: number, top: number, z: number, r: number) {
    put(slim, glow, x, top - r, z, r * 1.32, 2 * r, r * 1.32);
    for (const side of sides)
      put(slim, black, x, top - r + side * r, z, 1.38 * r, r * 0.23, 1.38 * r);
    for (let n = -2; n <= 2; n++)
      put(slim, red, x, top - r + n * r * 0.34, z, 1.34 * r, 0.013, 1.34 * r);
  }
  for (const side of sides) {
    festivalLamp(side * 1.28, y + 3.47, -10.25, 0.35);
    festivalLamp(side * 1.28, y + 3.47, -13.36, 0.35);
  }
  // Twin Senbon Torii corridors. The paving and frames follow the climbing trail.
  const post = new T.CylinderGeometry(0.49, 0.52, 1, 12);
  for (let i = 0; i <= 50; i++) {
    const pz = -34 - i * 0.8,
      py = rise(pz),
      angle = Math.atan(0.132 * Math.cos((i * Math.PI) / 25));
    for (const lane of sides) {
      const px = east(pz) + lane * 1.6;
      for (const s of sides) {
        const xx = px + s * 1.38 * Math.cos(angle),
          zz = pz - s * 1.38 * Math.sin(angle);
        put(
          post,
          i % 4 ? vermilion : red,
          xx,
          py + 1.68,
          zz,
          0.32,
          3.58,
          0.32,
          0,
          angle,
          s * 0.026,
        );
        put(
          post,
          black,
          xx,
          py + 0.33,
          zz,
          0.353,
          0.88,
          0.353,
          0,
          angle,
          s * 0.026,
        );
      }
      put(cube, vermilion, px, py + 2.92, pz, 3.35, 0.16, 0.17, 0, angle);
      put(cube, red, px, py + 3.42, pz, 3.64, 0.26, 0.31, 0, angle);
      put(cube, slate, px, py + 3.6, pz, 3.76, 0.12, 0.46, 0, angle);
      if (i % 6 === 0) {
        festivalLamp(px + lane * 0.92, py + 2.85, pz, 0.245);
        put(cube, black, px, py + 3.15, pz, 0.26, 0.307, 0.21, 0, angle);
        put(
          cube,
          brass,
          px,
          py + 3.15,
          pz + 0.115,
          0.136,
          0.205,
          0.032,
          0,
          angle,
        );
      }
    }
    if (i < 50) {
      const mid = pz - 0.4,
        level = rise(mid);
      put(cube, path, east(mid), level - 0.085, mid, 6.59, 0.21, 0.82, 0.178);
      put(bevel, stone, west(mid), level - 0.066, mid, 3.95, 0.21, 0.86);
    }
    if (i % 6 === 0) lantern(west(pz) - 2.04, pz);
  }
  put(cube, paving, 0.5, 9.93, -82, 23, 0.16, 16);
  function pavilion(cx: number, cz: number, size: number) {
    const level = rise(cz);
    roof(cx, level + 3.58 * size, cz, 9.2 * size, 6.5 * size, 1.65 * size);
    for (const side of sides) {
      for (const u of [-3, 3]) {
        put(
          cube,
          red,
          cx + u * size,
          level + 1.68 * size,
          cz + side * 2 * size,
          0.25 * size,
          3.4 * size,
          0.25 * size,
        );
        block(cx + u * size, cz + side * 2 * size, 0.25 * size, 0.25 * size);
        put(
          cube,
          vermilion,
          cx + u * size,
          level + 3.12 * size,
          cz + side * 2 * size,
          1 * size,
          0.22 * size,
          0.77 * size,
        );
      }
      for (let j = -4; j <= 4; j++) {
        put(
          cube,
          vermilion,
          cx + j * 0.79 * size,
          level + 3.22 * size,
          cz,
          0.14 * size,
          0.14 * size,
          5.64 * size,
        );
      }
      put(
        cube,
        red,
        cx,
        level + 3 * size,
        cz + side * 2 * size,
        7.6 * size,
        0.22 * size,
        0.28 * size,
      );
      put(
        cube,
        red,
        cx + side * 3 * size,
        level + 3 * size,
        cz,
        0.24 * size,
        0.2 * size,
        5.4 * size,
      );
      put(
        pole,
        glow,
        cx + side * 1.48 * size,
        level + 2.56 * size,
        cz + 2 * size,
        0.35 * size,
        0.6 * size,
        0.35 * size,
      );
      for (let j = -3; j <= 3; j++)
        put(
          slim,
          black,
          cx + side * 1.48 * size,
          level + (2.56 + j * 0.1) * size,
          cz + 2 * size,
          0.364 * size,
          (Math.abs(j) === 3 ? 0.08 : 0.012) * size,
          0.364 * size,
        );
      put(
        cube,
        red,
        cx + side * 3 * size,
        level + 0.84 * size,
        cz,
        0.14 * size,
        0.155 * size,
        4 * size,
      );
      for (let a = -8; a <= 8; a++)
        put(
          cube,
          vermilion,
          cx + side * 3 * size,
          level + 0.42 * size,
          cz + a * 0.23 * size,
          0.059 * size,
          0.81 * size,
          0.068 * size,
        );
      block(cx + side * 3 * size, cz, 0.15 * size, 4 * size);
    }
  }
  pavilion(6, -81, 1.14);
  for (const side of sides) {
    put(cube, paper, 6 + side * 2.08, 11.43, -84.57, 1.54, 2.23, 0.16);
    put(cube, red, 6 + side * 1.29, 11.41, -84.44, 0.22, 2.69, 0.23);
    put(cube, glow, 6 + side * 2.05, 11.52, -84.42, 1.07, 1.35, 0.1);
    for (let j = -3; j <= 3; j++)
      put(
        cube,
        red,
        6 + side * 2.05 + j * 0.167,
        11.52,
        -84.33,
        0.035,
        1.39,
        0.06,
      );
    for (const h of [10.85, 11.5, 12.2])
      put(cube, red, 6 + side * 2.05, h, -84.3, 1.25, 0.06, 0.05);
    put(cube, vermilion, 6 + side * 1.89, 11.02, -82.78, 2, 0.12, 0.12);
    for (let j = -5; j <= 5; j++)
      put(cube, red, 6 + side * 1.89 + j * 0.17, 10.52, -82.78, 0.07, 1, 0.08);
    block(6 + side * 1.89, -82.78, 2, 0.15);
  }
  for (let j = -8; j <= 8; j++)
    put(cube, red, 6 + j * 0.141, 11.29, -84.56, 0.115, 2.45, 0.16);
  put(cube, vermilion, 6, 12.47, -84.39, 6.35, 0.27, 0.24);
  put(cube, timber, 6, 10.45, -82.62, 1.7, 0.83, 0.73);
  for (let j = -6; j <= 6; j++)
    put(cube, brass, 6 + j * 0.124, 10.88, -82.62, 0.054, 0.04, 0.74);
  block(6, -82.62, 1.7, 0.73);
  for (let j = -7; j <= 7; j++) {
    const height = 12.46 + 0.007 * j * j;
    put(
      slim,
      brass,
      6 + j * 0.283,
      height,
      -78.63,
      0.075,
      0.322,
      0.075,
      0,
      0,
      half + 0.048 * j,
    );
    if (j % 2 === 0)
      for (let n = 0; n < 3; n++)
        put(
          cube,
          paper,
          6 + j * 0.283 + 0.036 * (n % 2),
          height - 0.1 - 0.12 * n,
          -78.63,
          0.079,
          0.17,
          0.027,
          0,
          0,
          n % 2 ? 0.37 : -0.37,
        );
  }
  pavilion(-15, -18, 0.88);
  pavilion(-6, -85, 0.77);
  for (const s of sides) {
    lantern(-6 + s * 2.7, -82.1);
    const stoneX = 11.23 + s * 0.88;
    block(stoneX, -86, 0.91, 0.91);
    put(bevel, stone, stoneX, 10.12, -86, 0.86, 0.24, 0.86);
    put(pole, stone, stoneX, 10.54, -86, 0.36, 0.75, 0.36);
    put(bevel, rock, stoneX, 10.95, -86, 0.7, 0.16, 0.68);
    put(cube, stone, stoneX, 11.26, -86, 0.5, 0.48, 0.51);
    put(cube, black, stoneX, 11.26, -85.73, 0.23, 0.25, 0.05);
    put(bevel, stone, stoneX, 11.55, -86, 0.87, 0.13, 0.87);
    put(boulder, rock, stoneX, 11.81, -86, 0.26, 0.22, 0.26);
  }
  for (const s of sides) {
    put(cube, red, 6 + s * 2.9, 11.33, -86, 0.32, 2.66, 0.32);
    lantern(6 + s * 3.9, -77);
    lantern(s * 3.7, -19);
  }
  put(cube, timber, 6, 11.37, -86, 6, 2.76, 2.7);
  block(6, -86, 6, 2.7);
  roof(6, 12.98, -86, 8.7, 5, 2);
  for (let j = 0; j < 8; j++) {
    const a = j * 1.94;
    put(
      boulder,
      rock,
      -14.8 + 2.18 * Math.cos(a),
      2.62,
      -27 + 2.8 * Math.sin(a),
      0.52,
      0.31,
      0.37,
      a,
    );
  }
  for (const s of sides) {
    lantern(-14.8 + s * 2.12, -32);
    lantern(-14.8 + s * 2.12, -21.8);
  }
  const water = new T.MeshStandardMaterial({
    color: 0x325960,
    roughness: 0.12,
    metalness: 0.38,
  });
  const pond = new T.CircleGeometry(1, 64).rotateX(-half);
  put(pond, water, -14.8, 2.66, -27, 4.42, 1, 5.15);
  for (let i = 0; i < 52; i++) {
    const a = (i * Math.PI) / 26;
    put(
      boulder,
      rock,
      -14.8 + 4.3 * Math.cos(a),
      2.59,
      -27 + 4.97 * Math.sin(a),
      0.53,
      0.37 + 0.12 * Math.sin(a * 8),
      0.47,
      a,
    );
  }
  sign("← Pond     ·     Torii →", 3.1, -22.4);
  sign("Senbon Torii", 11.4, -33.45);
  sign("Forest trail →", 1, -76, Math.PI);
  sign("Okusha Hōhaisho", 10.6, -79);
  sign("Omokaru-ishi", 11.28, -83.3);
  sign("Pond pavilion", -12.5, -20.6, 2.42);
}
