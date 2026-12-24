import { describe, expect, test } from 'vitest'

import A3mMSA from './A3mMSA.ts'
import ClustalMSA from './ClustalMSA.ts'
import EmfMSA from './EmfMSA.ts'
import FastaMSA from './FastaMSA.ts'
import { grRuns } from './StockholmMSA.ts'
import { getUngappedSequence, isEmf, parseEmfTree, parseMSA } from './index.ts'
import parseNewick from './parseNewick.ts'

import type { NewickNode } from '@gmod/newick'

describe('parseMSA', () => {
  test('parses FASTA format', () => {
    const fasta = `>seq1
ACDEF
>seq2
GHIKL`
    const msa = parseMSA(fasta)

    expect(msa).toBeInstanceOf(FastaMSA)
    expect(msa.getNames()).toEqual(['seq1', 'seq2'])
  })

  test('preserves row order for numeric FASTA ids', () => {
    // object key order would hoist integer-like keys ('10' before '2'),
    // scrambling the alignment; getNames must keep file order
    const fasta = `>3
ACDEF
>1
GHIKL
>2
MNPQR`
    const msa = parseMSA(fasta)

    expect(msa.getNames()).toEqual(['3', '1', '2'])
  })

  test('parses A3M format', () => {
    const a3m = `>seq1
ACDEFghiKLMNPQ
>seq2
ACDE-KLMNPQ`
    const msa = parseMSA(a3m)

    expect(msa).toBeInstanceOf(A3mMSA)
  })

  test('parses Clustal format', () => {
    const clustal = `CLUSTAL W (1.83) multiple sequence alignment

seq1      ACDEFGHIKL
seq2      ACDEFGHIKL
          **********`
    const msa = parseMSA(clustal)

    expect(msa).toBeInstanceOf(ClustalMSA)
  })

  test('throws on a format it does not recognize', () => {
    expect(() => parseMSA('hello world\nthis is not an alignment')).toThrow(
      /Unrecognized alignment format.*"hello world"/,
    )
    expect(() => parseMSA(' 2 4\nseqA ACDE\nseqB ACDF\n')).toThrow(/"2 4"/)
    expect(() => parseMSA('#NEXUS\nbegin data;\n')).toThrow(/"#NEXUS"/)
    expect(() => parseMSA(' \n\n')).toThrow(/empty/)
  })

  test('reads the Clustal header of every aligner clustal-js knows', () => {
    for (const header of ['CLUSTAL W (1.83)', 'MUSCLE (3.8)', 'Kalign (2.0)']) {
      const msa = parseMSA(`${header}\n\nseq1  ACDE\nseq2  ACDF\n`)
      expect(msa).toBeInstanceOf(ClustalMSA)
      expect(msa.getNames()).toEqual(['seq1', 'seq2'])
    }
  })

  test('explicit format bypasses auto-detection', () => {
    // a3m-looking input (lowercase inserts, differing row lengths) forced to
    // FASTA, and FASTA-looking input forced to A3M
    const a3mLooking = `>seq1
ACDEFghiKLMNPQ
>seq2
ACDEFKLMNPQ`
    expect(parseMSA(a3mLooking)).toBeInstanceOf(A3mMSA)
    expect(parseMSA(a3mLooking, 0, 'fasta')).toBeInstanceOf(FastaMSA)

    const fastaLooking = `>seq1
ACDEF
>seq2
GHIKL`
    expect(parseMSA(fastaLooking)).toBeInstanceOf(FastaMSA)
    expect(parseMSA(fastaLooking, 0, 'a3m')).toBeInstanceOf(A3mMSA)
  })
})

