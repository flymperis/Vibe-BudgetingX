import { useId } from 'react'
import {
  Area,
  AreaChart,
  CartesianGrid,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  type TooltipContentProps,
} from 'recharts'
import type { NameType, ValueType } from 'recharts/types/component/DefaultTooltipContent'
import type { Schema } from '@/api/types'
import { useIsDesktop } from '@/hooks/useMediaQuery'
import { useLang, useT } from '@/i18n'
import { monthNameOf, monthShortName } from '@/lib/dates'
import { formatAxisMoney } from '@/lib/format'
import { formatMoney } from '@/lib/money'
import type { BalanceChartData } from '../api'
import { ChartTooltipBox, TooltipLine } from './ChartTooltipBox'
import { AXIS_TICK, CHART, monthKey } from './theme'

type NetWorthPoint = Schema<'NetWorthPoint'>

interface Row {
  month: string
  short: string
  value: number
  change: number
  bank: number
  stocks: number
  crypto: number
}

export interface NetWorthChartProps {
  chart: BalanceChartData
  breakdown: NetWorthPoint[]
  year: number
  baseline?: number | null
  caption: string
}

/**
 * Month-end total net worth (bank + stocks + crypto, all EUR) with a tooltip
 * breaking down each asset class alongside the month-over-month change (Δ).
 */
export default function NetWorthChart({ chart, breakdown, year, baseline, caption }: NetWorthChartProps) {
  const t = useT()
  const lang = useLang()
  const isDesktop = useIsDesktop()
  const gradientId = useId().replace(/:/g, '')
  const rows: Row[] = breakdown.map((p) => ({
    month: monthNameOf(p.month_num, lang),
    short: monthShortName(monthKey(year, p.month_num), lang),
    value: p.value,
    change: p.change,
    bank: p.bank,
    stocks: p.stocks,
    crypto: p.crypto,
  }))
  const hasRange =
    chart.y_min !== null && chart.y_max !== null && chart.y_min !== undefined && chart.y_max !== undefined
  const domain: [number, number] = hasRange ? [chart.y_min as number, chart.y_max as number] : [0, 1]
  const ticks = hasRange
    ? [chart.y_min, chart.y_mid, chart.y_max].filter((v): v is number => typeof v === 'number')
    : undefined

  const renderTooltip = ({ active, payload }: TooltipContentProps<ValueType, NameType>) => {
    const row = active ? (payload?.[0]?.payload as Row | undefined) : undefined
    if (!row) return null
    return (
      <ChartTooltipBox title={row.month}>
        <TooltipLine color={CHART.line} label={t('reports.netWorth')} value={formatMoney(row.value)} />
        <TooltipLine
          label={t('reports.change')}
          value={
            <span className={row.change > 0 ? 'amount-pos' : row.change < 0 ? 'amount-neg' : ''}>
              {formatMoney(row.change, { signed: true })}
            </span>
          }
        />
        <div className="my-1 border-t border-border/70" />
        <TooltipLine label={t('reports.bank')} value={formatMoney(row.bank)} />
        {row.stocks !== 0 ? (
          <TooltipLine label={t('reports.stocks')} value={formatMoney(row.stocks)} />
        ) : null}
        {row.crypto !== 0 ? (
          <TooltipLine label={t('reports.crypto')} value={formatMoney(row.crypto)} />
        ) : null}
      </ChartTooltipBox>
    )
  }

  return (
    <figure>
      <figcaption className="sr-only">{caption}</figcaption>
      <div
        className="h-56 w-full md:h-64 [&_.recharts-surface]:outline-none [&_.recharts-wrapper]:outline-none"
        role="img"
        aria-label={caption}
      >
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={rows} margin={{ top: 10, right: 6, bottom: 0, left: 0 }}>
            <defs>
              <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={CHART.line} stopOpacity={0.26} />
                <stop offset="100%" stopColor={CHART.line} stopOpacity={0.02} />
              </linearGradient>
            </defs>
            <CartesianGrid vertical={false} stroke={CHART.grid} strokeDasharray="3 3" />
            <XAxis
              dataKey="short"
              tick={AXIS_TICK}
              tickLine={false}
              axisLine={false}
              interval={isDesktop ? 0 : 1}
              tickMargin={6}
            />
            <YAxis
              domain={domain}
              ticks={ticks}
              allowDataOverflow
              tick={AXIS_TICK}
              tickLine={false}
              axisLine={false}
              width={56}
              tickFormatter={(v: number) => formatAxisMoney(v, '€', lang)}
            />
            {baseline !== null && baseline !== undefined ? (
              <ReferenceLine y={baseline} stroke={CHART.baseline} strokeDasharray="4 4" strokeOpacity={0.7} />
            ) : null}
            <Tooltip content={renderTooltip} cursor={{ stroke: CHART.baseline, strokeDasharray: '3 3' }} />
            <Area
              type="monotone"
              dataKey="value"
              stroke={CHART.line}
              strokeWidth={2.25}
              fill={`url(#${gradientId})`}
              dot={{ r: 3, fill: CHART.line, stroke: CHART.surface, strokeWidth: 1.5 }}
              activeDot={{ r: 5, fill: CHART.line, stroke: CHART.surface, strokeWidth: 2 }}
              isAnimationActive={false}
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>
      {baseline !== null && baseline !== undefined ? (
        <p className="mt-1.5 text-right text-[11px] text-muted-foreground tabular-nums">
          {t('reports.baseline', { year: year - 1, value: formatMoney(baseline) })}
        </p>
      ) : null}
    </figure>
  )
}
