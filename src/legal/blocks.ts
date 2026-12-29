export type Block =
  | { kind: 'heading'; text: string; id: string }
  | { kind: 'text'; text: string }
  | { kind: 'list'; items: string[] }
  | { kind: 'table'; head: string[]; rows: string[][] }

/** What a heading's address ends in: "Who sees what" is `#who-sees-what`. */
const idOf = (heading: string) =>
  heading
    .toLowerCase()
    .replaceAll('’', '')
    .replace(/[^a-z0-9]+/g, '-')

const cellsOf = (line: string) =>
  line
    .split('|')
    .slice(1, -1)
    .map((cell) => cell.trim())

function readBlock(block: string): Block {
  const lines = block.split('\n')
  if (block.startsWith('### ')) {
    const text = block.slice(4)
    return { kind: 'heading', text, id: idOf(text) }
  }
  if (block.startsWith('- '))
    return { kind: 'list', items: lines.map((line) => line.slice(2)) }
  if (block.startsWith('|')) {
    // The second line only separates the first from the rest.
    const [head, , ...rows] = lines.map(cellsOf)
    return { kind: 'table', head: head!, rows }
  }
  return { kind: 'text', text: block }
}

/** Reads the little Markdown that the legal texts are written in. */
export function readText(markdown: string) {
  const [title, ...blocks] = markdown.trim().split(/\n{2,}/)
  const version = /This version is from (.+?)\./.exec(markdown)?.[1]
  if (!title?.startsWith('## ') || !version)
    throw new Error('A legal text needs a title and the date of its version')
  return { title: title.slice(3), version, blocks: blocks.map(readBlock) }
}
