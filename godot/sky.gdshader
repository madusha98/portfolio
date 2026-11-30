shader_type sky;
// Bokashi sky: the colour steps down in printed bands from zenith to horizon, with a vermilion sun
// by day and a pale moon with stars by night.

uniform float night = 0.0;

float hash(vec3 p) {
	return fract(sin(dot(p, vec3(12.9898, 78.233, 37.719))) * 43758.5453);
}

void sky() {
	float h = clamp(EYEDIR.y, -1.0, 1.0);
	vec3 top = mix(vec3(0.42, 0.6, 0.76), vec3(0.05, 0.07, 0.19), night);
	vec3 horizon = mix(vec3(0.97, 0.9, 0.78), vec3(0.2, 0.19, 0.36), night);
	float t = floor(smoothstep(-0.05, 0.55, h) * 7.0) / 7.0;
	vec3 c = mix(horizon, top, t);
	vec3 sun = normalize(LIGHT0_DIRECTION);
	float disc = smoothstep(0.9975, 0.998, dot(EYEDIR, sun));
	c = mix(c, mix(vec3(0.84, 0.27, 0.17), vec3(0.93, 0.92, 0.84), night), disc);
	float star = step(0.9965, hash(floor(EYEDIR * 220.0))) * smoothstep(0.05, 0.3, h) * night;
	COLOR = c + star * 0.8;
}
