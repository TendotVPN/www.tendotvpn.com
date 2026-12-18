import {createRollingNumber} from "./rolling-number.es6";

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

	function updatePrice() {
		const people = slider.valueAsNumber;
		const monthlyPrice = `£${people * pricePerPerson}`;
		const noun = people === 1 ? "person" : "people";
		updateCount(people);
		unit.textContent = people === 1 ? "Person" : "People";
		updateTotal(people * pricePerPerson);
		slider.setAttribute("aria-valuetext", `${people} ${noun}, ${monthlyPrice} per month`);
		ruler.style.setProperty("--price-progress", (people - slider.min) / (slider.max - slider.min));

		while(crowd.childElementCount > people) {
			crowd.lastElementChild.remove();
		}

		const additions = document.createDocumentFragment();
		for(let index = crowd.childElementCount; index < people; index++) {
			const pose = index + 1 === wheelchairPosition ? wheelchair : poses[index % poses.length];
			additions.append(pose.cloneNode(true));
		}
		crowd.append(additions);
	}

	slider.addEventListener("input", updatePrice);
	window.addEventListener("pageshow", updatePrice);
	updatePrice();
	ruler.hidden = false;
	crowd.hidden = false;
}
