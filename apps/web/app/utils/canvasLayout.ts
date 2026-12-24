/**
 * The Design canvas switches to its phone layout (header bar above the canvas, the build rail as a
 * row above the bottom bar) when the window is narrow or too short for the vertical rail, as on a
 * phone in landscape: the rail is about 400 px tall and sits between the floating header and the
 * bottom groups. The `canvas-phone` and `canvas-wide` CSS variants in main.css use the same media
 * queries, so markup and script switch together.
 */
export const CANVAS_PHONE_QUERY = 'not all and (min-width: 640px) and (min-height: 500px)'
export const CANVAS_WIDE_QUERY = '(min-width: 640px) and (min-height: 500px)'
