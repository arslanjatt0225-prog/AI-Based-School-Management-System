const MAX_PHOTO_SIZE_BYTES = 50 * 1024;
async function processAndCompressPhoto(file) {
  const originalSizeKb = Math.round(file.size / 1024 * 10) / 10;
  const validTypes = ["image/jpeg", "image/jpg", "image/png", "image/webp"];
  if (!validTypes.includes(file.type.toLowerCase())) {
    return {
      success: false,
      originalSizeKb,
      error: "Invalid file format. Please upload a JPG, JPEG, or PNG image."
    };
  }
  if (file.size <= MAX_PHOTO_SIZE_BYTES) {
    try {
      const dataUrl = await readFileAsDataUrl(file);
      return {
        success: true,
        dataUrl,
        sizeBytes: file.size,
        sizeKb: originalSizeKb,
        originalSizeKb
      };
    } catch {
      return {
        success: false,
        originalSizeKb,
        error: "Failed to read the image file."
      };
    }
  }
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = (event) => {
      const img = new Image();
      img.onload = () => {
        let maxW = 400;
        let maxH = 480;
        let width = img.width;
        let height = img.height;
        if (width > maxW || height > maxH) {
          const ratio = Math.min(maxW / width, maxH / height);
          width = Math.round(width * ratio);
          height = Math.round(height * ratio);
        }
        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          resolve({
            success: false,
            originalSizeKb,
            error: "Canvas rendering context could not be initialized."
          });
          return;
        }
        ctx.fillStyle = "#FFFFFF";
        ctx.fillRect(0, 0, width, height);
        ctx.drawImage(img, 0, 0, width, height);
        const qualities = [0.85, 0.75, 0.65, 0.55, 0.45, 0.35, 0.25];
        let chosenDataUrl = null;
        let chosenSizeBytes = 0;
        for (const q of qualities) {
          const testDataUrl = canvas.toDataURL("image/jpeg", q);
          const stringLength = testDataUrl.length - "data:image/jpeg;base64,".length;
          const sizeInBytes = Math.round(stringLength * 3 / 4);
          if (sizeInBytes <= MAX_PHOTO_SIZE_BYTES) {
            chosenDataUrl = testDataUrl;
            chosenSizeBytes = sizeInBytes;
            break;
          }
        }
        if (!chosenDataUrl) {
          const canvas2 = document.createElement("canvas");
          canvas2.width = 260;
          canvas2.height = Math.round(260 / width * height);
          const ctx2 = canvas2.getContext("2d");
          if (ctx2) {
            ctx2.fillStyle = "#FFFFFF";
            ctx2.fillRect(0, 0, canvas2.width, canvas2.height);
            ctx2.drawImage(img, 0, 0, canvas2.width, canvas2.height);
            for (const q of [0.7, 0.5, 0.35]) {
              const testDataUrl = canvas2.toDataURL("image/jpeg", q);
              const stringLength = testDataUrl.length - "data:image/jpeg;base64,".length;
              const sizeInBytes = Math.round(stringLength * 3 / 4);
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
            originalSizeKb
          });
        } else {
          resolve({
            success: false,
            originalSizeKb,
            error: `Image could not be compressed under 50 KB (Original: ${originalSizeKb} KB). Please choose a smaller photo.`
          });
        }
      };
      img.onerror = () => {
        resolve({
          success: false,
          originalSizeKb,
          error: "Corrupt or unreadable image file."
        });
      };
      img.src = event.target?.result;
    };
    reader.onerror = () => {
      resolve({
        success: false,
        originalSizeKb,
        error: "Error reading selected file."
      });
    };
    reader.readAsDataURL(file);
  });
}
function readFileAsDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => resolve(e.target?.result);
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}
const MAX_LOGO_SIZE_BYTES = 50 * 1024;
const ALLOWED_LOGO_TYPES = ["image/png", "image/jpeg", "image/jpg", "image/webp"];

function estimateDataUrlBytes(dataUrl) {
  const commaIdx = dataUrl.indexOf(",");
  if (commaIdx === -1) return dataUrl.length;
  const base64 = dataUrl.slice(commaIdx + 1);
  const padding = base64.endsWith("==") ? 2 : base64.endsWith("=") ? 1 : 0;
  return Math.floor((base64.length * 3) / 4) - padding;
}

/**
 * Validate and optionally compress a School Logo to strictly <= 50 KB (51,200 bytes).
 * Preserves alpha transparency using WebP when possible, falling back to JPEG if needed.
 * Accepts PNG, JPG, JPEG, and WebP only.
 */
