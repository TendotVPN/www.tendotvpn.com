export function createRollingNumber(element, prefix = "") {
	const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
	const accessibleValue = document.createElement("span");
	accessibleValue.className = "counter-value";
	const display = document.createElement("span");
	display.className = "counter-display";
	display.setAttribute("aria-hidden", "true");
	const digits = document.createElement("span");
	digits.className = "counter-digits";
	display.append(prefix, digits);
	element.replaceChildren(accessibleValue, display);
	const columns = [];
	let previousValue = null;

	function settle(column) {
		column.strip.style.transform = `translateY(-${10 + column.digit}em)`;
		column.animation?.cancel();
		column.animation = null;
	}

	reducedMotion.addEventListener("change", () => {
		if(reducedMotion.matches) {
			for(const column of columns) {
				settle(column);
			}
		}
	});

	return (value, animate = true) => {
		if(value === previousValue && animate) {
			return;
		}

		accessibleValue.textContent = `${prefix}${value}`;
		const characters = String(value);
		while(columns.length > characters.length) {
			const column = columns.pop();
			column.animation?.cancel();
			column.viewport.remove();
		}

		const fontSize = parseFloat(getComputedStyle(element).fontSize);
		for(let place = 0; place < characters.length; place++) {
			const digit = Number(characters[characters.length - 1 - place]);
			let column = columns[place];
			if(!column) {
				const viewport = document.createElement("span");
				viewport.className = "counter-digit";
				const strip = document.createElement("span");
				strip.className = "counter-strip";
				// Three turns allow the reel to wrap in either direction.
				for(let row = 0; row < 30; row++) {
					const face = document.createElement("span");
					face.textContent = String(row % 10);
					strip.append(face);
				}

				viewport.append(strip);
				digits.prepend(viewport);
				column = {viewport, strip, digit: 0, animation: null};
				columns.push(column);
				settle(column);
			}

			column.digit = digit;
			if(previousValue === null || !animate || reducedMotion.matches) {
				settle(column);
				continue;
			}

			const change = Math.floor(value / 10 ** place) - Math.floor(previousValue / 10 ** place);
			if(change === 0) {
				continue;
			}

			// Retarget from the visible position, even during a fast drag.
			const transform = new DOMMatrixReadOnly(getComputedStyle(column.strip).transform);
			const current = -transform.m42 / fontSize;
			const from = ((current % 10) + 10) % 10 + 10;
			let to = 10 + digit;
			if(change > 0 && to <= from) {
				to += 10;
			}
			else if(change < 0 && to >= from) {
				to -= 10;
			}

			column.animation?.cancel();
			// Longer turns leave a wider vertical trail, fading as the reel settles.
			const blur = Math.min(Math.abs(to - from) * 0.012, 0.12);
			const textShadow = [-2, -1, 1, 2].map(offset => {
				offset *= 10;
				const opacity = 25;
				return `0 ${offset * blur}em 0 color-mix(in srgb, currentColor ${opacity}%, transparent)`;
			}).join(", ");
			const animation = column.strip.animate([
				{transform: `translateY(-${from}em)`, textShadow},
				{transform: `translateY(-${to}em)`, textShadow: "none"},
			], {
				duration: 450,
				easing: "cubic-bezier(0.22, 1, 0.36, 1)",
				fill: "forwards",
			});
			column.animation = animation;
			animation.onfinish = () => {
				if(column.animation === animation) {
					settle(column);
				}
			};
		}

		previousValue = value;
	};
}
