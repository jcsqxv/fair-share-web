import { useGroups } from '@/groups/useGroups'

/** Groups where the person owes or is owed. Undefined while not known. */
export const useUnsettledGroups = () =>
  useGroups().data?.filter(({ yourBalance }) => yourBalance !== 0)
