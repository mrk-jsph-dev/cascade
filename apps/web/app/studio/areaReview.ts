// How the review groups what it finds. Apart from `designArea`, so the project list and the template
// gallery do not download it.
import type { ValidationIssue } from '~/engine/protocol'
import type { DesignArea } from './designArea'

export const areaIssues = (issues: readonly ValidationIssue[], area: DesignArea): ValidationIssue[] => issues.filter(issue => issue.area === area)
