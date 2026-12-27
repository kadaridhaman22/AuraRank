import React, { useState } from 'react';
import { TextInput, type TextInputProps } from 'react-native';

interface NumericDraftInputProps
  extends Omit<TextInputProps, 'value' | 'onChangeText' | 'keyboardType'> {
  value: number;
  min: number;
  max: number;
  fallbackValue?: number;
  allowDecimal?: boolean;
  onCommit: (nextValue: number) => void;
}

function sanitizeNumericDraft(raw: string, allowDecimal: boolean): string {
  if (!allowDecimal) {
    return raw.replace(/[^0-9]/g, '');
  }
  const stripped = raw.replace(/[^0-9.]/g, '');
  const dotIndex = stripped.indexOf('.');
  if (dotIndex === -1) return stripped;
  return stripped.slice(0, dotIndex + 1) + stripped.slice(dotIndex + 1).replace(/\./g, '');
}

function normalizeValue(raw: number, min: number, max: number, allowDecimal: boolean): number {
  const clamped = Math.min(Math.max(raw, min), max);
  return allowDecimal ? Math.round(clamped * 100) / 100 : Math.round(clamped);
}

/**
 * Controlled numeric TextInput that keeps a string draft while focused so users
 * can clear fields or type decimal weights (e.g. `22.5`) without cursor/value snapping.
 */
export function NumericDraftInput({
  value,
  min,
  max,
  fallbackValue,
  allowDecimal = false,
  onCommit,
  onFocus,
  onBlur,
  ...rest
}: NumericDraftInputProps) {
  const fallback = fallbackValue ?? min;
  const [focused, setFocused] = useState(false);
  const [draft, setDraft] = useState(() => String(value));

  return (
    <TextInput
      {...rest}
      keyboardType={allowDecimal ? 'decimal-pad' : 'number-pad'}
      value={focused ? draft : String(value)}
      onFocus={(e) => {
        setFocused(true);
        setDraft(String(value));
        onFocus?.(e);
      }}
      onChangeText={(raw) => {
        const cleaned = sanitizeNumericDraft(raw, allowDecimal);
        setDraft(cleaned);
        if (cleaned !== '' && cleaned !== '.') {
          const parsed = allowDecimal ? Number(cleaned) : parseInt(cleaned, 10);
          if (Number.isFinite(parsed)) {
            onCommit(normalizeValue(parsed, min, max, allowDecimal));
          }
        }
      }}
      onBlur={(e) => {
        setFocused(false);
        const parsed =
          draft === '' || draft === '.'
            ? fallback
            : allowDecimal
              ? Number(draft)
              : parseInt(draft, 10);
        const next = Number.isFinite(parsed)
          ? normalizeValue(parsed, min, max, allowDecimal)
          : fallback;
        onCommit(next);
        onBlur?.(e);
      }}
    />
  );
}
