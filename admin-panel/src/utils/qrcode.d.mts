declare function qrcode(
  typeNumber: number,
  errorCorrectionLevel: 'L' | 'M' | 'Q' | 'H'
): {
  addData(data: string): void;
  make(): void;
  getModuleCount(): number;
  isDark(row: number, col: number): boolean;
};

declare namespace qrcode {
  const stringToBytesFuncs: Record<string, (s: string) => number[]>;
  let stringToBytes: (s: string) => number[];
}

export default qrcode;

