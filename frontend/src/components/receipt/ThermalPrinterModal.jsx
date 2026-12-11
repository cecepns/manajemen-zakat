import { useMemo, useState } from "react";
import toast from "react-hot-toast";
import { Bluetooth, BluetoothConnected, BluetoothOff, Printer, AlertCircle, TestTube2 } from "lucide-react";
import { Modal } from "@/components/ui/Modal";
import { LoadingSpinner } from "@/components/ui/LoadingSpinner";
import { ReceiptSlip } from "@/components/receipt/ReceiptSlip";
import { useThermalPrinter } from "@/hooks/useThermalPrinter";
import { previewTransactionReceiptText } from "@/utils/thermalPrinter";
import { printReceiptNormal } from "@/utils/receiptImage";

export function ThermalPrinterModal({ isOpen, onClose, transaction, settings, onNormalPrint }) {
  const [normalPrinting, setNormalPrinting] = useState(false);
  const {
    supported,
    connected,
    connecting,
    printing,
    device,
    paperWidth,
    includeQr,
    connect,
    disconnect,
    printReceipt,
    printTest,
    setPaperWidth,
    setIncludeQr,
  } = useThermalPrinter();

  const receiptPreview = useMemo(() => {
    if (!transaction) return "";
    return previewTransactionReceiptText(transaction, settings, {
      paperWidth,
      includeQr,
      language: device?.language || "esc-pos",
      codepageMapping: device?.codepageMapping,
    });
  }, [transaction, settings, paperWidth, includeQr, device]);

  const handlePrint = async () => {
    const ok = await printReceipt(transaction, settings);
    if (ok) onClose?.();
  };

  const handleNormalPrint = async () => {
    if (!transaction) return;
    if (onNormalPrint) {
      await onNormalPrint();
      return;
    }
    setNormalPrinting(true);
    try {
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
      await printReceiptNormal("thermal-modal-normal-print");
    } catch (err) {
      toast.error(err?.message || "Gagal mencetak struk");
    } finally {
      setNormalPrinting(false);
    }
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Cetak Struk Bluetooth Thermal" size="md">
      <div className="space-y-4">
        {!supported && (
          <div className="flex items-start gap-2.5 rounded-lg border border-amber-300 bg-amber-50 p-3 text-xs text-amber-800">
            <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
            <div>
              <p className="font-semibold">Web Bluetooth tidak tersedia di browser ini</p>
              <p className="mt-0.5">
                Gunakan Google Chrome atau Microsoft Edge (Android / Desktop) melalui HTTPS atau localhost agar bisa terhubung langsung ke printer Bluetooth thermal, atau gunakan tombol Cetak Biasa.
              </p>
            </div>
          </div>
        )}

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border bg-gray-50 p-3.5">
          <div className="flex items-center gap-2.5 min-w-0">
            {connected ? (
              <BluetoothConnected className="h-5 w-5 text-green-600 shrink-0" />
            ) : (
              <BluetoothOff className="h-5 w-5 text-gray-400 shrink-0" />
            )}
            <div className="min-w-0">
              <p className="text-xs text-gray-500">Status Printer</p>
              <p className="text-sm font-semibold truncate text-gray-900">
                {connected ? (device?.name || "Printer Terhubung") : "Belum terhubung"}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {!connected ? (
              <button
                type="button"
                onClick={connect}
                disabled={!supported || connecting}
                className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3 py-2 text-xs font-medium text-white hover:bg-blue-700 disabled:opacity-50"
              >
                {connecting ? <LoadingSpinner size="sm" /> : <Bluetooth className="h-4 w-4" />}
                {connecting ? "Menghubungkan..." : "Hubungkan Printer"}
              </button>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => printTest(settings)}
                  disabled={printing}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-gray-300 bg-white px-3 py-2 text-xs font-medium text-gray-700 hover:bg-gray-100 disabled:opacity-50"
                >
                  <TestTube2 className="h-3.5 w-3.5" />
                  Tes Print
                </button>
                <button
                  type="button"
                  onClick={disconnect}
                  disabled={printing}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 bg-white px-3 py-2 text-xs font-medium text-red-600 hover:bg-red-50 disabled:opacity-50"
                >
                  Putuskan
                </button>
              </>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-medium text-gray-700 mb-1">Ukuran Kertas Thermal</label>
            <div className="grid grid-cols-2 gap-2">
              {[
                { value: "58", label: "58mm (32 kol)" },
                { value: "80", label: "80mm (48 kol)" },
              ].map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setPaperWidth(opt.value)}
                  className={`rounded-lg border px-3 py-2 text-xs font-medium transition ${
                    paperWidth === opt.value
                      ? "border-primary-600 bg-primary-50 text-primary-700"
                      : "border-gray-300 bg-white text-gray-700 hover:bg-gray-50"
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-end">
            <label className="flex items-center gap-2 rounded-lg border border-gray-200 bg-white px-3 py-2 w-full cursor-pointer">
              <input
                type="checkbox"
                checked={includeQr}
                onChange={(e) => setIncludeQr(e.target.checked)}
                className="rounded border-gray-300 text-primary-600 focus:ring-primary-500"
              />
              <span className="text-xs font-medium text-gray-700">Cetak QR Code verifikasi</span>
            </label>
          </div>
        </div>

        {transaction && (
          <div>
            <p className="text-xs font-medium text-gray-700 mb-1.5">
              Preview Struk Thermal ({paperWidth === "80" ? "80mm / 48 kolom" : "58mm / 32 kolom"})
            </p>
            <div className="rounded-xl border border-gray-200 bg-gray-100 p-4 overflow-x-auto max-h-80 overflow-y-auto">
              <div className="bg-white text-gray-900 border border-gray-200 shadow-sm rounded-md px-4 py-4 mx-auto w-fit">
                <pre className="font-mono text-[11px] leading-relaxed text-gray-900 whitespace-pre">
                  {receiptPreview}
                </pre>
              </div>
            </div>
          </div>
        )}

        <div className="flex flex-col sm:flex-row gap-2 pt-1">
          <button
            type="button"
            onClick={handlePrint}
            disabled={!supported || !transaction || connecting || printing}
            className="flex-1 inline-flex items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50"
          >
            {printing ? (
              <>
                <LoadingSpinner size="sm" /> Mencetak...
              </>
            ) : (
              <>
                <Bluetooth className="h-4 w-4" />
                {connected ? "Cetak Bluetooth" : "Hubungkan & Cetak"}
              </>
            )}
          </button>
          <button
            type="button"
            onClick={handleNormalPrint}
            disabled={!transaction || normalPrinting}
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-primary-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-primary-700 disabled:opacity-50"
          >
            {normalPrinting ? <LoadingSpinner size="sm" /> : <Printer className="h-4 w-4" />}
            Cetak Biasa
          </button>
          <button
            type="button"
            onClick={onClose}
            className="app-btn-outline rounded-lg px-4 py-2.5 text-sm font-medium"
          >
            Tutup
          </button>
        </div>
      </div>

      {isOpen && transaction && !onNormalPrint && (
        <div className="fixed -left-[9999px] top-0 w-[384px] pointer-events-none bg-white" aria-hidden="true">
          <ReceiptSlip
            elementId="thermal-modal-normal-print"
            transaction={transaction}
            settings={settings}
          />
        </div>
      )}
    </Modal>
  );
}
