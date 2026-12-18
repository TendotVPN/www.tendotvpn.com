<?php
namespace TendotTest\Articles;

use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;
use RuntimeException;
use Tendot\Articles\GitHubArticles;

class GitHubArticlesTest extends TestCase {
	private string $directory;

	protected function setUp():void {
		$this->directory = sys_get_temp_dir() . "/tendot-news-" . bin2hex(random_bytes(6));
	}

	protected function tearDown():void {
		if(!is_dir($this->directory)) {
			return;
		}

		$files = new \RecursiveIteratorIterator(
			new \RecursiveDirectoryIterator($this->directory, \FilesystemIterator::SKIP_DOTS),
			\RecursiveIteratorIterator::CHILD_FIRST,
		);
		foreach($files as $file) {
			if($file->isDir()) {
				rmdir($file->getPathname());
			}
			else {
				unlink($file->getPathname());
			}
		}

		rmdir($this->directory);
	}

	public function testAll_paginatesAnnouncementsAndCachesMarkdown():void {
		$calls = 0;
		$request = function(string $query, array $variables) use (&$calls):array {
			$calls++;
			self::assertStringContainsString('repository(owner: "TendotVPN", name: "tendotvpn-admin")', $query);
			self::assertStringContainsString('categoryId: "DIC_kwDOWY8VQc4DNz3F"', $query);
			if($variables["cursor"] === null) {
				return $this->response([$this->discussion("First post: a subtitle")], true, "next-page");
			}

			self::assertSame("next-page", $variables["cursor"]);
			return $this->response([$this->discussion("Another post", ["www:guide"])]);
		};
		$sut = new GitHubArticles("test-token", $this->directory, $request);
		$documents = $sut->all();

		self::assertCount(2, $documents);
		self::assertStringContainsString("category: product", $documents["2026-12-18-first-post.md"]);
		self::assertStringContainsString("category: guides", $documents["2026-12-18-another-post.md"]);
		self::assertStringContainsString("cover: tendot.svg", $documents["2026-12-18-first-post.md"]);
		self::assertSame($documents, $sut->all());
		self::assertSame(2, $calls);
		self::assertCount(2, glob("$this->directory/*.md"));
	}

	public function testAll_keepsLastSuccessfulSnapshotOnFailure():void {
		$fail = false;
		$request = function() use (&$fail):array {
			if($fail) {
				throw new RuntimeException("GitHub is unavailable.");
			}

			return $this->response([$this->discussion("Published post")]);
		};
		$sut = new GitHubArticles("test-token", $this->directory, $request, -1);
		$documents = $sut->all();
		$fail = true;

		self::assertSame($documents, $sut->all());
	}

	public function testAll_updatesEditedAndRemovedDiscussions():void {
		$nodes = [$this->discussion("First post"), $this->discussion("Removed post")];
		$request = function() use (&$nodes):array {
			return $this->response($nodes);
		};
		$sut = new GitHubArticles("test-token", $this->directory, $request, -1);
		self::assertCount(2, $sut->all());
		$nodes = [$this->discussion("First post", ["www:engineering"])];
		$nodes[0]["body"] = "An edited introduction.\n\n## Changes\n\nNew content.";
		$documents = $sut->all();

		self::assertCount(1, $documents);
		self::assertStringContainsString("An edited introduction.", reset($documents));
		self::assertStringContainsString("category: engineering", reset($documents));
	}

	#[DataProvider("invalidResponses")]
	public function testAll_rejectsInvalidResponses(array $response):void {
		$sut = new GitHubArticles("test-token", $this->directory, fn() => $response);

		$this->expectException(RuntimeException::class);
		$sut->all();
	}

	public static function invalidResponses():array {
		return [
			"API error" => [["errors" => [["message" => "Rate limited"]]]],
			"missing connection" => [["data" => ["repository" => null]]],
			"missing cursor" => [["data" => ["repository" => ["discussions" => [
				"nodes" => [], "pageInfo" => ["hasNextPage" => true],
			]]]]],
		];
	}

	public function testAll_returnsAnEmptyCatalogueForAnEmptyCategory():void {
		$sut = new GitHubArticles("test-token", $this->directory, fn() => $this->response([]));

		self::assertSame([], $sut->all());
	}

	private function response(array $nodes, bool $next = false, ?string $cursor = null):array {
		return ["data" => ["repository" => ["discussions" => [
			"nodes" => $nodes,
			"pageInfo" => ["hasNextPage" => $next, "endCursor" => $cursor],
		]]]];
	}

	private function discussion(string $title, array $labels = []):array {
		return [
			"title" => $title,
			"body" => "A short introduction.\r\n\r\n## Details\r\n\r\nThe full post.",
			"createdAt" => "2026-12-18T12:00:00Z",
			"labels" => ["nodes" => array_map(fn($name) => ["name" => $name], $labels)],
		];
	}
}
