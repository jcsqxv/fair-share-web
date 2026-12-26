## Conventional Commits

Format: `<type>(<scope>): <subject>`

- **Types:** `feat`, `fix`, `refactor`, `perf`, `docs`, `test`, `build`, `ci`, `chore`, `style`, `revert`
- **Scope:** Optional for global changes, mandatory for domain changes. Must be lowercase.
  - Allowed: `app`, `auth`, `api`, `ui`, `account`, `groups`, `invites`, `expenses`, `recurring`, `balances`, `settlements`, `notifications`, `audit`, `config`, `ci`.
- **Header line:** The entire first line must be <= 72 characters.
- **Subject:** Imperative tone ("add", not "adds" or "added"), lowercase start, no trailing period.
- **Restrictions:** No emojis, no "wip", no vague descriptions. No ticket IDs in the subject line (place them in the footer if necessary).
- **Attribution:** No AI attribution. No `Co-Authored-By` trailers for AI tools, and no "Generated with" footers in pull requests.
- **Body:** Only when the change is non-obvious. Wrap at 72 characters. Prefer bullet points for multiple items.
- **Breaking changes:** Add `!` before the colon and a `BREAKING CHANGE: <explanation>` footer.
