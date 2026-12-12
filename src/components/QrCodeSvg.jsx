import { useMemo } from 'react';
import { generateQrMatrix } from '../lib/labfix-logic';

export function QrCodeSvg({ value, size = 148, label }) {
  const matrix = useMemo(() => generateQrMatrix(value), [value]);
  const gridCount = matrix.length;
  const padding = 2;
  const viewBoxSize = gridCount + padding * 2;

  return (
    <svg
      width={size}
      height={size}
      viewBox={`0 0 ${viewBoxSize} ${viewBoxSize}`}
      role="img"
      aria-label={label ?? `QR code for ${value}`}
      className="bg-white border border-slate-200 rounded-lg shrink-0"
    >
      <title>{label ?? `QR code for ${value}`}</title>
      <rect width={viewBoxSize} height={viewBoxSize} fill="#FFFFFF" />
      {matrix.map((row, r) =>
        row.map((filled, c) =>
          filled ? (
            <rect
              key={`${r}-${c}`}
              x={c + padding}
              y={r + padding}
              width={1}
              height={1}
              fill="#0F172A"
            />
          ) : null,
        ),
      )}
    </svg>
  );
}
