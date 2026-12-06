import React, { useMemo } from 'react';
import qrcode from '../utils/qrcode.mjs';

interface QRCodeViewProps {
  value: string;
  size?: number;
}

export const QRCodeView: React.FC<QRCodeViewProps> = ({ value, size = 140 }) => {
  const { moduleCount, isDarkMatrix } = useMemo(() => {
    let qr;
    try {
      // @ts-ignore
      if (qrcode.stringToBytesFuncs && qrcode.stringToBytesFuncs['UTF-8']) {
        // @ts-ignore
        qrcode.stringToBytes = qrcode.stringToBytesFuncs['UTF-8'];
      }
      qr = qrcode(0, 'L');
      qr.addData(value);
      qr.make();
    } catch {
      qr = qrcode(0, 'L');
      qr.addData(value.slice(0, 100));
      qr.make();
    }

    const count = qr.getModuleCount();
    const matrix: boolean[][] = [];
    for (let r = 0; r < count; r++) {
      const row: boolean[] = [];
      for (let c = 0; c < count; c++) {
        row.push(qr.isDark(r, c));
      }
      matrix.push(row);
    }
    return { moduleCount: count, isDarkMatrix: matrix };
  }, [value]);

  const margin = 2;
  const totalCount = moduleCount + margin * 2;
  const cellSize = size / totalCount;

  return (
    <div
      style={{
        width: size,
        height: size,
        backgroundColor: '#FFFFFF',
        borderRadius: '8px',
        padding: '4px',
        border: '1px solid var(--line)',
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        flexShrink: 0
      }}
    >
      <svg width={size - 8} height={size - 8} viewBox={`0 0 ${size} ${size}`} role="img" aria-label="Report QR Code">
        <rect width={size} height={size} fill="#FFFFFF" />
        {isDarkMatrix.map((row, r) =>
          row.map((isDark, c) => {
            if (!isDark) return null;
            return (
              <rect
                key={`${r}-${c}`}
                x={(c + margin) * cellSize}
                y={(r + margin) * cellSize}
                width={cellSize + 0.05}
                height={cellSize + 0.05}
                fill="#141413"
              />
            );
          })
        )}
      </svg>
    </div>
  );
};

