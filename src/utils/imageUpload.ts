export interface CompressImageOptions {
  maxWidth: number;
  maxHeight: number;
  maxDataUrlLength: number;
}

export async function compressImageFileToDataUrl(
  file: File,
  options: CompressImageOptions
): Promise<string> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Selected file is not an image');
  }

  const sourceDataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Failed to read image file'));
    reader.readAsDataURL(file);
  });

  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error('Failed to decode image'));
    el.src = sourceDataUrl;
  });

  let width = img.naturalWidth || options.maxWidth;
  let height = img.naturalHeight || options.maxHeight;
  const ratio = Math.min(1, options.maxWidth / width, options.maxHeight / height);
  width = Math.max(1, Math.round(width * ratio));
  height = Math.max(1, Math.round(height * ratio));

  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Canvas context unavailable');
  }

  let quality = 0.82;
  for (let attempt = 0; attempt < 6; attempt++) {
    canvas.width = width;
    canvas.height = height;
    ctx.clearRect(0, 0, width, height);
    ctx.drawImage(img, 0, 0, width, height);
    const dataUrl = canvas.toDataURL('image/jpeg', quality);
    if (dataUrl.length <= options.maxDataUrlLength) {
      return dataUrl;
    }
    quality = Math.max(0.35, quality - 0.12);
    width = Math.max(160, Math.round(width * 0.85));
    height = Math.max(120, Math.round(height * 0.85));
  }

  throw new Error('Image exceeds maximum allowed size after compression');
}
