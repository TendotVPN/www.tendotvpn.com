<?php

use Behat\Behat\Context\Context;
use Behat\Step\Given;
use Behat\Step\Then;
use Behat\Step\When;
use GT\Dom\HTMLDocument;

class FeatureContext implements Context {
	private HTMLDocument $document;
	private int $status;
	private ?string $location;
	private string $articleTitle;

	#[Given("I visit :path")]
	public function visit(string $path):void {
		$context = stream_context_create(["http" => ["ignore_errors" => true, "follow_location" => 0]]);
		$html = file_get_contents("http://127.0.0.1:8080$path", context: $context);
		if($html === false) {
			throw new RuntimeException("Unable to load the local news page.");
		}

		preg_match('/HTTP\/\S+ (\d+)/', http_get_last_response_headers()[0], $matches);
		$this->status = (int)$matches[1];
		$this->location = null;
		foreach(http_get_last_response_headers() as $header) {
			if(str_starts_with(strtolower($header), "location:")) {
				$this->location = trim(substr($header, strlen("location:")));
			}
		}
		$this->document = new HTMLDocument($html);
	}

	#[Then("the page heading is :heading")]
	public function heading(string $heading):void {
		$this->assert($this->document->querySelector("main h1")?->textContent === $heading, "Unexpected page heading.");
	}

	#[Then("the page contains a published news article")]
	public function publishedArticle():void {
		$this->assert($this->status === 200, "The news page did not load successfully.");
		$card = $this->document->querySelector(".articles-card");
		$this->assert($card !== null, "The announcements have not loaded.");
		$this->assert(trim($card->querySelector(".article-title")->textContent) !== "", "The article needs its published title.");
		$this->assert($card->querySelector("time")->hasAttribute("datetime"), "The article needs its publication date.");
		$this->assert($this->document->querySelector(".articles-unavailable")->hasAttribute("hidden"), "The source is unavailable.");
	}

	#[When("I open the first news article")]
	public function openArticle():void {
		$card = $this->document->querySelector(".articles-card");
		$this->articleTitle = $card->querySelector(".article-title")->textContent;
		$this->visit($card->querySelector("a")->getAttribute("href"));
	}

	#[Then("I can read its full content and section links")]
	public function readArticle():void {
		$this->assert($this->status === 200, "The article page did not load successfully.");
		$this->assert($this->document->querySelector("#article-title")?->textContent === $this->articleTitle, "The article title changed between the card and full page.");
		$this->assert(strlen(trim($this->document->querySelector(".article-prose")->textContent)) > 100, "The full article content is missing.");
		$this->assert($this->document->querySelector(".article-breadcrumbs a")?->textContent === "News", "The breadcrumb should start with News.");
		$this->assert($this->document->querySelector('.article-breadcrumbs [aria-current="page"]')?->textContent === $this->articleTitle, "The breadcrumb needs the article title.");
		$introduction = trim(preg_replace('/\s+/u', " ", $this->document->querySelector(".article-lead")->textContent));
		$opening = trim(preg_replace('/\s+/u', " ", $this->document->querySelector(".article-prose > p")->textContent));
		$this->assert($introduction !== $opening, "The article repeats its introduction.");
		foreach($this->document->querySelectorAll(".article-contents a") as $link) {
			$id = rawurldecode(substr($link->getAttribute("href"), 1));
			$this->assert($this->document->getElementById($id) !== null, "A contents link has no matching heading.");
		}
	}

	#[When("I choose the :label category")]
	public function chooseCategory(string $label):void {
		foreach($this->document->querySelectorAll(".articles-filters a") as $link) {
			if($link->textContent === $label) {
				$this->visit($link->getAttribute("href"));
				return;
			}
		}

		throw new RuntimeException("The requested category is missing.");
	}

	#[Then("only :category articles are displayed")]
	public function filteredArticles(string $category):void {
		foreach($this->document->querySelectorAll(".articles-card") as $card) {
			$this->assert($card->getAttribute("data-category") === $category, "An article belongs to another category.");
		}
	}

	#[Then("the selected category is :label")]
	public function selectedCategory(string $label):void {
		$this->assert($this->document->querySelector('.articles-filters [data-selected="true"]')?->textContent === $label, "The selected category is not marked.");
	}

	#[Then("the response status is :status")]
	public function status(int $status):void {
		$this->assert($this->status === $status, "Unexpected HTTP response status.");
	}

	#[Then("the redirect goes to :location")]
	public function redirect(string $location):void {
		$this->assert($this->location === $location, "Unexpected redirect destination.");
	}

	private function assert(bool $condition, string $message):void {
		if(!$condition) {
			throw new RuntimeException($message);
		}
	}
}
