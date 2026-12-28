import { useAccount } from '@/account/useAccount'
import { peopleFor, type Person } from '@/expenses/draft'
import { useGroup } from '@/groups/useGroup'
import { useMembers } from '@/groups/useMembers'

/** What to call everyone who is or was in a group, and their shapes. */
export function usePeople(groupId: string) {
  const you = useAccount().data?.id ?? ''
  const { group } = useGroup(groupId)
  const { members, shapes } = useMembers(groupId)
  const people = new Map<string, Person>(
    peopleFor(group.data?.activeMembers ?? [], you, members.data).map(
      (person) => [person.userId, person],
    ),
  )
  /** A short name, or "you". The full one is for before the members load. */
  const nameOf = (userId: string, fullName: string) => {
    if (userId === you) return 'you'
    const person = people.get(userId)
    if (!person) return fullName
    return person.left ? `${person.short} (left)` : person.short
  }
  /** The short name alone, without saying that they left. */
  const shortOf = (userId: string, fullName: string) =>
    people.get(userId)?.short ?? fullName
  /** Who does something to whom, such as "You pay Kofi". */
  const sentence = (
    from: { id: string; name: string },
    [you_, they]: readonly [string, string],
    to: { id: string; name: string },
  ) =>
    from.id === you
      ? `You ${you_} ${nameOf(to.id, to.name)}`
      : `${nameOf(from.id, from.name)} ${they} ${nameOf(to.id, to.name)}`
  return { you, shapes, nameOf, shortOf, sentence }
}
