/**
 * FIFO utilities
 * Lots must be sorted by date ascending (oldest first).
 */

/**
 * Given an array of lots and a quantity to sell,
 * returns which lots (and how many shares from each) would be consumed.
 *
 * @param {Array} lots - [{ id, date, qty, buyPrice }] sorted oldest→newest
 * @param {number} sellQty - number of shares to sell
 * @returns {{ consumed: Array, remaining: Array, realizedPL: number }}
 */
export function simulateFIFOSale(lots, sellQty, currentPrice) {
  const sorted = [...lots].sort((a, b) => new Date(a.date) - new Date(b.date))
  let remaining = sellQty
  const consumed = []

  for (const lot of sorted) {
    if (remaining <= 0) break
    const take = Math.min(lot.qty, remaining)
    const pl   = (currentPrice - lot.buyPrice) * take
    consumed.push({ ...lot, sellQty: take, realizedPL: pl })
    remaining -= take
  }

  const realizedPL = consumed.reduce((sum, l) => sum + l.realizedPL, 0)
  const remainingLots = computeRemainingLots(sorted, consumed)

  return { consumed, remainingLots, realizedPL }
}

function computeRemainingLots(lots, consumed) {
  const consumedMap = {}
  for (const c of consumed) {
    consumedMap[c.id] = (consumedMap[c.id] || 0) + c.sellQty
  }
  return lots
    .map(lot => ({ ...lot, qty: lot.qty - (consumedMap[lot.id] || 0) }))
    .filter(lot => lot.qty > 0)
}

/**
 * Returns the weighted average cost of a list of lots.
 */
export function avgCost(lots) {
  const totalQty  = lots.reduce((s, l) => s + l.qty, 0)
  const totalCost = lots.reduce((s, l) => s + l.qty * l.buyPrice, 0)
  return totalQty > 0 ? totalCost / totalQty : 0
}

/**
 * Returns unrealized P&L for a position.
 */
export function unrealizedPL(lots, currentPrice) {
  return lots.reduce((s, l) => s + (currentPrice - l.buyPrice) * l.qty, 0)
}
