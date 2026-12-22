import { Buffer } from 'node:buffer';

export const VIDEO_FILE_SIZE_LIMIT = 20 * 1024 * 1024;
export const VIDEO_HEADER_LIMIT = 64 * 1024;

export type VideoExtension = 'mp4' | 'webm';

function readEbmlVint(buffer: Buffer, offset: number): number | null {
  const firstByte = buffer[offset];
  if (firstByte === undefined) {
    return null;
  }

  let mask = 0x80;
  let length = 1;
  while ((firstByte & mask) === 0 && length <= 8) {
    mask >>= 1;
    length += 1;
  }

  if (length > 8 || offset + length > buffer.length) {
    return null;
  }

  let value = firstByte & (mask - 1);
  for (let index = 1; index < length; index += 1) {
    const byte = buffer[offset + index];
    if (byte === undefined) {
      return null;
    }
    value = value * 256 + byte;
  }
  return value;
}

export function detectVideoExtension(header: Buffer): VideoExtension | null {
  if (header.length >= 8 && header.toString('ascii', 4, 8) === 'ftyp') {
    return 'mp4';
  }

  if (header.length < 4 || !header.subarray(0, 4).equals(Buffer.from([0x1a, 0x45, 0xdf, 0xa3]))) {
    return null;
  }

  const ebmlHeaderSizeLength = readEbmlVintLength(header, 4);
  if (ebmlHeaderSizeLength === null) {
    return null;
  }
  const ebmlHeaderSize = readEbmlVint(header, 4);
  if (ebmlHeaderSize === null) {
    return null;
  }

  const ebmlHeaderStart = 4 + ebmlHeaderSizeLength;
  const ebmlHeaderEnd = ebmlHeaderStart + ebmlHeaderSize;
  if (ebmlHeaderEnd > header.length) {
    return null;
  }

  let offset = ebmlHeaderStart;
  while (offset < ebmlHeaderEnd) {
    const elementIdLength = readEbmlVintLength(header, offset);
    if (elementIdLength === null || offset + elementIdLength > ebmlHeaderEnd) {
      return null;
    }
    const isDocType =
      elementIdLength === 2 && header[offset] === 0x42 && header[offset + 1] === 0x82;
    offset += elementIdLength;

    const elementSizeLength = readEbmlVintLength(header, offset);
    if (elementSizeLength === null || offset + elementSizeLength > ebmlHeaderEnd) {
      return null;
    }
    const elementSize = readEbmlVint(header, offset);
    if (elementSize === null) {
      return null;
    }
    offset += elementSizeLength;
    if (offset + elementSize > ebmlHeaderEnd) {
      return null;
    }

    if (isDocType) {
      return header.toString('ascii', offset, offset + elementSize) === 'webm' ? 'webm' : null;
    }
    offset += elementSize;
  }

  return null;
}

function readEbmlVintLength(buffer: Buffer, offset: number): number | null {
  const firstByte = buffer[offset];
  if (firstByte === undefined) {
    return null;
  }

  let mask = 0x80;
  let length = 1;
  while ((firstByte & mask) === 0 && length <= 8) {
    mask >>= 1;
    length += 1;
  }
  return length <= 8 && offset + length <= buffer.length ? length : null;
}
