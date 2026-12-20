const introduction = document.querySelector("introduction-area");

// Ordinary page navigation keeps the element fades without replaying the wipe.
if(introduction && document.documentElement.hasAttribute("data-home-entrance")) {
	initialiseWipe(introduction);
}

function initialiseWipe(area) {
	const root = document.documentElement;
	const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
	const hero = document.querySelector("hero-area");
	const initialViewportHeight = window.innerHeight;
	// Include the header above the hero: the walkthrough must start in the first screen.
	const heroBeyondViewport = hero
		&& hero.getBoundingClientRect().bottom + window.scrollY > initialViewportHeight;
	let visible = false;
	let started = false;
	let animation = null;

	function complete() {
		started = true;
		area.dataset.introWipe = "complete";
		animation?.cancel();
		observer.disconnect();
		introObserver.disconnect();
		window.removeEventListener("scroll", completeOnScroll);
	}

	function completeOnScroll() {
		if(window.scrollY > 0) {
			complete();
		}
	}

	function reveal() {
		if(reducedMotion.matches || heroBeyondViewport || window.scrollY > 0) {
			complete();
			return;
		}
		if(started || !visible || document.hidden) {
			return;
		}
		// Wait for the midpoint of the dotted routes, for both entrance and logo reset.
		if(root.hasAttribute("data-home-entrance") && !root.hasAttribute("data-section-wipes-ready")) {
			return;
		}
		if(root.hasAttribute("data-page-intro") && root.dataset.pageIntro !== "complete") {
			return;
		}

		started = true;
		const bounds = area.getBoundingClientRect();
		const start = Math.min(bounds.height, Math.max(0, -bounds.top));
		const end = Math.min(bounds.height, start + window.innerHeight);
		area.dataset.introWipe = "revealing";
		// Keep the visible sweep to one viewport, even when the walkthrough is tall.
		// The rest is below the viewport and can be unmasked when this sweep ends.
		animation = area.animate([
			{maskSize: `100% ${start}px`},
			{maskSize: `100% ${end}px`},
		], {duration: 800, easing: "cubic-bezier(0.4, 0, 0.2, 1)", fill: "forwards"});
		void animation.finished.then(complete, () => {});
	}

	area.dataset.introWipe = "pending";
	const observer = new IntersectionObserver(entries => {
		visible = entries[0].isIntersecting;
		reveal();
	});
	observer.observe(area);
	const introObserver = new MutationObserver(reveal);
	introObserver.observe(root, {
		attributes: true,
		attributeFilter: ["data-page-intro", "data-home-entrance", "data-section-wipes-ready"],
	});
	reducedMotion.addEventListener("change", reveal);
	document.addEventListener("visibilitychange", reveal);
	area.addEventListener("focusin", complete);
	window.addEventListener("pagehide", complete);
	window.addEventListener("scroll", completeOnScroll, {passive: true});
	reveal();
}
