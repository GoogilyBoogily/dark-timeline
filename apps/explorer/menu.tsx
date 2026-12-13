import { type ReactNode, useEffect, useRef } from "react";
export function Menu({
	title,
	children,
}: {
	title: string;
	children: ReactNode;
}) {
	const root = useRef<HTMLDetailsElement>(null);
	useEffect(() => {
		const menu = root.current;
		if (!menu) return;
		function dismiss(event: Event) {
			if (menu && event.target instanceof Node && !menu.contains(event.target))
				menu.open = false;
		}
		document.addEventListener("pointerdown", dismiss);
		document.addEventListener("focusin", dismiss);
		return () => {
			document.removeEventListener("pointerdown", dismiss);
			document.removeEventListener("focusin", dismiss);
		};
	}, []);
	return (
		<details
			ref={root}
			className="menu"
			onKeyDown={(event) => {
				if (event.key !== "Escape" || !event.currentTarget.open) return;
				event.stopPropagation();
				event.currentTarget.open = false;
				event.currentTarget.querySelector("summary")?.focus();
			}}
		>
			<summary>{title}</summary>
			<section className="popover">{children}</section>
		</details>
	);
}