describe('FastaMSA colon-in-name lookup', () => {
  const fasta = `>EU105457.1|chr09:67680268..67675529_LTR/Copia
ACDEFGHIKL
>seq2
MNPQRSTVWY`

  test('getRow finds sequence by original colon name', () => {
    const msa = new FastaMSA(fasta)
    expect(msa.getRow('EU105457.1|chr09:67680268..67675529_LTR/Copia')).toBe(
      'ACDEFGHIKL',
    )
  })

  test('getRow finds sequence by underscore name (as produced by external Newick tools)', () => {
    const msa = new FastaMSA(fasta)
    expect(msa.getRow('EU105457.1|chr09_67680268..67675529_LTR/Copia')).toBe(
      'ACDEFGHIKL',
    )
  })

  test('getRow does not confuse a plain-underscore name with a colon-normalized name', () => {
    const msa = new FastaMSA(fasta)
    expect(msa.getRow('seq2')).toBe('MNPQRSTVWY')
  })
})

describe('FastaMSA CRLF line endings', () => {
  test('strips trailing carriage return from sequence names', () => {
    const msa = new FastaMSA('>seq1\r\nACDEF\r\n>seq2\r\nGHIKL\r\n')
    expect(msa.getNames()).toEqual(['seq1', 'seq2'])
    expect(msa.getRow('seq1')).toBe('ACDEF')
  })
})

describe('FastaMSA duplicate deflines', () => {
  test('keeps the first record rather than emitting a phantom row', () => {
    // getNames drives the row list while seqdata is keyed by id, so a repeated
    // id used to render twice, both rows showing the last record's residues
    const msa = new FastaMSA('>a\nAAAAA\n>b\nBBBBB\n>a\nCCCCC')
    expect(msa.getNames()).toEqual(['a', 'b'])
    expect(msa.getRow('a')).toBe('AAAAA')
  })
})

describe('ClustalMSA row lookup', () => {
  const clustal = `CLUSTAL W (1.83) multiple sequence alignment

seq1      ACDEFGHIKL
seq2      MNPQRSTVWY
`

  test('getRow returns the right row', () => {
    const msa = new ClustalMSA(clustal)
    expect(msa.getRow('seq1')).toBe('ACDEFGHIKL')
    expect(msa.getRow('seq2')).toBe('MNPQRSTVWY')
    expect(msa.getRow('nope')).toBe('')
  })

  test('a repeated name resolves to the first row', () => {
    // The name->row map replaced a find(), which returned the first match;
    // building the map naively would silently flip this to the last. Only
    // malformed input reaches here -- clustal-js already merges the repeated
    // names of a normal interleaved file into one aln per id.
    const dup = `CLUSTAL W (1.83) multiple sequence alignment

seq1      AAAAAAAAAA
seq1      CCCCCCCCCC
`
    const msa = new ClustalMSA(dup)
    expect(msa.getRow('seq1')).toBe('AAAAAAAAAA')
    // and the name is listed once: getNames drives the row layout, so a
    // repeated id would otherwise draw a phantom second row of the same residues
    expect(msa.getNames()).toEqual(['seq1'])
  })
})

describe('StockholmMSA row order', () => {
  test('preserves file order for numeric sequence names', () => {
    // object key order hoists integer-like keys, so Object.keys(seqdata) would
    // return 1, 2, 10 regardless of how the file is written
    const stockholm = `# STOCKHOLM 1.0
10  ACDEF
2   GHIKL
1   MNPQR
//`
    const msa = parseMSA(stockholm)
    expect(msa.getNames()).toEqual(['10', '2', '1'])
    expect(msa.getRow('10')).toBe('ACDEF')
  })
})

const leafNames = (tree: NewickNode) => (tree.children ?? []).map(c => c.name)

