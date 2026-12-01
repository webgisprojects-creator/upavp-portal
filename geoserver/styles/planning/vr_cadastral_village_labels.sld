<?xml version='1.0' encoding='utf-8'?>
<StyledLayerDescriptor xmlns="http://www.opengis.net/sld" xmlns:ogc="http://www.opengis.net/ogc" version="1.0.0">
  <NamedLayer><Name>Planning:vrindavan_cadastral</Name><UserStyle><Name>vr_cadastral_village_labels</Name><Title>Village cadastral (names only)</Title>
    <FeatureTypeStyle>
      <Rule><Name>Gata numbers</Name><Title>Gata numbers</Title><MaxScaleDenominator>4500</MaxScaleDenominator>
        <TextSymbolizer><Label><ogc:PropertyName>gata_no</ogc:PropertyName></Label>
          <Font><CssParameter name="font-family">SansSerif</CssParameter><CssParameter name="font-size">9</CssParameter><CssParameter name="font-weight">bold</CssParameter></Font>
          <LabelPlacement><PointPlacement><AnchorPoint><AnchorPointX>0.5</AnchorPointX><AnchorPointY>0.5</AnchorPointY></AnchorPoint></PointPlacement></LabelPlacement>
          <Halo><Radius>1.5</Radius><Fill><CssParameter name="fill">#ffffff</CssParameter></Fill></Halo><Fill><CssParameter name="fill">#263238</CssParameter></Fill>
          <Priority>300</Priority><VendorOption name="goodnessOfFit">0.5</VendorOption><VendorOption name="maxDisplacement">6</VendorOption>
        </TextSymbolizer></Rule>
      <VendorOption name="inclusion">mapOnly</VendorOption>
    </FeatureTypeStyle>
  </UserStyle></NamedLayer>
</StyledLayerDescriptor>