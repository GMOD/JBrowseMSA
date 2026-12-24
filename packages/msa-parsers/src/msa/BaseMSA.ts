import type { Annotation, MSATrack, NodeWithIds } from '../types.ts'

export default abstract class BaseMSA {
  protected rows = new Map<string, string>()
  /** each name later records repeat, and how many of them are left out */
  readonly repeatedNames = new Map<string, number>()
  private names: string[]
  private width?: number

  /**
   * A repeated name keeps its first row: names index the rows, so listing the
   * name twice would render a phantom duplicate row.
   */
  constructor(rows: Iterable<readonly [string, string]>) {
    for (const [name, seq] of rows) {
      if (this.rows.has(name)) {
        this.addRepeats(name, 1)
      } else {
        this.rows.set(name, seq)
      }
    }
    this.names = [...this.rows.keys()]
  }

  protected addRepeats(name: string, count: number) {
    this.repeatedNames.set(name, (this.repeatedNames.get(name) ?? 0) + count)
  }

  getRow(name: string): string {
    return this.rows.get(name) ?? ''
  }

  getNames(): string[] {
    return this.names
  }

  /**
   * Column count of the alignment: the length of its widest row, since a
   * hand-edited fasta or some aligners leave rows short. The viewer's gap
   * analysis counts columns the same way.
   */
  getWidth(): number {
    this.width ??= this.getNames().reduce(
      (max, name) => Math.max(max, this.getRow(name).length),
      0,
    )
    return this.width
  }

  getTree(): NodeWithIds {
    // apart from every row's id, or hiding a row named root would fold them all
    let id = 'root'
    while (this.rows.has(id)) {
      id = `_${id}`
    }
    return {
      id,
      name: id,
      noTree: true,
      children: this.getNames().map(name => ({
        id: name,
        children: [],
        name,
      })),
    }
  }

  getRowData(
    _name: string,
  ): { name?: string; accession?: string; dbxref?: string } | undefined {
    return undefined
  }

  getStructures(): Record<string, unknown> {
    return {}
  }

  getHeader(): Record<string, unknown> {
    return {}
  }

  get alignmentNames(): string[] {
    return []
  }

  get seqConsensus(): string | undefined {
    return undefined
  }

  get secondaryStructureConsensus(): string | undefined {
    return undefined
  }

  get tracks(): MSATrack[] {
    return []
  }

  /** per-row annotations the file carries inline, such as Stockholm #=GR */
  get annotations(): Annotation[] {
    return []
  }
}