describe('parseNewick single-quoted names', () => {
  test('parses quoted name containing a colon', () => {
    const tree = parseNewick(
      "('EU105457.1|chr09:67680268..67675529_LTR/Copia':0.5,seq2:0.3);",
    )
    const names = leafNames(tree)
    expect(names).toContain('EU105457.1|chr09:67680268..67675529_LTR/Copia')
  })

  test('parses quoted name containing a single quote', () => {
    const tree = parseNewick("('it''s a name':0.1,seq2:0.2);")
    const names = leafNames(tree)
    expect(names).toContain("it's a name")
  })

  test('unquoted names still parse correctly', () => {
    const tree = parseNewick('(seq1:0.1,seq2:0.2);')
    const names = leafNames(tree)
    expect(names).toEqual(['seq1', 'seq2'])
  })

  test('a quote covering only part of a name yields the quoted run', () => {
    // malformed -- a label is quoted or it isn't -- so the only requirement is
    // that it degrades to something. This used to read 'fooa b': the parser
    // substituted a __Q0__ placeholder for the quoted run and spliced it back,
    // and the test existed to pin that the raw marker didn't survive into the
    // name. Nothing substitutes anything now, so the hazard is gone and the
    // scanner just lets the quoted run own the token.
    const tree = parseNewick("(foo'a b':0.1,seq2:0.2);")
    const names = leafNames(tree)
    expect(names).toEqual(['a b', 'seq2'])
  })

  test('an unquoted colon is a branch length, which is why names get quoted', () => {
    // not a regression and not fixable: ':' is the grammar's length delimiter,
    // so a region-style name has to be quoted to survive. Pinned because it is
    // the reason the quoting above is load-bearing rather than cosmetic.
    const tree = parseNewick('(chr1:1-100,seq2:0.2);')
    const names = leafNames(tree)
    expect(names).toEqual(['chr1', 'seq2'])
    expect(tree.children![0]!.length).toBe(1)
  })

  test('names a tree that is a single bare node', () => {
    // the old parser looked at the preceding token to decide whether a label was
    // a name, and with nothing preceding it dropped the name entirely -- so a
    // one-row tree produced a root leaf matching no row
    expect(parseNewick('A;').name).toBe('A')
  })
})

describe('parseNewick unnamed nodes', () => {
  test('leaves an unnamed internal node without a name', () => {
    const tree = parseNewick('((A:0.1,B:0.2):0.5,C:0.3);')
    expect(tree.name).toBeUndefined()
    expect(tree.children![0]!.name).toBeUndefined()
    expect(tree.children![0]!.length).toBe(0.5)
    expect(tree.children![1]!.name).toBe('C')
  })
})

describe('getUngappedSequence', () => {
  test('removes dashes', () => {
    expect(getUngappedSequence('AC--DEF')).toBe('ACDEF')
  })

  test('removes dots', () => {
    expect(getUngappedSequence('AC..DEF')).toBe('ACDEF')
  })

  test('removes mixed gaps', () => {
    expect(getUngappedSequence('A-C.D--E..F')).toBe('ACDEF')
  })

  test('handles empty string', () => {
    expect(getUngappedSequence('')).toBe('')
  })

  test('handles string with only gaps', () => {
    expect(getUngappedSequence('---...')).toBe('')
  })

  test('handles string with no gaps', () => {
    expect(getUngappedSequence('ACDEF')).toBe('ACDEF')
  })
})

describe('getWidth', () => {
  test('is the widest row, not the first', () => {
    // a ragged fasta whose first row is the short one: taking row 0 would make
    // every column past it unreachable in the viewer
    expect(parseMSA('>a\nACGT\n>b\nACGTACGTAC').getWidth()).toBe(10)
  })

  test('is 0 when there are no rows', () => {
    expect(parseMSA('>').getWidth()).toBe(0)
  })
})

