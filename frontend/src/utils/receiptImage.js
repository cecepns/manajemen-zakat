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

export const printReceiptNormal = async (elementId = "receipt-print") => {
  const canvas = await renderReceiptCanvas(elementId);
  const dataUrl = canvas.toDataURL("image/png");

  await new Promise((resolve, reject) => {
    const iframe = document.createElement("iframe");
    iframe.style.position = "fixed";
    iframe.style.right = "0";
    iframe.style.bottom = "0";
    iframe.style.width = "0";
    iframe.style.height = "0";
    iframe.style.border = "0";
    iframe.setAttribute("aria-hidden", "true");
    document.body.appendChild(iframe);

    const cleanup = () => {
      setTimeout(() => {
        if (iframe.parentNode) iframe.parentNode.removeChild(iframe);
      }, 1000);
    };

    const doc = iframe.contentDocument || iframe.contentWindow?.document;
    if (!doc || !iframe.contentWindow) {
      cleanup();
      reject(new Error("Gagal menyiapkan halaman cetak"));
      return;
    }

    doc.open();
    doc.write(`<!doctype html>
<html>
  <head>
    <meta charset="utf-8" />
    <title>Struk Pembayaran Zakat</title>
    <style>
      @page { margin: 4mm; }
      html, body { margin: 0; padding: 0; background: #ffffff; }
      body { display: flex; justify-content: center; }
      img { width: 76mm; max-width: 100%; height: auto; display: block; }
    </style>
  </head>
  <body>
    <img id="print-receipt-img" src="${dataUrl}" alt="Struk Pembayaran" />
  </body>
</html>`);
    doc.close();

    const img = doc.getElementById("print-receipt-img");
    const triggerPrint = () => {
      const win = iframe.contentWindow;
      if (!win) {
        cleanup();
        reject(new Error("Jendela cetak tidak tersedia"));
        return;
      }
      const fallbackTimer = setTimeout(cleanup, 60000);
      win.addEventListener(
        "afterprint",
        () => {
          clearTimeout(fallbackTimer);
          cleanup();
        },
        { once: true }
      );
      win.focus();
      win.print();
      resolve();
    };

    if (img?.complete) {
      triggerPrint();
    } else if (img) {
      img.addEventListener("load", triggerPrint, { once: true });
      img.addEventListener(
        "error",
        () => {
          cleanup();
          reject(new Error("Gagal memuat gambar struk untuk dicetak"));
        },
        { once: true }
      );
    } else {
      triggerPrint();
    }
  });
};
