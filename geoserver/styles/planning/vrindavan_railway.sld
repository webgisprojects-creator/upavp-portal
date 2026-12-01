<?xml version="1.0" encoding="UTF-8"?>
<StyledLayerDescriptor version="1.0.0" xmlns="http://www.opengis.net/sld" xmlns:ogc="http://www.opengis.net/ogc">
  <NamedLayer>
    <Name>Planning:vrindavan_railway</Name>
    <UserStyle>
      <Name>vrindavan_railway</Name>
      <Title>Railway</Title>
      <FeatureTypeStyle>
        <Rule>
          <Name>Railway line</Name>
          <Title>Railway line</Title>
          <ogc:Filter><ogc:PropertyIsEqualTo><ogc:PropertyName>rail_type</ogc:PropertyName><ogc:Literal>Railway line</ogc:Literal></ogc:PropertyIsEqualTo></ogc:Filter>
          <PolygonSymbolizer><Fill><CssParameter name="fill">#4d4d4d</CssParameter></Fill></PolygonSymbolizer>
          <PolygonSymbolizer>
            <Fill><GraphicFill><Graphic><Mark><WellKnownName>shape://vertline</WellKnownName>
              <Stroke><CssParameter name="stroke">#ffffff</CssParameter><CssParameter name="stroke-width">2</CssParameter></Stroke></Mark><Size>10</Size></Graphic></GraphicFill></Fill>
            <Stroke><CssParameter name="stroke">#111111</CssParameter><CssParameter name="stroke-width">1.4</CssParameter></Stroke>
          </PolygonSymbolizer>
        </Rule>
      </FeatureTypeStyle>
    </UserStyle>
  </NamedLayer>
</StyledLayerDescriptor>
