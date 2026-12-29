/**
 * The Design canvas switches to its phone layout (header bar above the canvas, the toolbar as a row
 * above the bottom bar) when the window is narrow or short, as on a phone in landscape. The
 * `canvas-phone` and `canvas-wide` CSS variants in main.css use the same media queries, so markup
 * and script switch together.
 */
export const CANVAS_PHONE_QUERY = 'not all and (min-width: 640px) and (min-height: 500px)'
export const CANVAS_WIDE_QUERY = '(min-width: 640px) and (min-height: 500px)'

/**
 * The toolbar shares the bottom row with the view, history and help groups when the canvas is at least
 * this wide; below it the toolbar has a row of its own. The `dock-row` container query in the Design
 * page uses the same width, less the row's 32 px of margin.
 */
export const TOOLS_IN_ROW_WIDTH = 900

/** Width of the open docked sidebar with its margin, as DesignPanel draws it. */
export const DOCK_WIDTH = 356

/** What the sidebar covers of the canvas where it is not docked: a drawer with its margin, or on a phone a sheet over this share of the height. */
export const DRAWER_WIDTH = 396
export const SHEET_SHARE = 0.7
