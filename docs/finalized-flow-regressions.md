# Finalized flow regression checks

The Finalized flow regressions workflow runs on pull requests and pushes to main.

It exercises cab route ordering and fare calculation using the functions in the current home page source. It also runs marketplace recovery, catalogue image and API function budget checks.

When an approved behavior changes, update the corresponding test and explain the change in the pull request. Keep existing working cases covered.

These checks do not replace browser, Android, authenticated partner, payment or database integration testing. Before releasing changes to those flows, test them in a preview with isolated test accounts and verify the previous production deployment is available for rollback.

Configure the regression job as a required status check on the main branch to prevent merging failing changes. Direct pushes also need branch protection or a ruleset that restricts them.
