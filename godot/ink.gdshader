shader_type spatial;
render_mode cull_disabled, specular_disabled;
// Every imported model is re-shaded with this: its own colours, woodblock tone bands, optional wind sway.
#include "res://toon.gdshaderinc"

uniform vec4 albedo : source_color = vec4(1.0);
uniform sampler2D albedo_texture : source_color, filter_linear_mipmap, repeat_enable;
uniform bool use_texture = false;
uniform bool use_vertex_color = false;
uniform vec3 emission : source_color = vec3(0.0);
uniform float sway = 0.0; // wind sway in metres at 4 m above the model's base
global uniform vec3 visitor; // where the player stands; set by main.gd every frame

void vertex() {
	if (sway > 0.0) {
		vec3 base = MODEL_MATRIX[3].xyz;
		float h = (MODEL_MATRIX * vec4(VERTEX, 1.0)).y - base.y;
		vec3 push = vec3(sin(TIME * 1.3 + base.x * 0.7), 0.0, 0.5 * cos(TIME * 1.1 + base.z * 0.9)) * sway * h * h / 16.0;
		VERTEX += (inverse(MODEL_MATRIX) * vec4(push, 0.0)).xyz;
	}
}

void fragment() {
	// See-through: anything between the camera and the visitor dissolves in a soft dithered circle.
	vec4 them = PROJECTION_MATRIX * VIEW_MATRIX * vec4(visitor + vec3(0.0, 0.9, 0.0), 1.0);
	vec4 me = PROJECTION_MATRIX * vec4(VERTEX, 1.0);
	if (-VERTEX.z < them.w - 1.5) {
		vec2 gap = (me.xy / me.w - them.xy / them.w) * vec2(VIEWPORT_SIZE.x / VIEWPORT_SIZE.y, 1.0);
		float keep = smoothstep(0.16, 0.3, length(gap));
		if (keep < fract(52.9829 * fract(dot(FRAGCOORD.xy, vec2(0.06711, 0.00584))))) {
			discard;
		}
	}
	vec4 c = albedo;
	if (use_texture) {
		c *= texture(albedo_texture, UV);
	}
	if (use_vertex_color) {
		c *= COLOR;
	}
	ALBEDO = c.rgb;
	EMISSION = emission;
}
