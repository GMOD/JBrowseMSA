import { isEmf, parseEmfTree } from './emf.ts'
import { flatToTree } from './flatToTree.ts'
import { parseAsn1 } from './parseAsn1.ts'
import parseNewick from './parseNewick.ts'

/**
 * A tree file in any format the viewer reads: an NCBI BioTreeContainer (the
 * ASN.1 BLAST's tree view saves), an EMF file's tree, or Newick.
 */
export function parseTree(input: string) {
  // trimStart takes a byte order mark off too, which Newick reads as a name
  const text = input.trimStart()
  if (/^#nexus/i.test(text)) {
    throw new Error(
      'Could not read the tree: this is a NEXUS file. Save the tree as Newick and open that',
    )
  }
  if (text.startsWith('<')) {
    throw new Error(
      'Could not read the tree: received a web page. Check that the URL points at the file itself',
    )
  }
  return text.startsWith('BioTreeContainer')
    ? flatToTree(parseAsn1(text))
    : parseNewick(isEmf(text) ? parseEmfTree(text).tree : text)
}
