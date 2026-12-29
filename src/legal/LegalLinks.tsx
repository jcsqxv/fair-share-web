import { Link } from 'react-router'

const links = [
  { to: '/privacy', label: 'Privacy policy' },
  { to: '/terms', label: 'Terms' },
]

export function LegalLinks() {
  return (
    <ul className="flex flex-wrap gap-x-6">
      {links.map(({ to, label }) => (
        <li key={to}>
          <Link
            to={to}
            className="inline-flex min-h-11 items-center underline underline-offset-4 hover:no-underline"
          >
            {label}
          </Link>
        </li>
      ))}
    </ul>
  )
}
