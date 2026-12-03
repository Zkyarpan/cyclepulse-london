/**
 * Approximate centreline of the River Thames through the cycle hire area,
 * west to east, as [latitude, longitude]. Waypoints follow the main bridges.
 *
 * This is a hand-placed, stylised illustration for decorative network views.
 * It is not survey data and must not be used for navigation or distance.
 */
export const THAMES_WAYPOINTS: ReadonlyArray<readonly [number, number]> = [
  [51.4925, -0.2445],
  [51.4884, -0.2302], // Hammersmith Bridge
  [51.4815, -0.2248],
  [51.4749, -0.2212], // Craven Cottage
  [51.4669, -0.2128], // Putney Bridge
  [51.4638, -0.2010],
  [51.4653, -0.188], // Wandsworth Bridge
  [51.4728, -0.1818],
  [51.4777, -0.1777],
  [51.4817, -0.1730], // Battersea Bridge
  [51.4827, -0.1667], // Albert Bridge
  [51.4847, -0.1497], // Chelsea Bridge
  [51.4858, -0.1385],
  [51.488, -0.1270], // Vauxhall Bridge
  [51.4945, -0.1227], // Lambeth Bridge
  [51.5008, -0.1219], // Westminster Bridge
  [51.5065, -0.1205], // Hungerford Bridge
  [51.5088, -0.1169], // Waterloo Bridge
  [51.5097, -0.1046], // Blackfriars Bridge
  [51.5085, -0.0945], // Southwark Bridge
  [51.5079, -0.0877], // London Bridge
  [51.5055, -0.0754], // Tower Bridge
  [51.5027, -0.0625], // Wapping
  [51.5068, -0.0505], // Rotherhithe
  [51.5085, -0.0365], // Limehouse
  [51.5045, -0.0290],
  [51.4960, -0.0262],
  [51.4885, -0.0240],
  [51.4855, -0.0105], // Greenwich foot tunnel
  [51.4880, 0.0010],
  [51.4970, 0.0060],
  [51.5065, 0.0055], // Blackwall
  [51.5100, 0.0125],
];
