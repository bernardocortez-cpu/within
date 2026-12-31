/** "Maçã" → "Maca": texts are compared without accents, since people often type without them. */
export const foldAccents = (value: string) => value.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
