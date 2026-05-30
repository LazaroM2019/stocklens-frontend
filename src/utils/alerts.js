/**
 * Alert condition evaluators.
 * All return { triggered: boolean, progress: number (0-1), description: string }
 */

export function evalPriceAbsolute({ direction, threshold, currentPrice }) {
  const triggered = direction === 'down'
    ? currentPrice <= threshold
    : currentPrice >= threshold

  const progress = direction === 'down'
    ? Math.min(currentPrice / threshold, 1)
    : Math.min(threshold / currentPrice, 1)

  return {
    triggered,
    progress,
    description: `Precio ${direction === 'down' ? 'baje' : 'suba'} de $${threshold.toFixed(2)}`,
  }
}

export function evalPctFromDate({ direction, refPrice, pctThreshold, currentPrice }) {
  const factor   = direction === 'down' ? (1 - pctThreshold / 100) : (1 + pctThreshold / 100)
  const threshold = refPrice * factor
  return evalPriceAbsolute({ direction, threshold, currentPrice })
}

export function evalPctFromBuy({ direction, buyPrice, pctThreshold, currentPrice }) {
  return evalPctFromDate({ direction, refPrice: buyPrice, pctThreshold, currentPrice })
}

export function evalMetric({ direction, metricValue, threshold }) {
  const triggered = direction === 'down'
    ? metricValue <= threshold
    : metricValue >= threshold

  const progress = direction === 'down'
    ? Math.min(metricValue / threshold, 1.2)
    : Math.min(threshold / metricValue, 1.2)

  return { triggered, progress: Math.min(progress, 1), description: '' }
}

export function getAlertStatus(alert, prices) {
  const currentPrice = prices[alert.ticker]
  if (!currentPrice) return { status: 'loading', progress: 0 }

  let result
  switch (alert.conditionType) {
    case 'absolute':
      result = evalPriceAbsolute({ ...alert, currentPrice }); break
    case 'pct_from_date':
      result = evalPctFromDate({ ...alert, currentPrice }); break
    case 'pct_from_buy':
      result = evalPctFromBuy({ ...alert, currentPrice }); break
    default:
      return { status: 'active', progress: 0 }
  }

  if (result.triggered)            return { status: 'triggered', progress: result.progress }
  if (result.progress >= 0.90)     return { status: 'near',      progress: result.progress }
  return                                  { status: 'active',     progress: result.progress }
}
