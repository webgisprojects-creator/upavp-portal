// Rule of the map: only ONE layer fills areas with colour at a time. While the Masterplan or a DSS analysis is shown,
// the plot layout is drawn as thin outlines with plot numbers close up. The almost-transparent fill keeps plots clickable.
export const LAYOUT_OUTLINE_SLD = [
  '<StyledLayerDescriptor version="1.0.0" xmlns="http://www.opengis.net/sld" xmlns:ogc="http://www.opengis.net/ogc">',
  '<NamedLayer><Name>Planning:vrindavan_layout</Name><UserStyle><Name>outline</Name>',
  '<FeatureTypeStyle><Rule><PolygonSymbolizer>',
  '<Fill><CssParameter name="fill">#ffffff</CssParameter><CssParameter name="fill-opacity">0.01</CssParameter></Fill>',
  '<Stroke><CssParameter name="stroke">#3d3d3d</CssParameter><CssParameter name="stroke-width">0.5</CssParameter></Stroke>',
  '</PolygonSymbolizer></Rule></FeatureTypeStyle>',
  '<FeatureTypeStyle><Rule><MaxScaleDenominator>3000</MaxScaleDenominator><TextSymbolizer>',
  '<Label><ogc:PropertyName>plot_no_</ogc:PropertyName></Label>',
  '<Font><CssParameter name="font-family">SansSerif</CssParameter><CssParameter name="font-size">10</CssParameter></Font>',
  '<LabelPlacement><PointPlacement><AnchorPoint><AnchorPointX>0.5</AnchorPointX><AnchorPointY>0.5</AnchorPointY></AnchorPoint></PointPlacement></LabelPlacement>',
  '<Halo><Radius>1.2</Radius><Fill><CssParameter name="fill">#ffffff</CssParameter></Fill></Halo>',
  '<Fill><CssParameter name="fill">#111111</CssParameter></Fill>',
  '<VendorOption name="goodnessOfFit">0.8</VendorOption>',
  '</TextSymbolizer></Rule></FeatureTypeStyle>',
  '</UserStyle></NamedLayer></StyledLayerDescriptor>',
].join('')
