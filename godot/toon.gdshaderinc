// Woodblock-print lighting shared by every lit material: flat tone bands instead of smooth shading.
// The sun's terminator and cast shadows snap to hard edges; lanterns (omni lights) stay soft.
void light() {
	float ndl = dot(NORMAL, LIGHT);
	float tone;
	if (LIGHT_IS_DIRECTIONAL) {
		tone = (smoothstep(0.0, 0.06, ndl) * 0.6 + smoothstep(0.45, 0.52, ndl) * 0.4) * step(0.5, ATTENUATION);
	} else {
		tone = clamp(ndl * 0.5 + 0.5, 0.0, 1.0) * ATTENUATION;
	}
	DIFFUSE_LIGHT += LIGHT_COLOR * tone / PI;
}
