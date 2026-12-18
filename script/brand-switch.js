const links = document.querySelectorAll("a[data-brand-switch]");
let navigating = false;

async function turnOff(link) {
	if(navigating) {
		return;
	}

	navigating = true;
	link.setAttribute("data-switch-off", "");

	const circle = link.querySelector(".brand-mark > span");
	await new Promise(requestAnimationFrame);
	await Promise.allSettled(circle.getAnimations().map(animation => animation.finished));

	const footer = link.closest("footer");
	if(footer) {
		document.documentElement.setAttribute("data-page-exit", "page");
		await new Promise(requestAnimationFrame);
		await Promise.allSettled(document.body.getAnimations().map(animation => animation.finished));
	}
	else {
		const header = document.querySelector("body > header");
		if(header) {
			const elements = document.querySelectorAll([
				"body > header > a", "body > header > nav",
				"body > main.content-page > *",
				"body > main > hero-area > section > *",
				"body > main > * [data-flux~='flux-first-visible']",
				"body > footer > [data-flux~='flux-first-visible']",
			].join(", "));
			document.documentElement.setAttribute("data-page-exit", "content");
			header.setAttribute("data-switch-off", "");
			await new Promise(requestAnimationFrame);
			const fades = [...elements].flatMap(element => element.getAnimations())
				.filter(animation => animation.transitionProperty === "opacity");
			await Promise.allSettled(fades.map(animation => animation.finished));
		}
	}

	if(footer) {
		window.scrollTo({top: 0, behavior: "instant"});
		try {
			sessionStorage.clear();
			sessionStorage.setItem("tendot-home-entrance", "intro");
		}
		catch {}

		// This explicit reset returns home without an internal referrer.
		const destination = document.createElement("a");
		destination.href = link.href;
		destination.referrerPolicy = "no-referrer";
		destination.click();
		return;
	}

	try {
		sessionStorage.setItem("tendot-home-entrance", "home");
	}
	catch {}

	window.location.assign(link.href);
}

for(const link of links) {
	const mark = link.querySelector(".brand-mark");
	const circle = mark.querySelector(":scope > span");
	let drag = null;
	let suppressClick = false;

	function resetDrag() {
		const pointerId = drag.pointerId;
		drag = null;
		link.removeAttribute("data-switch-dragging");
		link.style.removeProperty("--brand-switch-offset");

		if(mark.hasPointerCapture(pointerId)) {
			mark.releasePointerCapture(pointerId);
		}
	}

	mark.addEventListener("pointerdown", event => {
		if(navigating || !event.isPrimary || event.button !== 0
			|| event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) {
			return;
		}

		suppressClick = false;
		drag = {
			pointerId: event.pointerId,
			startX: event.clientX,
			startY: event.clientY,
			travel: mark.clientWidth - circle.offsetWidth,
			moved: false,
		};
		mark.setPointerCapture(event.pointerId);
		link.setAttribute("data-switch-dragging", "");
		link.style.setProperty("--brand-switch-offset", "0px");
	});

	mark.addEventListener("pointermove", event => {
		if(!drag || event.pointerId !== drag.pointerId) {
			return;
		}

		const distanceX = event.clientX - drag.startX;
		const distanceY = event.clientY - drag.startY;
		drag.moved ||= Math.hypot(distanceX, distanceY) > 4;
		const offset = Math.max(-drag.travel, Math.min(0, distanceX));
		link.style.setProperty("--brand-switch-offset", `${offset}px`);
	});

	mark.addEventListener("pointerup", event => {
		if(!drag || event.pointerId !== drag.pointerId) {
			return;
		}

		const distanceX = event.clientX - drag.startX;
		const distanceY = event.clientY - drag.startY;
		suppressClick = drag.moved || Math.hypot(distanceX, distanceY) > 4;
		const switchedOff = suppressClick && distanceX <= -drag.travel / 2;
		resetDrag();

		if(switchedOff) {
			link.focus({preventScroll: true});
			void turnOff(link);
		}
	});

	for(const eventName of ["pointercancel", "lostpointercapture"]) {
		mark.addEventListener(eventName, event => {
			if(drag && event.pointerId === drag.pointerId) {
				suppressClick = true;
				resetDrag();
			}
		});
	}

	// Prevent the browser dragging the link URL instead of the switch.
	link.addEventListener("dragstart", event => event.preventDefault());

	link.addEventListener("click", event => {
		if(event.defaultPrevented || event.button !== 0
			|| event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) {
			return;
		}

		event.preventDefault();

		if(suppressClick && event.detail !== 0) {
			suppressClick = false;
			return;
		}

		void turnOff(link);
	});
}

// A page restored from the back/forward cache must have working switches again.
window.addEventListener("pageshow", () => {
	navigating = false;
	document.documentElement.removeAttribute("data-page-exit");
	for(const link of links) {
		link.removeAttribute("data-switch-off");
		link.closest("header")?.removeAttribute("data-switch-off");
	}
});
