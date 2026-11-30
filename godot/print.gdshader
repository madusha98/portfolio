shader_type canvas_item;
// Woodblock print finish over the 3D frame: sumi keylines where colour jumps, washi paper
// mottling and fibres, and a soft bokashi vignette.

uniform vec3 ink : source_color = vec3(0.17, 0.15, 0.14);
uniform float edge_strength = 0.85;

float hash(vec2 p) {
	return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
}

float noise(vec2 p) {
	vec2 i = floor(p);
	vec2 f = fract(p);
	f = f * f * (3.0 - 2.0 * f);
	return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
}

void fragment() {
	vec2 t = TEXTURE_PIXEL_SIZE;
	vec3 c = texture(TEXTURE, UV).rgb;
	vec3 gx = texture(TEXTURE, UV + vec2(t.x, 0.0)).rgb - texture(TEXTURE, UV - vec2(t.x, 0.0)).rgb;
	vec3 gy = texture(TEXTURE, UV + vec2(0.0, t.y)).rgb - texture(TEXTURE, UV - vec2(0.0, t.y)).rgb;
	float edge = length(gx) + length(gy);
	c = mix(c, ink, smoothstep(0.2, 0.42, edge) * edge_strength);

	vec2 q = UV / t;
	float paper = 0.94 + 0.06 * noise(q * 0.12) * noise(q * 0.8 + 3.0);
	float fibre = smoothstep(0.78, 1.0, noise(vec2(q.x * 0.015, q.y * 0.5))) * 0.035;
	c *= paper - fibre;
	vec2 v = UV - 0.5;
	c *= 1.0 - dot(v, v) * 0.32;
	COLOR = vec4(c, 1.0);
}
