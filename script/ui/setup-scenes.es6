const area = document.querySelector("introduction-area");

if(area) {
	initialiseScenes(area);
}

function initialiseScenes(area) {
	const root = document.documentElement;
	const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
	const desktopPointer = matchMedia("(hover: hover) and (pointer: fine)");
	const terminal = area.querySelector(".terminal-window");
	const command = terminal.querySelector(".terminal-command-text");
	const fullCommand = command.textContent;
	const log = terminal.querySelector(".terminal-log");
	const checks = [...terminal.querySelectorAll(".terminal-checks > p")];
	const extension = area.querySelector(".extension-window");
	const connectionLabel = extension.querySelector(".connection-label");
	const scenes = [...area.querySelectorAll(".setup-scene")].map(element => ({
		element, inView: false, entered: false,
	}));
	const terminalScene = scenes.find(scene => scene.element.contains(terminal));
	const extensionScene = scenes.find(scene => scene.element.contains(extension));
	const waiters = new Set();
	let controller = null;
	let terminalFinished = false;
	let terminalFullyVisible = false;
	let extensionController = null;
	let extensionFinished = false;

	function usePointer(enabled) {
		if(area.hasAttribute("data-setup-pointer") !== enabled) {
			area.toggleAttribute("data-setup-pointer", enabled);
		}
	}

	// Follow the current input on hybrid devices, including a mouse used after touch.
	usePointer(desktopPointer.matches);
	desktopPointer.addEventListener("change", () => usePointer(desktopPointer.matches));
	window.addEventListener("pointermove", event => {
		if(event.pointerType === "mouse") {
			usePointer(true);
		}
	}, {passive: true});
	window.addEventListener("pointerdown", event => usePointer(event.pointerType === "mouse"), {passive: true});

	function showCompletedTerminal() {
		controller?.abort();
		terminalFinished = true;
		command.textContent = fullCommand;
		log.hidden = true;
		log.replaceChildren();
		terminal.removeAttribute("data-terminal-state");
		for(const check of checks) {
			check.removeAttribute("data-terminal-shown");
		}
	}

	function showCompletedExtension() {
		extensionController?.abort();
		extensionFinished = true;
		connectionLabel.textContent = "Connected";
		extension.removeAttribute("data-connection-state");
	}

	function sync() {
		for(const wake of waiters) {
			wake();
		}

		if(reducedMotion.matches) {
			for(const scene of scenes) {
				scene.element.removeAttribute("data-setup-motion");
			}
			showCompletedTerminal();
			showCompletedExtension();
			return;
		}

		const ready = area.hasAttribute("data-intro-wipe")
			? area.dataset.introWipe !== "pending"
			: !root.hasAttribute("data-section-entrance") || root.hasAttribute("data-sections-ready");
		for(const scene of scenes) {
			scene.element.setAttribute("data-setup-motion", "");
			if(!scene.inView || scene.entered || !ready || document.hidden) {
				continue;
			}

			scene.entered = true;
			scene.element.setAttribute("data-setup-visible", "");
			if(scene === terminalScene && !terminalFinished && !controller) {
				controller = new AbortController();
				void playTerminal(controller.signal).catch(error => {
					if(error.name !== "AbortError") {
						showCompletedTerminal();
						console.error("Tendot terminal illustration:", error);
					}
				});
			}
			if(scene === extensionScene && !extensionFinished && !extensionController) {
				extensionController = new AbortController();
				void playConnection(extensionController.signal).catch(error => {
					if(error.name !== "AbortError") {
						showCompletedExtension();
						console.error("Tendot connection illustration:", error);
					}
				});
			}
		}
	}

	function whenActive(signal, scene) {
		return new Promise((resolve, reject) => {
			const wake = () => {
				if(!signal.aborted && (!scene.inView || document.hidden)) {
					return;
				}
				waiters.delete(wake);
				signal.removeEventListener("abort", wake);
				if(signal.aborted) {
					reject(signal.reason);
				}
				else {
					resolve();
				}
			};
			waiters.add(wake);
			signal.addEventListener("abort", wake, {once: true});
			wake();
		});
	}

	async function wait(milliseconds, signal, scene = terminalScene) {
		await whenActive(signal, scene);
		await new Promise((resolve, reject) => {
			const abort = () => {
				clearTimeout(timer);
				reject(signal.reason);
			};
			const timer = setTimeout(() => {
				signal.removeEventListener("abort", abort);
				resolve();
			}, milliseconds);
			signal.addEventListener("abort", abort, {once: true});
			if(signal.aborted) {
				abort();
			}
		});
		await whenActive(signal, scene);
	}

	async function playConnection(signal) {
		await wait(950, signal, extensionScene);
		connectionLabel.textContent = "Connecting…";
		extension.dataset.connectionState = "connecting";
		await wait(2000, signal, extensionScene);
		connectionLabel.textContent = "Connected";
		extension.dataset.connectionState = "connected";
		extensionFinished = true;
	}

	async function playTerminal(signal) {
		await wait(650, signal);
		terminal.dataset.terminalState = "typing";
		for(let index = 1; index <= fullCommand.length; index++) {
			await wait(42 + (index % 4) * 9, signal);
			command.textContent = fullCommand.slice(0, index);
		}

		await wait(200, signal);
		terminal.dataset.terminalState = "connecting";
		log.hidden = false;
		await wait(250, signal);

		// A fictional OpenVPN transcript; no connection or command is executed.
		const transcript = [
			"TendotVPN 2.6.12 x86_64-pc-linux-gnu",
			"library versions: OpenSSL 3.0.15",
			"UDPv4 link local: (not bound)",
			"UDPv4 link remote: 105.0.210.10:1105",
			"TLS: Initial packet from remote peer",
			"Intro sequence: Fake terminal scene",
			"Developed by: Greg Bowler",
			"VERIFY OK: depth=1, CN=Tendot CA",
			"VERIFY OK: depth=0, CN=Workshop",
			"[Workshop] Peer Connection Initiated",
			"SENT CONTROL [Workshop]: PUSH_REQUEST",
			"PUSH: Received control: PUSH_REPLY",
			"TUN/TAP device tun0 opened",
			"net_iface_mtu_set: mtu 1500 for tun0",
			"net_iface_up: set tun0 up",
			"net_addr_v4_add: 10.10.20.1/24",
			"Reticulating splines...",
			"Initialization Sequence Completed",
		];
		async function playTranscript() {
			for(const line of transcript) {
				const row = document.createElement("p");
				row.textContent = line;
				if(log.children.length === 6) {
					log.firstElementChild.remove();
				}
				log.append(row);
				await wait(120, signal);
			}
		}

		while(!terminalFullyVisible) {
			await playTranscript();
		}
		// Finish the current pass, then show a full final pass after viewport entry.
		await playTranscript();

		await wait(300, signal);
		log.hidden = true;
		terminal.dataset.terminalState = "checks";
		for(const check of checks) {
			check.setAttribute("data-terminal-shown", "");
			await wait(350, signal);
		}
		await wait(150, signal);
		terminal.dataset.terminalState = "complete";
		terminalFinished = true;
	}

	if(!reducedMotion.matches) {
		terminal.dataset.terminalState = "idle";
		command.textContent = "";
		extension.dataset.connectionState = "disconnected";
		connectionLabel.textContent = "Disconnected";
	}

	const observer = new IntersectionObserver(entries => {
		for(const entry of entries) {
			const scene = scenes.find(scene => scene.element === entry.target);
			scene.inView = entry.isIntersecting && entry.intersectionRatio >= 0.15;
		}
		sync();
	}, {threshold: [0, 0.15]});
	for(const scene of scenes) {
		observer.observe(scene.element);
	}

	const terminalVisibility = new IntersectionObserver(entries => {
		if(entries.some(entry => entry.isIntersecting && entry.intersectionRatio === 1)) {
			terminalFullyVisible = true;
			terminalVisibility.disconnect();
		}
	}, {threshold: 1});
	terminalVisibility.observe(terminal);

	const readiness = new MutationObserver(sync);
	readiness.observe(root, {attributes: true, attributeFilter: ["data-section-entrance", "data-sections-ready"]});
	readiness.observe(area, {attributes: true, attributeFilter: ["data-intro-wipe"]});
	reducedMotion.addEventListener("change", sync);
	document.addEventListener("visibilitychange", sync);
	window.addEventListener("pagehide", () => {
		showCompletedTerminal();
		showCompletedExtension();
	});
	sync();
}
