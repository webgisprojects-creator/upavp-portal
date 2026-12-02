<?xml version='1.0' encoding='utf-8'?>
<StyledLayerDescriptor xmlns="http://www.opengis.net/sld" xmlns:ogc="http://www.opengis.net/ogc" version="1.0.0">
  <NamedLayer><Name>Planning:vrindavan_roads</Name><UserStyle><Name>vr_roads_labels</Name>
    <FeatureTypeStyle>
      <Rule><Name>Road width (main)</Name><Title>Road width (main)</Title><ogc:Filter><ogc:And><ogc:PropertyIsGreaterThanOrEqualTo><ogc:PropertyName>row_width</ogc:PropertyName><ogc:Literal>9</ogc:Literal></ogc:PropertyIsGreaterThanOrEqualTo><ogc:PropertyIsLessThan><ogc:PropertyName>row_width</ogc:PropertyName><ogc:Literal>1000</ogc:Literal></ogc:PropertyIsLessThan></ogc:And></ogc:Filter><MaxScaleDenominator>4500</MaxScaleDenominator><TextSymbolizer><Geometry><ogc:PropertyName>dim_line</ogc:PropertyName></Geometry><Label><ogc:PropertyName>row_width</ogc:PropertyName> m</Label>
          <Font><CssParameter name="font-family">SansSerif</CssParameter><CssParameter name="font-size">10</CssParameter><CssParameter name="font-weight">bold</CssParameter></Font>
          <LabelPlacement><LinePlacement><PerpendicularOffset>11</PerpendicularOffset></LinePlacement></LabelPlacement>
          <Halo><Radius>1.6</Radius><Fill><CssParameter name="fill">#ffffff</CssParameter></Fill></Halo><Fill><CssParameter name="fill">#b71c1c</CssParameter></Fill>
          <Priority>200</Priority><VendorOption name="conflictResolution">true</VendorOption><VendorOption name="partials">false</VendorOption><VendorOption name="maxDisplacement">20</VendorOption>
        </TextSymbolizer></Rule>
      <VendorOption name="inclusion">mapOnly</VendorOption>
    </FeatureTypeStyle>
    <FeatureTypeStyle>
      <Rule><Name>Road width (lanes)</Name><Title>Road width (lanes)</Title><ogc:Filter><ogc:And><ogc:PropertyIsGreaterThanOrEqualTo><ogc:PropertyName>row_width</ogc:PropertyName><ogc:Literal>0</ogc:Literal></ogc:PropertyIsGreaterThanOrEqualTo><ogc:PropertyIsLessThan><ogc:PropertyName>row_width</ogc:PropertyName><ogc:Literal>9</ogc:Literal></ogc:PropertyIsLessThan></ogc:And></ogc:Filter><MaxScaleDenominator>2500</MaxScaleDenominator><TextSymbolizer><Geometry><ogc:PropertyName>dim_line</ogc:PropertyName></Geometry><Label><ogc:PropertyName>row_width</ogc:PropertyName> m</Label>
          <Font><CssParameter name="font-family">SansSerif</CssParameter><CssParameter name="font-size">10</CssParameter><CssParameter name="font-weight">bold</CssParameter></Font>
          <LabelPlacement><LinePlacement><PerpendicularOffset>11</PerpendicularOffset></LinePlacement></LabelPlacement>
          <Halo><Radius>1.6</Radius><Fill><CssParameter name="fill">#ffffff</CssParameter></Fill></Halo><Fill><CssParameter name="fill">#b71c1c</CssParameter></Fill>
          <Priority>200</Priority><VendorOption name="conflictResolution">true</VendorOption><VendorOption name="partials">false</VendorOption><VendorOption name="maxDisplacement">20</VendorOption>
        </TextSymbolizer></Rule>
      <VendorOption name="inclusion">mapOnly</VendorOption>
    </FeatureTypeStyle>
    <FeatureTypeStyle>
      <Rule><Name>Main road names</Name><Title>Main road names</Title><ogc:Filter><ogc:And><ogc:PropertyIsGreaterThanOrEqualTo><ogc:PropertyName>row_width</ogc:PropertyName><ogc:Literal>18</ogc:Literal></ogc:PropertyIsGreaterThanOrEqualTo><ogc:PropertyIsLessThan><ogc:PropertyName>row_width</ogc:PropertyName><ogc:Literal>1000</ogc:Literal></ogc:PropertyIsLessThan></ogc:And></ogc:Filter><MaxScaleDenominator>36000</MaxScaleDenominator><TextSymbolizer>
          <Geometry><ogc:PropertyName>label_line</ogc:PropertyName></Geometry>
          <Label><ogc:Function name="strToUpperCase"><ogc:PropertyName>row_label</ogc:PropertyName></ogc:Function></Label>
          <Font><CssParameter name="font-family">SansSerif</CssParameter><CssParameter name="font-size">12</CssParameter><CssParameter name="font-weight">bold</CssParameter></Font>
          <LabelPlacement><LinePlacement><PerpendicularOffset>8</PerpendicularOffset></LinePlacement></LabelPlacement>
          <Halo><Radius>1.8</Radius><Fill><CssParameter name="fill">#ffffff</CssParameter></Fill></Halo><Fill><CssParameter name="fill">#3c4043</CssParameter></Fill>
          <Priority>600</Priority><VendorOption name="followLine">true</VendorOption><VendorOption name="maxAngleDelta">35</VendorOption>
          <VendorOption name="repeat">380</VendorOption><VendorOption name="maxDisplacement">120</VendorOption>
          <VendorOption name="group">false</VendorOption><VendorOption name="partials">false</VendorOption>
        </TextSymbolizer></Rule>
      <VendorOption name="inclusion">mapOnly</VendorOption>
    </FeatureTypeStyle>
    <FeatureTypeStyle>
      <Rule><Name>Sector road names</Name><Title>Sector road names</Title><ogc:Filter><ogc:And><ogc:PropertyIsGreaterThanOrEqualTo><ogc:PropertyName>row_width</ogc:PropertyName><ogc:Literal>9</ogc:Literal></ogc:PropertyIsGreaterThanOrEqualTo><ogc:PropertyIsLessThan><ogc:PropertyName>row_width</ogc:PropertyName><ogc:Literal>18</ogc:Literal></ogc:PropertyIsLessThan></ogc:And></ogc:Filter><MaxScaleDenominator>9000</MaxScaleDenominator><TextSymbolizer>
          <Geometry><ogc:PropertyName>label_line</ogc:PropertyName></Geometry>
          <Label><ogc:Function name="strToUpperCase"><ogc:PropertyName>row_label</ogc:PropertyName></ogc:Function></Label>
          <Font><CssParameter name="font-family">SansSerif</CssParameter><CssParameter name="font-size">11</CssParameter><CssParameter name="font-weight">bold</CssParameter></Font>
          <LabelPlacement><LinePlacement><PerpendicularOffset>8</PerpendicularOffset></LinePlacement></LabelPlacement>
          <Halo><Radius>1.8</Radius><Fill><CssParameter name="fill">#ffffff</CssParameter></Fill></Halo><Fill><CssParameter name="fill">#3c4043</CssParameter></Fill>
          <Priority>600</Priority><VendorOption name="followLine">true</VendorOption><VendorOption name="maxAngleDelta">35</VendorOption>
          <VendorOption name="repeat">380</VendorOption><VendorOption name="maxDisplacement">120</VendorOption>
          <VendorOption name="group">false</VendorOption><VendorOption name="partials">false</VendorOption>
        </TextSymbolizer></Rule>
      <VendorOption name="inclusion">mapOnly</VendorOption>
    </FeatureTypeStyle>
    <FeatureTypeStyle>
      <Rule><Name>Lane names</Name><Title>Lane names</Title><ogc:Filter><ogc:And><ogc:PropertyIsGreaterThanOrEqualTo><ogc:PropertyName>row_width</ogc:PropertyName><ogc:Literal>0</ogc:Literal></ogc:PropertyIsGreaterThanOrEqualTo><ogc:PropertyIsLessThan><ogc:PropertyName>row_width</ogc:PropertyName><ogc:Literal>9</ogc:Literal></ogc:PropertyIsLessThan></ogc:And></ogc:Filter><MaxScaleDenominator>3000</MaxScaleDenominator><TextSymbolizer>
          <Geometry><ogc:PropertyName>label_line</ogc:PropertyName></Geometry>
          <Label><ogc:Function name="strToUpperCase"><ogc:PropertyName>row_label</ogc:PropertyName></ogc:Function></Label>
          <Font><CssParameter name="font-family">SansSerif</CssParameter><CssParameter name="font-size">10</CssParameter><CssParameter name="font-weight">bold</CssParameter></Font>
          <LabelPlacement><LinePlacement><PerpendicularOffset>8</PerpendicularOffset></LinePlacement></LabelPlacement>
          <Halo><Radius>1.8</Radius><Fill><CssParameter name="fill">#ffffff</CssParameter></Fill></Halo><Fill><CssParameter name="fill">#3c4043</CssParameter></Fill>
          <Priority>600</Priority><VendorOption name="followLine">true</VendorOption><VendorOption name="maxAngleDelta">35</VendorOption>
          <VendorOption name="repeat">380</VendorOption><VendorOption name="maxDisplacement">120</VendorOption>
          <VendorOption name="group">false</VendorOption><VendorOption name="partials">false</VendorOption>
        </TextSymbolizer></Rule>
      <VendorOption name="inclusion">mapOnly</VendorOption>
    </FeatureTypeStyle>
  </UserStyle></NamedLayer>
</StyledLayerDescriptor>