# Publish ONE new style, vr_village_boundary_labels2: the village names that stay on the screen while you pan and zoom (the old style stopped
# at 1:20,000 and put the name on the middle of the whole village, which is often off the screen). Nothing else is touched: the old labels style stays,
# no layer's default style changes. The new style is only OFFERED on the village boundary layer.
# After it is published, labels in apps/dashboard/src/config/labelStyles.js name it. Undo: point labelStyles.js back to vr_village_boundary_labels, delete the style.
#
#   scp geoserver/styles/planning/vr_village_boundary_labels2.sld infra/geoserver-local/publish-village-labels-style.py db-primary:/tmp/upavp_styles/
#   ssh db-primary "cd /tmp/upavp_styles && sudo python3 publish-village-labels-style.py"
import base64, json, os, urllib.error, urllib.parse, urllib.request

GS = 'http://127.0.0.1:8081/geoserver'
HERE = os.path.dirname(os.path.abspath(__file__))
NAME = 'vr_village_boundary_labels2'
LAYER = 'Planning:vrindavan_village_boundary'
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
layer = json.loads(call('GET', '/rest/layers/%s.json' % LAYER)[1])['layer']
offered = [s['name'] for s in (layer.get('styles') or {}).get('style', [])]
if 'Planning:' + NAME not in offered and NAME not in offered:
    offered.append('Planning:' + NAME)
body = {'layer': {'styles': {'@class': 'linked-hash-set', 'style': [{'name': n if ':' in n else 'Planning:' + n} for n in offered]}}}
print('layer update HTTP', call('PUT', '/rest/layers/' + LAYER, json.dumps(body).encode(), 'application/json')[0], '| default style unchanged:', layer['defaultStyle']['name'])
q = urllib.parse.urlencode(dict(SERVICE='WMS', VERSION='1.1.1', REQUEST='GetMap', FORMAT='image/png', LAYERS=LAYER, STYLES=NAME, WIDTH=512, HEIGHT=400,
                                SRS='EPSG:4326', BBOX='80.950,26.745,80.970,26.760', TRANSPARENT='true'))
r = urllib.request.urlopen(urllib.request.Request(GS + '/Planning/wms?' + q, headers={'Authorization': AUTH}), timeout=90)
print('picture:', r.headers.get('content-type'), len(r.read()), 'bytes')
