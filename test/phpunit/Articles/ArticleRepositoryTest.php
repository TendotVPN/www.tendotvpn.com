<?php
namespace TendotTest\Articles;

use PHPUnit\Framework\TestCase;
use RuntimeException;
use Tendot\Articles\ArticleRepository;
use Tendot\Articles\GitHubArticles;

class ArticleRepositoryTest extends TestCase {
	public function testAll_sortsPostsAndRendersTheirMarkdown():void {
		$source = $this->createStub(GitHubArticles::class);
		$source->method("all")->willReturn([
			"2026-12-17-older.md" => $this->document("Older post", "Older content."),
			"2026-12-18-newer.md" => $this->document("Newer post", "## A heading\n\nSome **useful** content."),
		]);
		$sut = new ArticleRepository($source);
		$articles = iterator_to_array($sut->all());

		self::assertSame(["newer", "older"], array_column($articles, "slug"));
		self::assertSame("/news/newer/", $articles[0]->url);
		self::assertSame("Updates", $articles[0]->categoryLabel);
		self::assertStringContainsString("<strong>useful</strong>", $articles[0]->content->html);
		self::assertSame($articles[0], $sut->find("newer"));
		self::assertNull($sut->find("../../config"));
	}

	public function testAll_rejectsUnsafeCoverPaths():void {
		$source = $this->createStub(GitHubArticles::class);
		$source->method("all")->willReturn([
			"2026-12-18-unsafe.md" => str_replace("category: product", "category: product\ncover: ../../config.svg", $this->document("Unsafe cover", "Content.")),
		]);
		$sut = new ArticleRepository($source);

		$this->expectException(RuntimeException::class);
		$sut->all();
	}

	private function document(string $title, string $body):string {
		return "---\ntitle: $title\ncategory: product\nsummary: A brief summary.\n---\n\n$body\n";
	}
}
