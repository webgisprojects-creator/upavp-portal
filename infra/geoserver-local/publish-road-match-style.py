# Publish ONE new style, vr_roads_match_geom: the live road style with the road fill and edge in the highlight colours, used while a road
# width is chosen. Nothing else is touched: no other style is uploaded, no layer's default style changes, the live road style stays as it is.
# After it is published, set ROAD_MATCH_STYLE in apps/dashboard/src/config/roadHighlight.js to 'Planning:vr_roads_match_geom' and release.
# Undo: set ROAD_MATCH_STYLE back to null, then delete the style (GeoServer admin: Styles, or REST DELETE /rest/workspaces/Planning/styles/vr_roads_match_geom).
#
#   scp geoserver/styles/planning/vr_roads_match_geom.sld infra/geoserver-local/publish-road-match-style.py db-primary:/tmp/upavp_styles/
#   ssh db-primary "cd /tmp/upavp_styles && sudo python3 publish-road-match-style.py"
import base64, json, os, urllib.error, urllib.parse, urllib.request

GS = 'http://127.0.0.1:8081/geoserver'
HERE = os.path.dirname(os.path.abspath(__file__))
NAME = 'vr_roads_match_geom'
LAYER = 'Planning:vrindavan_roads'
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

sld = open(os.path.join(HERE, NAME + '.sld'), 'rb').read()
exists = call('GET', '/rest/workspaces/Planning/styles/%s.json' % NAME)[0] == 200
code = call('PUT', '/rest/workspaces/Planning/styles/' + NAME, sld, 'application/vnd.ogc.sld+xml')[0] if exists else \
    call('POST', '/rest/workspaces/Planning/styles?name=' + NAME, sld, 'application/vnd.ogc.sld+xml')[0]
if code not in (200, 201):
    raise SystemExit('style upload failed: HTTP %s' % code)
print('uploaded', NAME)

# offer it on the roads layer; the default style and every style it already offers stay
layer = json.loads(call('GET', '/rest/layers/%s.json' % LAYER)[1])['layer']
offered = [s['name'] for s in (layer.get('styles') or {}).get('style', [])]
if 'Planning:' + NAME not in offered and NAME not in offered:
    offered.append('Planning:' + NAME)
body = {'layer': {'styles': {'@class': 'linked-hash-set', 'style': [{'name': n if ':' in n else 'Planning:' + n} for n in offered]}}}
print('layer update HTTP', call('PUT', '/rest/layers/' + LAYER, json.dumps(body).encode(), 'application/json')[0], '| default style unchanged:', layer['defaultStyle']['name'])

# it must draw an IMAGE, and a different one from the live style (an error comes back as text, even with HTTP 200)
def picture(style):
    q = urllib.parse.urlencode(dict(SERVICE='WMS', VERSION='1.1.1', REQUEST='GetMap', FORMAT='image/png', LAYERS=LAYER, STYLES=style,
                                    WIDTH=512, HEIGHT=512, SRS='EPSG:4326', BBOX='80.9625,26.7590,80.9660,26.7625'))
    r = urllib.request.urlopen(GS + '/Planning/wms?' + q, timeout=90)
    return r.headers.get('content-type', ''), r.read()
kind, new = picture(NAME)
_, live = picture('vr_roads_geom')
print('%s -> %s, %d bytes (the live style: %d bytes)' % (NAME, kind, len(new), len(live)))
if not kind.startswith('image/') or new == live:
    raise SystemExit('the style does not draw, or draws the same as the live one')
print('Now look at the picture itself.')
