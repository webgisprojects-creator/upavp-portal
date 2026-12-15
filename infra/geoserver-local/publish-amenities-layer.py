# Publish the amenities as a GeoServer layer: Planning:vrindavan_amenities (table lucknow.vrindavan_amenities, db/amenities.sql), with its icons and styles.
# ADDITIVE: a new layer, three new styles (vr_amenities, vr_amenities_geom, vr_amenities_labels) and the icon files in styles/amenities/. Nothing existing is changed.
# After it is published and the pictures look right, set AMENITIES_FROM_GEOSERVER = true in apps/dashboard/src/config/amenities.js and release.
# Undo: AMENITIES_FROM_GEOSERVER = false; then in GeoServer delete the layer Planning:vrindavan_amenities (and its feature type), the three styles and the folder styles/amenities
#       (REST: DELETE /rest/layers/Planning:vrindavan_amenities, /rest/workspaces/Planning/datastores/<store>/featuretypes/vrindavan_amenities?recurse=true, /rest/workspaces/Planning/styles/<name>?purge=true).
#
#   scp -r geoserver/amenities/icons db-primary:/tmp/upavp_amenities/
#   scp geoserver/styles/planning/vr_amenities.sld geoserver/styles/planning/vr_amenities_geom.sld geoserver/styles/planning/vr_amenities_labels.sld infra/geoserver-local/publish-amenities-layer.py db-primary:/tmp/upavp_amenities/
#   ssh db-primary "cd /tmp/upavp_amenities && sudo python3 publish-amenities-layer.py"
import base64, glob, json, os, urllib.error, urllib.parse, urllib.request

GS = 'http://127.0.0.1:8081/geoserver'
HERE = os.path.dirname(os.path.abspath(__file__))
LAYER = 'vrindavan_amenities'
cred = dict(l.split(None, 1) for l in open('/root/upavp_geo_setup/geoserver_admin.txt').read().splitlines() if l.startswith(('user:', 'password:')))
AUTH = 'Basic ' + base64.b64encode(('%s:%s' % (cred['user:'].strip(), cred['password:'].strip())).encode()).decode()

def call(method, path, body=None, ctype=None):
    req = urllib.request.Request(GS + path, data=body, method=method,
                                 headers={'Authorization': AUTH, 'Accept': 'application/json', **({'Content-Type': ctype} if ctype else {})})
    try:
        r = urllib.request.urlopen(req, timeout=120)
        return r.status, r.read()
    except urllib.error.HTTPError as e:
        return e.code, e.read()

# 1 the icons
icons = sorted(glob.glob(os.path.join(HERE, 'icons', '*.svg')))
for path in icons:
    status = call('PUT', '/rest/resource/workspaces/Planning/styles/amenities/' + os.path.basename(path), open(path, 'rb').read(), 'image/svg+xml')[0]
    if status not in (200, 201):
        raise SystemExit('icon upload failed: %s HTTP %s' % (path, status))
print('uploaded', len(icons), 'icons')
# 2 the styles
for name in ('vr_amenities', 'vr_amenities_geom', 'vr_amenities_labels'):
    sld = open(os.path.join(HERE, name + '.sld'), 'rb').read()
    exists = call('GET', '/rest/workspaces/Planning/styles/%s.json' % name)[0] == 200
    code = call('PUT', '/rest/workspaces/Planning/styles/' + name, sld, 'application/vnd.ogc.sld+xml')[0] if exists else \
        call('POST', '/rest/workspaces/Planning/styles?name=' + name, sld, 'application/vnd.ogc.sld+xml')[0]
    if code not in (200, 201):
        raise SystemExit('style upload failed: %s HTTP %s' % (name, code))
    print('uploaded style', name)
# 3 the layer: in the same data store as the plot layer
plot = json.loads(call('GET', '/rest/layers/Planning:vrindavan_layout.json')[1])['layer']
feature_type = json.loads(call('GET', urllib.parse.urlparse(plot['resource']['href']).path.replace('/geoserver', '') )[1])['featureType']
store = feature_type['store']['name'].split(':')[-1]   # the name comes with the workspace in front
print('data store of the plot layer:', store)
if call('GET', '/rest/workspaces/Planning/datastores/%s/featuretypes/%s.json' % (store, LAYER))[0] != 200:
    body = {'featureType': {'name': LAYER, 'nativeName': LAYER, 'title': 'Amenities of the Vrindavan Yojana', 'srs': 'EPSG:4326', 'enabled': True, 'projectionPolicy': 'FORCE_DECLARED'}}
    code = call('POST', '/rest/workspaces/Planning/datastores/%s/featuretypes' % store, json.dumps(body).encode(), 'application/json')[0]
    if code not in (200, 201):
        raise SystemExit('feature type creation failed: HTTP %s' % code)
    print('feature type created')
body = {'layer': {'defaultStyle': {'name': 'Planning:vr_amenities'}, 'styles': {'@class': 'linked-hash-set', 'style': [{'name': 'Planning:vr_amenities_geom'}, {'name': 'Planning:vr_amenities_labels'}]}}}
print('layer styles HTTP', call('PUT', '/rest/layers/Planning:' + LAYER, json.dumps(body).encode(), 'application/json')[0])
# 4 it must draw an IMAGE (an error comes back as text, even with HTTP 200) and answer a click
q = urllib.parse.urlencode(dict(SERVICE='WMS', VERSION='1.1.1', REQUEST='GetMap', FORMAT='image/png', LAYERS='Planning:' + LAYER, STYLES='vr_amenities_geom', WIDTH=700, HEIGHT=600,
                                SRS='EPSG:4326', BBOX='80.9500,26.7500,80.9700,26.7700', TRANSPARENT='true'))
r = urllib.request.urlopen(urllib.request.Request(GS + '/Planning/wms?' + q, headers={'Authorization': AUTH}), timeout=120)
kind, data = r.headers.get('content-type', ''), r.read()
print('picture:', kind, len(data), 'bytes')
if not kind.startswith('image/') or len(data) < 800:
    raise SystemExit('the layer does not draw')
wfs = urllib.request.urlopen(urllib.request.Request(GS + '/Planning/ows?service=WFS&version=1.1.0&request=GetFeature&typeName=Planning:%s&outputFormat=application/json&maxFeatures=500' % LAYER, headers={'Authorization': AUTH}), timeout=60).read()
print('features served:', len(json.loads(wfs)['features']))
print('Now look at the picture itself.')
