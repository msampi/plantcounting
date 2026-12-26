import React from 'react';
import { render, screen } from '@testing-library/react-native';
import { CustomText, CustomTextInput } from '../src/components/CustomText';

describe('CustomText', () => {
  test('renders copy without following the device font scale', () => {
    render(<CustomText>Plant Counting</CustomText>);
    const node = screen.getByText('Plant Counting');
    expect(node.props.allowFontScaling).toBe(false);
    expect(node.props.maxFontSizeMultiplier).toBe(1);
  });

  test('locks TextInput against device font scale', () => {
    render(<CustomTextInput value="53" onChangeText={() => undefined} />);
    const node = screen.getByDisplayValue('53');
    expect(node.props.allowFontScaling).toBe(false);
    expect(node.props.maxFontSizeMultiplier).toBe(1);
  });
});
