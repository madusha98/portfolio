import * as T from "three";

// Time, mist, skylight, key light, key strength, daylight fraction.
const keys = [
  [0, 0x142742, 0x759be3, 0x9cc6fc, 0.44, 0],
  [4.8, 0x243554, 0x7595db, 0x92b1e8, 0.51, 0.05],
  [6, 0xcc886f, 0xc6badb, 0xff9c53, 2.15, 0.45],
  [8, 0x93afbd, 0xc0d9ff, 0xffdeb3, 3.35, 0.91],
  [13, 0x9bb6be, 0xb7daff, 0xfff5dc, 3.75, 1],
  [16.7, 0x99acb6, 0xb5cffa, 0xffd391, 3.2, 0.86],
  [18, 0xd88057, 0xd2aaba, 0xff8538, 2.7, 0.54],
  [19, 0x587a9a, 0x86b2ef, 0xffbe80, 1.2, 0.27],
  [20, 0x223859, 0x7ca1e6, 0xa1bbf2, 0.52, 0.05],
  [24, 0x142742, 0x759be3, 0x9cc6fc, 0.44, 0],
].map(([hour, mist, sky, key, strength, day]) => ({
  hour,
  mist: new T.Color(mist),
  sky: new T.Color(sky),
  key: new T.Color(key),
  strength,
  day,
}));

// One projection for the entire mountain. R stores contact shadows, G stores
// lantern spill and B stores patchy canopy shade. No per-light fragment loop.
export function bakeGround() {
  const width = 512,
    height = 1024,
    pixels = new Uint8Array(width * height * 4);
  function stamp(
    x: number,
    z: number,
    r: number,
    channel: number,
    strength: number,
  ) {
    const u = (x + 32) * 8,
      v = (z + 102) * 8,
      radius = r * 8;
    for (
      let j = Math.max(0, Math.floor(v - radius));
      j < Math.min(height, v + radius);
      j++
    )
      for (
        let i = Math.max(0, Math.floor(u - radius));
        i < Math.min(width, u + radius);
        i++
      ) {
        const f = Math.max(
          0,
          1 - ((i - u) ** 2 + (j - v) ** 2) / (radius * radius),
        );
        const index = (j * width + i) * 4 + channel;
        pixels[index] = Math.min(255, pixels[index] + strength * f * f);
      }
  }
  let seed = 81;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 5200; i++)
    stamp(
      random() * 48 - 24,
      random() * 110 - 94,
      random() * 1.45 + 0.18,
      2,
      random() * 117,
    );
  const map = new T.DataTexture(pixels, width, height);
  map.magFilter = T.LinearFilter;
  map.minFilter = T.LinearMipMapLinearFilter;
  map.generateMipmaps = true;
  map.needsUpdate = true;
  const night = { value: 0 };
  return {
    map,
    night,
    shade(x: number, z: number, r: number) {
      stamp(x, z, r, 0, 184);
    },
    lamp(x: number, z: number, r = 2.85) {
      stamp(x, z, r, 1, 235);
    },
    apply(m: T.MeshStandardMaterial) {
      m.onBeforeCompile = (shader) => {
        shader.uniforms.groundMap = { value: map };
        shader.uniforms.night = night;
        shader.vertexShader =
          "varying vec3 shrinePosition;\n" +
          shader.vertexShader.replace(
            "#include <project_vertex>",
            `
          #include <project_vertex>
          shrinePosition=(modelMatrix*instanceMatrix*vec4(transformed,1.)).xyz;
       `,
          );
        shader.fragmentShader =
          "uniform sampler2D groundMap; uniform float night; varying vec3 shrinePosition;\n" +
          shader.fragmentShader.replace(
            "#include <opaque_fragment>",
            `
          vec3 shade=texture2D(groundMap,(shrinePosition.xz+vec2(32.,102.))/vec2(64.,128.)).rgb;
          float terrain=clamp((3.-shrinePosition.z)*.4,0.,2.8)+clamp((-34.-shrinePosition.z)*.18,0.,7.2);
          float above=shrinePosition.y-terrain;
          outgoingLight*=1.-.76*shade.r*(1.-smoothstep(.05,1.25,above));
          outgoingLight*=1.-shade.b*.51*(1.-night);
          outgoingLight+=diffuseColor.rgb*vec3(1.,.335,.067)*shade.g*shade.g*(.28+night*1.65)*(1.-smoothstep(1.6,3.7,above));
          #include <opaque_fragment>
       `,
          );
      };
    },
  };
}

