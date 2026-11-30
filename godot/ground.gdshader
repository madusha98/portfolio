shader_type spatial;
render_mode specular_disabled;
// Moss lawn printed as flat patches of two greens with a sprinkle of lighter flecks.
#include "res://toon.gdshaderinc"

uniform vec3 moss_light : source_color = vec3(0.47, 0.56, 0.29);
uniform vec3 moss_dark : source_color = vec3(0.35, 0.47, 0.26);
varying vec2 wp;

float hash(vec2 p) {
	return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
}

float noise(vec2 p) {
	vec2 i = floor(p);
	vec2 f = fract(p);
	f = f * f * (3.0 - 2.0 * f);
	return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
}

void vertex() {
	wp = (MODEL_MATRIX * vec4(VERTEX, 1.0)).xz;
}

void fragment() {
	float n = noise(wp * 0.3) * 0.65 + noise(wp * 1.6) * 0.35;
	vec3 c = mix(moss_dark, moss_light, smoothstep(0.42, 0.5, n));
	c = mix(c, moss_light * 1.15, step(0.965, hash(floor(wp * 5.0))) * 0.6);
	ALBEDO = c;
}
