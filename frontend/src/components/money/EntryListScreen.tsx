import { Loader2, PiggyBank, Plus, ReceiptText, Search, X } from 'lucide-react'
import { AddButton } from '@/components/AddButton'
import { AnimatePresence, m } from 'motion/react'
import { useEffect, useId, useRef, useState } from 'react'
import { useSearchParams } from 'react-router'
import { useQuickAdd } from '@/app/quick-add'
import { useBootstrap, useToday } from '@/bootstrap/bootstrap'
import { AccountAvatar } from '@/components/AccountAvatar'
import { CategoryGlyph } from '@/components/CategoryIcon'
import { ChipPicker } from '@/components/ChipPicker'
import { EmptyState } from '@/components/EmptyState'
import { ListGroup } from '@/components/ListGroup'
import { Money } from '@/components/Money'
import { listItemMotion } from '@/lib/motion'
import { MonthSwitcher } from '@/components/MonthSwitcher'
import { PageHeader } from '@/components/PageHeader'
import { ListSkeleton } from '@/components/skeletons'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { MONTH_PARAM, useMonth } from '@/hooks/useMonth'
import { useIsDesktop } from '@/hooks/useMediaQuery'
import { useLang, useT } from '@/i18n'
import { currentMonth, monthLabel, relativeDayLabel } from '@/lib/dates'
import { cn } from '@/lib/utils'
import { flattenPages, groupByDay, useEntryList, type EntryKind } from './entries'
import { EntryActionSheets } from './EntryActionSheets'
import { TxnRow } from './TxnRow'
import { useEntryActions } from './use-entry-actions'

/** URL params of the list filters (besides `month`). */
export const ALL_MONTHS_PARAM = 'all'
export const CATEGORY_PARAM = 'category'
export const ACCOUNT_PARAM = 'account'
export const QUERY_PARAM = 'q'

/**
 * The Expenses / Income screen: month (or all months), search, account and
 * category filters, rows grouped by day, endless list with "load more".
 */
