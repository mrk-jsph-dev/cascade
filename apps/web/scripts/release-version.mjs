// Decides the GitHub release for a deploy from the version in apps/web/package.json, the one the
// app shows and records in saved documents. Releases follow semantic versioning: the tag is
// v<MAJOR>.<MINOR>.<PATCH>, and the version must be plain MAJOR.MINOR.PATCH.
//
//   new version, higher than every release tag   → create  (tag and release after the deploy)
//   tag already exists on the commit being deployed → skip  (a redeploy of the same release)
//   tag exists on another commit, or the version is
//   not higher than the latest release            → error  (bump the version before deploying)
//
// Usage: node scripts/release-version.mjs   (run from a checkout with full history and tags)
// Prints the decision, and writes version, tag and action to $GITHUB_OUTPUT when it is set.
// Exit code 0 for create or skip, 1 for error.
import { execFileSync } from 'node:child_process'
import { appendFileSync, readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const SEMVER = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/

/** The [major, minor, patch] of a plain MAJOR.MINOR.PATCH version, or null when it is not one. */
export function parseVersion(version) {
  const match = SEMVER.exec(version)
  return match ? match.slice(1).map(Number) : null
}

/** Negative, zero or positive as version `a` is lower than, equal to or higher than `b`. */
export function compareVersions(a, b) {
  const [x, y] = [parseVersion(a), parseVersion(b)]
  if (!x || !y) throw new Error(`Not a MAJOR.MINOR.PATCH version: ${x ? b : a}`)
  return x[0] - y[0] || x[1] - y[1] || x[2] - y[2]
}

/**
 * The release decision. `tags` are the repository's tag names; `tagCommit` is the commit the
 * version's tag points at, or null when there is no such tag; `head` is the commit being deployed.
 */
export function decideRelease({ version, tags, tagCommit, head }) {
  const tag = `v${version}`
  if (!parseVersion(version)) {
    return { action: 'error', version, tag, reason: `apps/web/package.json version "${version}" is not MAJOR.MINOR.PATCH.` }
  }
  if (tagCommit !== null) {
    return tagCommit === head
      ? { action: 'skip', version, tag, reason: `${tag} is already released from this commit; redeploying without a new release.` }
      : { action: 'error', version, tag, reason: `${tag} is already released from another commit. Bump the version in apps/web/package.json.` }
  }
  const released = tags.filter(name => name.startsWith('v') && parseVersion(name.slice(1))).map(name => name.slice(1))
  const latest = released.sort(compareVersions).at(-1)
  if (latest && compareVersions(version, latest) <= 0) {
    return { action: 'error', version, tag, reason: `${tag} is not higher than the latest release v${latest}. Bump the version in apps/web/package.json.` }
  }
  return { action: 'create', version, tag, reason: `${tag} will be tagged and released after the deploy${latest ? ` (previous release v${latest})` : ' (first release)'}.` }
}

function git(...args) {
  return execFileSync('git', args, { encoding: 'utf8' }).trim()
}

function main() {
  const { version } = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'))
  const tags = git('tag', '--list').split('\n').filter(Boolean)
  const tagCommit = tags.includes(`v${version}`) ? git('rev-list', '-n', '1', `v${version}`) : null
  const decision = decideRelease({ version, tags, tagCommit, head: git('rev-parse', 'HEAD') })
  console.log(`${decision.action}: ${decision.reason}`)
  if (process.env.GITHUB_OUTPUT) {
    appendFileSync(process.env.GITHUB_OUTPUT, `version=${decision.version}\ntag=${decision.tag}\naction=${decision.action}\n`)
  }
  if (decision.action === 'error') process.exitCode = 1
}

if (process.argv[1] === fileURLToPath(import.meta.url)) main()
