# Publish the table lucknow.vrindavan_landuse (land use of all sectors) as the layer Planning:vrindavan_landuse on the DEDICATED
# GeoServer. Safe to run again. Afterwards run publish-styles.py to give it its style.
#   sudo python3 publish-landuse-layer.py
import base64, json, urllib.error, urllib.request
GS = 'http://127.0.0.1:8081/geoserver'
STORE = 'Vrindavan_Scheme_layout'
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
if call('GET', path + '/vrindavan_landuse.json') == 200:
    print('layer already published')
else:
    code = call('POST', path, {'featureType': {'name': 'vrindavan_landuse', 'nativeName': 'vrindavan_landuse', 'title': 'Land use, all sectors',
                                                'abstract': 'Land use of the 20 sectors (GIS team file; cleaned columns landuse, sector_name, landuse_code, built_status).',
                                                'srs': 'EPSG:4326', 'enabled': True, 'projectionPolicy': 'FORCE_DECLARED'}})
    print('created, HTTP', code)
    if code not in (200, 201):
        raise SystemExit('could not publish the layer')