async function processAndCompressLogo(file, { autoCompress = true } = {}) {
  if (!file) {
    return { success: false, error: "Please select a logo image file." };
  }
  const originalSizeKb = Math.round((file.size / 1024) * 10) / 10;
  const mime = String(file.type || "").toLowerCase();
  const extOk = /\.(png|jpe?g|webp)$/i.test(file.name || "");

  if (!ALLOWED_LOGO_TYPES.includes(mime) && !extOk) {
    return {
      success: false,
      code: "INVALID_LOGO_TYPE",
      originalSizeKb,
      error: "Unsupported file format. Only PNG, JPG, JPEG, and WebP logos are allowed."
    };
  }

  if (file.size <= MAX_LOGO_SIZE_BYTES) {
    try {
      const dataUrl = await readFileAsDataUrl(file);
      return {
        success: true,
        dataUrl,
        sizeBytes: file.size,
        sizeKb: originalSizeKb,
        originalSizeKb,
        compressed: false,
        mimeType: mime || "image/png"
      };
    } catch {
      return {
        success: false,
        originalSizeKb,
        error: "Failed to read the selected logo file."
      };
    }
  }

  if (!autoCompress) {
    return {
      success: false,
      code: "LOGO_TOO_LARGE",
      originalSizeKb,
      error: `Logo file size (${originalSizeKb} KB) exceeds the strict 50 KB maximum limit. Enable auto-compression or choose a smaller image.`
    };
  }

  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = (event) => {
      const img = new Image();
      img.onload = () => {
        const dimensions = [512, 384, 288, 224, 168];
        const qualities = [0.88, 0.78, 0.68, 0.56, 0.44, 0.32];
        const preserveAlpha = mime === "image/png" || mime === "image/webp";

        let chosen = null;

        // Pass 1: WebP (keeps crisp transparency for PNG/WebP logos!)
        for (const maxDim of dimensions) {
          const ratio = Math.min(1, maxDim / Math.max(img.width, img.height));
          const w = Math.max(1, Math.round(img.width * ratio));
          const h = Math.max(1, Math.round(img.height * ratio));
          const canvas = document.createElement("canvas");
          canvas.width = w;
          canvas.height = h;
          const ctx = canvas.getContext("2d");
          if (!ctx) continue;
          ctx.clearRect(0, 0, w, h);
          ctx.drawImage(img, 0, 0, w, h);

          if (preserveAlpha) {
            for (const q of qualities) {
              const testUrl = canvas.toDataURL("image/webp", q);
              if (testUrl.startsWith("data:image/webp;base64,")) {
                const bytes = estimateDataUrlBytes(testUrl);
                if (bytes <= MAX_LOGO_SIZE_BYTES) {
                  chosen = { dataUrl: testUrl, sizeBytes: bytes, width: w, height: h, mimeType: "image/webp" };
                  break;
                }
              }
            }
            if (chosen) break;
          }

          // Pass 2: JPEG on clean white canvas
          ctx.fillStyle = "#FFFFFF";
          ctx.fillRect(0, 0, w, h);
          ctx.drawImage(img, 0, 0, w, h);
          for (const q of qualities) {
            const testUrl = canvas.toDataURL("image/jpeg", q);
            const bytes = estimateDataUrlBytes(testUrl);
            if (bytes <= MAX_LOGO_SIZE_BYTES) {
              chosen = { dataUrl: testUrl, sizeBytes: bytes, width: w, height: h, mimeType: "image/jpeg" };
              break;
            }
          }
          if (chosen) break;
        }

        if (chosen && chosen.sizeBytes <= MAX_LOGO_SIZE_BYTES) {
          resolve({
            success: true,
            dataUrl: chosen.dataUrl,
            sizeBytes: chosen.sizeBytes,
            sizeKb: Math.round((chosen.sizeBytes / 1024) * 10) / 10,
            originalSizeKb,
            compressed: true,
            width: chosen.width,
            height: chosen.height,
            mimeType: chosen.mimeType
          });
        } else {
          resolve({
            success: false,
            code: "LOGO_TOO_LARGE",
            originalSizeKb,
            error: `Logo (${originalSizeKb} KB) could not be compressed under the 50 KB maximum limit. Please upload a simpler or smaller PNG, JPG, or WebP file.`
          });
        }
      };
      img.onerror = () => {
        resolve({
          success: false,
          originalSizeKb,
          error: "Corrupt or unreadable logo image file."
        });
      };
      img.src = event.target?.result;
    };
    reader.onerror = () => {
      resolve({
        success: false,
        originalSizeKb,
        error: "Error reading selected logo file."
      });
    };
    reader.readAsDataURL(file);
  });
}

export {
  MAX_PHOTO_SIZE_BYTES,
  MAX_LOGO_SIZE_BYTES,
  processAndCompressPhoto,
  processAndCompressLogo
};
