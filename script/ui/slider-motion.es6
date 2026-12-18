export function addSliderMotion(slider, knob) {
	const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
	let frame = null;
	let position = 0;
	let velocity = 0;
	let previousFrame = 0;
	let previousInput = performance.now();
	let previousValue = slider.valueAsNumber;

	function reset() {
		cancelAnimationFrame(frame);
		frame = null;
		position = 0;
		velocity = 0;
		knob.style.removeProperty("--knob-wobble");
	}

	function step(now) {
		// Cap the time step so a stalled frame cannot destabilise the spring.
		const elapsed = Math.min((now - previousFrame) / 1000, 1 / 30);
		previousFrame = now;
		const acceleration = -190 * position - 18 * velocity;
		velocity += acceleration * elapsed;
		position += velocity * elapsed;

		if(Math.abs(position) < 0.001 && Math.abs(velocity) < 0.01) {
			reset();
			return;
		}

		knob.style.setProperty("--knob-wobble", Math.max(-1, Math.min(1, position)));
		frame = requestAnimationFrame(step);
	}

	slider.addEventListener("pointerdown", () => {
		previousInput = performance.now();
		previousValue = slider.valueAsNumber;
	});

	slider.addEventListener("input", () => {
		const now = performance.now();
		const elapsed = Math.max((now - previousInput) / 1000, 1 / 120);
		const change = (slider.valueAsNumber - previousValue) / (slider.max - slider.min);
		previousInput = now;
		previousValue = slider.valueAsNumber;
		if(reducedMotion.matches || change === 0) {
			return;
		}

		const impulse = Math.max(-6, Math.min(6, change / elapsed * 0.7));
		velocity = Math.max(-9, Math.min(9, velocity + impulse));
		if(frame === null) {
			previousFrame = now;
			frame = requestAnimationFrame(step);
		}
	});

	reducedMotion.addEventListener("change", () => {
		if(reducedMotion.matches) {
			reset();
		}
	});

	window.addEventListener("pagehide", reset);
	document.addEventListener("visibilitychange", () => {
		if(document.hidden) {
			reset();
		}
	});
}
