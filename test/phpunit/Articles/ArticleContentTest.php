<?php
namespace TendotTest\Articles;

use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;
use Tendot\Articles\ArticleContent;

class ArticleContentTest extends TestCase {
	public function testConstruct_createsDistinctContentsAnchorsAndSafeLinks():void {
		$sut = new ArticleContent("## Getting connected\n\nA [useful link](https://example.com/).\n\n## Getting connected\n\n[Unsafe](javascript:alert(1))");

		self::assertSame([
			"#article-section-getting-connected", "#article-section-getting-connected-2",
		], array_column($sut->contents, "url"));
		self::assertStringContainsString('target="_blank"', $sut->html);
		self::assertStringContainsString('rel="noopener"', $sut->html);
		self::assertStringNotContainsString('href="javascript:', $sut->html);
	}

	#[DataProvider("introductions")]
	public function testConstruct_omitsOnlyADuplicateOpeningParagraph(string $markdown, ?string $introduction, bool $keepsOpening):void {
		$sut = new ArticleContent($markdown, introduction: $introduction);

		self::assertSame($keepsOpening, str_contains($sut->html, "<strong>intro</strong>"));
		self::assertStringContainsString("Remaining body.", $sut->html);
		self::assertSame($markdown, $sut->markdown);
	}

	public static function introductions():array {
		$opening = "An **intro** & a\nuseful explanation.";
		$body = "\n\n## Details\n\nRemaining body.";
		return [
			"matching introduction" => [$opening . $body, "An **intro** & a useful explanation.", false],
			"different introduction" => [$opening . $body, "A separate introduction.", true],
			"no introduction" => [$opening . $body, null, true],
			"opening quotation" => ["> A quotation.\n\n" . $opening . $body, "An **intro** & a useful explanation.", true],
		];
	}
}
