// Which "Colour by allotment status" map the dashboard asks the map server for, and so how its legend draws a status.
//   'status'  the style that is live now: the plot's FILL is its status (Vacant orange, Allotted blue...).
//   'use'     the new style: the plot's FILL is what it is used for, its OUTLINE is its status.
// Change it to 'use' ONLY after the database step (db/plot-use.sql, db/plot-use-map.sql) and the style 'vrindavan_layout_status_use' are
// live on the map server; to go back, change it back to 'status'. One value, so the map and the legend can never disagree.
export const STATUS_MAP_STYLE = 'status'

export const STATUS_STYLE_NAME = {
  status: 'Planning:vrindavan_layout_status',
  use: 'Planning:vrindavan_layout_status_use',
}[STATUS_MAP_STYLE]
