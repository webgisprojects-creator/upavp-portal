<?xml version='1.0' encoding='utf-8'?>
<StyledLayerDescriptor xmlns="http://www.opengis.net/sld" xmlns:ogc="http://www.opengis.net/ogc" version="1.0.0">
  <NamedLayer><Name>Planning:vrindavan_landuse</Name><UserStyle><Name>vr_landuse_labels</Name><Title>Land use, all sectors (names only)</Title>
    <FeatureTypeStyle>
      <Rule><Name>Land use names</Name><MaxScaleDenominator>8600</MaxScaleDenominator>
        <TextSymbolizer><Label><ogc:PropertyName>landuse</ogc:PropertyName></Label>
          <Font><CssParameter name="font-family">SansSerif</CssParameter><CssParameter name="font-size">10</CssParameter><CssParameter name="font-style">italic</CssParameter></Font>
          <LabelPlacement><PointPlacement><AnchorPoint><AnchorPointX>0.5</AnchorPointX><AnchorPointY>0.5</AnchorPointY></AnchorPoint></PointPlacement></LabelPlacement>
          <Halo><Radius>1.4</Radius><Fill><CssParameter name="fill">#ffffff</CssParameter></Fill></Halo><Fill><CssParameter name="fill">#1f2933</CssParameter></Fill>
          <Priority>450</Priority><VendorOption name="autoWrap">70</VendorOption><VendorOption name="goodnessOfFit">0.7</VendorOption>
          <VendorOption name="maxDisplacement">10</VendorOption><VendorOption name="polygonAlign">mbr</VendorOption>
        </TextSymbolizer></Rule>
      <VendorOption name="inclusion">mapOnly</VendorOption>
    </FeatureTypeStyle>
  </UserStyle></NamedLayer>
</StyledLayerDescriptor>