const svg = document.querySelector("hero-area .network-diagram > svg");

if(svg) {
	const root = document.documentElement;
	const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
	const styles = getComputedStyle(svg);
	const white = styles.getPropertyValue("--tendot-white").trim();
	const red = styles.getPropertyValue("--tendot-red").trim();
	const signal = styles.getPropertyValue("--tendot-red-bright").trim();
	const ledColours = ["cyan", "green", "amber", "pink", "violet"]
		.map(colour => styles.getPropertyValue(`--tendot-led-${colour}`).trim());
	const laptops = [...svg.querySelectorAll(".network-laptop")];
	const servers = [...svg.querySelectorAll(".network-server")];
	const devices = [...laptops, ...servers].map((element, index) => ({
		element,
		index,
		desktop: element.getAttribute("transform"),
	}));
	const defs = svg.querySelector("defs");
	const routes = [...svg.querySelectorAll(".network-route")].map((path, index) => {
		const dots = document.createElementNS(svg.namespaceURI, "g");
		dots.classList.add("network-dots");
		const mask = document.createElementNS(svg.namespaceURI, "mask");
		mask.id = `network-route-mask-${index}`;
		mask.setAttribute("maskUnits", "userSpaceOnUse");
		mask.setAttribute("x", "0");
		mask.setAttribute("y", "-50");
		mask.setAttribute("width", "960");
		mask.setAttribute("height", "420");
		const reveal = document.createElementNS(svg.namespaceURI, "path");
		reveal.classList.add("network-route-reveal");
		reveal.setAttribute("pathLength", "1");
		reveal.setAttribute("stroke", white);
		reveal.setAttribute("stroke-width", "14");
		reveal.setAttribute("stroke-dasharray", "1 1");
		reveal.setAttribute("stroke-dashoffset", "0");
		reveal.style.setProperty("--route-order", index);
		// Inbound paths end at the core, so reveal them in reverse.
		reveal.style.setProperty("--route-direction", path.dataset.kind === "laptop" ? -1 : 1);
		mask.append(reveal);
		defs.append(mask);
		dots.setAttribute("mask", `url(#${mask.id})`);
		path.after(dots);
		return {path, dots, reveal, desktop: path.getAttribute("d")};
	});
	const laptopRoutes = routes.filter(route => route.path.dataset.kind === "laptop");
	const serverRoutes = routes.filter(route => route.path.dataset.kind === "server");
	const active = new Set();
	const serverLights = new Map();
	let layout = null;
	let visible = false;
	let running = false;
	let timer = null;

	function random(min, max) {
		return min + Math.random() * (max - min);
	}

	function animate(element, keyframes, options) {
		const animation = element.animate(keyframes, options);
		active.add(animation);
		void animation.finished.then(() => active.delete(animation), () => active.delete(animation));
		return animation;
	}

	function play(element, keyframes, options) {
		return animate(element, keyframes, options).finished.then(() => true, () => false);
	}

	function lightServer(server) {
		let state = serverLights.get(server);
		if(!state?.lit) {
			const previous = state;
			state = {lit: true, timer: null, expiresAt: 0, animations: new Map()};
			serverLights.set(server, state);

			for(const led of server.querySelectorAll(".network-leds > circle")) {
				// A signal arriving during fade-out resumes from the rendered colour.
				const style = getComputedStyle(led);
				const from = {fill: style.fill, transform: style.transform};
				previous?.animations.get(led)?.cancel();
				const colours = Array.from({length: 5}, () => ({
					fill: ledColours[Math.floor(random(0, ledColours.length))],
					transform: `scale(${random(1.8, 2.3)})`,
				}));
				const entrance = animate(led, [from, colours[0]], {
					duration: 180, delay: random(0, 120), easing: "ease-in-out",
				});
				state.animations.set(led, entrance);
				void entrance.finished.then(() => {
					if(!state.lit || serverLights.get(server) !== state) {
						return;
					}
					const cycle = animate(led, [...colours, colours[0]], {
						duration: random(1000, 1600), iterations: Infinity, easing: "ease-in-out",
					});
					state.animations.set(led, cycle);
				}, () => {});
			}
		}

		// Retriggering changes only the deadline; each colour cycle keeps its phase.
		clearTimeout(state.timer);
		const now = performance.now();
		state.expiresAt = Math.max(state.expiresAt, now + random(1200, 2600));
		state.timer = setTimeout(() => fadeServer(server, state), state.expiresAt - now);
	}

	function fadeServer(server, state) {
		state.lit = false;
		const fades = [];
		for(const [led, animation] of state.animations) {
			const style = getComputedStyle(led);
			const from = {fill: style.fill, transform: style.transform};
			animation.cancel();
			const fade = animate(led, [from, {fill: white, transform: "scale(1)"}], {
				duration: 260, easing: "ease-in-out",
			});
			state.animations.set(led, fade);
			fades.push(fade.finished);
		}
		void Promise.allSettled(fades).then(() => {
			if(serverLights.get(server) === state) {
				serverLights.delete(server);
			}
		});
	}

	async function transmit(route) {
		// Separate animations let several signals share a dot without cancellation.
		const pulses = [...route.dots.children].map((dot, index) => play(dot, [
			{fill: white, transform: "scale(1)"},
			{fill: signal, transform: "scale(3.125)", offset: 0.3},
			{fill: signal, transform: "scale(2.5)", offset: 0.55},
			{fill: white, transform: "scale(1)"},
		], {duration: 240, delay: index * 28, easing: "ease-in-out"}));
		return (await Promise.all(pulses)).every(Boolean);
	}

	async function sendSignal() {
		const laptop = Math.floor(random(0, laptops.length));
		const device = laptops[laptop].querySelector("use");
		const awake = await play(device, [
			{stroke: white, transform: "scale(1) rotate(0deg)"},
			{stroke: red, transform: "scale(1.09) rotate(-5deg)"},
		], {duration: 140, easing: "ease-out"});
		if(!awake || !running) {
			return;
		}

		void play(device, [
			{stroke: red, transform: "scale(1.09) rotate(-5deg)"},
			{stroke: white, transform: "scale(1) rotate(0deg)"},
		], {duration: 320, easing: "cubic-bezier(0.34, 1.8, 0.4, 1)"});

		const incoming = await transmit(laptopRoutes[laptop]);
		if(!incoming || !running) {
			return;
		}

		const server = Math.floor(random(0, servers.length));
		const outgoing = await transmit(serverRoutes[server]);
		if(!outgoing || !running) {
			return;
		}

		lightServer(servers[server]);
	}

	function stop() {
		running = false;
		clearTimeout(timer);
		timer = null;
		for(const state of serverLights.values()) {
			state.lit = false;
			clearTimeout(state.timer);
		}
		serverLights.clear();
		for(const animation of active) {
			animation.cancel();
		}
		active.clear();
	}

	function tick() {
		if(!running) {
			return;
		}

		void sendSignal();
		timer = setTimeout(tick, random(720, 1360));
	}

	function sync() {
		const entranceReady = !root.hasAttribute("data-home-entrance")
			|| root.hasAttribute("data-sections-ready");
		if(!visible || document.hidden || reducedMotion.matches
			|| root.hasAttribute("data-page-exit") || !entranceReady) {
			stop();
		}
		else if(!running) {
			running = true;
			timer = setTimeout(tick, random(400, 900));
		}
	}

	function updateLayout() {
		const nextLayout = getComputedStyle(svg).getPropertyValue("--network-layout").trim();
		if(layout === nextLayout) {
			return;
		}

		stop();
		layout = nextLayout;
		const mobile = layout === "mobile";
		svg.setAttribute("viewBox", mobile ? "270 -30 420 380" : "0 0 960 320");
		for(const device of devices) {
			device.element.style.transition = "none";
			device.element.setAttribute("transform", mobile
				? device.element.dataset.mobileTransform : device.desktop);
			const position = device.element.transform.baseVal.consolidate().matrix;
			const deltaX = 480 - position.e;
			const deltaY = 160 - position.f;
			const distance = Math.hypot(deltaX, deltaY);
			device.element.style.setProperty("--device-from-x", `${deltaX / distance * 20}px`);
			device.element.style.setProperty("--device-from-y", `${deltaY / distance * 20}px`);
			device.element.style.setProperty("--device-order", device.index);
			// Commit the inward offset before the entrance transition starts.
			getComputedStyle(device.element).translate;
			device.element.style.removeProperty("transition");
		}
		for(const route of routes) {
			const geometry = mobile ? route.path.dataset.mobilePath : route.desktop;
			route.path.setAttribute("d", geometry);
			route.reveal.setAttribute("d", geometry);
			const length = route.path.getTotalLength();
			const count = Math.ceil(length / 10);
			const dots = document.createDocumentFragment();
			for(let index = 0; index <= count; index++) {
				const point = route.path.getPointAtLength(index / count * length);
				const dot = document.createElementNS(svg.namespaceURI, "circle");
				dot.classList.add("network-dot");
				dot.setAttribute("cx", point.x);
				dot.setAttribute("cy", point.y);
				dot.setAttribute("r", "1.25");
				dots.append(dot);
			}
			route.dots.replaceChildren(dots);
		}
		svg.setAttribute("data-network-ready", "");
		sync();
	}

	updateLayout();
	new ResizeObserver(updateLayout).observe(svg);
	new IntersectionObserver(entries => {
		visible = entries[0].isIntersecting;
		sync();
	}).observe(svg);
	new MutationObserver(sync).observe(root, {
		attributes: true,
		attributeFilter: ["data-home-entrance", "data-sections-ready", "data-page-exit"],
	});
	reducedMotion.addEventListener("change", sync);
	document.addEventListener("visibilitychange", sync);
	window.addEventListener("pagehide", stop);
	window.addEventListener("pageshow", sync);
}
