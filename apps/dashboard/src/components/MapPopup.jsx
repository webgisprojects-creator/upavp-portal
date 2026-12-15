import { PROPERTY_TYPE_LABEL } from '../config/fieldNames.js'
import { useEffect, useState } from 'react'
import { loadGroupHousingIndex, normalisePlot, openGroupHousing } from '../lib/groupHousing.js'
import { filterLayoutPopupProperties, plotNote, plotRemark } from '../lib/layoutPopup.js'
import { REMARK_NOTE, remarkColor } from '../config/fieldRemarks.js'
import { streetViewUrl } from '../lib/streetView.js'
import '../style/MapPopup.css'

const propertyLabels = {
  gisparcelid: 'Layout record ID',
  gispropertyclassification: 'Source property classification',
  maincategory: 'DSS-assessed main category',
  propertyform: 'DSS-assessed property form',
  recordlevel: 'Record level',
  administrativestatus: 'Administrative status',
  physicalstatus: 'Physical status',
  sourceareasqm: 'Stored area_sq_m (m²)',
  matchingmethod: 'Match method',
  matchstatus: 'Match status',
  classificationstatus: 'Classification status',
  classificationevidence: 'Classification evidence',
  conflictreason: 'Classification conflict',
  shape_area: 'Area',
  village_na: 'Village Name',
  scheme_na: 'Scheme Name',
  area_in_ac: 'Area (acre)',
  area_in_ha: 'Area (hectare)',
  area_in_hec: 'Area (hectare)',
  vill_name: 'Village Name',
  yojana_num: 'Yojana Number',
  district_n: 'District Name',
  area_sq_m: 'Area (sq. m)',
  categoryna: 'Category Name',
  category_1: 'Category Name',
  schemename: 'Scheme Name',
  propertyty: PROPERTY_TYPE_LABEL,
  property_t: PROPERTY_TYPE_LABEL,
  propertyt: PROPERTY_TYPE_LABEL,
  propertyst: 'Property Status',
  layout_n: 'Layout Number',
  propertyno: 'Property Number',
  emoname: 'EMO Name',
  paidamount: 'Paid Amount',
}

function getPropertyLabel(key) {
  return (
    propertyLabels[key.toLowerCase()] ??
    key
      .split('_')
      .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
      .join(' ')
  )
}

function MapPopup({ popup, onClose }) {
  const [informationType, setInformationType] = useState('PEMS')
  const [plans, setPlans] = useState({}) // plots that have a prepared group housing plan
  useEffect(() => { loadGroupHousingIndex().then(setPlans) }, [])

  return (
    <div
      className="map-popup"
      role="dialog"
      aria-label="Map feature information"
      style={{ display: popup ? 'block' : 'none' }}
    >
      {popup && (
        <>
          <div className="map-popup__header">
            <strong>Feature information</strong>
            <button
              className="map-popup__close"
              type="button"
              aria-label="Close popup"
              onClick={() => {
                setInformationType('PEMS')
                onClose()
              }}
            >
              ×
            </button>
          </div>
          <div className="map-popup__body" aria-live="polite">
            {popup.loading && <p className="map-popup__message">Loading feature details…</p>}
            {!popup.loading && popup.error && (
              <p className="map-popup__message map-popup__message--error">{popup.error}</p>
            )}
            {!popup.loading && !popup.error && popup.features.length === 0 && (
              <p className="map-popup__message">No features found at this location.</p>
            )}
            {!popup.loading &&
              !popup.error &&
              popup.features.map((feature, index) => {
                const isLayoutFeature = feature.layerName === 'Vrindavan Plot Layout'
                const properties = feature.rows ?? (isLayoutFeature
                  ? filterLayoutPopupProperties(feature.properties, informationType).filter(([, value]) => value != null && value !== '')
                  : Object.entries(feature.properties))

                return (
                  <section className="map-popup__feature" key={`${feature.layerName}-${index}`}>
                    <div className="map-popup__feature-heading">
                      <h3>{feature.layerName}</h3>
                      {isLayoutFeature && (
                        <button
                          className="map-popup__mode-toggle"
                          type="button"
                          role="switch"
                          aria-checked={informationType === 'PEMS'}
                          aria-label={`Show ${informationType === 'PEMS' ? 'PEPO' : 'PEMS'} layout information`}
                          data-mode={informationType}
                          onClick={() =>
                            setInformationType((current) => (current === 'PEMS' ? 'PEPO' : 'PEMS'))
                          }
                        >
                          <span className="map-popup__mode-option">PEMS</span>
                          <span className="map-popup__mode-option">PEPO</span>
                        </button>
                      )}
                    </div>
                    {feature.location && (
                      <div className="map-popup__location">
                        <span>
                          Latitude <b>{feature.location.lat.toFixed(6)}</b> · Longitude <b>{feature.location.lon.toFixed(6)}</b>
                        </span>
                        <a href={streetViewUrl(feature.location)} target="_blank" rel="noopener noreferrer">Open Street View</a>
                      </div>
                    )}
                    {isLayoutFeature && plans[normalisePlot(feature.properties?.plot_no_)] && (
                      <button type="button" className="map-popup__3d" onClick={() => openGroupHousing(feature.properties.plot_no_)}>View in 3D</button>
                    )}
                    {isLayoutFeature && plotNote(feature.properties) && (
                      <p className={`map-popup__note map-popup__note--${plotNote(feature.properties).tone}`}>{plotNote(feature.properties).text}</p>
                    )}
                    {isLayoutFeature && plotRemark(feature.properties) && (
                      <div className="map-popup__remark" style={{ borderLeftColor: remarkColor(plotRemark(feature.properties).label) }}>
                        <strong>Field inspection remark (unverified)</strong>
                        <span>{plotRemark(feature.properties).label}</span>
                        {plotRemark(feature.properties).text && <small>As typed: {plotRemark(feature.properties).text}</small>}
                        {plotRemark(feature.properties).points > 0 && <small>{plotRemark(feature.properties).points} field points on this plot</small>}
                        <small>{REMARK_NOTE}</small>
                      </div>
                    )}
                    {properties.length ? (
                      <dl>
                        {properties.map(([key, value]) => (
                          <div className="map-popup__property" key={key}>
                            <dt>{feature.rows ? key : getPropertyLabel(key)}</dt>
                            <dd>{value == null || value === '' ? '—' : String(value)}</dd>
                          </div>
                        ))}
                      </dl>
                    ) : (
                      <p className="map-popup__message">No attributes are available.</p>
                    )}
                  </section>
                )
              })}
          </div>
        </>
      )}
    </div>
  )
}

export default MapPopup
