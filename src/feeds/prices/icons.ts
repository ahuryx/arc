const CDN = 'https://crypto-icons.ledger.com';

/** Icons are named after the coin, except these. */
const FILE_NAMES: Partial<Record<string, string>> = {
  POL: 'MATIC',
  SHIB: 'SHIBA',
  RENDER: 'RNDR',
  A: 'EOS',
};

/** A missing icon fails to load, and the row shows a letter instead. */
export function coinIconUrl(code: string): string {
  return `${CDN}/${FILE_NAMES[code] ?? code}.png`;
}
