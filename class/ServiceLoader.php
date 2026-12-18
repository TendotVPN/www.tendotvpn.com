<?php
namespace Tendot;

use Tendot\Articles\ArticleRepository;
use Tendot\Articles\GitHubArticles;
use GT\WebEngine\Service\DefaultServiceLoader;

class ServiceLoader extends DefaultServiceLoader {
	public function loadGitHubArticles():GitHubArticles {
		return new GitHubArticles($this->config->getString("github.token") ?? "");
	}

	public function loadArticleRepository():ArticleRepository {
		return new ArticleRepository($this->container->get(GitHubArticles::class));
	}
}
