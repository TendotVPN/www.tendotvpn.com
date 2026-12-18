import {createRollingNumber} from "./rolling-number.es6";
import {addSliderMotion} from "./slider-motion.es6";

const pricing = document.querySelector("pricing-area");

if(pricing) {
	const slider = pricing.querySelector("input[type='range']");
	const ruler = pricing.querySelector(".price-ruler");
	const count = pricing.querySelector(".price-count");
	const unit = pricing.querySelector(".price-people");
	const total = pricing.querySelector(".price-total");
	const pricePerPerson = Number(pricing.querySelector(".price-unit").value);
	const crowd = pricing.querySelector(".price-crowd");
	const poses = [...pricing.querySelector(".price-poses").content.children];
	const wheelchair = pricing.querySelector(".price-wheelchair").content.firstElementChild;
	const wheelchairPosition = 35;
	const updateCount = createRollingNumber(count);
	const updateTotal = createRollingNumber(total, "£");
	addSliderMotion(slider, pricing.querySelector(".price-knob"));
	const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
	let crowdResize = null;

	function updatePrice(animate = true) {
		const previousHeight = animate ? crowd.getBoundingClientRect().height : 0;
		crowdResize?.cancel();
		if(!animate) {
			for(const person of crowd.children) {
				person.removeAttribute("data-person-arrival");
			}
		}

		const people = slider.valueAsNumber;
		const monthlyPrice = `£${people * pricePerPerson}`;
		const noun = people === 1 ? "person" : "people";
		updateCount(people, animate);
		unit.textContent = people === 1 ? "Person" : "People";
		updateTotal(people * pricePerPerson, animate);
		slider.setAttribute("aria-valuetext", `${people} ${noun}, ${monthlyPrice} per month`);
		ruler.style.setProperty("--price-progress", (people - slider.min) / (slider.max - slider.min));

		while(crowd.childElementCount > people) {
			crowd.lastElementChild.remove();
		}

		const additions = document.createDocumentFragment();
		for(let index = crowd.childElementCount; index < people; index++) {
			const pose = index + 1 === wheelchairPosition ? wheelchair : poses[index % poses.length];
			const person = pose.cloneNode(true);
			if(animate) {
				person.setAttribute("data-person-arrival", "");
			}
			additions.append(person);
		}
		crowd.append(additions);

		// Content changes keep an auto height; give the animation a numeric start.
		const nextHeight = crowd.getBoundingClientRect().height;
		if(previousHeight > 0 && !reducedMotion.matches
			&& Math.abs(nextHeight - previousHeight) > 0.5) {
			crowdResize = crowd.animate([
				{blockSize: `${previousHeight}px`},
				{blockSize: CSS.supports("interpolate-size", "allow-keywords") ? "auto" : `${nextHeight}px`},
			], {
				duration: 350,
				easing: "cubic-bezier(0.22, 1, 0.36, 1)",
			});
		}
	}

	reducedMotion.addEventListener("change", () => {
		if(reducedMotion.matches) {
			crowdResize?.cancel();
		}
	});

	slider.addEventListener("input", () => updatePrice());
	window.addEventListener("pageshow", () => updatePrice(false));
	updatePrice(false);
	ruler.hidden = false;
	crowd.hidden = false;
}
