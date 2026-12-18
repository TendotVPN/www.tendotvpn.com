Feature: Read Tendot announcements on the news page
  Scenario: Browse announcements and read the full article
    Given I visit "/news/"
    Then the page heading is "Guides, ideas and updates"
    And the page contains a published news article
    When I open the first news article
    Then I can read its full content and section links

  Scenario: Filter the news by category
    Given I visit "/news/"
    When I choose the "Updates" category
    Then only "product" articles are displayed
    And the selected category is "Updates"

  Scenario: Unknown articles have no fallback content
    Given I visit "/news/this-article-does-not-exist/"
    Then the response status is 404

  Scenario: The announcement's mailing-list link reaches the sign-up form
    Given I visit "/mailing-list/"
    Then the response status is 302
    And the redirect goes to "/get-started/"
