import { useEffect, useState, useCallback } from "react";
import toast from "react-hot-toast";
import { thermalPrinter } from "@/utils/thermalPrinter";

export function useThermalPrinter() {
  const [state, setState] = useState(() => thermalPrinter.getState());

  useEffect(() => thermalPrinter.subscribe(setState), []);

  const connect = useCallback(async () => {
    try {
      const device = await thermalPrinter.connect();
      toast.success(`Terhubung ke ${device?.name || "Printer Bluetooth"}`);
      return device;
    } catch (err) {
      toast.error(err?.message || "Gagal menghubungkan printer Bluetooth");
      return null;
    }
  }, []);

  const disconnect = useCallback(async () => {
    try {
      await thermalPrinter.disconnect();
      toast.success("Koneksi printer diputuskan");
    } catch (err) {
      toast.error(err?.message || "Gagal memutuskan printer");
    }
  }, []);

  const printReceipt = useCallback(async (transaction, settings) => {
    if (!transaction) {
      toast.error("Data transaksi belum tersedia");
      return false;
    }
    try {
      await thermalPrinter.printTransaction(transaction, settings);
      toast.success("Struk berhasil dicetak ke printer thermal");
      return true;
    } catch (err) {
      toast.error(err?.message || "Gagal mencetak ke printer Bluetooth");
      return false;
    }
  }, []);

  const printTest = useCallback(async (settings) => {
    try {
      await thermalPrinter.printTest(settings);
      toast.success("Tes print berhasil dikirim");
      return true;
    } catch (err) {
      toast.error(err?.message || "Gagal melakukan tes print");
      return false;
    }
  }, []);

  const setPaperWidth = useCallback((width) => {
    thermalPrinter.setPaperWidth(width);
  }, []);

  const setIncludeQr = useCallback((includeQr) => {
    thermalPrinter.setIncludeQr(includeQr);
  }, []);

  return {
    ...state,
    connect,
    disconnect,
    printReceipt,
    printTest,
    setPaperWidth,
    setIncludeQr,
  };
}
