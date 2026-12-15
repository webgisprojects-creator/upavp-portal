<?xml version='1.0' encoding='utf-8'?>
<StyledLayerDescriptor xmlns="http://www.opengis.net/sld" xmlns:ogc="http://www.opengis.net/ogc" version="1.0.0">
  <NamedLayer><Name>Planning:vrindavan_roads</Name><UserStyle><Name>vr_roads_match_geom</Name>
    <FeatureTypeStyle>
      <Rule><Name>Road</Name><Title>Road</Title><PolygonSymbolizer><Geometry><ogc:PropertyName>geom</ogc:PropertyName></Geometry><Fill><CssParameter name="fill">#e91e63</CssParameter><CssParameter name="fill-opacity"><ogc:Function name="env"><ogc:Literal>fo</ogc:Literal><ogc:Function name="Categorize"><ogc:Function name="env"><ogc:Literal>wms_scale_denominator</ogc:Literal><ogc:Literal>8600</ogc:Literal></ogc:Function><ogc:Literal>0.55</ogc:Literal><ogc:Literal>2133</ogc:Literal><ogc:Literal>0.75</ogc:Literal><ogc:Literal>8600</ogc:Literal><ogc:Literal>0.9</ogc:Literal></ogc:Function></ogc:Function></CssParameter></Fill><Stroke><CssParameter name="stroke">#8a0038</CssParameter><CssParameter name="stroke-width">0.8</CssParameter></Stroke></PolygonSymbolizer></Rule>
    </FeatureTypeStyle>
    <FeatureTypeStyle>
      <Rule><Name>Road centre line</Name><Title>Road centre line</Title><MaxScaleDenominator>9000</MaxScaleDenominator><LineSymbolizer><Geometry><ogc:PropertyName>center_line</ogc:PropertyName></Geometry><Stroke><CssParameter name="stroke">#e8710a</CssParameter><CssParameter name="stroke-width">1</CssParameter><CssParameter name="stroke-dasharray">12 4 2 4</CssParameter></Stroke></LineSymbolizer></Rule>
    </FeatureTypeStyle>
    <FeatureTypeStyle>
      <Rule><Name>Road width (main)</Name><Title>Road width (main)</Title><ogc:Filter><ogc:And><ogc:PropertyIsGreaterThanOrEqualTo><ogc:PropertyName>row_width</ogc:PropertyName><ogc:Literal>9</ogc:Literal></ogc:PropertyIsGreaterThanOrEqualTo><ogc:PropertyIsLessThan><ogc:PropertyName>row_width</ogc:PropertyName><ogc:Literal>1000</ogc:Literal></ogc:PropertyIsLessThan></ogc:And></ogc:Filter><MaxScaleDenominator>4500</MaxScaleDenominator><LineSymbolizer><Geometry><ogc:PropertyName>dim_line</ogc:PropertyName></Geometry><Stroke><CssParameter name="stroke">#c62828</CssParameter><CssParameter name="stroke-width">1.3</CssParameter></Stroke></LineSymbolizer>
        <PointSymbolizer><Geometry><ogc:Function name="endPoint"><ogc:PropertyName>dim_line</ogc:PropertyName></ogc:Function></Geometry><Graphic><Mark><WellKnownName>shape://carrow</WellKnownName>
          <Fill><CssParameter name="fill">#c62828</CssParameter></Fill><Stroke><CssParameter name="stroke">#c62828</CssParameter><CssParameter name="stroke-width">1</CssParameter></Stroke></Mark><Size>11</Size><Rotation><ogc:Function name="endAngle"><ogc:PropertyName>dim_line</ogc:PropertyName></ogc:Function></Rotation></Graphic></PointSymbolizer>
        <PointSymbolizer><Geometry><ogc:Function name="startPoint"><ogc:PropertyName>dim_line</ogc:PropertyName></ogc:Function></Geometry><Graphic><Mark><WellKnownName>shape://carrow</WellKnownName>
          <Fill><CssParameter name="fill">#c62828</CssParameter></Fill><Stroke><CssParameter name="stroke">#c62828</CssParameter><CssParameter name="stroke-width">1</CssParameter></Stroke></Mark><Size>11</Size><Rotation><ogc:Add><ogc:Function name="startAngle"><ogc:PropertyName>dim_line</ogc:PropertyName></ogc:Function><ogc:Literal>180</ogc:Literal></ogc:Add></Rotation></Graphic></PointSymbolizer>
        </Rule>
      <VendorOption name="inclusion">mapOnly</VendorOption>
    </FeatureTypeStyle>
    <FeatureTypeStyle>
      <Rule><Name>Road width (lanes)</Name><Title>Road width (lanes)</Title><ogc:Filter><ogc:And><ogc:PropertyIsGreaterThanOrEqualTo><ogc:PropertyName>row_width</ogc:PropertyName><ogc:Literal>0</ogc:Literal></ogc:PropertyIsGreaterThanOrEqualTo><ogc:PropertyIsLessThan><ogc:PropertyName>row_width</ogc:PropertyName><ogc:Literal>9</ogc:Literal></ogc:PropertyIsLessThan></ogc:And></ogc:Filter><MaxScaleDenominator>2500</MaxScaleDenominator><LineSymbolizer><Geometry><ogc:PropertyName>dim_line</ogc:PropertyName></Geometry><Stroke><CssParameter name="stroke">#c62828</CssParameter><CssParameter name="stroke-width">1.3</CssParameter></Stroke></LineSymbolizer>
        <PointSymbolizer><Geometry><ogc:Function name="endPoint"><ogc:PropertyName>dim_line</ogc:PropertyName></ogc:Function></Geometry><Graphic><Mark><WellKnownName>shape://carrow</WellKnownName>
          <Fill><CssParameter name="fill">#c62828</CssParameter></Fill><Stroke><CssParameter name="stroke">#c62828</CssParameter><CssParameter name="stroke-width">1</CssParameter></Stroke></Mark><Size>11</Size><Rotation><ogc:Function name="endAngle"><ogc:PropertyName>dim_line</ogc:PropertyName></ogc:Function></Rotation></Graphic></PointSymbolizer>
        <PointSymbolizer><Geometry><ogc:Function name="startPoint"><ogc:PropertyName>dim_line</ogc:PropertyName></ogc:Function></Geometry><Graphic><Mark><WellKnownName>shape://carrow</WellKnownName>
          <Fill><CssParameter name="fill">#c62828</CssParameter></Fill><Stroke><CssParameter name="stroke">#c62828</CssParameter><CssParameter name="stroke-width">1</CssParameter></Stroke></Mark><Size>11</Size><Rotation><ogc:Add><ogc:Function name="startAngle"><ogc:PropertyName>dim_line</ogc:PropertyName></ogc:Function><ogc:Literal>180</ogc:Literal></ogc:Add></Rotation></Graphic></PointSymbolizer>
        </Rule>
      <VendorOption name="inclusion">mapOnly</VendorOption>
    </FeatureTypeStyle>
    </UserStyle></NamedLayer>
</StyledLayerDescriptor>