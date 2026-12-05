export interface CompressionResult {
  success: boolean;
  dataUrl?: string;
  sizeBytes?: number;
  sizeKb?: number;
  error?: string;
  originalSizeKb?: number;
}

export const MAX_PHOTO_SIZE_BYTES = 50 * 1024; // 50 KB

/**
 * Validates and automatically compresses an image to fit under 50 KB.
 * Uses progressive canvas downscaling and JPEG quality adjustments.
 */
export async function processAndCompressPhoto(file: File): Promise<CompressionResult> {
  const originalSizeKb = Math.round(file.size / 1024 * 10) / 10;

  // Validate format
  const validTypes = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];
  if (!validTypes.includes(file.type.toLowerCase())) {
    return {
      success: false,
      originalSizeKb,
      error: 'Invalid file format. Please upload a JPG, JPEG, or PNG image.',
    };
  }

  // If already under 50 KB, convert to clean data URL
  if (file.size <= MAX_PHOTO_SIZE_BYTES) {
    try {
      const dataUrl = await readFileAsDataUrl(file);
      return {
        success: true,
        dataUrl,
        sizeBytes: file.size,
        sizeKb: originalSizeKb,
        originalSizeKb,
      };
    } catch {
      return {
        success: false,
        originalSizeKb,
        error: 'Failed to read the image file.',
      };
    }
  }

  // File is larger than 50 KB: perform smart client-side compression
  return new Promise<CompressionResult>((resolve) => {
    const reader = new FileReader();
    reader.onload = (event) => {
      const img = new Image();
      img.onload = () => {
        // Target dimensions for student passport photo (max 400x480)
        let maxW = 400;
        let maxH = 480;

        let width = img.width;
        let height = img.height;

        if (width > maxW || height > maxH) {
          const ratio = Math.min(maxW / width, maxH / height);
          width = Math.round(width * ratio);
          height = Math.round(height * ratio);
        }

        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');

        if (!ctx) {
          resolve({
            success: false,
            originalSizeKb,
            error: 'Canvas rendering context could not be initialized.',
          });
          return;
        }

        // Fill white background in case of transparent PNG
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, width, height);
        ctx.drawImage(img, 0, 0, width, height);

        // Progressive quality stepping
        const qualities = [0.85, 0.75, 0.65, 0.55, 0.45, 0.35, 0.25];
        let chosenDataUrl: string | null = null;
        let chosenSizeBytes = 0;

        for (const q of qualities) {
          const testDataUrl = canvas.toDataURL('image/jpeg', q);
          // Calculate approximate base64 binary size
          const stringLength = testDataUrl.length - 'data:image/jpeg;base64,'.length;
          const sizeInBytes = Math.round((stringLength * 3) / 4);

          if (sizeInBytes <= MAX_PHOTO_SIZE_BYTES) {
            chosenDataUrl = testDataUrl;
            chosenSizeBytes = sizeInBytes;
            break;
          }
        }

        // If still > 50KB, downscale canvas size further to 260x312
        if (!chosenDataUrl) {
          const canvas2 = document.createElement('canvas');
          canvas2.width = 260;
          canvas2.height = Math.round((260 / width) * height);
          const ctx2 = canvas2.getContext('2d');
          if (ctx2) {
            ctx2.fillStyle = '#FFFFFF';
            ctx2.fillRect(0, 0, canvas2.width, canvas2.height);
            ctx2.drawImage(img, 0, 0, canvas2.width, canvas2.height);

            for (const q of [0.7, 0.5, 0.35]) {
              const testDataUrl = canvas2.toDataURL('image/jpeg', q);
              const stringLength = testDataUrl.length - 'data:image/jpeg;base64,'.length;
              const sizeInBytes = Math.round((stringLength * 3) / 4);
              if (sizeInBytes <= MAX_PHOTO_SIZE_BYTES) {
                chosenDataUrl = testDataUrl;
                chosenSizeBytes = sizeInBytes;
                break;
              }
            }
          }
        }

        if (chosenDataUrl && chosenSizeBytes <= MAX_PHOTO_SIZE_BYTES) {
          resolve({
            success: true,
            dataUrl: chosenDataUrl,
            sizeBytes: chosenSizeBytes,
            sizeKb: Math.round(chosenSizeBytes / 1024 * 10) / 10,
            originalSizeKb,
          });
        } else {
          resolve({
            success: false,
            originalSizeKb,
            error: `Image could not be compressed under 50 KB (Original: ${originalSizeKb} KB). Please choose a smaller photo.`,
          });
        }
      };

      img.onerror = () => {
        resolve({
          success: false,
          originalSizeKb,
          error: 'Corrupt or unreadable image file.',
        });
      };

      img.src = event.target?.result as string;
    };

    reader.onerror = () => {
      resolve({
        success: false,
        originalSizeKb,
        error: 'Error reading selected file.',
      });
    };

    reader.readAsDataURL(file);
  });
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => resolve(e.target?.result as string);
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}
