"""react-msaview as a notebook widget.

The traits are the viewer's `MSAViewer` props in snake case, documented in
https://github.com/GMOD/JBrowseMSA/blob/main/USAGE.md, and `highlights` and
`column_tracks` take the JSON shapes in docs/layers.md there::

    from jbrowsemsa import MSAView

    MSAView(msa="globin.aln", tree="globin.nh", hide_header=True)

A `row_panels` record draws beside the tree. `mark="features"` draws the spans
the GFF carries as arrows in a column of their own, over each row's residue
positions and aligned on one gene, which needs no alignment at all::

    MSAView(
        tree="marker.nh",
        gff="neighborhoods.gff",
        row_panels=[
            {
                "mark": "features",
                "coordinates": "sequence",
                "width": 320,
                "name": "neighborhood",
                "encoding": {
                    "color": {"field": "Name", "scale": {"scheme": "set1"}},
                    "text": {"field": "Name"},
                },
                "transform": [{"type": "align", "on": "genE"}],
            }
        ],
    )
"""

from __future__ import annotations

import os
import warnings
from pathlib import Path
from typing import Any, Callable, Sequence

import anywidget
import traitlets

from ._convert import column_track, features, gff_text, msa_text, tree_text
from ._save import save as _save

__all__ = ["MSAView"]

# each 11.x keyword argument, the prop the viewer lifts from it, and the 12.0
# argument holding it
_RETIRED = {
    "residue_color": ("residueColor", "residues"),
    "encodings": ("encodings", "labels, branches, nodes, encoding and rows"),
    "row_transform": ("rowTransform", "rows and facet"),
    "tree_order": ("treeOrder", "rows"),
    "tree_root": ("treeRoot", "rows"),
    "draw_tree": ("drawTree", "branches"),
    "show_branch_len": ("showBranchLen", "branches"),
}


def _retired_prop(name: str) -> str:
    prop, spelling = _RETIRED[name]
    warnings.warn(
        f"{name} is the 11.x spelling of {spelling}, and the viewer reads it there",
        DeprecationWarning,
        stacklevel=3,
    )
    return prop


class _Document(traitlets.Unicode):
    """A text trait that also accepts what `convert` turns into text."""

    def __init__(self, convert: Callable[[Any], str], **kwargs: Any) -> None:
        self._convert = convert
        super().__init__("", **kwargs)

    def validate(self, obj: Any, value: Any) -> str:
        return super().validate(obj, self._convert(value))


class _ColumnTracks(traitlets.List):
    def validate(self, obj: Any, value: Any) -> list[dict[str, Any]]:
        return super().validate(obj, [column_track(t) for t in value])


class _Features(traitlets.List):
    def validate(self, obj: Any, value: Any) -> list[dict[str, Any]]:
        return super().validate(obj, features(value))


