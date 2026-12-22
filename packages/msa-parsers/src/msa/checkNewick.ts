function place(text: string, i: number) {
  const line = text.slice(0, i).split('\n').length
  return line > 1 ? `on line ${line}` : `at character ${i + 1}`
}

function fail(problem: string): never {
  throw new Error(`Could not read the tree: ${problem}`)
}

// the index of the quote closing the one at `start`, past each '' that stands
// for a quote in the name
function closingQuote(text: string, start: number) {
  let end = text.indexOf("'", start + 1)
  while (end !== -1 && text[end + 1] === "'") {
    end = text.indexOf("'", end + 2)
  }
  return end === -1
    ? fail(
        `the ' ${place(text, start)} opens a quoted name that never closes. A name holding a ' is written in quotes, with the ' doubled`,
      )
    : end
}

// the index of the ] closing the [ at `start`, which can hold others
function closingBracket(text: string, start: number) {
  let depth = 1
  for (let i = start + 1; i < text.length; i++) {
    if (text[i] === '[') {
      depth++
    } else if (text[i] === ']') {
      depth--
    }
    if (depth === 0) {
      return i
    }
  }
  return fail(`the [ ${place(text, start)} opens a comment that never closes`)
}

/**
 * Throws on Newick whose brackets, commas or quotes do not make a tree.
 * `@gmod/newick` reads such text as a tree of whatever is left: one `)` short,
 * `((A,B),(C,D);` comes back as C and D alone.
 */
export function checkNewick(text: string) {
  let depth = 0
  // what the last character that is no space or comment belongs to
  let previous: 'start' | '(' | ',' | ')' | 'name' = 'start'
  for (let i = 0; i < text.length; i++) {
    const c = text[i]!
    if (c === "'") {
      i = closingQuote(text, i)
      previous = 'name'
    } else if (c === '[') {
      i = closingBracket(text, i)
    } else if (c === '(') {
      if (previous === ')') {
        fail(`the ( ${place(text, i)} follows a ) with no comma between them`)
      }
      if (previous === 'name') {
        fail(
          `the ( ${place(text, i)} follows a name. A name holding a bracket is written in single quotes`,
        )
      }
      depth++
      previous = '('
    } else if (c === ')') {
      if (depth === 0) {
        fail(`the ) ${place(text, i)} closes no (`)
      }
      depth--
      previous = ')'
    } else if (c === ',') {
      if (depth === 0) {
        fail(`the comma ${place(text, i)} is outside the tree's brackets`)
      }
      previous = ','
    } else if (c === ';' && depth === 0) {
      previous = 'start'
    } else if (text.charCodeAt(i) > 32) {
      previous = 'name'
    }
  }
  if (depth > 0) {
    fail(
      `${depth} of its ( ${depth === 1 ? 'has' : 'have'} no ), so the file may be cut short`,
    )
  }
}
