// Runs the browser tests in two parts, one after the other:
//   1. ordinary tests, in several workers
//   2. tests tagged @performance, one at a time, because anything running beside them would take
//      CPU time from the frame rates and durations they measure
// Arguments go to both parts (`--project webkit`, a file name, `-g title`), so either part may match
// nothing; a run in which neither does fails. The second part runs even when the first fails, and
// the exit code is non-zero when either failed.
//
// The route budgets (CASCADE_PRODUCTION_BUDGETS=1) count bytes, not time, and are a single part.
import { spawnSync } from 'node:child_process'

const args = process.argv.slice(2)

function run(part, extra = []) {
  if (part) console.log(`\n== browser tests: ${part}`)
  const result = spawnSync('playwright', ['test', ...args, ...extra], {
    stdio: 'inherit',
    env: { ...process.env, ...(part ? { CASCADE_E2E_PART: part } : {}) },
  })
  if (result.error) throw result.error
  return result.status ?? 1
}

function matches() {
  const listed = spawnSync('playwright', ['test', ...args, '--list'], { stdio: ['ignore', 'pipe', 'inherit'], encoding: 'utf8' })
  return listed.status === 0
}

if (process.env.CASCADE_PRODUCTION_BUDGETS === '1' || args.includes('--list')) process.exit(run(''))
if (!matches()) {
  console.error('No browser test matches these arguments.')
  process.exit(1)
}
const statuses = [run('ordinary', ['--pass-with-no-tests']), run('performance', ['--pass-with-no-tests'])]
process.exit(Math.max(...statuses))
