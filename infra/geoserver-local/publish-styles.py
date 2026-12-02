# Publish the Vrindavan styles on the DEDICATED GeoServer and make them each layer's own default, so that the portal, QGIS
# and any other client show the same map without asking for a style. Safe to run again; no restart.
#
#   scp geoserver/styles/planning/*.sld infra/geoserver-local/publish-styles.py db-primary:/tmp/upavp_styles/
#   ssh db-primary "cd /tmp/upavp_styles && sudo python3 publish-styles.py"
#
# The previous default of every layer is written to /var/backups/upavp-style-defaults-<time>.json.
import base64, json, os, time, urllib.error, urllib.parse, urllib.request

GS = 'http://127.0.0.1:8081/geoserver'
HERE = os.path.dirname(os.path.abspath(__file__))
cred = dict(l.split(None, 1) for l in open('/root/upavp_geo_setup/geoserver_admin.txt').read().splitlines() if l.startswith(('user:', 'password:')))
AUTH = 'Basic ' + base64.b64encode(('%s:%s' % (cred['user:'].strip(), cred['password:'].strip())).encode()).decode()

# layer: (default style, other styles offered for this layer)
LAYERS = {
    'vrindavan_layout': ('vrindavan_layout_default', ['vrindavan_layout_status', 'vrindavan_layout_outline', 'vrindavan_layout_type', 'vrindavan_layout_scheme', 'vrindavan_layout_default_geom', 'vrindavan_layout_status_geom', 'vrindavan_layout_outline_geom', 'vrindavan_layout_type_geom', 'vrindavan_layout_scheme_geom', 'vrindavan_layout_labels']),
    'vrindavan_roads': ('vr_roads', ['vr_roads_geom', 'vr_roads_labels']),
    'vrindavan_railway': ('vrindavan_railway', []),
    'vrindavan_cadastral': ('vr_cadastral_village', ['vr_cadastral_village_geom', 'vr_cadastral_village_labels']),
    'vrindavan_landuse': ('vr_landuse', ['vr_landuse_geom', 'vr_landuse_labels']),
    'sector_boundary': ('vr_sector_boundary', ['vr_sector_boundary_geom', 'vr_sector_boundary_labels']),
    'vrindavan_village_boundary': ('vr_village_boundary', ['vr_village_boundary_geom', 'vr_village_boundary_labels']),
    'vrindavan_scheme_boundary': ('vr_scheme_boundary', ['vr_scheme_boundary_geom', 'vr_scheme_boundary_labels']),
    'dhara28': ('vr_dhara28', []),
    'dhara32': ('vr_dhara32', []),
    'masterplan_2031_lucknow': ('masterplan2031_lucknow_v2', ['masterplan2031_lucknow_v2_geom', 'masterplan2031_lucknow_v2_labels']),
}

def call(method, path, body=None, ctype=None):
    req = urllib.request.Request(GS + path, data=body, method=method,
                                 headers={'Authorization': AUTH, 'Accept': 'application/json', **({'Content-Type': ctype} if ctype else {})})
    try:
        r = urllib.request.urlopen(req, timeout=90)
        return r.status, r.read()
    except urllib.error.HTTPError as e:
        return e.code, e.read()

def upload(name):
    sld = open(os.path.join(HERE, name + '.sld'), 'rb').read()
    exists = call('GET', '/rest/workspaces/Planning/styles/%s.json' % name)[0] == 200
    code = call('PUT', '/rest/workspaces/Planning/styles/' + name, sld, 'application/vnd.ogc.sld+xml')[0] if exists else \
        call('POST', '/rest/workspaces/Planning/styles?name=' + name, sld, 'application/vnd.ogc.sld+xml')[0]
    if code not in (200, 201):
        raise SystemExit('style upload failed: %s HTTP %s' % (name, code))

before = {}
for layer in LAYERS:
    code, body = call('GET', '/rest/layers/Planning:%s.json' % layer)
    if code != 200:
        raise SystemExit('layer not found: ' + layer)
    before[layer] = json.loads(body)['layer']['defaultStyle']['name']
backup = '/var/backups/upavp-style-defaults-%s.json' % time.strftime('%Y%m%d-%H%M%S')
open(backup, 'w').write(json.dumps(before, indent=2))
print('previous defaults saved to', backup)

for layer, (default, others) in LAYERS.items():
    for name in [default] + others:
        upload(name)
    body = {'layer': {'defaultStyle': {'name': 'Planning:' + default},
                      'styles': {'@class': 'linked-hash-set', 'style': [{'name': 'Planning:' + n} for n in others]}}}
    code = call('PUT', '/rest/layers/Planning:' + layer, json.dumps(body).encode(), 'application/json')[0]
    now = json.loads(call('GET', '/rest/layers/Planning:%s.json' % layer)[1])['layer']
    # a plain request, naming no style, must draw
    q = urllib.parse.urlencode(dict(SERVICE='WMS', VERSION='1.1.1', REQUEST='GetMap', FORMAT='image/png', LAYERS='Planning:' + layer, STYLES='',
                                    WIDTH=512, HEIGHT=512, SRS='EPSG:4326', BBOX='80.9625,26.7590,80.9660,26.7625'))
    r = urllib.request.urlopen(GS + '/Planning/wms?' + q, timeout=90)
    ok = r.headers.get('content-type', '').startswith('image/')
    print('%-28s default %-28s -> %-28s HTTP %s | offers %d more | draws %s' % (layer, before[layer], now['defaultStyle']['name'], code, len(others), ok))
    if code != 200 or not ok:
        raise SystemExit('stopped at ' + layer)
