"use client";

import { useSyncExternalStore } from "react";

type PaintableCanvas = HTMLCanvasElement & { requestPaint?: () => void };
type ElementImageContext = CanvasRenderingContext2D & {
	drawElementImage?: (el: Element, x: number, y: number) => void;
};

const noopSubscribe = () => () => {};

function probe(): boolean {
	if (typeof document === "undefined") return false;
	const canvas = document.createElement("canvas") as PaintableCanvas;
	const ctx = canvas.getContext("2d") as ElementImageContext | null;
	return Boolean(
		ctx && typeof ctx.drawElementImage === "function" && typeof canvas.requestPaint === "function"
	);
}

/**
 * True when the browser exposes the HTML-in-Canvas API that every Canvas UI
 * page effect renders through. Server snapshot is `false` so SSR matches the
 * un-enhanced first paint and we don't trip a hydration mismatch.
 *
 * Chrome 148-150 gated it behind an origin trial / flag
 * (chrome://flags/#canvas-draw-element) with the `layoutsubtree` opt-in.
 * Chrome 158 enables it by default and requires `content="drawable"` on the
 * canvas and `drawable` on the drawn element instead; the components set both.
 * Firefox and Safari have not shipped it.
 */
export function useCanvasSupport(): boolean {
	return useSyncExternalStore(noopSubscribe, probe, () => false);
}
