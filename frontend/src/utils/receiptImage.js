import html2canvas from "html2canvas";

const waitForImages = async (element) => {
  const images = Array.from(element.querySelectorAll("img"));
  await Promise.all(
    images.map((img) => {
      if (img.complete) return Promise.resolve();
      return new Promise((resolve) => {
        img.addEventListener("load", resolve, { once: true });
        img.addEventListener("error", resolve, { once: true });
      });
    })
  );
};

export const renderReceiptCanvas = async (elementId = "receipt-capture") => {
  const element = document.getElementById(elementId);
  if (!element) throw new Error("Elemen struk tidak ditemukan");

  if (document.fonts?.ready) {
    await document.fonts.ready;
  }
  await waitForImages(element);

  return html2canvas(element, {
    scale: 2,
    useCORS: true,
    backgroundColor: "#ffffff",
    logging: false,
    width: element.offsetWidth,
    height: element.offsetHeight,
  });
};

const canvasToBlob = (canvas, type, quality) =>
  new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error("Gagal membuat gambar struk"))),
      type,
      quality
    );
  });

export const captureReceiptImage = async (elementId = "receipt-capture", quality = 0.92) => {
  const canvas = await renderReceiptCanvas(elementId);
  return canvasToBlob(canvas, "image/jpeg", quality);
};

export const captureReceiptPng = async (elementId = "receipt-capture") => {
  const canvas = await renderReceiptCanvas(elementId);
  return canvasToBlob(canvas, "image/png");
};

export const isClipboardImageSupported = () =>
  typeof navigator !== "undefined" &&
  typeof navigator.clipboard?.write === "function" &&
  typeof ClipboardItem !== "undefined";

export const copyReceiptImageToClipboard = async (elementId = "receipt-capture") => {
  if (!isClipboardImageSupported()) {
    throw new Error("Browser ini tidak mendukung copy gambar ke clipboard. Gunakan Chrome/Edge terbaru.");
  }

  try {
    await navigator.clipboard.write([
      new ClipboardItem({
        "image/png": captureReceiptPng(elementId),
      }),
    ]);
  } catch (err) {
    // Fallback for browsers that require a resolved Blob instead of a Promise in ClipboardItem
    if (err?.name === "NotAllowedError") throw err;
    const pngBlob = await captureReceiptPng(elementId);
    await navigator.clipboard.write([
      new ClipboardItem({
        "image/png": pngBlob,
      }),
    ]);
  }
};
