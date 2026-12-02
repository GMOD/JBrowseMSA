import { when } from 'mobx'

import { defaultHeight, resizeHandleWidth } from './constants.ts'
import { mount } from './mount.tsx'

import type { MSAViewerProps } from './components/MSAViewer.tsx'
import type { MsaViewModel } from './model.ts'
import type { MountedViewer } from './mount.tsx'
import type { Cell, Highlight, MsaSelection, Viewport } from './types.ts'

type ElementData = Pick<
  MSAViewerProps,
  | 'msa'
  | 'tree'
  | 'gff'
  | 'features'
  | 'residues'
  | 'highlights'
  | 'columnTracks'
  | 'residueMappings'
  | 'selection'
>

const dataProperties = [
  'msa',
  'tree',
  'gff',
  'features',
  'residues',
  'highlights',
  'columnTracks',
  'residueMappings',
] as const satisfies (keyof ElementData)[]

interface NightingaleManager extends HTMLElement {
  register: (element: HTMLElement) => void
  unregister: (element: HTMLElement) => void
}

const ownAttributes = [
  'msa-url',
  'tree-url',
  'gff-url',
  'color-scheme',
  'height',
  'hide-header',
  'theme',
  'reference-row',
  'tree-area-width',
  'loading',
] as const

// how far outside the viewport a lazy element starts mounting, so the viewer
// is drawing by the time the reader scrolls to it
const lazyMargin = '200px'

// the attributes a <nightingale-manager> writes on the elements it holds
const nightingaleAttributes = ['display-start', 'display-end', 'highlight']

function schemeResidues(element: HTMLElement) {
  const scheme = element.getAttribute('color-scheme')
  return scheme === null
    ? undefined
    : { encoding: { fill: { field: 'letter' as const, scale: { scheme } } } }
}

function numberAttribute(value: string | null | undefined) {
  const n = value ? Number(value) : Number.NaN
  return Number.isFinite(n) ? n : undefined
}

// Nightingale writes a highlight as "start:end,start:end", 1-based inclusive
function parseHighlight(value: string | null, row?: string): Highlight[] {
  return (value ?? '').split(',').flatMap(span => {
    const [start, end] = span.split(':').map(numberAttribute)
    return start === undefined ? [] : [{ row, start, end: end ?? start }]
  })
}

function residueAtColumn(model: MsaViewModel, row: string, column: number) {
  const visible = model.globalColToVisibleCol(column - 1)
  return visible === undefined
    ? undefined
    : model.visibleColToSeqPosOneBased(row, visible)
}

// the first and last residues of `row` inside the viewport's columns
function residueRange(model: MsaViewModel, row: string, viewport: Viewport) {
  let start: number | undefined
  let end: number | undefined
  for (let c = viewport.startColumn; c <= viewport.endColumn && !start; c++) {
    start = residueAtColumn(model, row, c)
  }
  for (let c = viewport.endColumn; c >= viewport.startColumn && !end; c--) {
    end = residueAtColumn(model, row, c)
  }
  return start && end ? { start, end } : undefined
}

/**
 * Registers a custom element that renders MSAViewer, for pages with no React.
 * Attributes: msa-url, tree-url, gff-url, color-scheme, height, hide-header,
 * theme, tree-area-width, reference-row and loading. Properties: msa, tree and
 * gff text, features, residues, highlights, columnTracks, residueMappings
 * and selection. The color-scheme attribute names a built-in scheme, the
 * residues property's `encoding.fill.scale.scheme`, and the property wins
 * over it while set. The 11.x residueColor property lifts into residues as an
 * MSAViewer prop does, and wins over the attribute while set. Events:
 * cell-hover, cell-click, viewport-change and selection-change, each with the
 * MSAViewer callback's value as detail.
 *
 * `loading="lazy"` mounts the viewer once the element comes within 200 pixels
 * of the viewport, as `<img loading="lazy">` loads its image. Until then the
 * element shows its own children, such as an `<img>` of the first frame, and
 * reserves the viewer's height.
 *
 * Inside a <nightingale-manager>, the element registers with it and speaks its
 * protocol: it follows the display-start, display-end and highlight attributes
 * the manager writes, and reports its own range and hovered residue as change
 * events. Positions are residues of reference-row, or columns without one.
 */
