import { Fragment, useEffect } from 'react'
import { Link, useLocation } from 'react-router'

import { usePageTitle } from '@/app/usePageTitle'
import { PageTitle } from '@/components/PageTitle'
import { readText, type Block } from './blocks'
// Not .md: a change to only such files isn't deployed.
import privacy from './privacy.txt?raw'
import terms from './terms.txt?raw'

const texts = { privacy: readText(privacy), terms: readText(terms) }

export function LegalPage({ name }: { name: keyof typeof texts }) {
  const { title, version, blocks } = texts[name]
  const other = name === 'privacy' ? 'terms' : 'privacy'
  usePageTitle(title)

  // The page has gone to the heading in the address by now, but the text moves
  // once its font arrives.
  const { hash } = useLocation()
  useEffect(() => {
    if (!hash || document.fonts.status !== 'loading') return
    void document.fonts.ready.then(() =>
      document.getElementById(hash.slice(1))?.scrollIntoView(),
    )
  }, [hash])

  return (
    <article className="legal">
      <PageTitle detail={`Version from ${version}`}>{title}</PageTitle>
      <div className="@container max-w-[calc(68ch+--spacing(20))] px-5 pb-14 text-md leading-relaxed md:px-10 md:text-lg md:leading-relaxed">
        {blocks.map((block, index) => (
          <LegalBlock key={index} block={block} />
        ))}
        <p className="mt-12 border-t pt-6 print:hidden">
          <Link to={`/${other}`} className={linkStyle}>
            {texts[other].title}
          </Link>
        </p>
      </div>
    </article>
  )
}

const linkStyle =
  'inline-flex min-h-11 items-center underline underline-offset-4 hover:no-underline'

function LegalBlock({ block }: { block: Block }) {
  switch (block.kind) {
    case 'heading':
      return (
        <h2
          id={block.id}
          className="mt-10 mb-3 text-2xl leading-tight wrap-anywhere md:text-[1.75rem]"
        >
          {block.text}
        </h2>
      )
    case 'text':
      return (
        <p className="my-4 text-pretty wrap-anywhere">
          <Words text={block.text} />
        </p>
      )
    case 'list':
      return (
        <ul className="my-4 list-disc space-y-2 pl-5">
          {block.items.map((item) => (
            <li key={item} className="pl-1 text-pretty wrap-anywhere">
              <Words text={item} />
            </li>
          ))}
        </ul>
      )
    case 'table':
      return <Table {...block} />
  }
}

/**
 * Where there is no room for columns, each row stands on its own. The roles are
 * written out, as some browsers forget them once a table isn't laid out as one.
 */
function Table({ head, rows }: Extract<Block, { kind: 'table' }>) {
  return (
    <table
      role="table"
      className="my-5 w-full border-b text-left @max-[34rem]:block"
    >
      <thead role="rowgroup" className="@max-[34rem]:sr-only">
        <tr role="row">
          {head.map((cell) => (
            <th
              key={cell}
              role="columnheader"
              className="py-2.5 pr-5 align-bottom text-base font-medium text-muted-foreground last:pr-0"
            >
              {cell}
            </th>
          ))}
        </tr>
      </thead>
      <tbody role="rowgroup" className="@max-[34rem]:block">
        {rows.map(([first, ...rest]) => (
          <tr
            key={first}
            role="row"
            className="border-t @max-[34rem]:block @max-[34rem]:py-3"
          >
            <th role="rowheader" scope="row" className={`${cell} font-medium`}>
              {first}
            </th>
            {rest.map((text, index) => (
              <td key={index} role="cell" className={cell}>
                {text}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  )
}

const cell =
  'py-3 pr-5 align-top wrap-anywhere last:pr-0 @min-[34rem]:min-w-28 @max-[34rem]:block @max-[34rem]:p-0'

/** Words between two pairs of stars are bold, and an address is a link. */
function Words({ text }: { text: string }) {
  return text.split(/(\*\*.+?\*\*|[\w.]+@[\w.]+\w)/).map((part, index) => (
    <Fragment key={index}>
      {part.startsWith('**') ? (
        <strong className="font-bold">{part.slice(2, -2)}</strong>
      ) : part.includes('@') ? (
        <a
          href={`mailto:${part}`}
          className="underline underline-offset-4 hover:no-underline"
        >
          {part}
        </a>
      ) : (
        part
      )}
    </Fragment>
  ))
}
