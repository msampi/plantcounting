import React from 'react';
import { StyleSheet } from 'react-native';
import Svg, { Line, Polygon, Rect, Text as SvgText } from 'react-native-svg';
import { COLORS } from '../theme/colors';
import type { FrameOverlayState } from '../types/app';

interface CameraOverlayProps {
  overlay: FrameOverlayState;
}

/**
 * Exact visual overlay matching `PDI.Calibrar` and `PDI.Contar` in `legacy/decompiled-py/pdi.py`.
 * Uses `viewBox="0 0 480 640"` with `preserveAspectRatio="xMidYMid slice"` to stay aligned
 * with VisionCamera `resizeMode="cover"` preview.
 */
export function CameraOverlay({ overlay }: CameraOverlayProps) {
  const { width, height, mode, xCentro, yCentro, xBarritas, anchoMin, yLine, distEntreSurcosPX } =
    overlay;

  if (mode === 'calibrate') {
    const barY1 = Math.trunc(yCentro - 0.25 * yCentro);
    const barY2 = Math.trunc(yCentro + 0.25 * yCentro);
    const leftX = xCentro - xBarritas;
    const rightX = xCentro + xBarritas;

    return (
      <Svg
        style={StyleSheet.absoluteFill}
        viewBox={`0 0 ${width} ${height}`}
        preserveAspectRatio="xMidYMid slice"
        pointerEvents="none"
      >
        {/* Orange detected contours (cv2.drawContours BGR (80, 160, 240)) */}
        {overlay.contours.map((c, idx) => (
          <Polygon
            key={idx}
            points={c.points}
            fill={COLORS.calibrationContour}
            fillOpacity={0.18}
            stroke={COLORS.calibrationContour}
            strokeWidth={2}
          />
        ))}

        {/* Semi-transparent vertical red furrow bars (alpha = 0.5) */}
        <Line
          x1={leftX}
          y1={barY1}
          x2={leftX}
          y2={barY2}
          stroke={COLORS.furrowBar}
          strokeWidth={10}
          strokeOpacity={0.5}
          strokeLinecap="round"
        />
        <Line
          x1={rightX}
          y1={barY1}
          x2={rightX}
          y2={barY2}
          stroke={COLORS.furrowBar}
          strokeWidth={10}
          strokeOpacity={0.5}
          strokeLinecap="round"
        />

        {/* Blue size calibration squares (cv2.rectangle BGR (255, 0, 0)) */}
        <Rect
          x={leftX - anchoMin}
          y={yCentro - anchoMin}
          width={anchoMin * 2}
          height={anchoMin * 2}
          fill="none"
          stroke={COLORS.sizeSquare}
          strokeWidth={5}
          strokeOpacity={0.5}
        />
        <Rect
          x={rightX - anchoMin}
          y={yCentro - anchoMin}
          width={anchoMin * 2}
          height={anchoMin * 2}
          fill="none"
          stroke={COLORS.sizeSquare}
          strokeWidth={5}
          strokeOpacity={0.5}
        />
      </Svg>
    );
  }

  // Counting mode overlay (pdi.py:163-182)
  const leftBarX = Math.trunc(width / 2) - Math.trunc(distEntreSurcosPX / 2);
  const rightBarX = Math.trunc(width / 2) + Math.trunc(distEntreSurcosPX / 2);

  return (
    <Svg
      style={StyleSheet.absoluteFill}
      viewBox={`0 0 ${width} ${height}`}
      preserveAspectRatio="xMidYMid slice"
      pointerEvents="none"
    >
      {/* Detected plant organic contours: yellow above line, red once crossed */}
      {overlay.contours.length > 0
        ? overlay.contours.map((c, idx) => {
            const color = c.status === 'counted' ? COLORS.boxCounted : COLORS.boxPending;
            return (
              <Polygon
                key={idx}
                points={c.points}
                fill={color}
                fillOpacity={c.status === 'counted' ? 0.22 : 0.16}
                stroke={color}
                strokeWidth={2.5}
              />
            );
          })
        : overlay.boxes.map((b, idx) => (
            <Rect
              key={idx}
              x={b.x}
              y={b.y}
              width={b.w}
              height={b.h}
              fill="none"
              stroke={b.status === 'counted' ? COLORS.boxCounted : COLORS.boxPending}
              strokeWidth={2}
            />
          ))}

      {/* Vertical red bars at yLine */}
      <Line
        x1={leftBarX}
        y1={yLine - 30}
        x2={leftBarX}
        y2={yLine + 30}
        stroke={COLORS.furrowBar}
        strokeWidth={20}
        strokeOpacity={0.5}
        strokeLinecap="round"
      />
      <Line
        x1={rightBarX}
        y1={yLine - 30}
        x2={rightBarX}
        y2={yLine + 30}
        stroke={COLORS.furrowBar}
        strokeWidth={20}
        strokeOpacity={0.5}
        strokeLinecap="round"
      />

      {/* Horizontal tripwire line at 75% height */}
      <Line
        x1={0}
        y1={yLine}
        x2={width}
        y2={yLine}
        stroke={COLORS.tripwireLine}
        strokeWidth={3}
        strokeOpacity={0.5}
      />

      {/* Bottom cyan live counter box */}
      <Rect
        x={Math.trunc(width / 2) - 50}
        y={height - 85}
        width={100}
        height={60}
        fill={COLORS.counterBg}
        fillOpacity={0.5}
        stroke={COLORS.counterBg}
        strokeWidth={2}
      />
      <SvgText
        x={Math.trunc(width / 2)}
        y={height - 44}
        fill={COLORS.counterText}
        fontSize={34}
        fontWeight="bold"
        textAnchor="middle"
      >
        {String(overlay.metrics.countTotal)}
      </SvgText>
    </Svg>
  );
}