describe('StockholmMSA', () => {
  const stockholm = `# STOCKHOLM 1.0
#=GF NH (a:0.1,(b:0.2,
#=GF NH c:0.3):0.4);
#=GS a DR PDB; 1ABC AB; 3-40;
#=GS b DR PDB; 2xyz A; -2-20;
a  AC-GT
b  ACGGT
c  A--GT
//
`

  test('reads a tree split across #=GF NH lines', () => {
    const leaves = (n: NewickNode): string[] =>
      n.children?.length ? n.children.flatMap(leaves) : [`${n.name}`]
    expect(leaves(parseMSA(stockholm).getTree())).toEqual(['a', 'b', 'c'])
  })

  test('exposes #=GC lines as tracks and #=GR lines as hidden annotations', () => {
    const msa = parseMSA(`# STOCKHOLM 1.0
#=GC SS_cons <<..>>
#=GC RF      xxxxxx
#=GR a SS    <<..>>
#=GR a pAS   ...*..
a  ACGTAC
//
`)
    expect(msa.tracks.map(t => [t.id, t.name, t.data])).toEqual([
      ['seqConsensus', 'Sequence consensus', undefined],
      ['secondaryStruct', 'Secondary-structure', '<<..>>'],
      ['gc-RF', 'RF', 'xxxxxx'],
    ])
    expect(
      msa.annotations.map(a => [a.id, a.name, a.start, a.end, a.defaultOff]),
    ).toEqual([
      ['a', 'SS paired', 1, 2, true],
      ['a', 'SS paired', 5, 6, true],
      ['a', 'pAS', 4, 4, true],
    ])
    // each bracket keeps its own WUSS color under the one type
    expect(msa.annotations.slice(0, 2).map(a => a.color)).toEqual([
      'lightblue',
      'pink',
    ])
  })

  test('DSSP codes fold into helix and strand, and loops mark nothing', () => {
    const msa = parseMSA(`# STOCKHOLM 1.0
#=GR a SS    HHGTTEEC
a  ACGTACGT
//
`)
    expect(msa.annotations.map(a => [a.name, a.start, a.end])).toEqual([
      ['SS helix', 1, 2],
      ['SS helix', 3, 3],
      ['SS strand', 6, 7],
    ])
  })

  test('a #=GR run counts residues, skipping the row gaps', () => {
    expect(grRuns('HHH..EE', 'AC-DE-F')).toEqual([
      { mark: 'H', start: 1, end: 2 },
      { mark: 'E', start: 5, end: 5 },
    ])
  })

  test('reads PDB cross-references with multi-character chain ids', () => {
    expect(parseMSA(stockholm).getStructures()).toEqual({
      a: [{ pdb: '1abc', chain: 'AB', startPos: 3, endPos: 40 }],
      b: [{ pdb: '2xyz', chain: 'A', startPos: -2, endPos: 20 }],
    })
  })
})

describe('FASTA deflines', () => {
  test('a > inside a defline does not start a record', () => {
    const msa = parseMSA('>sp|P1|A x->y\nACGT\n>BRCA1 c.1799T>A\nACGA\n')
    expect(msa.getNames()).toEqual(['sp|P1|A', 'BRCA1'])
    expect(msa.getRow('BRCA1')).toBe('ACGA')
  })

  test('whitespace after the > precedes the id', () => {
    const msa = new FastaMSA('> name1\nACDE\n>name2\nFGHI\n')
    expect(msa.getNames()).toEqual(['name1', 'name2'])
    expect(msa.getRow('name1')).toBe('ACDE')
  })

  test('an empty defline names its record by position', () => {
    const msa = new FastaMSA('>\nACDE\n>x\nFGHI\n> \nKLMN\n')
    expect(msa.getNames()).toEqual(['unnamed_1', 'x', 'unnamed_3'])
    expect(msa.getRow('unnamed_3')).toBe('KLMN')
  })

  test('a tab ends the id', () => {
    const msa = parseMSA('>a\tdesc\nACGT\n>b\tdesc\nACGT\n')
    expect(msa.getNames()).toEqual(['a', 'b'])
  })

  test('names that are Object.prototype keys are ordinary rows', () => {
    const msa = parseMSA('>__proto__\nACGT\n>constructor\nAC\n')
    expect(msa.getNames()).toEqual(['__proto__', 'constructor'])
    expect(msa.getRow('__proto__')).toBe('ACGT')
    expect(msa.getWidth()).toBe(4)
    const a3m = new A3mMSA('>__proto__\nACgGT\n>b\nACGT\n')
    expect(a3m.getRow('__proto__')).toBe('ACGGT')
  })
})

