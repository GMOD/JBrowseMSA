import json
import re
from pathlib import Path

import pytest
import traitlets

from jbrowsemsa import MSAView

SRC = Path(__file__).resolve().parents[1] / "src" / "render.ts"


def synced_traits():
    return {n for n in MSAView.class_own_traits(sync=True) if not n.startswith("_")}


def test_defaults_leave_every_prop_to_the_viewer():
    view = MSAView()
    assert {n: getattr(view, n) for n in synced_traits()} == {
        "msa": "",
        "tree": "",
        "gff": "",
        "msa_url": "",
        "tree_url": "",
        "gff_url": "",
        "msa_filehandle": None,
        "tree_filehandle": None,
        "gff_filehandle": None,
        "residues": None,
        "height": None,
        "col_width": None,
        "row_height": None,
        "allowed_gappyness": None,
        "highlights": [],
        "features": [],
        "highlight_columns": [],
        "clades": [],
        "column_tracks": [],
        "residue_mappings": [],
        "row_coordinates": [],
        "row_data": {},
        "labels": None,
        "branches": None,
        "nodes": None,
        "encoding": None,
        "row_panels": [],
        "rows": None,
        "facet": None,
        "marks": None,
        "relative_to": None,
        "region": None,
        "selection": None,
        "trim_to_selection": False,
        "tree_area_width": None,
        "hide_header": False,
        "theme": "auto",
        "clicked": None,
        "viewport": None,
    }
    json.dumps({n: getattr(view, n) for n in synced_traits()})


def test_the_front_end_reads_the_traits_python_declares():
    source = SRC.read_text()
    inputs = set(re.findall(r"^  '([a-z_]+)',$", source, re.MULTILINE))
    read = set(re.findall(r"model\.get\('([a-z_]+)'\)", source))
    reported = set(re.findall(r"report\(model, '([a-z_]+)'", source))
    assert inputs == synced_traits() - {"clicked", "viewport"}
    assert read <= inputs | {"_retired"}
    assert reported == {"clicked", "viewport", "selection"}


def test_read_back_traits_refuse_assignment_from_python():
    view = MSAView()
    with pytest.raises(traitlets.TraitError):
        view.clicked = {"column": 1}


def test_selection_is_set_from_python_and_cleared_with_none():
    view = MSAView(selection={"start": 3, "end": 9, "rows": ["a", "b"]})
    assert view.selection == {"start": 3, "end": 9, "rows": ["a", "b"]}
    view.selection = None
    assert view.selection is None


def test_theme_takes_a_mode_or_theme_options():
    assert MSAView(theme="dark").theme == "dark"
    options = {"palette": {"primary": {"main": "#6a51a3"}}}
    assert MSAView(theme=options).theme == options
    with pytest.raises(traitlets.TraitError):
        MSAView(theme="sepia")


def test_residues_takes_the_part():
    scheme = {"encoding": {"fill": {"field": "letter", "scale": {"scheme": "clustal"}}}}
    assert MSAView(residues=scheme).residues == scheme
    letters = {
        "encoding": {
            "fill": {"field": "letter", "scale": {"scheme": "clustal"}},
            "color": {"field": "letter", "scale": {"domain": ["K"], "range": ["#1f77b4"]}},
        }
    }
    assert MSAView(residues=letters).residues == letters
    with pytest.raises(traitlets.TraitError):
        MSAView(residues="clustal")


def test_positional_msa_and_tree():
    view = MSAView(">a\nMK\n", "(a);")
    assert (view.msa, view.tree) == (">a\nMK\n", "(a);")


def test_facet_takes_a_field_name_or_an_object():
    view = MSAView(facet="host")
    assert view.facet == "host"
    view.facet = {"field": "host", "sort": ["duck"]}
    assert view.facet == {"field": "host", "sort": ["duck"]}
    with pytest.raises(traitlets.TraitError):
        view.facet = 3


@pytest.mark.parametrize(
    "name, prop, value",
    [
        ("residue_color", "residueColor", {"field": "residue", "scale": {"scheme": "clustal"}}),
        ("encodings", "encodings", [{"channel": "tipLabel", "field": "clade"}]),
        ("row_transform", "rowTransform", {"filter": [{"field": "clade", "valid": True}]}),
        ("tree_order", "treeOrder", "ladderize"),
        ("tree_root", "treeRoot", "midpoint"),
        ("draw_tree", "drawTree", False),
        ("show_branch_len", "showBranchLen", False),
    ],
)
def test_an_11x_keyword_argument_reaches_the_viewer_under_its_prop_name(name, prop, value):
    with pytest.warns(DeprecationWarning, match=f"{name} is the 11.x spelling"):
        view = MSAView(**{name: value})
    assert view._retired == {prop: value}


def test_an_assignment_to_an_11x_name_reaches_the_viewer_under_its_prop_name():
    with pytest.warns(DeprecationWarning, match="draw_tree is the 11.x spelling"):
        view = MSAView(draw_tree=False)
    with pytest.warns(DeprecationWarning, match="tree_order is the 11.x spelling"):
        view.tree_order = "ladderize"
    with pytest.warns(DeprecationWarning, match="draw_tree is the 11.x spelling"):
        view.draw_tree = True
    assert view._retired == {"drawTree": True, "treeOrder": "ladderize"}
