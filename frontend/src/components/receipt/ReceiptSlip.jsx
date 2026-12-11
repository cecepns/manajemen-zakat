import { QRCodeSVG } from "qrcode.react";
import { formatCurrency, formatDateTime } from "@/utils/format";
import { buildVerifyUrl } from "@/utils/export";
import { resolveUploadUrl } from "@/utils/config";

export const ReceiptSlip = ({ transaction, settings, elementId = "receipt-print" }) => {
  const orgName = settings?.org_name || "Lembaga Zakat";
  const orgAddress = settings?.org_address || "";
  const orgPhone = settings?.org_phone || "";
  const orgLogo = settings?.org_logo;
  const verifyUrl = buildVerifyUrl(transaction.code);

  const fitrahMoney = Number(transaction.fitrah_money) || 0;
  const fitrahJiwa = Number(transaction.fitrah_jiwa) || 0;
  const fitrahRice = Number(transaction.fitrah_rice_kg) || 0;
  const maal = Number(transaction.maal) || 0;
  const fidyah = Number(transaction.fidyah) || 0;
  const infaq = Number(transaction.infaq) || 0;

  return (
    <div
      id={elementId}
      className="receipt-print-area bg-white p-5 w-[384px] max-w-full mx-auto font-mono text-xs text-gray-900 border border-gray-200 rounded-lg"
    >
      <div className="text-center border-b border-dashed border-gray-400 pb-3.5 mb-3.5">
        {orgLogo && (
          <img
            src={resolveUploadUrl(orgLogo)}
            alt="Logo"
            crossOrigin="anonymous"
            className="h-12 mx-auto mb-2 object-contain"
          />
        )}
        <h2 className="font-bold text-sm uppercase tracking-wide">{orgName}</h2>
        {orgAddress && <p className="text-[11px] text-gray-600 mt-0.5 leading-snug">{orgAddress}</p>}
        {orgPhone && <p className="text-[11px] text-gray-600">Telp: {orgPhone}</p>}
        <p className="font-bold mt-2.5 text-sm tracking-wide">SLIP PEMBAYARAN ZAKAT</p>
      </div>

      <div className="space-y-1 mb-3.5">
        <div className="flex justify-between gap-2">
          <span className="text-gray-600 shrink-0">Kode</span>
          <span className="font-bold text-right break-all">{transaction.code}</span>
        </div>
        <div className="flex justify-between gap-2">
          <span className="text-gray-600 shrink-0">Tanggal</span>
          <span className="text-right tabular-nums">{formatDateTime(transaction.transaction_date)}</span>
        </div>
        <div className="flex justify-between gap-2">
          <span className="text-gray-600 shrink-0">Muzakki</span>
          <span className="font-medium text-right">{transaction.muzakki_name}</span>
        </div>
        <div className="flex justify-between gap-2">
          <span className="text-gray-600 shrink-0">HP</span>
          <span className="text-right tabular-nums">{transaction.muzakki_phone || "-"}</span>
        </div>
        <div className="flex justify-between gap-2">
          <span className="text-gray-600 shrink-0">Amil</span>
          <span className="text-right">{transaction.amil_name || "-"}</span>
        </div>
      </div>

      <div className="border-t border-dashed border-gray-400 pt-3 space-y-1.5 tabular-nums">
        {fitrahMoney > 0 && (
          <div className="flex justify-between gap-2">
            <span>{fitrahJiwa > 0 ? `Zakat Fitrah (${fitrahJiwa} jiwa)` : "Zakat Fitrah"}</span>
            <span className="font-medium shrink-0">{formatCurrency(fitrahMoney)}</span>
          </div>
        )}
        {fitrahRice > 0 && (
          <div className="flex justify-between gap-2">
            <span>Zakat Fitrah (Beras)</span>
            <span className="font-medium shrink-0">{fitrahRice} Kg</span>
          </div>
        )}
        {maal > 0 && (
          <div className="flex justify-between gap-2">
            <span>Zakat Maal</span>
            <span className="font-medium shrink-0">{formatCurrency(maal)}</span>
          </div>
        )}
        {fidyah > 0 && (
          <div className="flex justify-between gap-2">
            <span>Fidyah</span>
            <span className="font-medium shrink-0">{formatCurrency(fidyah)}</span>
          </div>
        )}
        {infaq > 0 && (
          <div className="flex justify-between gap-2">
            <span>Infaq/Sadaqah</span>
            <span className="font-medium shrink-0">{formatCurrency(infaq)}</span>
          </div>
        )}
      </div>

      <div className="border-t-2 border-double border-gray-400 mt-3 pt-2.5 space-y-1 tabular-nums">
        <div className="flex justify-between text-sm font-bold">
          <span>TOTAL</span>
          <span>{formatCurrency(transaction.grand_total)}</span>
        </div>
        <div className="flex justify-between text-[11px]">
          <span className="text-gray-600">Bayar</span>
          <span>{formatCurrency(transaction.payment)}</span>
        </div>
        <div className="flex justify-between text-[11px]">
          <span className="text-gray-600">Kembalian</span>
          <span>{formatCurrency(transaction.change_money)}</span>
        </div>
      </div>

      <div className="mt-3.5 flex flex-col items-center border-t border-dashed border-gray-400 pt-3.5">
        <QRCodeSVG value={verifyUrl} size={96} />
        <p className="text-[10px] text-gray-500 mt-1.5">Scan QR untuk verifikasi</p>
      </div>

      {settings?.org_doa && (
        <div className="mt-3.5 border-t border-dashed border-gray-400 pt-3 text-center text-[10px] leading-relaxed text-gray-700 italic px-1 whitespace-pre-line">
          {settings.org_doa}
        </div>
      )}

      <div className="mt-5 text-center border-t border-dashed border-gray-400 pt-3">
        <p className="text-[10px] text-gray-500">Amil Zakat,</p>
        <p className="text-xs font-bold mt-6">({transaction.amil_name || "Amil"})</p>
        <p className="text-[10px] text-gray-500 mt-2">Terima kasih atas zakat Anda</p>
      </div>
    </div>
  );
};
