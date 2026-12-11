import ReceiptPrinterEncoder from "@point-of-sale/receipt-printer-encoder";
import WebBluetoothReceiptPrinter from "@point-of-sale/webbluetooth-receipt-printer";
import { buildVerifyUrl } from "@/utils/export";
import { formatDateTime } from "@/utils/format";

const STORAGE_KEY = "zakat_thermal_printer_prefs";

const VALID_CODEPAGE_MAPPINGS = new Set([
  "bixolon",
  "bixolon/legacy",
  "citizen",
  "epson",
  "epson/legacy",
  "fujitsu",
  "hp",
  "metapace",
  "mpt",
  "pos-5890",
  "pos-8360",
  "star",
  "sunmi",
  "xprinter",
  "youku",
]);

const DEFAULT_PREFS = {
  paperWidth: "58",
  includeQr: true,
  lastDevice: null,
};

export const isBluetoothSupported = () =>
  typeof navigator !== "undefined" && typeof navigator.bluetooth !== "undefined";

export const loadPrinterPrefs = () => {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULT_PREFS };
    return { ...DEFAULT_PREFS, ...JSON.parse(raw) };
  } catch {
    return { ...DEFAULT_PREFS };
  }
};

export const savePrinterPrefs = (patch) => {
  const next = { ...loadPrinterPrefs(), ...patch };
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage quota errors
  }
  return next;
};

export const getColumnsForPaper = (paperWidth) => (paperWidth === "80" ? 48 : 32);

export const normalizeCodepageMapping = (mapping) => {
  if (mapping && VALID_CODEPAGE_MAPPINGS.has(mapping)) return mapping;
  if (mapping === "zjiang") return "pos-5890";
  return "epson";
};

const sanitizeAscii = (value) =>
  String(value ?? "")
    .replace(/\u00A0/g, " ")
    .replace(/[–—]/g, "-")
    .replace(/[‘’]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/[^\x20-\x7E\n]/g, " ")
    .trim();

const formatRp = (value) =>
  `Rp ${new Intl.NumberFormat("id-ID").format(Math.round(Number(value) || 0))}`;

const formatQuantityKg = (value) => {
  const num = Number(value) || 0;
  return `${Number.isInteger(num) ? num : num.toFixed(2).replace(/\.?0+$/, "")} Kg`;
};

const writeKeyValueLine = (encoder, columns, label, value, bold = false) => {
  const left = sanitizeAscii(label);
  const right = sanitizeAscii(value);

  if (left.length + 1 + right.length <= columns) {
    const line = `${left}${" ".repeat(columns - left.length - right.length)}${right}`;
    return bold ? encoder.bold(true).line(line).bold(false) : encoder.line(line);
  }

  if (bold) {
    return encoder.bold(true).line(left).align("right").line(right).align("left").bold(false);
  }
  return encoder.line(left).align("right").line(right).align("left");
};