export function EntryListScreen({ kind }: { kind: EntryKind }) {
  const t = useT()
  const lang = useLang()
  const today = useToday()
  const boot = useBootstrap()
  const isDesktop = useIsDesktop()
  const quickAdd = useQuickAdd()
  const actions = useEntryActions()
  const catLabel = useId()
  const accLabel = useId()
  const { month } = useMonth()
  const [params, setParams] = useSearchParams()
  const allMonths = params.get(ALL_MONTHS_PARAM) === '1'
  const categoryParam = Number(params.get(CATEGORY_PARAM)) || null
  const accountParam = Number(params.get(ACCOUNT_PARAM)) || null
  const urlQuery = params.get(QUERY_PARAM) ?? ''
  const categories = kind === 'expense' ? boot.categories : boot.income_categories
  const accounts = boot.accounts
  const categoryId = categories.some((c) => c.id === categoryParam) ? categoryParam : null
  const accountId = accounts.some((a) => a.id === accountParam) ? accountParam : null

  const [searchInput, setSearchInput] = useState(urlQuery)
  const [prevUrlQuery, setPrevUrlQuery] = useState(urlQuery)
  if (urlQuery !== prevUrlQuery) {
    setPrevUrlQuery(urlQuery)
    setSearchInput(urlQuery)
  }

  const setParam = (name: string, value: string | null) =>
    setParams(
      (prev) => {
        const next = new URLSearchParams(prev)
        if (value === null) next.delete(name)
        else next.set(name, value)
        return next
      },
      { replace: true },
    )

  useEffect(() => {
    const trimmed = searchInput.trim()
    if (trimmed === urlQuery.trim()) return
    const timer = window.setTimeout(() => {
      setParams(
        (prev) => {
          const next = new URLSearchParams(prev)
          if (!trimmed) next.delete(QUERY_PARAM)
          else next.set(QUERY_PARAM, trimmed)
          return next
        },
        { replace: true },
      )
    }, 250)
    return () => window.clearTimeout(timer)
  }, [searchInput, urlQuery, setParams])

  const query = urlQuery.trim()
  const hasFilters = categoryId !== null || accountId !== null || query.length > 0

  const list = useEntryList(kind, {
    month: allMonths ? null : month,
    categoryId,
    accountId,
    q: query || null,
  })
  const rows = flattenPages(list.data)
  const firstPageData = list.data?.pages[0]
  const total = firstPageData?.total ?? 0
  const filteredTotal = firstPageData?.filtered_total
  const groups = groupByDay(rows)
  // Only rows of the first page may animate in: a new entry lands there, while
  // "load more" appends later pages, which should just appear.
  const firstPage = new Set(firstPageData?.items.map((e) => e.id))
  // A different filter is a different list: remount it so nothing animates.
  const listKey = `${kind}|${allMonths ? 'all' : month}|${categoryId ?? ''}|${accountId ?? ''}|${query}`

  // Endless scrolling: load the next page when the sentinel comes into view.
  const sentinel = useRef<HTMLDivElement>(null)
  const { hasNextPage, isFetchingNextPage, fetchNextPage } = list
  useEffect(() => {
    const el = sentinel.current
    if (!el || !hasNextPage || typeof IntersectionObserver === 'undefined') return
    const io = new IntersectionObserver(
      (items) => {
        if (items.some((i) => i.isIntersecting) && !isFetchingNextPage) void fetchNextPage()
      },
      { rootMargin: '400px' },
    )
    io.observe(el)
    return () => io.disconnect()
  }, [hasNextPage, isFetchingNextPage, fetchNextPage])

  const title = t(kind === 'expense' ? 'nav.expenses' : 'nav.income')
  const addLabel = t(kind === 'expense' ? 'money.newExpense' : 'money.newIncome')

  return (
    <>
      <PageHeader
        title={title}
        eyebrow={allMonths ? t('money.allMonths') : monthLabel(month, lang)}
        actions={<AddButton label={addLabel} onClick={() => quickAdd.open({ kind })} />}
      />

      <div className="mb-2 -ml-2 flex flex-wrap items-center gap-1">
        <MonthSwitcher
          month={month}
          className={cn(allMonths && 'opacity-60')}
          onChange={(m) =>
            setParams(
              (prev) => {
                const next = new URLSearchParams(prev)
                next.delete(ALL_MONTHS_PARAM)
                if (m === currentMonth()) next.delete(MONTH_PARAM)
                else next.set(MONTH_PARAM, m)
                return next
              },
              { replace: true },
            )
          }
        />
        <Button
          variant={allMonths ? 'default' : 'outline'}
          size="touch"
          aria-pressed={allMonths}
          className={cn('mr-0 ml-auto h-9 rounded-full px-3.5 text-[13px] md:ml-2', !allMonths && 'bg-card')}
          onClick={() => setParam(ALL_MONTHS_PARAM, allMonths ? null : '1')}
        >
          {t('money.allMonths')}
        </Button>
      </div>

      <div className="relative mb-3">
        <Search
          aria-hidden
          className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
        />
        <Input
          type="search"
          aria-label={t('money.searchLabel')}
          placeholder={t('money.searchPlaceholder')}
          value={searchInput}
          onChange={(e) => setSearchInput(e.target.value)}
          className="pr-9 pl-9"
        />
        {searchInput ? (
          <button
            type="button"
            aria-label={t('money.clearSearch')}
            onClick={() => {
              setSearchInput('')
              setParam(QUERY_PARAM, null)
            }}
            className="absolute top-1/2 right-2 grid size-7 -translate-y-1/2 place-items-center rounded-full text-muted-foreground hover:bg-muted hover:text-foreground"
          >
            <X aria-hidden className="size-4" />
          </button>
        ) : null}
      </div>

      {accounts.length > 1 ? (
        <>
          <span id={accLabel} className="sr-only">
            {t('money.accountFilter')}
          </span>
          <ChipPicker
            bleed={!isDesktop}
            labelledBy={accLabel}
            label={t('money.accountFilter')}
            value={accountId ?? 0}
            onChange={(v) => setParam(ACCOUNT_PARAM, v ? String(v) : null)}
            options={[
              { value: 0, label: t('money.allAccounts') },
              ...accounts.map((a) => ({
                value: a.id,
                label: a.name,
                icon: <AccountAvatar name={a.name} bank={a.bank} size="xs" />,
              })),
            ]}
            className={categories.length ? 'mb-2' : 'mb-4'}
          />
        </>
      ) : null}

      {categories.length ? (
        <>
          <span id={catLabel} className="sr-only">
            {t('money.categoryFilter')}
          </span>
          <ChipPicker
            bleed={!isDesktop}
            labelledBy={catLabel}
            label={t('money.categoryFilter')}
            value={categoryId ?? 0}
            onChange={(v) => setParam(CATEGORY_PARAM, v ? String(v) : null)}
            options={[
              { value: 0, label: t('money.allCategories') },
              ...categories.map((c) => ({
                value: c.id,
                label: c.name,
                icon: <CategoryGlyph name={c.name} />,
              })),
            ]}
            className="mb-4"
          />
        </>
      ) : null}

      {list.isPending ? (
        <ListSkeleton rows={6} />
      ) : list.isError ? (
        <EmptyState
          title={t('errors.loadFailed')}
          action={
            <Button size="touch" onClick={() => void list.refetch()}>
              {t('common.retry')}
            </Button>
          }
        />
      ) : rows.length === 0 ? (
        <EmptyState
          icon={kind === 'expense' ? ReceiptText : PiggyBank}
          title={
            hasFilters
              ? t(kind === 'expense' ? 'expenses.emptyFiltered' : 'income.emptyFiltered')
              : !allMonths
                ? t(kind === 'expense' ? 'expenses.emptyMonth' : 'income.emptyMonth', {
                    month: monthLabel(month, lang),
                  })
                : t(kind === 'expense' ? 'expenses.empty' : 'income.empty')
          }
          description={t(kind === 'expense' ? 'expenses.emptyHint' : 'income.emptyHint')}
          action={
            <Button size="touch" onClick={() => quickAdd.open({ kind })}>
              <Plus aria-hidden />
              {addLabel}
            </Button>
          }
        />
      ) : (
        <>
          <p
            className="mx-1 mb-3 flex items-baseline gap-1.5 text-xs text-muted-foreground"
            aria-live="polite"
          >
            <span>{total === 1 ? t('money.countOne') : t('money.count', { count: total })}</span>
            {filteredTotal !== undefined ? (
              <>
                <span aria-hidden>·</span>
                <Money value={filteredTotal} className="font-semibold" />
              </>
            ) : null}
          </p>
          <div key={listKey} className="flex flex-col">
            <AnimatePresence initial={false}>
              {groups.map((g) => (
                // pb instead of space-y: a collapsing group then takes its gap with it.
                <m.div key={g.day} className="pb-5" {...listItemMotion(firstPage.has(g.entries[0].id))}>
                  <ListGroup header={relativeDayLabel(g.day, lang, today)}>
                    <AnimatePresence initial={false}>
                      {g.entries.map((e) => (
                        <TxnRow
                          key={e.id}
                          entry={e}
                          today={today}
                          onOpen={actions.open}
                          enter={firstPage.has(e.id)}
                        />
                      ))}
                    </AnimatePresence>
                  </ListGroup>
                </m.div>
              ))}
            </AnimatePresence>
          </div>
          <div ref={sentinel} className="flex flex-col items-center gap-2 text-xs text-muted-foreground">
            {rows.length < total ? <span>{t('money.showing', { shown: rows.length, total })}</span> : null}
            {hasNextPage ? (
              <Button
                variant="secondary"
                size="touch"
                disabled={isFetchingNextPage}
                onClick={() => void fetchNextPage()}
              >
                {isFetchingNextPage ? <Loader2 aria-hidden className="animate-spin" /> : null}
                {t('money.loadMore')}
              </Button>
            ) : null}
          </div>
        </>
      )}

      <EntryActionSheets {...actions.sheets} />
    </>
  )
}
