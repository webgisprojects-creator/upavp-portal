"""Split every labelled style into a GEOMETRY style (no text) and a LABELS style (text only).

    python geoserver/tools/split_label_styles.py

Why: the dashboard draws each layer as its own picture, and a label that is part of its layer's picture is covered by anything
drawn above it (a boundary, a road, another fill). The fix every GIS follows is to draw ALL labels together, last, on top of all
geometry, so the map server can also keep them from colliding. So each layer has three styles:
    <name>          geometry + labels (the layer's default: what QGIS and any other client sees)
    <name>_geom     geometry only      (what the dashboard draws, in the layer order)
    <name>_labels   text only          (what the dashboard draws once, on top, for all layers together)
Run after the make_*.mjs generators; publish-styles.py uploads them.
"""
import copy
import os
import xml.etree.ElementTree as ET

HERE = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'styles', 'planning')
SLD, OGC = 'http://www.opengis.net/sld', 'http://www.opengis.net/ogc'
ET.register_namespace('', SLD)
ET.register_namespace('ogc', OGC)
ET.register_namespace('xlink', 'http://www.w3.org/1999/xlink')
q = lambda tag: '{%s}%s' % (SLD, tag)
SYMBOLIZERS = {q(t) for t in ('PolygonSymbolizer', 'LineSymbolizer', 'PointSymbolizer', 'RasterSymbolizer', 'TextSymbolizer')}

# style -> which of its text rules the shared labels style is built from
SPLIT = [
    'vrindavan_layout_default', 'vrindavan_layout_type', 'vrindavan_layout_status', 'vrindavan_layout_status_use', 'vrindavan_layout_scheme', 'vrindavan_layout_outline',
    'vr_roads', 'vr_sector_boundary', 'vr_village_boundary', 'vr_scheme_boundary', 'vr_cadastral_village', 'vr_landuse', 'masterplan2031_lucknow_v2',
]
LABELS_ONLY_ONE = {  # all plot styles share one label style
    'vrindavan_layout_default': 'vrindavan_layout_labels',
}

# Label priority: when two names want the same place, the higher number stays. Scheme and sector names are the frame everyone
# reads first, then villages, then road names and plot numbers; road widths and gata numbers are detail and give way.
PRIORITY = [('vr_scheme_boundary', 1000), ('vr_sector_boundary', 900), ('vr_village_boundary', 800), ('vr_roads', 600), ('vrindavan_layout', 500),
            ('vr_landuse', 450), ('masterplan', 400), ('vr_cadastral', 300)]

def add_priority(tree, style_name):
    base = next((value for key, value in PRIORITY if style_name.startswith(key)), 100)
    for rule in tree.iter(q('Rule')):
        name = (rule.find(q('Name')).text or '') if rule.find(q('Name')) is not None else ''
        for text in rule.findall(q('TextSymbolizer')):
            value = 200 if 'width' in name.lower() else base
            if text.find(q('Priority')) is not None:
                continue
            node = ET.Element(q('Priority')); node.text = str(value)
            first_option = next((i for i, child in enumerate(text) if child.tag == q('VendorOption')), len(text))
            text.insert(first_option, node)

def has_text(rule):
    return rule.find(q('TextSymbolizer')) is not None

def variant(root, keep_text):
    """A copy of the style with only the text symbolizers (keep_text) or none of them."""
    tree = copy.deepcopy(root)
    for user_style in tree.iter(q('UserStyle')):
        for fts in list(user_style.findall(q('FeatureTypeStyle'))):
            for rule in list(fts.findall(q('Rule'))):
                for sym in list(rule):
                    if sym.tag in SYMBOLIZERS and (sym.tag == q('TextSymbolizer')) != keep_text:
                        rule.remove(sym)
                if not any(child.tag in SYMBOLIZERS for child in rule):
                    fts.remove(rule)
            if not fts.findall(q('Rule')):
                user_style.remove(fts)
    return tree

def write(tree, name, title_suffix):
    user_style = next(tree.iter(q('UserStyle')))
    user_style.find(q('Name')).text = name
    title = user_style.find(q('Title'))
    if title is not None:
        title.text = (title.text or name) + title_suffix
    path = os.path.join(HERE, name + '.sld')
    ET.ElementTree(tree).write(path, encoding='utf-8', xml_declaration=True)
    print('written', name)

for name in SPLIT:
    root = ET.parse(os.path.join(HERE, name + '.sld')).getroot()
    write(variant(root, keep_text=False), name + '_geom', ' (shapes only)')
    shared = LABELS_ONLY_ONE.get(name)
    if shared or name not in ('vrindavan_layout_type', 'vrindavan_layout_status', 'vrindavan_layout_scheme', 'vrindavan_layout_outline'):
        labels = variant(root, keep_text=True)
        add_priority(labels, name)
        write(labels, shared or name + '_labels', ' (names only)')
