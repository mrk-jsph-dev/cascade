# Security policy

Please report vulnerabilities privately through GitHub's
**Security → Report a vulnerability** on this repository. Do not open a public issue.

You can expect an acknowledgement within a few days. Please give reasonable time
for a fix before any disclosure.

## How this repo is protected

- No secrets in the repository. Cascade is a static site with no backend; the only
  credential is the Azure Static Web Apps deployment token, stored as a secret of the
  `production` environment.
- Deployments run only from `main`, only in the `production` environment, and only
  after the owner approves. Pull requests, including from forks, never get deployment access.
- The deployed site is the exact build that passed CI, served with a strict Content Security
  Policy (no third-party origins, no inline scripts beyond per-build hashes).
- `main` accepts changes only through pull requests with passing required checks; force
  pushes and branch deletion are blocked.
- Actions are pinned to full commit SHAs, restricted to an allow-list, and run with
  read-only tokens by default.
- Secret scanning with push protection, Dependabot and CodeQL are enabled.