const buildReceiptEncoder = (
  transaction,
  settings = {},
  { paperWidth = "58", includeQr = true, language = "esc-pos", codepageMapping } = {}
) => {
  const columns = getColumnsForPaper(paperWidth);
  const dividerSingle = "-".repeat(columns);
  const dividerDouble = "=".repeat(columns);

  const encoderOptions = {
    columns,
    language: ["esc-pos", "star-line", "star-prnt"].includes(language) ? language : "esc-pos",
    codepageMapping: normalizeCodepageMapping(codepageMapping),
    feedBeforeCut: 4,
  };

  const encoder = new ReceiptPrinterEncoder(encoderOptions);

  const orgName = sanitizeAscii(settings?.org_name || "Lembaga Zakat");
  const orgAddress = sanitizeAscii(settings?.org_address || "");
  const orgPhone = sanitizeAscii(settings?.org_phone || "");
  const orgDoa = sanitizeAscii(settings?.org_doa || "");
  const verifyUrl = buildVerifyUrl(transaction.code);

  encoder.initialize().align("center").bold(true).line(orgName).bold(false);

  if (orgAddress) {
    orgAddress.split("\n").filter(Boolean).forEach((part) => encoder.line(part.trim()));
  }
  if (orgPhone) {
    encoder.line(`Telp: ${orgPhone}`);
  }

  encoder
    .line(dividerSingle)
    .bold(true)
    .line("SLIP PEMBAYARAN ZAKAT")
    .bold(false)
    .line(dividerSingle)
    .align("left")
    .table(
      [
        { width: 9, align: "left" },
        { width: columns - 9, align: "right", overflow: "wrap" },
      ],
      [
        ["Kode", sanitizeAscii(transaction.code)],
        ["Tanggal", sanitizeAscii(formatDateTime(transaction.transaction_date))],
        ["Muzakki", sanitizeAscii(transaction.muzakki_name)],
        ["HP", sanitizeAscii(transaction.muzakki_phone || "-")],
        ["Amil", sanitizeAscii(transaction.amil_name || "-")],
      ]
    )
    .line(dividerSingle);

  const fitrahMoney = Number(transaction.fitrah_money) || 0;
  const fitrahJiwa = Number(transaction.fitrah_jiwa) || 0;
  const fitrahRice = Number(transaction.fitrah_rice_kg) || 0;
  const maal = Number(transaction.maal) || 0;
  const fidyah = Number(transaction.fidyah) || 0;
  const infaq = Number(transaction.infaq) || 0;

  if (fitrahMoney > 0) {
    const label = fitrahJiwa > 0 ? `Zakat Fitrah (${fitrahJiwa} jiwa)` : "Zakat Fitrah";
    writeKeyValueLine(encoder, columns, label, formatRp(fitrahMoney));
  }
  if (fitrahRice > 0) {
    writeKeyValueLine(encoder, columns, "Fitrah Beras", formatQuantityKg(fitrahRice));
  }
  if (maal > 0) {
    writeKeyValueLine(encoder, columns, "Zakat Maal", formatRp(maal));
  }
  if (fidyah > 0) {
    writeKeyValueLine(encoder, columns, "Fidyah", formatRp(fidyah));
  }
  if (infaq > 0) {
    writeKeyValueLine(encoder, columns, "Infaq/Sadaqah", formatRp(infaq));
  }

  encoder.line(dividerDouble);
  writeKeyValueLine(encoder, columns, "TOTAL", formatRp(transaction.grand_total), true);
  writeKeyValueLine(encoder, columns, "Bayar", formatRp(transaction.payment));
  writeKeyValueLine(encoder, columns, "Kembalian", formatRp(transaction.change_money));
  encoder.line(dividerSingle);

  if (includeQr && verifyUrl) {
    encoder
      .align("center")
      .line("Scan QR untuk verifikasi:")
      .qrcode(verifyUrl, { model: 2, size: paperWidth === "80" ? 5 : 4, errorlevel: "m" })
      .newline();
  }

  if (orgDoa) {
    encoder.line(dividerSingle).align("center");
    orgDoa.split("\n").filter(Boolean).forEach((part) => encoder.line(part.trim()));
  }

  encoder
    .line(dividerSingle)
    .align("center")
    .line("Amil Zakat,")
    .newline(2)
    .bold(true)
    .line(`(${sanitizeAscii(transaction.amil_name || "Amil")})`)
    .bold(false)
    .newline()
    .line("Terima kasih atas zakat Anda")
    .cut("partial");

  return encoder;
};

export const encodeTransactionReceipt = (transaction, settings, options = {}) =>
  buildReceiptEncoder(transaction, settings, options).encode();

export const previewTransactionReceiptText = (transaction, settings, options = {}) => {
  const cmds = buildReceiptEncoder(transaction, settings, options).encode("commands");
  return cmds
    .map((entry) =>
      entry.commands
        .map((cmd) => {
          if (cmd.type === "text") return cmd.value;
          if (cmd.type === "qrcode") return "[QR CODE]";
          return "";
        })
        .join("")
    )
    .filter((line, idx, arr) => !(line === "" && idx > arr.length - 5))
    .join("\n")
    .replace(/(\[QR CODE\])+/g, "          [ QR VERIFIKASI ]");
};

export const encodeTestReceipt = (settings = {}, options = {}) => {
  const columns = getColumnsForPaper(options.paperWidth);
  const divider = "-".repeat(columns);
  const encoder = new ReceiptPrinterEncoder({
    columns,
    language: ["esc-pos", "star-line", "star-prnt"].includes(options.language)
      ? options.language
      : "esc-pos",
    codepageMapping: normalizeCodepageMapping(options.codepageMapping),
    feedBeforeCut: 4,
  });

  return encoder
    .initialize()
    .align("center")
    .bold(true)
    .line(sanitizeAscii(settings?.org_name || "Lembaga Zakat"))
    .bold(false)
    .line(divider)
    .line("TES PRINTER BLUETOOTH")
    .line(`Lebar Kertas: ${options.paperWidth === "80" ? "80mm (48 kol)" : "58mm (32 kol)"}`)
    .line(sanitizeAscii(formatDateTime(new Date())))
    .line(divider)
    .line("Koneksi printer berhasil!")
    .cut("partial")
    .encode();
};

class ThermalPrinterManager {
  constructor() {
    this._printer = null;
    this._listeners = new Set();
    this._pendingConnect = null;
    this._state = {
      supported: isBluetoothSupported(),
      connected: false,
      connecting: false,
      printing: false,
      device: null,
      ...loadPrinterPrefs(),
    };
  }

