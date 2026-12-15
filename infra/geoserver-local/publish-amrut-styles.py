# Publish FOUR NEW styles (AMRUT colours) and the pattern pictures they use (workspace Planning, styles/amrut/<code>.png): masterplan2031_lucknow_amrut(_geom) and vr_landuse_amrut(_geom). Nothing else is touched:
# no live style is replaced, no layer's default style changes, the labels styles stay. Each new style is only OFFERED on its layer.
# After it is published and the pictures look right, set AMRUT_STYLES = true in apps/dashboard/src/config/amrutStyles.js and release.
# Undo: set AMRUT_STYLES back to false, then delete the four styles (GeoServer admin: Styles, or REST DELETE /rest/workspaces/Planning/styles/<name>).
#
#   scp -r geoserver/amrut/tiles db-primary:/tmp/upavp_styles/   (only the pictures the Masterplan style names are uploaded)
#   scp geoserver/styles/planning/{masterplan2031_lucknow_amrut,masterplan2031_lucknow_amrut_geom,vr_landuse_amrut,vr_landuse_amrut_geom}.sld infra/geoserver-local/publish-amrut-styles.py db-primary:/tmp/upavp_styles/
#   ssh db-primary "cd /tmp/upavp_styles && sudo python3 publish-amrut-styles.py"
import base64, json, os, urllib.error, urllib.parse, urllib.request

GS = 'http://127.0.0.1:8081/geoserver'
HERE = os.path.dirname(os.path.abspath(__file__))
PLAN = [('Planning:masterplan_2031_lucknow', ['masterplan2031_lucknow_amrut', 'masterplan2031_lucknow_amrut_geom'], 'masterplan2031_lucknow_v2_geom', 'masterplan2031_lucknow_amrut_geom', '80.9500,26.7500,80.9700,26.7700'),
        ('Planning:vrindavan_landuse', ['vr_landuse_amrut', 'vr_landuse_amrut_geom'], 'vr_landuse_geom', 'vr_landuse_amrut_geom', '80.9600,26.7550,80.9700,26.7650')]
cred = dict(l.split(None, 1) for l in open('/root/upavp_geo_setup/geoserver_admin.txt').read().splitlines() if l.startswith(('user:', 'password:')))
AUTH = 'Basic ' + base64.b64encode(('%s:%s' % (cred['user:'].strip(), cred['password:'].strip())).encode()).decode()

def call(method, path, body=None, ctype=None):
    req = urllib.request.Request(GS + path, data=body, method=method,
                                 headers={'Authorization': AUTH, 'Accept': 'application/json', **({'Content-Type': ctype} if ctype else {})})
    try:
        r = urllib.request.urlopen(req, timeout=90)
        return r.status, r.read()
    except urllib.error.HTTPError as e:
        return e.code, e.read()

def picture(layer, style, bbox):
    q = urllib.parse.urlencode(dict(SERVICE='WMS', VERSION='1.1.1', REQUEST='GetMap', FORMAT='image/png', LAYERS=layer, STYLES=style,
                                    WIDTH=512, HEIGHT=512, SRS='EPSG:4326', BBOX=bbox))
    r = urllib.request.urlopen(urllib.request.Request(GS + '/Planning/wms?' + q, headers={'Authorization': AUTH}), timeout=120)
    return r.headers.get('content-type', ''), r.read()

# the pattern pictures: the symbols of the standard, one file per sub-class that has a pattern (resource folder of the workspace's styles)
import re
used = sorted(set(re.findall(r'amrut/([0-9a-z-]+)\.png', ''.join(open(os.path.join(HERE, f + '.sld'), encoding='utf-8').read() for f in ('masterplan2031_lucknow_amrut_geom', 'vr_landuse_amrut_geom')))))
for code in used:
    png = open(os.path.join(HERE, 'tiles', code + '.png'), 'rb').read()
    status = call('PUT', '/rest/resource/workspaces/Planning/styles/amrut/%s.png' % code, png, 'image/png')[0]
    if status not in (200, 201):
        raise SystemExit('picture upload failed: %s HTTP %s' % (code, status))
print('uploaded', len(used), 'pattern pictures')
for layer, names, live_style, new_style, bbox in PLAN:
    for name in names:
        sld = open(os.path.join(HERE, name + '.sld'), 'rb').read()
        exists = call('GET', '/rest/workspaces/Planning/styles/%s.json' % name)[0] == 200
        code = call('PUT', '/rest/workspaces/Planning/styles/' + name, sld, 'application/vnd.ogc.sld+xml')[0] if exists else \
            call('POST', '/rest/workspaces/Planning/styles?name=' + name, sld, 'application/vnd.ogc.sld+xml')[0]
        if code not in (200, 201):
            raise SystemExit('style upload failed: %s HTTP %s' % (name, code))
        print('uploaded', name)
    lyr = json.loads(call('GET', '/rest/layers/%s.json' % layer)[1])['layer']
    offered = [s['name'] for s in (lyr.get('styles') or {}).get('style', [])]
    for name in names:
        if 'Planning:' + name not in offered and name not in offered:
            offered.append('Planning:' + name)
    body = {'layer': {'styles': {'@class': 'linked-hash-set', 'style': [{'name': n if ':' in n else 'Planning:' + n} for n in offered]}}}
    print(layer, 'layer update HTTP', call('PUT', '/rest/layers/' + layer, json.dumps(body).encode(), 'application/json')[0], '| default style unchanged:', lyr['defaultStyle']['name'])
    # it must draw an IMAGE (an error comes back as text, even with HTTP 200) and a different one from the live style
    kind, new = picture(layer, new_style, bbox)
    _, live = picture(layer, live_style, bbox)
    print('%s -> %s, %d bytes (live style: %d bytes)' % (new_style, kind, len(new), len(live)))
    if not kind.startswith('image/') or new == live:
        raise SystemExit('%s does not draw, or draws the same as the live one' % new_style)
print('Now look at the pictures themselves.')
