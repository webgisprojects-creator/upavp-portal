<?xml version='1.0' encoding='utf-8'?>
<StyledLayerDescriptor xmlns="http://www.opengis.net/sld" xmlns:ogc="http://www.opengis.net/ogc" version="1.0.0">
  <NamedLayer><Name>Planning:vrindavan_layout</Name><UserStyle><Name>vrindavan_layout_labels</Name><Title>Vrindavan plots (names only)</Title>
    <FeatureTypeStyle>
      <Rule><Name>category labels</Name><MinScaleDenominator>2133</MinScaleDenominator><MaxScaleDenominator>4300</MaxScaleDenominator>
        <TextSymbolizer><Label><ogc:PropertyName>category</ogc:PropertyName></Label>
          <Font><CssParameter name="font-family">SansSerif</CssParameter><CssParameter name="font-size">10</CssParameter><CssParameter name="font-weight">bold</CssParameter></Font>
          <LabelPlacement><PointPlacement><AnchorPoint><AnchorPointX>0.5</AnchorPointX><AnchorPointY>0.5</AnchorPointY></AnchorPoint></PointPlacement></LabelPlacement>
          <Halo><Radius>1.4</Radius><Fill><CssParameter name="fill">#ffffff</CssParameter></Fill></Halo><Fill><CssParameter name="fill">#111111</CssParameter></Fill>
          <Priority>500</Priority><VendorOption name="autoWrap">80</VendorOption><VendorOption name="goodnessOfFit">0.8</VendorOption>
        </TextSymbolizer></Rule>
      <Rule><Name>plot_no_ labels</Name><MaxScaleDenominator>2133</MaxScaleDenominator>
        <TextSymbolizer><Label><ogc:PropertyName>plot_no_</ogc:PropertyName></Label>
          <Font><CssParameter name="font-family">SansSerif</CssParameter><CssParameter name="font-size">11</CssParameter><CssParameter name="font-weight">bold</CssParameter></Font>
          <LabelPlacement><PointPlacement><AnchorPoint><AnchorPointX>0.5</AnchorPointX><AnchorPointY>0.5</AnchorPointY></AnchorPoint></PointPlacement></LabelPlacement>
          <Halo><Radius>1.4</Radius><Fill><CssParameter name="fill">#ffffff</CssParameter></Fill></Halo><Fill><CssParameter name="fill">#111111</CssParameter></Fill>
          <Priority>500</Priority><VendorOption name="autoWrap">80</VendorOption><VendorOption name="goodnessOfFit">0.8</VendorOption>
        </TextSymbolizer></Rule>
      <VendorOption name="inclusion">mapOnly</VendorOption>
    </FeatureTypeStyle>
  </UserStyle></NamedLayer>
</StyledLayerDescriptor>