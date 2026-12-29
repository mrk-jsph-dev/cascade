/** An arrow between stages has no record of its own, so its two stages name it. Ids never contain ">". */
export const waitId = (from: string, to: string) => `${from}>${to}`
