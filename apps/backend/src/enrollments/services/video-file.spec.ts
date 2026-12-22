import { Buffer } from 'node:buffer';

import { detectVideoExtension } from './video-file.js';

describe('detectVideoExtension', () => {
  it('accepts MP4 by the ftyp marker at offset four', () => {
    expect(detectVideoExtension(Buffer.from('0000ftypisom', 'ascii'))).toBe('mp4');
  });

  it('accepts WebM when the EBML DocType is webm', () => {
    const header = Buffer.from([
      0x1a, 0x45, 0xdf, 0xa3, 0x87, 0x42, 0x82, 0x84, 0x77, 0x65, 0x62, 0x6d,
    ]);
    expect(detectVideoExtension(header)).toBe('webm');
  });

  it('rejects Matroska files whose EBML DocType is not webm', () => {
    const header = Buffer.from([
      0x1a, 0x45, 0xdf, 0xa3, 0x8b, 0x42, 0x82, 0x88, 0x6d, 0x61, 0x74, 0x72, 0x6f, 0x73, 0x6b,
      0x61,
    ]);
    expect(detectVideoExtension(header)).toBeNull();
  });

  it('rejects a PNG even when the filename ends in .mp4', () => {
    expect(
      detectVideoExtension(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])),
    ).toBeNull();
  });

  it('rejects files shorter than the MP4 header', () => {
    expect(detectVideoExtension(Buffer.from('ftyp', 'ascii'))).toBeNull();
  });
});