  getState() {
    return { ...this._state };
  }

  subscribe(listener) {
    this._listeners.add(listener);
    listener(this.getState());
    return () => this._listeners.delete(listener);
  }

  _setState(patch) {
    this._state = { ...this._state, ...patch };
    const snapshot = this.getState();
    this._listeners.forEach((fn) => fn(snapshot));
  }

  _ensurePrinter() {
    if (!isBluetoothSupported()) {
      throw new Error("Browser ini tidak mendukung Web Bluetooth. Gunakan Chrome/Edge di Android atau Desktop.");
    }
    if (!this._printer) {
      this._printer = new WebBluetoothReceiptPrinter();
      this._printer.addEventListener("connected", (device) => {
        savePrinterPrefs({
          lastDevice: {
            id: device.id,
            name: device.name || "Printer Bluetooth",
            language: device.language,
            codepageMapping: device.codepageMapping,
          },
        });
        this._setState({
          connected: true,
          connecting: false,
          device,
        });
        if (this._pendingConnect) {
          this._pendingConnect.resolve(device);
          this._pendingConnect = null;
        }
      });
      this._printer.addEventListener("disconnected", () => {
        this._setState({
          connected: false,
          connecting: false,
          printing: false,
          device: null,
        });
      });
    }
    return this._printer;
  }

  setPaperWidth(paperWidth) {
    const normalized = paperWidth === "80" ? "80" : "58";
    savePrinterPrefs({ paperWidth: normalized });
    this._setState({ paperWidth: normalized });
  }

  setIncludeQr(includeQr) {
    const normalized = Boolean(includeQr);
    savePrinterPrefs({ includeQr: normalized });
    this._setState({ includeQr: normalized });
  }

  async connect() {
    const printer = this._ensurePrinter();
    this._setState({ connecting: true });

    try {
      const device = await new Promise((resolve, reject) => {
        const timeoutId = setTimeout(() => {
          if (this._pendingConnect) {
            this._pendingConnect = null;
            reject(new Error("Waktu koneksi printer habis. Pastikan printer menyala dan dalam jangkauan."));
          }
        }, 30000);

        this._pendingConnect = {
          resolve: (dev) => {
            clearTimeout(timeoutId);
            resolve(dev);
          },
          reject: (err) => {
            clearTimeout(timeoutId);
            reject(err);
          },
        };

        printer.connect().then(() => {
          if (this._pendingConnect && !this._state.connected) {
            const pending = this._pendingConnect;
            this._pendingConnect = null;
            pending.reject(new Error("Pemilihan printer dibatalkan atau printer tidak ditemukan."));
          }
        }).catch((err) => {
          if (this._pendingConnect) {
            const pending = this._pendingConnect;
            this._pendingConnect = null;
            pending.reject(err);
          }
        });
      });

      if (device?.language === "meow") {
        await this.disconnect();
        throw new Error("Printer tipe grafis (Cat/Meow) tidak didukung. Gunakan printer thermal ESC/POS.");
      }

      return device;
    } catch (err) {
      this._pendingConnect = null;
      this._setState({ connecting: false });
      throw err;
    }
  }

  async tryReconnectLastDevice() {
    if (!isBluetoothSupported() || this._state.connected) return false;
    const prefs = loadPrinterPrefs();
    if (!prefs.lastDevice?.id) return false;
    try {
      const printer = this._ensurePrinter();
      await printer.reconnect(prefs.lastDevice);
      return this._state.connected;
    } catch {
      return false;
    }
  }

  async disconnect() {
    if (!this._printer) return;
    await this._printer.disconnect();
  }

  async printBytes(bytes) {
    if (!this._state.connected || !this._printer) {
      throw new Error("Printer Bluetooth belum terhubung.");
    }
    this._setState({ printing: true });
    try {
      await this._printer.print(bytes);
    } finally {
      this._setState({ printing: false });
    }
  }

  async printTransaction(transaction, settings = {}) {
    if (!this._state.connected) {
      await this.connect();
    }
    const { device, paperWidth, includeQr } = this._state;
    const bytes = encodeTransactionReceipt(transaction, settings, {
      paperWidth,
      includeQr,
      language: device?.language || "esc-pos",
      codepageMapping: device?.codepageMapping,
    });
    await this.printBytes(bytes);
  }

  async printTest(settings = {}) {
    if (!this._state.connected) {
      await this.connect();
    }
    const { device, paperWidth } = this._state;
    const bytes = encodeTestReceipt(settings, {
      paperWidth,
      language: device?.language || "esc-pos",
      codepageMapping: device?.codepageMapping,
    });
    await this.printBytes(bytes);
  }
}

export const thermalPrinter = new ThermalPrinterManager();
