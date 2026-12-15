<?xml version='1.0' encoding='utf-8'?>
<!-- Village names, version 2. Changes from vr_village_boundary_labels: (1) no zoom limit at the close end (it stopped at 1:20,000, so no name at all when zoomed in);
     (2) the name is placed on the part of the village that is in the picture (the village polygon cut with the map box), not on the middle of the whole
     village: the villages are 1.4 to 11.9 square km, so the middle was often outside the screen and the name disappeared after panning. -->
<StyledLayerDescriptor xmlns="http://www.opengis.net/sld" xmlns:ogc="http://www.opengis.net/ogc" version="1.0.0">
  <NamedLayer><Name>Planning:vrindavan_village_boundary</Name><UserStyle><Name>vr_village_boundary_labels2</Name>
    <FeatureTypeStyle>
      <Rule><Name>Names</Name><Title>Names</Title><MinScaleDenominator>500</MinScaleDenominator><MaxScaleDenominator>80000</MaxScaleDenominator>
        <TextSymbolizer>
          <Geometry>
            <ogc:Function name="centroid"><ogc:Function name="intersection"><ogc:PropertyName>geom</ogc:PropertyName><ogc:Function name="env"><ogc:Literal>wms_bbox</ogc:Literal></ogc:Function></ogc:Function></ogc:Function>
          </Geometry>
          <Label><ogc:PropertyName>name</ogc:PropertyName></Label>
          <Font><CssParameter name="font-family">SansSerif</CssParameter><CssParameter name="font-size">12</CssParameter><CssParameter name="font-weight">bold</CssParameter><CssParameter name="font-style">italic</CssParameter></Font>
          <LabelPlacement><PointPlacement><AnchorPoint><AnchorPointX>0.5</AnchorPointX><AnchorPointY>0.5</AnchorPointY></AnchorPoint></PointPlacement></LabelPlacement>
          <Halo><Radius>2</Radius><Fill><CssParameter name="fill">#ffffff</CssParameter></Fill></Halo><Fill><CssParameter name="fill">#00554a</CssParameter></Fill>
          <Priority>800</Priority><VendorOption name="group">yes</VendorOption><VendorOption name="goodnessOfFit">0</VendorOption><VendorOption name="spaceAround">4</VendorOption><VendorOption name="partials">true</VendorOption>
        </TextSymbolizer>
      </Rule>
      <VendorOption name="inclusion">mapOnly</VendorOption>
    </FeatureTypeStyle>
  </UserStyle></NamedLayer>
</StyledLayerDescriptor>
