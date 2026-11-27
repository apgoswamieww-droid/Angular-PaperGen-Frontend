import { Validators } from '@angular/forms';

export const MEDIUM_CODE_PATTERN = /^[a-z0-9][a-z0-9-]{0,15}$/i;
export const EQUIVALENCE_KEY_PATTERN = /^[a-z0-9][a-z0-9._:-]{0,79}$/i;

export const mediumCodeValidators = [
  Validators.maxLength(16),
  Validators.pattern(MEDIUM_CODE_PATTERN),
];

export const equivalenceKeyValidators = [
  Validators.maxLength(80),
  Validators.pattern(EQUIVALENCE_KEY_PATTERN),
];

/**
 * Emits a property patch only when a non-empty key is entered or an existing
 * key was explicitly cleared during an edit.
 */
export function optionalKeyPatch<TKey extends string>(
  field: TKey,
  rawValue: string,
  editing: boolean,
  initialValue: string | null,
): Partial<Record<TKey, string | null>> {
  const normalized = rawValue.trim().toLowerCase();

  if (normalized !== '') {
    return { [field]: normalized } as Partial<Record<TKey, string | null>>;
  }

  if (editing && initialValue !== null) {
    return { [field]: null } as Partial<Record<TKey, string | null>>;
  }

  return {};
}
