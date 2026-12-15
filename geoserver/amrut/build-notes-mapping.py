import json, math, collections
D=json.load(open('amrut_dict.json')); by={o['code']:o for o in D}
def lab(h):
    r,g,b=[int(h[i:i+2],16)/255 for i in (1,3,5)]
    f=lambda c:((c+0.055)/1.055)**2.4 if c>0.04045 else c/12.92
    r,g,b=f(r),f(g),f(b); X=(r*.4124+g*.3576+b*.1805)/.95047; Y=r*.2126+g*.7152+b*.0722; Z=(r*.0193+g*.1192+b*.9505)/1.08883
    t=lambda v:v**(1/3) if v>0.008856 else 7.787*v+16/116
    return (116*t(Y)-16,500*(t(X)-t(Y)),200*(t(Y)-t(Z)))
dE=lambda a,b:math.dist(lab(a),lab(b))
# class base colours = dominant sampled swatch colour of the class (Mixed = mean of its yellow and red parts, derived)
base={}
for cl in {o['cls'] for o in D}:
    base[cl]=collections.Counter(o['color'] for o in D if o['cls']==cl and o['color']).most_common(1)[0][0]
mean=lambda a,b:'#%02x%02x%02x'%tuple((int(a[i:i+2],16)+int(b[i:i+2],16))//2 for i in (1,3,5))
base['Mixed']=mean(base['Residential'],base['Commercial'])
base['Others']='#9e9e9e'  # the class has no single colour in the standard (mixed swatches): neutral grey, flagged
base['Water Bodies']='#34bcec' # Table 9 (water bodies) is separate from Table 10: lake swatch
json.dump(base,open('class_base.json','w'),indent=1)
# Masterplan type -> (AMRUT class, sub-class code or None, hatch read by eye from the PDF, how sure)
M={
'Residential':('Residential','06-01','solid','sure'),
'Rural Abadi':('Rural','26-01','solid','sure'),
'Built up Area':('Residential','06-01','solid','check'),
'Mixed land use 1':('Mixed','09-01','vertline','check'),
'Mixed land use 2':('Mixed','09-09','plus','check'),
'Central Business District':('Commercial','07-03','solid','sure'),
'City center':('Commercial','07-03','solid','sure'),
'Suburb City Center':('Commercial','07-01','horline','check'),
'Wholesale Center':('Commercial','07-02','vertline','sure'),
'Storage / Godown / Warehousing':('Commercial','07-08','plus','sure'),
'Vehicle Sale-Purchase Shop / Workshop / Accessory Center':('Commercial','07-01','horline','check'),
'Large scale industries':('Industrial','08-01','solid','sure'),
'Small scale industries':('Industrial','08-10','plus','sure'),
'I.T. park':('Industrial','08-06','plus','sure'),
'Dairy':('Others','33-10','plus','check'),
'Cattle colony':('Others','33-10','plus','check'),
'Slaughter house':('Others','33-13','plus','sure'),
'Offices':('Public & Semi-public','15-01','plus','check'),
'Hospital':('Health Services','11-01','horline','sure'),
'General educational institutions':('Educational','10-01','horline','sure'),
'Technical educational institutions':('Educational','10-04','backslash','sure'),
'Proposed social/cultural/research institutions and services':('Public & Semi-public','15-17','times','check'),
'Places of historical and cultural importance':('Heritage','21-01','plus','sure'),
'Temple':('Religious','16-01','horline','sure'),
'Cremation grounds / Burial ground':('Public & Semi-public','15-08','dots','sure'),
'Prohibited area':('Central Govt. Property','12-01','plus','check'),
'Park and open spaces':('Recreational','17-02','solid','sure'),
'Botanical garden / Park':('Eco-Sensitive Areas','32-03','dots','sure'),
'Regional park and sport complex':('Recreational','17-05','times','sure'),
'Exhibition/Fair and rally ground':('Recreational','17-14','dots','sure'),
'Zoo/Museum':('Eco-Sensitive Areas','32-04','dots','sure'),
'Green belt':('Green Areas','27-03','horline','check'),
'Orchard / Garden':('Agricultural Land','28-04','dots','sure'),
'Forest':('Green Areas','27-01','plus','sure'),
'Environmental Park / Forest':('Green Areas','27-02','plus','sure'),
'Agricultural Area':('Agricultural Land','28-01','solid','sure'),
'Power station':('Public Utilities','18-04-01','plus','sure'),
'Sewerage / S.T.P.':('Public Utilities','18-03-01','plus','sure'),
'Solid Waste Disposal Center':('Solid Waste Management','19-01','horline','sure'),
'Radio station/Doordarshan':('Communication','20-03','plus','sure'),
'Undefined area':(None,None,'solid','none'),
'NIL':(None,None,'solid','none'),
'River / Nala / Reservoir':('Water Bodies','05-01','solid','sure'),
'Water body':('Water Bodies','05-06','solid','sure'),
'Dam':('Others','33-05','times','sure'),
'Road Buffer':(None,None,'solid','none'),
'RL':('Railway','14-01','plus','check'),
'Railway station':('Transportation','24-02','times','sure'),
'Transport Nagar':('Transportation','24-17','slash','sure'),
'Bus terminal':('Transportation','24-01','times','sure'),
'Truck terminal':('Transportation','24-10','plus','sure'),
'Parkings':('Traffic related','25-03','plus','sure'),
'Airstrip':('Transportation','24-05','slash','sure'),
'Highway Facility Zone':('Transportation','24-10','plus','check'),
}
L={'Residential':'Residential','Rural':'Rural','Commercial':'Commercial','Mixed':'Mixed','Educational':'Educational','Health Services':'Health Services','Public and Semi-Public':'Public & Semi-public','Government':'Central Govt. Property','Religious':'Religious','Heritage':'Heritage','Recreational':'Recreational','Green Areas':'Green Areas','Water Bodies':'Water Bodies','Public Utilities':'Public Utilities','Solid Waste Management':'Solid Waste Management','Traffic Related':'Traffic related','Railway':'Railway','Vacant Land':'Vacant Land','Encroachment':'Slum','Existing Structure':None,'Others':'Others'}
out={'masterplan':{},'landuse':{}}
for k,(cl,code,pat,sure) in M.items(): out['masterplan'][k]=dict(cls=cl,code=code,sub=(by.get(code,{}).get('sub') if code else None),hatch=pat,sure=sure,color=base.get(cl) if cl else None)
for k,cl in L.items(): out['landuse'][k]=dict(cls=cl,color=base.get(cl) if cl else None,sure='check' if k in('Government','Encroachment','Existing Structure','Others') else 'sure')
json.dump(out,open('mapping.json','w'),indent=1)
# problems: pairs of AMRUT class colours that are close (they differ only by hatch in the standard)
cls=sorted(base); close=[(a,b,round(dE(base[a],base[b]),1)) for i,a in enumerate(cls) for b in cls[i+1:] if dE(base[a],base[b])<18]
print('class colours',len(base)); print('too similar (dE<18):',close)
print('masterplan types',len(M),'| unmapped to a class:',[k for k,v in M.items() if v[0] is None],'| check:',sum(v[3]=='check' for v in M.values()))
print({k:base[k] for k in sorted(base)})
