import { useEffect, useRef, useState } from "react";
export function useWidth() {
	const ref = useRef<HTMLDivElement>(null);
	const [width, setWidth] = useState(0);
	useEffect(() => {
		const element = ref.current;
		if (!element) return;
		const observer = new ResizeObserver(([entry]) =>
			setWidth(Math.floor(entry.contentRect.width)),
		);
		observer.observe(element);
		return () => observer.disconnect();
	}, []);
	return { ref, width };
}

export function wrap(
	label: string,
	width: number,
	ctx: CanvasRenderingContext2D,
) {
	const lines: string[] = [];
	let line = "";
	for (const word of label.split(" ")) {
		const next = line ? `${line} ${word}` : word;
		if (ctx.measureText(next).width <= width) {
			line = next;
			continue;
		}
		if (line) lines.push(line);
		line = "";
		for (const char of word) {
			if (ctx.measureText(line + char).width > width) {
				lines.push(line);
				line = "";
			}
			line += char;
		}
	}
	return [...lines, line];
}
