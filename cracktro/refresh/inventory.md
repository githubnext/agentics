---
name: cracktro-refresh-inventory
description: Recount catalog files, repository workflows and their enabled states.
---

## Workflows mined

| Workflow file | Repo | Role in the slide's flow | Signal mined |
| --- | --- | --- | --- |
| `import-workflow.lock.yml` | `$REPO` | Import a sample | State |
| `link-checker.lock.yml` | `$REPO` | Check documentation links | State |
| `daily-repo-goals.lock.yml` | `$REPO` | Work toward repository goals | State |
| `daily-workflow-sync.lock.yml` | `$REPO` | Sync upstream samples | State |
| `maintainer.lock.yml` | `$REPO` | Maintain workflows | State |

## 1. Slide

`inventory` compares two different directories, then inspects the enabled
state of the repository's own workflows. These are counts, not run totals.

## 2. Window & snapshot

Point-in-time snapshot on 2026-12-21, not a time series. Bundle the results
so the deck works offline. For a refresh, use the new default branch SHA
and query Actions on the same day. The API returns current states only.

## 3. Sources

Git trees at `139fa09ef17cde4135e696ff8e7af09bc5ddfa6e` and the public
GitHub Actions workflows endpoint. The catalog includes daily variants;
exclude shared fragments, generated files and external recommendations.

## 4. Queries

```sh
. .agents/skills/cracktro/refresh/repo.sh
rev=139fa09ef17cde4135e696ff8e7af09bc5ddfa6e
git ls-tree --name-only "$rev:workflows" | grep -c '\.md$'
git ls-tree --name-only "$rev:.github/workflows" | grep -c '\.lock\.yml$'
gh api --paginate "repos/$REPO/actions/workflows?per_page=100" \
  --jq '.workflows[] | select(.path | endswith(".lock.yml")) | [.path, .state] | @tsv'
```

Baseline: 61 catalog files, 5 repository lock files. Import Workflow and
Link Checker were `active`; the other three were `disabled_manually`.

## 5. Update steps

Match paths in the API response to the tracked locks. Update the counts,
names, states, date and notes together, then regenerate captions.

## 6. Validation

Repeat the queries. Check `node --check cracktro/deck/inventory.js` and
preview every step, including the distinction between available and enabled.

## 7. Pitfalls

Do not count all Actions YAML files or present enabled workflows as successful
runs. The catalog and the repository's own workflows are not nested sets.