export function atmosphere(
  scene: T.Scene,
  sun: T.DirectionalLight,
  fill: T.DirectionalLight,
  hemi: T.HemisphereLight,
  glow: T.MeshBasicMaterial,
  halo: T.SpriteMaterial,
  ground: ReturnType<typeof bakeGround>,
  reduced: boolean,
) {
  let hour = 18.75,
    target: number | null = null,
    auto = true,
    previous = 0;
  const wind = { value: 0 },
    time = { value: 0 };
  const fog = scene.fog as T.FogExp2;
  const sky = new T.Mesh(
    new T.SphereGeometry(82, 28, 16),
    new T.ShaderMaterial({
      side: T.BackSide,
      depthWrite: false,
      uniforms: {
        horizon: { value: fog.color },
        zenith: { value: new T.Color() },
        direction: { value: new T.Vector3() },
        night: ground.night,
      },
      vertexShader: `varying vec3 viewDir;void main(){viewDir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: `varying vec3 viewDir;uniform vec3 horizon,zenith,direction;uniform float night;
   void main(){
     vec3 d=normalize(viewDir);
     float h=smoothstep(.04,.96,d.y);
     float dist=length(d-direction);
     vec3 c=mix(horizon,zenith,h);
     c+=mix(vec3(1.,.63,.29),vec3(.46,.63,1.),night)*(1.-smoothstep(.0,.43,dist))*.46;
     c+=vec3(2.)*(1.-smoothstep(.017,.02,dist));
     vec2 p=d.xz/max(.1,d.y)*168.;
     float star=fract(sin(dot(floor(p),vec2(127.1,311.7)))*43758.54);
     c+=smoothstep(.70,1.,night)*h*step(.994,star)*(1.-smoothstep(.01,.28,length(fract(p)-.5)));
     gl_FragColor=vec4(c,1.);
     #include <tonemapping_fragment>
     #include <colorspace_fragment>
   }`,
    }),
  );
  sky.renderOrder = 10;
  scene.add(sky);
  function foliage(m: T.Material) {
    m.onBeforeCompile = (shader) => {
      shader.uniforms.gust = wind;
      shader.uniforms.clockTime = time;
      shader.vertexShader =
        "uniform float gust,clockTime;\n" +
        shader.vertexShader.replace(
          "#include <begin_vertex>",
          `
       #include <begin_vertex>
       vec3 anchor=instanceMatrix[3].xyz;
       float wave=sin(dot(anchor.xz,vec2(.71,.45))+clockTime*1.5)+.33*sin(clockTime*3.1+anchor.y);
       transformed.x+=max(position.y,0.)*wave*gust*.091;
     `,
        );
    };
  }
  function update(now: number, camera: T.PerspectiveCamera) {
    const dt = previous ? Math.min(0.25, (now - previous) * 0.001) : 0;
    previous = now;
    if (target !== null) {
      const delta = ((target - hour + 36) % 24) - 12;
      hour = (hour + delta * (reduced ? 1 : 1 - Math.exp(-dt * 4)) + 24) % 24;
      if (Math.abs(delta) < 0.01) {
        hour = target;
        target = null;
      }
    } else if (auto) hour = (hour + dt / 20) % 24;
    const index = keys.findIndex((k) => k.hour > hour);
    const a = keys[index - 1],
      b = keys[index],
      u = T.MathUtils.smoothstep(hour, a.hour, b.hour);
    const day = T.MathUtils.lerp(a.day, b.day, u),
      dark = 1 - day;
    const breeze =
      0.53 +
      0.23 * Math.sin(now * 0.00089) +
      0.17 * Math.sin(now * 0.0013) +
      0.07 * Math.cos(now * 0.0023);
    wind.value = reduced ? 0 : breeze;
    time.value = now * 0.001;
    ground.night.value = dark;
    fog.color.lerpColors(a.mist, b.mist, u);
    fog.density = 0.029 + 0.008 * dark;
    hemi.color.lerpColors(a.sky, b.sky, u);
    hemi.intensity = 0.61 + day * 1.31;
    sun.color.lerpColors(a.key, b.key, u);
    sun.intensity = T.MathUtils.lerp(a.strength, b.strength, u);
    fill.color.copy(hemi.color);
    fill.intensity = 0.36 + day * 0.71;
    scene.environmentIntensity = 0.165 + day * 0.48;
    glow.color.setRGB(1.2 + dark * 2.1, 0.58 + dark * 0.17, 0.18 - dark * 0.09);
    halo.opacity = 0.17 + dark * 0.6;
    sky.position.copy(camera.position);
    const uniforms = sky.material.uniforms;
    uniforms.zenith.value.copy(hemi.color).multiplyScalar(0.016 + day * 0.42);
    const angle = ((hour - 6) * Math.PI) / 12;
    uniforms.direction.value
      .set(-Math.cos(angle), Math.abs(Math.sin(angle)) + 0.14, -0.42)
      .normalize();
    return { day, breeze, hour };
  }
  return {
    foliage,
    update,
    set(value: number | null) {
      auto = value === null;
      target = value;
    },
    dispose() {
      sky.geometry.dispose();
      sky.material.dispose();
    },
  };
}
