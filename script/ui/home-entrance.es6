const root = document.documentElement;
const svg = document.querySelector("hero-area .network-diagram > svg");

if(root.hasAttribute("data-home-entrance") && svg) {
	const routes = svg.querySelectorAll(".network-route-reveal");
	const wires = svg.querySelector(".network-wires");
	wires.style.setProperty("--last-route-order", routes.length - 1);
	let sectionWipeTimer = null;

	function skipEntranceOnScroll() {
		if(window.scrollY <= 0) {
			return;
		}

		// Release the hero's timing gates while keeping each element's scroll reveal.
		clearTimeout(sectionWipeTimer);
		root.setAttribute("data-sections-ready", "");
		root.setAttribute("data-section-wipes-ready", "");
		root.removeAttribute("data-page-intro");
		root.removeAttribute("data-home-entrance");
		window.removeEventListener("scroll", skipEntranceOnScroll);
	}

	window.addEventListener("scroll", skipEntranceOnScroll, {passive: true});

	// Start the wipe halfway between the first and last dotted routes appearing.
	wires.addEventListener("transitionrun", event => {
		if(event.target === wires && event.propertyName === "opacity") {
			if(!root.hasAttribute("data-home-entrance")) {
				return;
			}

			const transition = wires.getAnimations().find(animation => animation.transitionProperty === "opacity");
			const timing = transition.effect.getTiming();
			clearTimeout(sectionWipeTimer);
			sectionWipeTimer = setTimeout(revealSectionBackgrounds,
				Math.max(0, timing.delay + timing.duration / 2 - transition.currentTime));
		}
	});
	wires.addEventListener("transitionend", event => {
		if(event.target === wires && event.propertyName === "opacity") {
			clearTimeout(sectionWipeTimer);
			window.removeEventListener("scroll", skipEntranceOnScroll);
			revealSectionBackgrounds();
			revealSections();
			root.removeAttribute("data-home-entrance");
			root.removeAttribute("data-page-intro");
		}
	});

	const bounds = svg.getBoundingClientRect();
	const unitsPerPixel = svg.viewBox.baseVal.width / bounds.width;
	const core = svg.querySelector(".network-core");
	core.style.transition = "none";
	// SVG translations use its viewBox units, rather than viewport pixels.
	root.style.setProperty("--home-circle-from-x",
		`${(window.innerWidth / 2 - bounds.left - bounds.width / 2) * unitsPerPixel}px`);
	root.style.setProperty("--home-circle-from-y",
		`${(window.innerHeight / 2 - bounds.top - bounds.height / 2) * unitsPerPixel}px`);
	// Commit the starting position before Flux starts the entrance transitions.
	core.getBoundingClientRect();
	core.style.removeProperty("transition");
	for(const route of routes) {
		getComputedStyle(route).strokeDashoffset;
	}
	getComputedStyle(svg.parentElement, "::before").clipPath;
	root.dispatchEvent(new Event("tendot:home-entrance-start"));
	skipEntranceOnScroll();

	if(root.hasAttribute("data-page-intro")) {
		void revealPage(svg);
	}
}

function prepareVisibleContent() {
	if(matchMedia("(prefers-reduced-motion: reduce)").matches) {
		return;
	}

	const elements = document.querySelectorAll([
		"main [data-flux~='flux-first-visible']",
		"footer > [data-flux~='flux-first-visible']",
	].join(", "));
	for(const element of elements) {
		const bounds = element.getBoundingClientRect();
		if(bounds.width > 0 && bounds.height > 0
			&& bounds.bottom > 0 && bounds.top < window.innerHeight) {
			element.setAttribute("data-entrance-skip", "");
		}
	}

	root.setAttribute("data-sections-ready", "");
	root.setAttribute("data-section-wipes-ready", "");
	root.setAttribute("data-section-entrance", "");
}

function revealSectionBackgrounds() {
	if(!root.hasAttribute("data-section-entrance") || root.hasAttribute("data-section-wipes-ready")) {
		return;
	}

	const sections = document.querySelectorAll("main > :not(hero-area)[data-flux~='flux-first-visible']");
	let index = 0;
	for(const section of sections) {
		const bounds = section.getBoundingClientRect();
		if(bounds.bottom > 0 && bounds.top < window.innerHeight) {
			section.style.setProperty("--section-wipe-delay", `${80 + index * 110}ms`);
			index++;
		}
	}

	root.setAttribute("data-section-wipes-ready", "");
}

function revealSections() {
	if(!root.hasAttribute("data-section-entrance") || root.hasAttribute("data-sections-ready")) {
		return;
	}

	const elements = document.querySelectorAll([
		"main > :not(hero-area) [data-flux~='flux-first-visible']",
		"footer > [data-flux~='flux-first-visible']",
	].join(", "));
	let index = 0;
	for(const element of elements) {
		const bounds = element.getBoundingClientRect();
		if(bounds.bottom > 0 && bounds.top < window.innerHeight) {
			element.style.setProperty("--reveal-delay", `${80 + index * 90}ms`);
			index++;
		}
	}

	root.setAttribute("data-sections-ready", "");
}

async function revealPage(svg) {
	const circle = svg.querySelector(".network-node").getBoundingClientRect();
	const body = document.body.getBoundingClientRect();
	const centreX = circle.left + circle.width / 2;
	const centreY = circle.top + circle.height / 2;
	const radius = Math.hypot(
		Math.max(centreX, window.innerWidth - centreX),
		Math.max(centreY, window.innerHeight - centreY),
	);
	document.body.style.transition = "none";
	root.style.setProperty("--page-intro-x", `${centreX - body.left}px`);
	root.style.setProperty("--page-intro-y", `${centreY - body.top}px`);
	root.style.setProperty("--page-intro-circle-radius", `${circle.width / 2}px`);
	root.style.setProperty("--page-intro-full-radius", `${radius}px`);
	// Establish the empty mask before starting its first transition.
	getComputedStyle(document.body).clipPath;
	document.body.style.removeProperty("transition");

	for(const phase of ["circle", "reveal"]) {
		if(!root.hasAttribute("data-page-intro")) {
			return;
		}

		root.setAttribute("data-page-intro", phase);
		await new Promise(requestAnimationFrame);
		await Promise.allSettled(document.body.getAnimations().map(animation => animation.finished));
	}

	if(root.hasAttribute("data-page-intro")) {
		root.setAttribute("data-page-intro", "complete");
	}
}

window.addEventListener("pageshow", event => {
	if(event.persisted) {
		root.removeAttribute("data-page-intro");
		root.removeAttribute("data-home-entrance");
	}

	if(!root.hasAttribute("data-home-entrance")) {
		// Let the browser and Flux restore scrolling before choosing what to skip.
		requestAnimationFrame(() => requestAnimationFrame(prepareVisibleContent));
	}
});
