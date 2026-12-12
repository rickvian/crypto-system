/** class-transformer helper: trims strings and leaves other types for the type validators. */
export const trimString = ({ value }: { value: unknown }): unknown =>
  typeof value === 'string' ? value.trim() : value;
