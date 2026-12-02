# Publish tables of the schema lucknow as layers of the workspace Planning on the DEDICATED GeoServer. Safe to run again.
# Afterwards run publish-styles.py to give each layer its style.
#   sudo python3 publish-landuse-layer.py [table=Title ...]
import base64, json, urllib.error, urllib.request
GS = 'http://127.0.0.1:8081/geoserver'
STORE = 'Vrindavan_Scheme_layout'
import sys
LAYERS = [('vrindavan_landuse', 'Land use, all sectors')]  # table, title
LAYERS += [tuple(a.split('=', 1)) for a in sys.argv[1:]]   # more: sudo python3 publish-landuse-layer.py table=Title
cred = dict(l.split(None, 1) for l in open('/root/upavp_geo_setup/geoserver_admin.txt').read().splitlines() if l.startswith(('user:', 'password:')))
AUTH = 'Basic ' + base64.b64encode(('%s:%s' % (cred['user:'].strip(), cred['password:'].strip())).encode()).decode()

def call(method, path, body=None):
    req = urllib.request.Request(GS + path, data=json.dumps(body).encode() if body else None, method=method,
                                 headers={'Authorization': AUTH, 'Accept': 'application/json', **({'Content-Type': 'application/json'} if body else {})})
    try:
        r = urllib.request.urlopen(req, timeout=90)
        return r.status
    except urllib.error.HTTPError as e:
        return e.code

path = '/rest/workspaces/Planning/datastores/%s/featuretypes' % STORE
for table, title in LAYERS:
    if call('GET', '%s/%s.json' % (path, table)) == 200:
        print(table, 'already published')
        continue
    code = call('POST', path, {'featureType': {'name': table, 'nativeName': table, 'title': title, 'srs': 'EPSG:4326', 'enabled': True, 'projectionPolicy': 'FORCE_DECLARED'}})
    print(table, 'created, HTTP', code)
    if code not in (200, 201):
        raise SystemExit('could not publish ' + table)
