const FILES = import.meta.glob<string>('../posters/*.webp', { eager: true, import: 'default' });

/** The name of the still of a picture of the atlas: `npm run posters` draws them. */
export const posterName = (hash: string): string => hash.replace(/\W+/g, '-').replace(/^-|-$/g, '');

export const posterOf = (hash: string): string | undefined =>
  FILES[`../posters/${posterName(hash)}.webp`];
