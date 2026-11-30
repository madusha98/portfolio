shader_type spatial;
render_mode unshaded, blend_mix, depth_draw_opaque, cull_disabled;
// Koi pond surface: translucent teal with drifting wave lines, an edge rim and rings where food lands.

uniform vec4 ellipse;
uniform vec4 ripples[6]; // x, z, start time on `clock`, strength
uniform float clock = 0.0; // seconds, advanced by koi.gd
uniform float light = 1.0; // dims at night
varying vec2 wp;

void vertex() {
	wp = (MODEL_MATRIX * vec4(VERTEX, 1.0)).xz;
}

void fragment() {
	float er = length((wp - ellipse.xy) / ellipse.zw);
	if (er > 1.0) {
		discard;
	}
	vec3 c = mix(vec3(0.16, 0.33, 0.4), vec3(0.38, 0.58, 0.6), smoothstep(0.5, 1.0, er));
	float w = sin(wp.x * 3.1 + TIME * 0.7 + sin(wp.y * 2.3 + TIME * 0.9) * 1.6);
	c += smoothstep(0.93, 0.985, w) * 0.16;
	for (int i = 0; i < 6; i++) {
		float age = clock - ripples[i].z;
		if (age > 0.0 && age < 3.0) {
			float ring = 1.0 - smoothstep(0.0, 0.05, abs(length(wp - ripples[i].xy) - age * 0.7));
			c += ring * exp(-age * 1.3) * ripples[i].w * 0.6;
		}
	}
	c = mix(c, vec3(0.88, 0.9, 0.85), smoothstep(0.93, 0.99, er) * 0.7);
	ALBEDO = c * light;
	ALPHA = 0.78;
}
