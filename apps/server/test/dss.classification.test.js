import assert from 'node:assert/strict'
import { test } from 'node:test'
import { classifyLayoutRecord } from '../src/services/dss.classification.js'

test('administrative vacancy comes only from status and never implies physical vacancy', () => {
  const record = classifyLayoutRecord({ propertyt: 'Vacant' })
  assert.equal(record.administrativeStatus.key, 'unknown')
  assert.equal(record.physicalStatus, 'Unknown')

  const vacant = classifyLayoutRecord({ status: 'Vacant' })
  assert.equal(vacant.administrativeStatus.key, 'vacant')
  assert.equal(vacant.physicalStatus, 'Unknown')

  const blank = classifyLayoutRecord({ status: '  ' })
  assert.equal(blank.administrativeStatus.key, 'unknown')
})

test('recognizes Group Housing as a GIS parent parcel without resolving flats', () => {
  const record = classifyLayoutRecord({
    gid: 338,
    category: 'GROUP HOUSING',
    category_1: 'Group Housing',
    property_t: 'Non Residential',
    propertyt: 'Residential',
    landusenam: 'Vrindavan Yojana No.-2 (GEN)',
    status: 'Alloted',
  })

  assert.equal(record.gisParcelId, '338')
  assert.equal(record.mainCategory.key, 'group-housing')
  assert.equal(record.propertyForm.key, 'group-housing-parcel')
  assert.equal(record.recordLevel, 'parcel')
  assert.equal(record.registeredPropertyCategory, null)
  assert.equal(record.plannedLandUse, 'Vrindavan Yojana No.-2 (GEN)')
  assert.equal(record.administrativeStatus.key, 'allotted')
  assert.equal(record.physicalStatus, 'Unknown')
  assert.equal(record.classificationStatus, 'needs-review')
  assert.match(record.conflictReason, /property_t.*propertyt/)
})

test('does not equate generic Non Residential with Commercial', () => {
  const record = classifyLayoutRecord({
    category: 'UNSPECIFIED',
    property_t: 'Non Residential',
    propertyt: 'Non Residential',
  })

  assert.equal(record.mainCategory.key, 'non-residential-untyped')
  assert.notEqual(record.mainCategory.key, 'commercial')
})

test('uses explicit commercial and institutional evidence while preserving source values', () => {
  const commercial = classifyLayoutRecord({
    category: 'COMMERCIAL PLOT',
    category_1: 'Commercial Plot',
    property_t: 'Non Residential',
    propertyt: 'Non Residential',
  })
  assert.equal(commercial.mainCategory.key, 'commercial')
  assert.equal(commercial.propertyForm.key, 'commercial-plot')
  assert.equal(commercial.sourceValues.property_t, 'Non Residential')
  assert.equal(commercial.sourceValues.propertyt, 'Non Residential')

  const school = classifyLayoutRecord({ category: 'SCHOOL', category_1: 'School Educational Plot' })
  assert.equal(school.mainCategory.key, 'institutional')
  assert.equal(school.propertyForm.key, 'institutional-parcel')
})
