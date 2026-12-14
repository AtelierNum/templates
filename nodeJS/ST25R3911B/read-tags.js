// Minimal tag reader for the Waveshare ST25R3911B NFC Board.
// Set the board to "NFC Test Demo". Its firmware (based on ST's RFAL polling demo)
// polls NFC-A, NFC-B, NFC-F, NFC-V and ST25TB, and for each tag it finds prints a
// block over the CP2102 USB-UART (115200 baud), e.g.:
//
//   ISO14443A/NFC-A card found. UID: 042A3CDA707180
//   DID = 0x0
//   ATS.TL = 0x6 ... ATS.HB[0] = 0x80
//   ISO14443-4/ISO-DEP layer activated.          <- only for ISO 14443-4 tags
//
// Other headers follow the same "<technology> card|tag|device found. UID|NFCID: <hex>"
// pattern (e.g. "ISO15693/NFC-V card found. UID: ...", "Felica/NFC-F card found. UID: ...").
// This script turns that stream into one tag object per presentation.
// Usage: node read-tags.js     (DEBUG=1 to echo raw lines)

const { SerialPort } = require("serialport");
const { ReadlineParser } = require("@serialport/parser-readline");

const BAUD_RATE = 115200;
const DEBOUNCE_MS = 2000; // same UID within this window = same presentation
const BLOCK_END_MS = 100; // a block's lines arrive back to back; silence ends it

// The board's USB side is a Silicon Labs CP2102 with its default IDs, so this is
// the only thing that identifies it over USB.
const CP210X = { vendorId: "10C4", productId: "EA60" };

const HEADER =
  /^(.+?)\s+(?:card|tag|device)\s+found\.?\s*(?:UID|NFCID\d?)\s*:\s*([0-9A-F]+)/i;
const FIELD = /^([\w.\[\]]+)\s*=\s*(\S+)/;

async function findPort() {
  const ports = (await SerialPort.list()).filter(
    (p) =>
      p.vendorId?.toUpperCase() === CP210X.vendorId &&
      p.productId?.toUpperCase() === CP210X.productId,
  );
  if (ports.length === 1) return ports[0].path;
  if (ports.length === 0)
    throw new Error(
      "No CP210x serial port found: is the board plugged in (and the CP210x driver installed)?",
    );
  // The CP2102 keeps Silicon Labs' default IDs and serial "0001", and the board stays
  // silent until a tag shows up, so there is no way to tell it apart from another CP210x adapter.
  throw new Error(
    `Several CP210x ports found (${ports.map((p) => p.path).join(", ")}): unplug the other adapters.`,
  );
}

async function main() {
  const path = await findPort();
  const port = new SerialPort({ path, baudRate: BAUD_RATE });
  const lines = port.pipe(new ReadlineParser({ delimiter: "\n" }));

  let block = null; // block being parsed
  let endTimer = null;
  const lastSeen = new Map(); // uid -> last report time

  const finish = () => {
    clearTimeout(endTimer);
    if (!block) return;
    const tag = toTag(block);
    block = null;
    // The firmware reports in bursts while a tag enters the field (and stays quiet
    // while it rests still), so collapse a burst for the same UID into one event.
    const now = Date.now();
    if (now - (lastSeen.get(tag.uid) ?? 0) > DEBOUNCE_MS) console.log(tag);
    lastSeen.set(tag.uid, now);
  };

  lines.on("data", (raw) => {
    const line = raw.trim();
    if (process.env.DEBUG) console.error({ raw: line });
    if (!line) return;

    let m;
    if ((m = line.match(HEADER))) {
      finish();
      block = {
        header: m[1],
        uid: m[2].toUpperCase(),
        isoDep: false,
        fields: {},
      };
    } else if (!block) {
      return;
    } else if ((m = line.match(FIELD))) {
      block.fields[m[1]] = /^0x[0-9A-F]+$/i.test(m[2])
        ? parseInt(m[2], 16)
        : m[2];
    } else if (/ISO-DEP layer activated/i.test(line)) {
      block.isoDep = true;
      return finish();
    }
    clearTimeout(endTimer);
    endTimer = setTimeout(finish, BLOCK_END_MS);
  });

  port.on("open", () =>
    console.error({ status: "listening", path, baudRate: BAUD_RATE }),
  );
  port.on("error", (err) => {
    console.error({ error: err.message });
    process.exit(1);
  });
  process.on("SIGINT", () => port.close(() => process.exit(0)));
}

// Map the firmware's header text to a technology and protocol.
function classify(header, isoDep) {
  if (/T1T|Topaz/i.test(header)) return ["NFC-A", "NFC Forum Type 1 (Topaz)"];
  if (/P2P/i.test(header))
    return [/NFC-F|Felica/i.test(header) ? "NFC-F" : "NFC-A", "NFC-DEP (P2P)"];
  if (/ISO-DEP/i.test(header)) isoDep = true;
  if (/NFC-A|14443A/i.test(header))
    return ["NFC-A", isoDep ? "ISO14443-4" : "ISO14443-3A"];
  if (/NFC-B|14443B/i.test(header))
    return ["NFC-B", isoDep ? "ISO14443-4" : "ISO14443-3B"];
  if (/NFC-F|Felica/i.test(header)) return ["NFC-F", "FeliCa (JIS X 6319-4)"];
  if (/NFC-V|15693/i.test(header)) return ["NFC-V", "ISO15693"];
  if (/ST25TB/i.test(header)) return ["NFC-B", "ST25TB (ISO14443-2B)"];
  return ["unknown", "unknown"];
}

function toTag({ header, uid, isoDep, fields: f }) {
  const [technology, protocol] = classify(header, isoDep);

  // RFAL prints ISO15693 UIDs least significant byte first; show them the usual
  // way round (starting with E0).
  if (technology === "NFC-V" && /E0$/i.test(uid) && !/^E0/i.test(uid)) {
    uid = Buffer.from(uid, "hex").reverse().toString("hex").toUpperCase();
  }

  const tag = { technology, protocol, uid, header };

  if ("ATS.TL" in f) {
    // Rebuild the raw ATS bytes from the printed fields: TL T0 [TA] [TB] [TC] HB...
    const t0 = f["ATS.T0"] ?? 0;
    const historical = [];
    for (let i = 0; `ATS.HB[${i}]` in f; i++)
      historical.push(f[`ATS.HB[${i}]`]);
    const ats = [f["ATS.TL"], t0];
    if (t0 & 0x10) ats.push(f["ATS.TA"]);
    if (t0 & 0x20) ats.push(f["ATS.TB"]);
    if (t0 & 0x40) ats.push(f["ATS.TC"]);
    ats.push(...historical);
    Object.assign(tag, { ats: hex(ats), historicalBytes: hex(historical) });
  }
  if ("FSx" in f) tag.fsc = f.FSx; // max frame size accepted by the tag, bytes
  if ("FWT" in f) tag.fwt = f.FWT; // frame waiting time, carrier cycles
  if ("DID" in f) tag.did = f.DID;

  if (Object.keys(f).length) tag.fields = f; // everything the firmware printed
  tag.timestamp = new Date();
  return tag;
}

const hex = (bytes) =>
  Buffer.from(bytes.map((b) => b ?? 0))
    .toString("hex")
    .toUpperCase();

main().catch((err) => {
  console.error({ error: err.message });
  process.exit(1);
});
