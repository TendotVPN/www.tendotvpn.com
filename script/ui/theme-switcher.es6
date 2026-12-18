const storageKey = "tendot-color-scheme";
const modes = ["light", "dark", "system"];
const root = document.documentElement;
const group = document.querySelector("theme-switcher > [role='group']");
const buttons = group?.querySelectorAll("button[name='theme']") ?? [];

function readPreference() {
	try {
		const saved = localStorage.getItem(storageKey);
		return modes.includes(saved) ? saved : "system";
	}
	catch {
		return "system";
	}
}

function applyPreference(mode) {
	if(mode === "system") {
		delete root.dataset.colorScheme;
	}
	else {
		root.dataset.colorScheme = mode;
	}

	for(const button of buttons) {
		button.setAttribute("aria-pressed", String(button.value === mode));
	}

	if(group) {
		group.hidden = false;
	}
}

applyPreference(readPreference());

for(const button of buttons) {
	button.addEventListener("click", () => {
		const mode = button.value;
		try {
			if(mode === "system") {
				localStorage.removeItem(storageKey);
			}
			else {
				localStorage.setItem(storageKey, mode);
			}
		}
		catch {
			// The choice still applies to this page when storage is unavailable.
		}

		applyPreference(mode);
	});
}

window.addEventListener("storage", event => {
	if(event.key === storageKey || event.key === null) {
		applyPreference(readPreference());
	}
});

window.addEventListener("pageshow", () => {
	applyPreference(readPreference());
});
