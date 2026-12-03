/**
 * ViewBox for the stylised network map. Lives in a plain module (not the
 * "use client" component) so server code gets real numbers, not client references.
 */
export const NETWORK_VB_W = 1000;
/** NETWORK_VB_W / aspectRatio(LONDON_NETWORK_BOUNDS), rounded. Asserted in tests. */
export const NETWORK_VB_H = 656;
