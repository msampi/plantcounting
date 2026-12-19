import React from 'react';
import { StyleSheet } from 'react-native';
import Svg, { Line, Polygon, Rect } from 'react-native-svg';
import { COLORS } from '../theme/colors';
import type { FrameOverlayState } from '../types/app';

interface CameraOverlayProps {
  overlay: FrameOverlayState;
}

interface ReadingAreaGuidesProps {
  width: number;
  height: number;
  leftMinX: number;
  leftMaxX: number;
  rightMinX: number;
  rightMaxX: number;
  isCalibrating: boolean;
}

function ReadingAreaGuides({
  width,
  height,
  leftMinX,
  leftMaxX,
  rightMinX,
  rightMaxX,
  isCalibrating,
}: ReadingAreaGuidesProps) {
  const maskOpacity = isCalibrating ? 0.34 : 0.24;
  const lineOpacity = isCalibrating ? 0.88 : 0.68;
  const middleWidth = Math.max(0, rightMinX - leftMaxX);
  const rightMarginWidth = Math.max(0, width - rightMaxX);

  return (
    <>
      {/* Subtle darkened veil over excluded zones (outer margins + inter-row center) */}
      {leftMinX > 0 && (
        <Rect
          x={0}
          y={0}
          width={leftMinX}
          height={height}
          fill={COLORS.corridorMask}
          fillOpacity={maskOpacity}
        />
      )}
      {middleWidth > 0 && (
        <Rect
          x={leftMaxX}
          y={0}
          width={middleWidth}
          height={height}
          fill={COLORS.corridorMask}
          fillOpacity={maskOpacity}
        />
      )}
      {rightMarginWidth > 0 && (
        <Rect
          x={rightMaxX}
          y={0}
          width={rightMarginWidth}
          height={height}
          fill={COLORS.corridorMask}
          fillOpacity={maskOpacity}
        />
      )}

      {/* Left furrow corridor: 2 vertical dashed lines */}
      {leftMinX > 0 && (
        <Line
          x1={leftMinX}
          y1={0}
          x2={leftMinX}
          y2={height}
          stroke={COLORS.corridorLine}
          strokeWidth={2}
          strokeOpacity={lineOpacity}
          strokeDasharray="10,8"
        />
      )}
      <Line
        x1={leftMaxX}
        y1={0}
        x2={leftMaxX}
        y2={height}
        stroke={COLORS.corridorLine}
        strokeWidth={2}
        strokeOpacity={lineOpacity}
        strokeDasharray="10,8"
      />

      {/* Right furrow corridor: 2 vertical dashed lines */}
      {rightMinX !== leftMaxX && (
        <Line
          x1={rightMinX}
          y1={0}
          x2={rightMinX}
          y2={height}
          stroke={COLORS.corridorLine}
          strokeWidth={2}
          strokeOpacity={lineOpacity}
          strokeDasharray="10,8"
        />
      )}
      {rightMaxX < width && (
        <Line
          x1={rightMaxX}
          y1={0}
          x2={rightMaxX}
          y2={height}
          stroke={COLORS.corridorLine}
          strokeWidth={2}
          strokeOpacity={lineOpacity}
          strokeDasharray="10,8"
        />
      )}
    </>
  );
}

/**
 * Exact visual overlay matching `PDI.Calibrar` and `PDI.Contar` in `legacy/decompiled-py/pdi.py`,
 * extended with left/right furrow reading corridors (4 vertical dashed lines + subtle excluded veil).
 * Uses `viewBox="0 0 480 640"` with `preserveAspectRatio="xMidYMid slice"` to stay aligned
 * with VisionCamera `resizeMode="cover"` preview.
 */
export function CameraOverlay({ overlay }: CameraOverlayProps) {
  const {
    width,
    height,
    mode,
    xCentro,
    yCentro,
    xBarritas,
    leftCorridorMinX,
    leftCorridorMaxX,
    rightCorridorMinX,
    rightCorridorMaxX,
    anchoMin,
    yLine,
    distEntreSurcosPX,
  } = overlay;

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
        <ReadingAreaGuides
          width={width}
          height={height}
          leftMinX={leftCorridorMinX}
          leftMaxX={leftCorridorMaxX}
          rightMinX={rightCorridorMinX}
          rightMaxX={rightCorridorMaxX}
          isCalibrating
        />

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

        {/* Outer blue squares: typical 1-plant reference size (anchoMin * 2) */}
        <Rect
          x={leftX - anchoMin}
          y={yCentro - anchoMin}
          width={anchoMin * 2}
          height={anchoMin * 2}
          fill="none"
          stroke={COLORS.sizeSquare}
          strokeWidth={4}
          strokeOpacity={0.55}
        />
        <Rect
          x={rightX - anchoMin}
          y={yCentro - anchoMin}
          width={anchoMin * 2}
          height={anchoMin * 2}
          fill="none"
          stroke={COLORS.sizeSquare}
          strokeWidth={4}
          strokeOpacity={0.55}
        />

        {/* Inner dashed blue squares: minimum accepted size (anchoMin) — smaller blobs are ignored */}
        <Rect
          x={leftX - anchoMin / 2}
          y={yCentro - anchoMin / 2}
          width={anchoMin}
          height={anchoMin}
          fill="none"
          stroke={COLORS.sizeSquare}
          strokeWidth={2}
          strokeOpacity={0.6}
          strokeDasharray="6,5"
        />
        <Rect
          x={rightX - anchoMin / 2}
          y={yCentro - anchoMin / 2}
          width={anchoMin}
          height={anchoMin}
          fill="none"
          stroke={COLORS.sizeSquare}
          strokeWidth={2}
          strokeOpacity={0.6}
          strokeDasharray="6,5"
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
      <ReadingAreaGuides
        width={width}
        height={height}
        leftMinX={leftCorridorMinX}
        leftMaxX={leftCorridorMaxX}
        rightMinX={rightCorridorMinX}
        rightMaxX={rightCorridorMaxX}
        isCalibrating={false}
      />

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
    </Svg>
  );
}
