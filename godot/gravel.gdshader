shader_type spatial;
render_mode specular_disabled;
// The raked gravel sea. By default it shows rings around the rocks and straight lines elsewhere;
// wherever the visitor has raked, rake_tex holds each pixel's offset across the stroke (R) and coverage (G).
#include "res://toon.gdshaderinc"

uniform vec4 ellipse; // centre x, centre z, radius x, radius z
uniform vec4 rect; // world x0, z0, width, depth covered by rake_tex
uniform vec4 rocks[4]; // x, z, radius, unused
uniform float rake_half_width = 0.45;
uniform float groove = 0.28;
uniform sampler2D rake_tex : filter_linear;
uniform vec3 sand : source_color = vec3(0.94, 0.91, 0.84);
uniform vec3 furrow : source_color = vec3(0.6, 0.56, 0.5);
varying vec2 wp;

void vertex() {
	wp = (MODEL_MATRIX * vec4(VERTEX, 1.0)).xz;
}

void fragment() {
	if (length((wp - ellipse.xy) / ellipse.zw) > 1.0) {
		discard;
	}
	float d = 1e3;
	for (int i = 0; i < 4; i++) {
		d = min(d, length(wp - rocks[i].xy) - rocks[i].z);
	}
	float phase = mix(d, wp.y, smoothstep(1.0, 2.2, d));
	vec2 rk = texture(rake_tex, (wp - rect.xy) / rect.zw).rg;
	phase = mix(phase, (rk.r - 0.5) * 2.0 * rake_half_width, smoothstep(0.3, 0.7, rk.g));
	float h = 0.5 + 0.5 * cos(phase * 6.2832 / groove);
	ALBEDO = mix(furrow, sand, h * h * (3.0 - 2.0 * h));
}
