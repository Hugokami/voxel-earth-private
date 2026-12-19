// Original arcade silhouettes for the four equipped Battle Royale slots.
// These paths are decorative game glyphs, not diagrams of real equipment.
const GLYPHS={
  m416:'M2 4h6v2h3V3h13v1h12v2H25v2h-5l-1 3h-4v-3h-4l-3 2H2z',
  akm:'M2 4h7l3-2h11l3 2h10v2H25l-2 2h-5l2 3h-5l-2-3H9L5 10H2z',
  scar_l:'M2 3h6l3 2 3-2h13v1h9v2H27v2h-7v3h-4V8h-5l-3 2H2z',
  mp5:'M4 4h5l3-2h10l3 3h6v2h-8l-4 1-1 3h-4V8l-4-1-3 2H4z',
  vector:'M5 3h8v2h12v1h7v2h-9l-5 3h-6V8H5zM15 8v1h3V8z',
  awp:'M1 5h7l3-2h5V1h11v2h-3v2h13v2H28l-3 2h-7l-2 2h-4V8H9L5 10H1z',
  kar98:'M1 5h8l4-2h10v2h14v2H24l-3 2h-8l-3-1-5 3H1z',
  mini14:'M2 5h6l4-2h4V2h8v2h-2v1h14v2H25l-1 2h-5l-1 2h-4V8h-4l-4 2H2z',
  m870:'M2 4h6l4-2h17v1h8v2h-7v2h-7l-1 2h-9l-4-1-5 3H2z',
  s12k:'M2 4h7l4-2h13v2h10v2h-8l-4 2h-4v3h-6V8h-3l-5 2H2z',
  m249:'M2 4h6l4-2h12v1h5v2h7v2h-7v2h-7v2h-8V9h-3l-6 2H2z',
  rpg:'M2 4h7V3h19l5-2 4 2v6l-4 1-5-3h-8v3h-5V7H2z',
  glock18:'M8 3h22v3h-8l-3 5h-7l2-5H8zM17 6l-1 2h2l1-2z',
  katana:'M2 10l10-3-1-2 3-1 1 2L34 1l3 1-4 3-17 4 1 2-3 1-1-2-10 2z'
};
const FALLBACK='M4 4h8l3-2h11v2h8v2h-9l-2 2h-6v3h-4V8H9l-5 2z';

export function brWeaponGlyph(id){
  return id?(Object.hasOwn(GLYPHS,id)?GLYPHS[id]:FALLBACK):'';
}

export function syncBrWeaponGlyph(path,id){
  const shape=brWeaponGlyph(id);
  if(path&&path.getAttribute('d')!==shape)path.setAttribute('d',shape);
}
