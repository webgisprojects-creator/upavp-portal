# Publish ONLY the two new styles of the status map (fill = use, outline = status):
#   vrindavan_layout_status_use and vrindavan_layout_status_use_geom
# It does NOT touch any other style, and it does NOT change the default style of any layer (the stock publish-styles.py re-uploads every
# style of every layer; this one does not). The live styles keep working: the dashboard keeps asking for them until the switch in
# apps/dashboard/src/config/statusMapStyle.js is changed.
#
# It stops BEFORE uploading if GeoServer cannot see the columns use_group and sub_use (a style that names a missing column makes every
# map request that uses it fail). So: apply db/plot-use.sql and db/plot-use-map.sql first, then "Reload feature type" for
# Planning:vrindavan_layout in the GeoServer admin page, then run this.
#
#   scp geoserver/styles/planning/vrindavan_layout_status_use*.sld infra/geoserver-local/publish-status-use-style.py db-primary:/tmp/upavp_styles/
#   ssh db-primary "cd /tmp/upavp_styles && sudo python3 publish-status-use-style.py"
import base64, json, os, urllib.error, urllib.parse, urllib.request

GS = 'http://127.0.0.1:8081/geoserver'
HERE = os.path.dirname(os.path.abspath(__file__))
NEW = ['vrindavan_layout_status_use', 'vrindavan_layout_status_use_geom']
LAYER = 'Planning:vrindavan_layout'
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

# 1. GeoServer must see both new columns
schema = call('GET', '/Planning/ows?' + urllib.parse.urlencode(dict(service='WFS', version='1.1.0', request='DescribeFeatureType', typeName=LAYER)))[1].decode('utf8', 'replace')
missing = [c for c in ('use_group', 'sub_use') if 'name="%s"' % c not in schema]
if missing:
    raise SystemExit('STOPPED, nothing uploaded: GeoServer does not list %s yet. Apply the database step, then "Reload feature type" for %s.' % (missing, LAYER))
print('GeoServer lists use_group and sub_use')

# 2. upload only the two new styles
for name in NEW:
    sld = open(os.path.join(HERE, name + '.sld'), 'rb').read()
    exists = call('GET', '/rest/workspaces/Planning/styles/%s.json' % name)[0] == 200
    code = call('PUT', '/rest/workspaces/Planning/styles/' + name, sld, 'application/vnd.ogc.sld+xml')[0] if exists else \
        call('POST', '/rest/workspaces/Planning/styles?name=' + name, sld, 'application/vnd.ogc.sld+xml')[0]
    if code not in (200, 201):
        raise SystemExit('style upload failed: %s HTTP %s' % (name, code))
    print('uploaded', name)

# 3. offer them on the layer, keeping the default and every style it already offers
layer = json.loads(call('GET', '/rest/layers/%s.json' % LAYER)[1])['layer']
offered = [s['name'] for s in (layer.get('styles') or {}).get('style', [])]
for name in NEW:
    if 'Planning:' + name not in offered and name not in offered:
        offered.append('Planning:' + name)
body = {'layer': {'styles': {'@class': 'linked-hash-set', 'style': [{'name': n if ':' in n else 'Planning:' + n} for n in offered]}}}
print('layer update HTTP', call('PUT', '/rest/layers/' + LAYER, json.dumps(body).encode(), 'application/json')[0], '| default style unchanged:', layer['defaultStyle']['name'])

# 4. both new styles must draw an IMAGE (an error comes back as XML text, even with HTTP 200)
for name in NEW:
    q = urllib.parse.urlencode(dict(SERVICE='WMS', VERSION='1.1.1', REQUEST='GetMap', FORMAT='image/png', LAYERS=LAYER, STYLES=name,
                                    WIDTH=512, HEIGHT=512, SRS='EPSG:4326', BBOX='80.9625,26.7590,80.9660,26.7625'))
    r = urllib.request.urlopen(GS + '/Planning/wms?' + q, timeout=90)
    kind = r.headers.get('content-type', '')
    print('%-36s -> %s %d bytes' % (name, kind, len(r.read())))
    if not kind.startswith('image/'):
        raise SystemExit('the style does not draw: ' + name)
print('Now look at the picture itself (known Allotted and Vacant plots), not only the headers.')
