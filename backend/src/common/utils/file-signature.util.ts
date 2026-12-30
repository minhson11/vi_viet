import { BadRequestException } from '@nestjs/common';

/**
 * Kiểm tra magic bytes thực tế của file ảnh (JPEG, PNG, WebP) để chống giả mạo MIME header.
 */
export function assertValidImageBuffer(buffer?: Buffer): void {
  if (!buffer || buffer.length < 12) {
    throw new BadRequestException('File ảnh không hợp lệ hoặc bị hỏng.');
  }

  const isJpeg = buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
  const isPng =
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47;
  const isWebp =
    buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buffer.subarray(8, 12).toString('ascii') === 'WEBP';

  if (!isJpeg && !isPng && !isWebp) {
    throw new BadRequestException(
      'Nội dung file không khớp định dạng ảnh JPG, PNG hoặc WebP.',
    );
  }
}

/**
 * Kiểm tra magic bytes của file .xlsx (định dạng ZIP PK\x03\x04).
 */
export function assertValidXlsxBuffer(buffer?: Buffer): void {
  if (
    !buffer ||
    buffer.length < 4 ||
    buffer[0] !== 0x50 ||
    buffer[1] !== 0x4b ||
    buffer[2] !== 0x03 ||
    buffer[3] !== 0x04
  ) {
    throw new BadRequestException(
      'Nội dung file không phải định dạng Excel .xlsx hợp lệ.',
    );
  }
}