export function defineMsaElement(tagName = 'jbrowse-msa') {
  const existing = customElements.get(tagName)
  if (existing) {
    return existing
  }

  class MsaElement extends HTMLElement {
    static observedAttributes = [...ownAttributes, ...nightingaleAttributes]

    #viewer?: MountedViewer
    #nearby?: IntersectionObserver
    #model?: MsaViewModel
    #manager?: NightingaleManager
    #cancelRange?: () => void
    #rangePending = false
    #reported?: { start: number; end: number }
    #data: ElementData = {}
    #residueColor: unknown

    declare msa: ElementData['msa']
    declare tree: ElementData['tree']
    declare gff: ElementData['gff']
    declare features: ElementData['features']
    declare residues: ElementData['residues']
    declare highlights: ElementData['highlights']
    declare columnTracks: ElementData['columnTracks']
    declare residueMappings: ElementData['residueMappings']

    static {
      for (const key of dataProperties) {
        Object.defineProperty(MsaElement.prototype, key, {
          configurable: true,
          get(this: MsaElement) {
            return this.#data[key]
          },
          set(this: MsaElement, value: ElementData[typeof key]) {
            this.#setData({ [key]: value })
          },
        })
      }
    }

    get residueColor() {
      return this.#residueColor
    }
    set residueColor(value: unknown) {
      this.#residueColor = value
      this.#viewer?.update(this.#props())
    }

    // the viewer's selection, which the reader's drags change
    get selection() {
      return this.#model ? this.#model.selection : this.#data.selection
    }
    set selection(value: MsaSelection | undefined) {
      this.#setData({ selection: value })
    }

    get #referenceRow() {
      return this.getAttribute('reference-row') ?? undefined
    }

    #setData(data: ElementData) {
      this.#data = { ...this.#data, ...data }
      this.#viewer?.update(this.#props())
    }

    #props(): MSAViewerProps {
      const theme = this.getAttribute('theme')
      const residueColor = this.#residueColor
      return {
        ...this.#data,
        ...(residueColor === undefined ? {} : { residueColor }),
        msaUrl: this.getAttribute('msa-url') ?? undefined,
        treeUrl: this.getAttribute('tree-url') ?? undefined,
        gffUrl: this.getAttribute('gff-url') ?? undefined,
        residues:
          this.#data.residues ??
          (residueColor === undefined ? schemeResidues(this) : undefined),
        height: numberAttribute(this.getAttribute('height')),
        treeAreaWidth: numberAttribute(this.getAttribute('tree-area-width')),
        hideHeader: this.hasAttribute('hide-header'),
        theme: theme === 'dark' ? 'dark' : 'light',
        onCellHover: cell => {
          this.#emit('cell-hover', cell)
          this.#reportHover(cell)
        },
        onCellClick: cell => {
          this.#emit('cell-click', cell)
        },
        onViewportChange: viewport => {
          this.#emit('viewport-change', viewport)
          this.#reportRange(viewport)
        },
        onSelectionChange: selection => {
          this.#emit('selection-change', selection)
        },
        onModel: model => {
          this.#model = model
          this.#followRange()
          this.#followHighlight()
        },
      }
    }

    #emit(type: string, detail: unknown) {
      this.dispatchEvent(new CustomEvent(type, { detail }))
    }

    #nightingaleChange(detail: Record<string, unknown>) {
      if (this.#manager) {
        this.dispatchEvent(
          new CustomEvent('change', {
            detail,
            bubbles: true,
            cancelable: true,
          }),
        )
      }
    }

    #reportHover(cell: Cell | undefined) {
      const model = this.#model
      const row = this.#referenceRow
      const position =
        cell && model && row
          ? residueAtColumn(model, row, cell.column)
          : cell?.column
      this.#nightingaleChange({
        type: 'highlight',
        value: position === undefined ? null : `${position}:${position}`,
      })
    }

    #reportRange(viewport: Viewport | undefined) {
      const model = this.#model
      const row = this.#referenceRow
      if (!viewport || !model) {
        return
      }
      const range = row
        ? residueRange(model, row, viewport)
        : { start: viewport.startColumn, end: viewport.endColumn }
      const shownStart = numberAttribute(this.getAttribute('display-start'))
      const shownEnd = numberAttribute(this.getAttribute('display-end'))
      // a range the manager just wrote comes back within a column of itself,
      // since the viewer shows whole columns
      const echo =
        range &&
        shownStart !== undefined &&
        shownEnd !== undefined &&
        Math.abs(range.start - shownStart) <= 1 &&
        Math.abs(range.end - shownEnd) <= 1
      if (range && !echo) {
        this.#reported = range
        this.#nightingaleChange({
          'display-start': range.start,
          'display-end': range.end,
        })
      }
    }

    #followRange() {
      const model = this.#model
      const start = numberAttribute(this.getAttribute('display-start'))
      const end = numberAttribute(this.getAttribute('display-end'))
      const reported = this.#reported
      // the manager writes the range this element reported back onto it, and
      // zooming to it again would snap the reader's own zoom to whole residues
      if (reported && reported.start === start && reported.end === end) {
        return
      }
      this.#cancelRange?.()
      if (model && start !== undefined && end !== undefined) {
        const row = this.#referenceRow
        this.#cancelRange = when(
          () => model.viewInitialized && model.numColumns > 0,
          () => {
            model.zoomToRegion({ row, start, end })
          },
        )
      }
    }

    #followHighlight() {
      const spans = parseHighlight(
        this.getAttribute('highlight'),
        this.#referenceRow,
      )
      if (spans.length) {
        this.#model?.applyHighlight('nightingale', spans)
      } else {
        this.#model?.clearHighlight('nightingale')
      }
    }

    connectedCallback() {
      if (!this.style.display) {
        this.style.display = 'block'
      }
      if (this.#lazy) {
        const height =
          numberAttribute(this.getAttribute('height')) ?? defaultHeight
        this.style.minHeight = `${height + resizeHandleWidth}px`
        this.#nearby = new IntersectionObserver(
          entries => {
            if (entries.some(entry => entry.isIntersecting)) {
              this.#mount()
            }
          },
          { rootMargin: lazyMargin },
        )
        this.#nearby.observe(this)
      } else {
        this.#mount()
      }
      const manager = this.closest<NightingaleManager>('nightingale-manager')
      if (manager) {
        void customElements.whenDefined('nightingale-manager').then(() => {
          if (this.isConnected) {
            this.#manager = manager
            manager.register(this)
          }
        })
      }
    }

    get #lazy() {
      return (
        this.getAttribute('loading') === 'lazy' &&
        typeof IntersectionObserver !== 'undefined'
      )
    }

    #mount() {
      this.#nearby?.disconnect()
      this.#nearby = undefined
      this.#viewer ??= mount(this, this.#props())
    }

    disconnectedCallback() {
      this.#nearby?.disconnect()
      this.#nearby = undefined
      this.#manager?.unregister(this)
      this.#manager = undefined
      this.#cancelRange?.()
      this.#viewer?.destroy()
      this.#viewer = undefined
      this.#model = undefined
    }

    attributeChangedCallback(name: string) {
      if (name === 'display-start' || name === 'display-end') {
        // the manager writes the two attributes one after the other, and a
        // zoom between them reports a range that overwrites the second
        if (!this.#rangePending) {
          this.#rangePending = true
          queueMicrotask(() => {
            this.#rangePending = false
            this.#followRange()
          })
        }
      } else if (name === 'highlight') {
        this.#followHighlight()
      } else if (name === 'loading') {
        if (this.#nearby && !this.#lazy) {
          this.#mount()
        }
      } else {
        this.#viewer?.update(this.#props())
      }
    }
  }

  customElements.define(tagName, MsaElement)
  return MsaElement
}
