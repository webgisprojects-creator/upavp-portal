<?xml version='1.0' encoding='utf-8'?>
<StyledLayerDescriptor xmlns="http://www.opengis.net/sld" xmlns:ogc="http://www.opengis.net/ogc" version="1.0.0">
  <NamedLayer><Name>Planning:vrindavan_village_boundary</Name><UserStyle><Name>vr_village_boundary_labels</Name>
    <FeatureTypeStyle>
      <Rule><Name>Names</Name><Title>Names</Title><MinScaleDenominator>20000</MinScaleDenominator><MaxScaleDenominator>80000</MaxScaleDenominator><TextSymbolizer>
          <Label><ogc:PropertyName>name</ogc:PropertyName></Label>
          <Font><CssParameter name="font-family">SansSerif</CssParameter><CssParameter name="font-size">12</CssParameter><CssParameter name="font-weight">bold</CssParameter><CssParameter name="font-style">italic</CssParameter></Font>
          <LabelPlacement><PointPlacement><AnchorPoint><AnchorPointX>0.5</AnchorPointX><AnchorPointY>0.5</AnchorPointY></AnchorPoint></PointPlacement></LabelPlacement>
          <Halo><Radius>2</Radius><Fill><CssParameter name="fill">#ffffff</CssParameter></Fill></Halo><Fill><CssParameter name="fill">#00554a</CssParameter></Fill>
          <Priority>800</Priority><VendorOption name="group">yes</VendorOption><VendorOption name="goodnessOfFit">0.3</VendorOption><VendorOption name="spaceAround">4</VendorOption>
        </TextSymbolizer></Rule>
      <VendorOption name="inclusion">mapOnly</VendorOption>
    </FeatureTypeStyle>
  </UserStyle></NamedLayer>
</StyledLayerDescriptor>