describe('parseMSA input normalization', () => {
  test('sniffs past a byte order mark or leading blank lines', () => {
    const fasta = '>a\nACGT\n>b\nACGT\n'
    const stockholm = '# STOCKHOLM 1.0\na ACGT\nb ACGT\n//\n'
    for (const prefix of ['﻿', '\n\n', ' \r\n']) {
      expect(parseMSA(prefix + fasta)).toBeInstanceOf(FastaMSA)
      expect(parseMSA(prefix + stockholm).getNames()).toEqual(['a', 'b'])
    }
  })

  test('reads a ColabFold a3m, whose first line is a # header', () => {
    const msa = parseMSA(
      '#8\t1\n>101\nMKVLAAGT\n>UniRef100_A0A1\tscore\nMKVaLAAGT\n>UniRef100_B0B2\nMK-LAAgGT\n',
    )
    expect(msa).toBeInstanceOf(A3mMSA)
    expect(msa.getNames()).toEqual(['101', 'UniRef100_A0A1', 'UniRef100_B0B2'])
    expect(msa.getRow('101')).toBe('MKV.LAA.GT')
  })

  const crlfInputs = {
    clustal: `CLUSTAL W (1.83) multiple sequence alignment

seqA      ACDEFGHIKL
seqB      ACDEFGHIKM
          *********.

seqA      MNPQRSTVWY
seqB      MNPQRSTVWY
          **********
`,
    stockholm: `# STOCKHOLM 1.0
seqA ACDEFGHIKL
seqB ACDEFGHIKM
seqA MNPQRSTVWY
seqB MNPQRSTVWY
//
`,
    a3m: `>seqA
ACDEFGHIKLMNPQRSTVWY
>seqB
ACDEFGHIKMmnMNPQRSTVWY
`,
    emf: `SEQ human seqA 1 1 20 1 g1
SEQ mouse seqB 1 1 20 1 g2
DATA
AA
CC
DD
EE
FF
GG
HH
II
KK
LM
MM
NN
PP
QQ
RR
SS
TT
VV
WW
YY
//
`,
  }

  test.each(Object.entries(crlfInputs))(
    'reads %s with Windows line endings',
    (_format, text) => {
      const msa = parseMSA(text.replaceAll('\n', '\r\n'))
      expect(msa.getNames()).toEqual(['seqA', 'seqB'])
      expect(msa.getRow('seqA').replaceAll('.', '')).toBe(
        'ACDEFGHIKLMNPQRSTVWY',
      )
    },
  )

  test('reads an Ensembl Compara EMF dump past its ## header', () => {
    const dump = `##FORMAT (compara)
##DATE Sat Feb  5 23:06:39 2022
##RELEASE 106
# Alignments: 10 primates EPO

SEQ human seqA 1 1 4 1 g1
SEQ mouse seqB 1 1 4 1 g2
DATA
AA
CC
D-
EE
//
`
    const msa = parseMSA(dump)
    expect(msa).toBeInstanceOf(EmfMSA)
    expect(msa.getNames()).toEqual(['seqA', 'seqB'])
    expect(msa.getRow('seqA')).toBe('ACDE')
    expect(msa.getRow('seqB')).toBe('AC-E')
  })

  test('reads the tree of an EMF dump past its ## header', () => {
    const dump = `##FORMAT (compara)
##RELEASE 106

SEQ human seqA 1 1 4 1 g1
SEQ mouse seqB 1 1 4 1 g2
DATA
(seqA:0.1,seqB:0.2);
//
`
    expect(isEmf(dump)).toBe(true)
    expect(parseEmfTree(dump).tree).toBe('(seqA:0.1,seqB:0.2);')
  })

  test('rejects an HTML page instead of reading it as Clustal', () => {
    const page =
      '<!DOCTYPE html>\n<html><head><title>404 Not Found</title></head>\n<body>Not found</body></html>\n'
    expect(() => parseMSA(page)).toThrow(/HTML page/)
  })
})

test('each parser counts the records a repeated name leaves out', () => {
  const repeats = (text: string) => [...parseMSA(text).repeatedNames]
  expect(repeats('>a x\nAC\n>a y\nAD\n>a z\nAE\n>b\nAC')).toEqual([['a', 2]])
  expect(repeats('>a\nACde\n>a\nAC\n>b\nAC')).toEqual([['a', 1]])
  expect(repeats('>a\nAC\n>b\nAC')).toEqual([])
})
