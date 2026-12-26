import React from 'react';
import Svg, { Circle, Line, Path } from 'react-native-svg';

const STROKE = 1.9;

interface IconProps {
  color: string;
  size?: number;
}

export function HelpIcon({ color, size = 22 }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Circle cx={12} cy={12} r={9} stroke={color} strokeWidth={STROKE} />
      <Circle cx={12} cy={8.2} r={1.15} fill={color} />
      <Line x1={12} y1={11} x2={12} y2={16.4} stroke={color} strokeWidth={STROKE} strokeLinecap="round" />
    </Svg>
  );
}

export function BackIcon({ color, size = 22 }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M14.5 6L8.5 12L14.5 18"
        stroke={color}
        strokeWidth={STROKE}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

export function LogoutIcon({ color, size = 22 }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M10 7V6.2C10 5.54 10.54 5 11.2 5H18.8C19.46 5 20 5.54 20 6.2V17.8C20 18.46 19.46 19 18.8 19H11.2C10.54 19 10 18.46 10 17.8V17"
        stroke={color}
        strokeWidth={STROKE}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <Path
        d="M14 12H4M4 12L7 9M4 12L7 15"
        stroke={color}
        strokeWidth={STROKE}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}