import { BadRequestException } from '@nestjs/common';
import { describe, expect, it } from 'vitest';
import {
  assertValidImageBuffer,
  assertValidXlsxBuffer,
} from './file-signature.util.js';

describe('file-signature.util', () => {
  it('accepts valid PNG, JPEG, and WebP headers', () => {
    const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0]);
    const jpg = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 0, 0, 0, 0, 0, 0, 0]);
    const webp = Buffer.from('RIFF\x00\x00\x00\x00WEBP', 'binary');

    expect(() => assertValidImageBuffer(png)).not.toThrow();
    expect(() => assertValidImageBuffer(jpg)).not.toThrow();
    expect(() => assertValidImageBuffer(webp)).not.toThrow();
  });

  it('rejects spoofed HTML/text disguised as image', () => {
    const spoofed = Buffer.from('<script>alert(1)</script>', 'utf8');
    expect(() => assertValidImageBuffer(spoofed)).toThrow(BadRequestException);
  });

  it('validates XLSX ZIP magic bytes', () => {
    const xlsx = Buffer.from([0x50, 0x4b, 0x03, 0x04, 0x14, 0x00]);
    const bad = Buffer.from('not-an-excel-file', 'utf8');

    expect(() => assertValidXlsxBuffer(xlsx)).not.toThrow();
    expect(() => assertValidXlsxBuffer(bad)).toThrow(BadRequestException);
  });
});