class MSAView(anywidget.AnyWidget):
    _esm = Path(__file__).parent / "static" / "widget.js"

    msa = _Document(msa_text).tag(sync=True)
    tree = _Document(tree_text).tag(sync=True)
    gff = _Document(gff_text).tag(sync=True)
    msa_url = traitlets.Unicode("").tag(sync=True)
    tree_url = traitlets.Unicode("").tag(sync=True)
    gff_url = traitlets.Unicode("").tag(sync=True)
    # a JBrowse FileLocation dict, such as {"uri": ..., "locationType":
    # "UriLocation"}, which wins over the URL
    msa_filehandle = traitlets.Dict(default_value=None, allow_none=True).tag(sync=True)
    tree_filehandle = traitlets.Dict(default_value=None, allow_none=True).tag(sync=True)
    gff_filehandle = traitlets.Dict(default_value=None, allow_none=True).tag(sync=True)

    # the residues, {"encoding": {"fill", "color"}}: "fill" paints each cell
    # and "color" each letter, each {"scale"} with "scale" {"scheme": name} or
    # {"domain": letters, "range": colors}. A "fill" writing no "field" reads
    # "feature", which gives the cells to the feature marks while one draws a
    # feature, and {"field": "letter"} keeps the residue colors in every cell
    residues = traitlets.Dict(default_value=None, allow_none=True).tag(sync=True)
    height = traitlets.Int(None, allow_none=True).tag(sync=True)
    col_width = traitlets.Float(None, allow_none=True).tag(sync=True)
    row_height = traitlets.Float(None, allow_none=True).tag(sync=True)
    allowed_gappyness = traitlets.Float(None, allow_none=True).tag(sync=True)
    highlights = traitlets.List(traitlets.Dict()).tag(sync=True)
    # features on the rows as data, drawn with the GFF's: a list of
    # {row, start, end, ...} dicts or a DataFrame with those columns
    features = _Features(traitlets.Dict()).tag(sync=True)
    highlight_columns = traitlets.List(traitlets.Int()).tag(sync=True)
    # clades of the tree with a mark over them or an op on their node, keyed
    # by tip names
    clades = traitlets.List(traitlets.Dict()).tag(sync=True)
    column_tracks = _ColumnTracks(traitlets.Dict()).tag(sync=True)
    residue_mappings = traitlets.List(traitlets.Dict()).tag(sync=True)
    # the coordinates each row's residues are numbered in, {"row", "start",
    # "name"}: residue 1 of the row is position "start" of "name"
    row_coordinates = traitlets.List(traitlets.Dict()).tag(sync=True)
    # extra fields per row name, which labels, branches, rows["color"] and
    # the row panels read
    row_data = traitlets.Dict(traitlets.Dict()).tag(sync=True)
    # the tip labels: {"encoding": {"color", "text"}}, where color is a color
    # object over a row_data field or {"value"}, and text is {"field"}
    labels = traitlets.Dict(default_value=None, allow_none=True).tag(sync=True)
    # the tree's edges: {"show", "lengths", "encoding": {"color"}}, where
    # show False leaves a labels-only gutter, lengths False draws a
    # cladogram, and color reads a row_data field
    branches = traitlets.Dict(default_value=None, allow_none=True).tag(sync=True)
    # the tree's internal nodes: {"show", "labels": {"show"}, "encoding":
    # {"color"}}, where color reads the nodes' "support"
    nodes = traitlets.Dict(default_value=None, allow_none=True).tag(sync=True)
    # what every feature mark, features panel and features track reads where
    # it names none: {"color", "text"} over the features' fields
    encoding = traitlets.Dict(default_value=None, allow_none=True).tag(sync=True)
    # panels between the tree and the alignment: a colored cell per row, or
    # the GFF's spans as arrows
    row_panels = traitlets.List(traitlets.Dict()).tag(sync=True)
    # the row axis: {"filter": [...], "sort": [...], "color", "tree": {"order",
    # "root"}}. sort lists row names, which lead, and {"field", "order"} keys;
    # color washes each row; tree.root is "midpoint" or {"outgroup": [tip
    # names]}
    rows = traitlets.Dict(default_value=None, allow_none=True).tag(sync=True)
    # bands of rows by a row_data field: the field name, or {"field", "sort"}
    facet = traitlets.Union(
        [traitlets.Unicode(), traitlets.Dict()],
        default_value=None,
        allow_none=True,
    ).tag(sync=True)
    # the feature marks drawn over the alignment's cells, each
    # {"mark": "features" or {"type": "features", "height"}, "filter",
    # "encoding", "position"}; None draws one
    # over every feature, and [] draws none
    marks = traitlets.List(traitlets.Dict(), default_value=None, allow_none=True).tag(sync=True)
    relative_to = traitlets.Unicode(None, allow_none=True).tag(sync=True)
    region = traitlets.Dict(default_value=None, allow_none=True).tag(sync=True)
    # the selected block, {"start", "end"} columns and "rows" by name: set it
    # from Python, and read back what the person selected in the viewer
    selection = traitlets.Dict(default_value=None, allow_none=True).tag(sync=True)
    # hide every column outside the selection
    trim_to_selection = traitlets.Bool(False).tag(sync=True)
    tree_area_width = traitlets.Float(None, allow_none=True).tag(sync=True)
    hide_header = traitlets.Bool(False).tag(sync=True)
    # "auto" follows the notebook's light or dark theme; a dict is MUI theme
    # options merged over the JBrowse theme
    theme = traitlets.Union(
        [traitlets.Enum(["auto", "light", "dark"]), traitlets.Dict()],
        default_value="auto",
    ).tag(sync=True)

    # set by the viewer: the cell a click pinned, and the alignment columns on
    # screen once a scroll or zoom settles, both 1-based. Hover stays in the
    # browser, since a message per pointer move would flood the kernel.
    clicked = traitlets.Dict(default_value=None, allow_none=True, read_only=True).tag(sync=True)
    viewport = traitlets.Dict(default_value=None, allow_none=True, read_only=True).tag(sync=True)

    # the 11.x keyword arguments by their prop names, which the viewer reads
    # into the 12.0 props
    _retired = traitlets.Dict().tag(sync=True)

    def __init__(self, msa: Any = None, tree: Any = None, **kwargs: Any) -> None:
        retired = {_retired_prop(name): kwargs.pop(name) for name in _RETIRED if name in kwargs}
        super().__init__(msa=msa, tree=tree, _retired=retired, **kwargs)

    def __setattr__(self, name: str, value: Any) -> None:
        if name in _RETIRED:
            self._retired = {**self._retired, _retired_prop(name): value}
        else:
            super().__setattr__(name, value)

    def save(
        self,
        path: str | os.PathLike[str],
        width: int = 1200,
        scale: float | None = None,
        cli: str | Sequence[str] | None = None,
    ) -> Path:
        """Draw the viewer to a .svg, .png or .pdf file with
        `react-msaview-cli export-svg --props`, which draws the entire
        alignment. `width` sizes the tree and label area beside it, `scale`
        sets a PNG's pixels per SVG unit (2 by default), and `cli` is the
        command that runs the CLI, `npx --yes react-msaview-cli` by default.
        PNG and PDF need rsvg-convert from librsvg."""
        return _save(self, path, width=width, scale=scale, cli=cli)
