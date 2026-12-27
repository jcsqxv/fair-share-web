import { Navigate, useParams } from 'react-router'

/** Leads from an address a group's page used to have to the one it has now. */
export function Moved({ to }: { to: string }) {
  const { id } = useParams()
  return <Navigate to={`/groups/${id}${to}`} replace />
}
