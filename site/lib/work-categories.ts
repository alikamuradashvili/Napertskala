import type { ServiceSlug } from './services';

export const workCategories = [
  { id: 'gazebos', ka: 'ფანჩატური', en: 'Gazebos', always: true },
  { id: 'garden', ka: 'ეზო და ბაღი', en: 'Garden & yard', always: true },
  { id: 'braziers', ka: 'მაყალი', en: 'Braziers', always: true },
  { id: 'fences', ka: 'ღობე', en: 'Fences', always: true },
  { id: 'stairs', ka: 'კიბე', en: 'Stairs', always: true },
  { id: 'heavy-equipment', ka: 'მძიმე ტექნიკა', en: 'Heavy machinery', always: true },
  { id: 'canopies', ka: 'ფარდულები', en: 'Canopies', always: false },
  { id: 'structures', ka: 'ლითონის კონსტრუქციები', en: 'Metal structures', always: false },
  { id: 'engraving', ka: 'გრავირება', en: 'Engraving', always: false },
  { id: 'electrical', ka: 'ელექტრო სამუშაოები', en: 'Electrical work', always: false },
  { id: 'diagnostics', ka: 'ავტო დიაგნოსტიკა', en: 'Car diagnostics', always: false },
  { id: 'other', ka: 'სხვა ნამუშევრები', en: 'Other work', always: false },
] as const;
export type WorkCategory = (typeof workCategories)[number]['id'];

// Known project photos have explicit tags rather than guesses from image content.
const builtIn: Record<string, WorkCategory[]> = {
  'steel-garden-gazebo.jpg': ['gazebos', 'garden'],
  'custom-brazier-welded-finished.jpeg': ['braziers', 'garden'],
  'canopy-frame-installation.jpg': ['canopies', 'garden'],
  'equipment-bucket-repair-2.jpg': ['heavy-equipment'],
  'spiral-staircase-complete.jpg': ['stairs'],
  'industrial-frame-fabrication-2.jpg': ['structures'],
  'canopy-beams-fabrication.jpg': ['canopies', 'garden'],
  'equipment-bucket-repair-1.jpg': ['heavy-equipment'],
  'canopy-frame-complete.jpg': ['canopies', 'garden'],
  'industrial-frame-fabrication-1.jpg': ['structures'],
  'canopy-frame-progress.jpg': ['canopies', 'garden'],
  'spiral-staircase-detail.jpg': ['stairs'],
  'industrial-frame-fabrication-3.jpg': ['structures'],
  'canopy-frame-painted.jpg': ['canopies', 'garden'],
  'personalized-georgian-skewer-sets-display-1.jpeg': ['engraving'],
  'personalized-georgian-skewer-sets-display-2.jpeg': ['engraving'],
  'engraved-skewer-set-grill-wide.jpeg': ['engraving'],
  'engraved-skewer-set-grill-close.jpeg': ['engraving'],
  'engraved-skewer-set-finished.jpeg': ['engraving'],
  'laser-engraving-process.jpeg': ['engraving'],
  'motsamkvrelo-engraved-panel.jpeg': ['engraving'],
  'engraved-skewer-set-outdoor.jpeg': ['engraving'],
  'motsamkvrelo-design-black-white.jpeg': ['engraving'],
};
const keywords: Partial<Record<WorkCategory, RegExp>> = {
  gazebos: /ფანჩატურ|პერგოლ|gazebo|pergola/i,
  garden: /ეზო|ეზოს|ბაღ|garden|landscap|yard/i,
  braziers: /მაყალ|brazier|barbecue|bbq/i,
  fences: /ღობ|ჭიშკარ|fenc|\bgates?\b/i,
  stairs: /კიბ|მოაჯირ|stair|railing|balustrade/i,
  'heavy-equipment': /მძიმე ტექნიკ|ექსკავატორ|კოვშ|excavator|bucket|heavy.?equipment|heavy.?machinery/i,
  canopies: /ფარდულ|გადახურვ|canop|awning|carport/i,
  structures: /კონსტრუქცი|სამრეწველო|industrial|steel.?frame|metal.?structur/i,
  engraving: /გრავირ|engravi|შამფურ|skewer|დეკორ|პანო|decor|panel/i,
};
export function categoriesForWork(photo: { src: string; ka: string; en: string; filename?: string }, service: ServiceSlug): WorkCategory[] {
  const filename = photo.src.split('/').pop() ?? '';
  if (photo.src.startsWith('/services/') && builtIn[filename]) return [...builtIn[filename]];
  // New uploads use their descriptive filename and Georgian/English alt text.
  const text = `${photo.filename ?? filename} ${photo.ka} ${photo.en}`;
  const tags = (Object.entries(keywords) as Array<[WorkCategory, RegExp]>)
    .filter(([, expression]) => expression.test(text)).map(([id]) => id);
  if ((tags.includes('gazebos') || tags.includes('canopies')) && !tags.includes('garden')) tags.push('garden');
  if (service === 'laser-cutting' && !tags.includes('engraving')) tags.push('engraving');
  if (service === 'electrical' && !tags.includes('electrical')) tags.push('electrical');
  if (service === 'diagnostics' && !tags.includes('diagnostics')) tags.push('diagnostics');
  if (service === 'excavator' && !tags.includes('heavy-equipment')) tags.push('heavy-equipment');
  return tags.length ? tags : ['other'];
}
// Alternative shots of the same engraving display/project share a portfolio slot.
// The service gallery and source files are kept intact. If a preferred photo is
// hidden, an available alternate can still represent that project.
const engravingPhotoGroups: Record<string, string> = {
  'personalized-georgian-skewer-sets-display-1.jpeg': 'personalized-display',
  'personalized-georgian-skewer-sets-display-2.jpeg': 'personalized-display',
  'engraved-skewer-set-grill-wide.jpeg': 'skewer-grill-display',
  'engraved-skewer-set-grill-close.jpeg': 'skewer-grill-display',
  'engraved-skewer-set-finished.jpeg': 'finished-skewer-set',
  'engraved-skewer-set-outdoor.jpeg': 'finished-skewer-set',
  'motsamkvrelo-engraved-panel.jpeg': 'engraved-panel',
  'motsamkvrelo-design-black-white.jpeg': 'engraved-panel',
};
export function uniqueWorkPhotos<T extends { src: string }>(photos: T[]): T[] {
  const seen = new Set<string>();
  return photos.filter((photo) => {
    const filename = photo.src.split('/').pop() ?? '';
    const group = photo.src.startsWith('/services/laser-cutting/') ? engravingPhotoGroups[filename] : undefined;
    const key = group ? `engraving-project:${group}` : photo.src;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}