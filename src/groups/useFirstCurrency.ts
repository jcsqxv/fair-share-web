import { useAccount } from '@/account/useAccount'
import { guessCurrency } from '@/money/guessCurrency'
import { useCurrencies } from '@/money/useCurrencies'
import { STARTING_CURRENCY } from './saveFirstCurrency'
import { useGroups } from './useGroups'

/**
 * The currency a new group starts with: the person's own. For the first group
 * of someone who never changed theirs, it's that of where they seem to be, and
 * becomes their own. Empty until that is known.
 */
export function useFirstCurrency(): { currency: string; isFirst: boolean } {
  const account = useAccount()
  const groups = useGroups()
  const currencies = useCurrencies()

  const own = account.data?.defaultCurrency ?? ''
  if (own !== STARTING_CURRENCY) return { currency: own, isFirst: false }
  if (groups.isPending) return { currency: '', isFirst: false }
  if (groups.data?.length !== 0) return { currency: own, isFirst: false }

  const guess = guessCurrency()
  if (guess && currencies.isPending) return { currency: '', isFirst: false }
  const isListed = currencies.data?.some(({ code }) => code === guess)
  return { currency: (isListed && guess) || own, isFirst: true }
}
