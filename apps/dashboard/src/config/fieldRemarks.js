// The field team's inspection remark of a plot (db/field-remarks.sql). It belongs to the PLOT: it is shown in the plot's popup, in the Analysis
// filters, the chart, the cards and the table. Colours: a remark is never green (green is for parks); the strongest remarks are the reds.
export const REMARK_NOTE = 'Unverified field inspection note. It is not a legal status and does not change the allotment status.'
export const REMARK_COLORS = {
  'Dispute reported': '#b71c1c',
  'Layout mismatch and dispute reported': '#ad1457',
  'Layout mismatch reported': '#e6a100',
  'Plot not found on ground': '#37474f',
  'Reported outside AVP': '#795548',
  'STP boundary': '#00838f',
  'Other field note': '#7e57c2',
}
export const REMARK_CODE_COLORS = {
  dispute: '#b71c1c', layout_dispute: '#ad1457', layout_mismatch: '#e6a100', not_found: '#37474f', outside_avp: '#795548', stp_boundary: '#00838f', other: '#7e57c2',
}
export const remarkColor = (label) => REMARK_COLORS[label] ?? '#7e57c2'
export const remarkCodeColor = (code) => REMARK_CODE_COLORS[code] ?? null
