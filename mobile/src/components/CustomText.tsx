import React from 'react';
import { Text, TextInput, type TextInputProps, type TextProps } from 'react-native';

/**
 * Locks type to the designed sizes so Android/iOS accessibility font scale
 * cannot blow up labels, buttons, or overlays.
 */
export function CustomText({
  allowFontScaling: _allowFontScaling,
  maxFontSizeMultiplier: _maxFontSizeMultiplier,
  ...props
}: TextProps) {
  return <Text {...props} allowFontScaling={false} maxFontSizeMultiplier={1} />;
}

export function CustomTextInput({
  allowFontScaling: _allowFontScaling,
  maxFontSizeMultiplier: _maxFontSizeMultiplier,
  ...props
}: TextInputProps) {
  return <TextInput {...props} allowFontScaling={false} maxFontSizeMultiplier={1} />;
}
