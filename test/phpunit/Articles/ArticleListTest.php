<?php
namespace TendotTest\Articles;

use DateTimeImmutable;
use PHPUnit\Framework\TestCase;
use Tendot\Articles\Article;
use Tendot\Articles\ArticleCategory;
use Tendot\Articles\ArticleContent;
use Tendot\Articles\ArticleList;

class ArticleListTest extends TestCase {
	public function testPaginate_preservesCategoryAndClampsPage():void {
		$articles = [];
		for($index = 0; $index < 24; $index++) {
			$articles[] = new Article(
				"post-$index", "Post $index", "A brief summary.",
				$index % 2 ? ArticleCategory::Guides : ArticleCategory::Product,
				new DateTimeImmutable("2026-12-18"), "/asset/illustration/articles/tendot.svg",
				new ArticleContent("A post."),
			);
		}
		$sut = new ArticleList($articles);
		$listing = $sut->filter(ArticleCategory::Guides)->paginate(1000);

		self::assertSame(12, $listing->total);
		self::assertSame(2, $listing->page);
		self::assertCount(3, $listing);
		self::assertSame("/news/?category=guides&page=2#articles-results", $listing->url(2));
		self::assertSame("/news/#articles-results", $listing->filters()[0]->url);
		self::assertSame(["false", "page"], array_column($listing->pages(), "current"));
		self::assertSame(24, $sut->total);
	}
}
