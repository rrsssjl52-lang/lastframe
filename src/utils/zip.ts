export interface ZipEntryInput {
  name: string;
  blob: Blob;
}

interface PreparedEntry {
  nameBytes: Uint8Array;
  data: Uint8Array;
  crc: number;
  localHeaderOffset: number;
}

const textEncoder = new TextEncoder();
const crcTable = createCrcTable();

export async function createZip(entries: ZipEntryInput[]): Promise<Blob> {
  if (!entries.length) {
    throw new Error("没有可保存的尾帧。");
  }

  const preparedEntries: PreparedEntry[] = [];
  const chunks: Uint8Array[] = [];
  let offset = 0;

  for (const entry of entries) {
    const data = new Uint8Array(await entry.blob.arrayBuffer());
    const nameBytes = textEncoder.encode(entry.name);
    const crc = crc32(data);
    const localHeader = createLocalHeader(nameBytes, data, crc);

    preparedEntries.push({
      nameBytes,
      data,
      crc,
      localHeaderOffset: offset
    });

    chunks.push(localHeader, nameBytes, data);
    offset += localHeader.length + nameBytes.length + data.length;
  }

  const centralDirectoryOffset = offset;

  for (const entry of preparedEntries) {
    const centralHeader = createCentralDirectoryHeader(entry);
    chunks.push(centralHeader, entry.nameBytes);
    offset += centralHeader.length + entry.nameBytes.length;
  }

  const centralDirectorySize = offset - centralDirectoryOffset;
  chunks.push(createEndOfCentralDirectory(preparedEntries.length, centralDirectorySize, centralDirectoryOffset));

  return new Blob(chunks as unknown as BlobPart[], { type: "application/zip" });
}

function createLocalHeader(nameBytes: Uint8Array, data: Uint8Array, crc: number): Uint8Array {
  ensureZip32Size(data.length);
  const header = new Uint8Array(30);
  const view = new DataView(header.buffer);

  view.setUint32(0, 0x04034b50, true);
  view.setUint16(4, 20, true);
  view.setUint16(6, 0x0800, true);
  view.setUint16(8, 0, true);
  writeDosDateTime(view, 10);
  view.setUint32(14, crc, true);
  view.setUint32(18, data.length, true);
  view.setUint32(22, data.length, true);
  view.setUint16(26, nameBytes.length, true);
  view.setUint16(28, 0, true);

  return header;
}

function createCentralDirectoryHeader(entry: PreparedEntry): Uint8Array {
  ensureZip32Size(entry.data.length);
  ensureZip32Size(entry.localHeaderOffset);
  const header = new Uint8Array(46);
  const view = new DataView(header.buffer);

  view.setUint32(0, 0x02014b50, true);
  view.setUint16(4, 20, true);
  view.setUint16(6, 20, true);
  view.setUint16(8, 0x0800, true);
  view.setUint16(10, 0, true);
  writeDosDateTime(view, 12);
  view.setUint32(16, entry.crc, true);
  view.setUint32(20, entry.data.length, true);
  view.setUint32(24, entry.data.length, true);
  view.setUint16(28, entry.nameBytes.length, true);
  view.setUint16(30, 0, true);
  view.setUint16(32, 0, true);
  view.setUint16(34, 0, true);
  view.setUint16(36, 0, true);
  view.setUint32(38, 0, true);
  view.setUint32(42, entry.localHeaderOffset, true);

  return header;
}

function createEndOfCentralDirectory(
  entryCount: number,
  centralDirectorySize: number,
  centralDirectoryOffset: number
): Uint8Array {
  ensureZip32Size(centralDirectorySize);
  ensureZip32Size(centralDirectoryOffset);
  if (entryCount > 0xffff) {
    throw new Error("批量文件数量超过 ZIP32 限制。");
  }

  const footer = new Uint8Array(22);
  const view = new DataView(footer.buffer);
  view.setUint32(0, 0x06054b50, true);
  view.setUint16(4, 0, true);
  view.setUint16(6, 0, true);
  view.setUint16(8, entryCount, true);
  view.setUint16(10, entryCount, true);
  view.setUint32(12, centralDirectorySize, true);
  view.setUint32(16, centralDirectoryOffset, true);
  view.setUint16(20, 0, true);
  return footer;
}

function writeDosDateTime(view: DataView, offset: number): void {
  const now = new Date();
  const dosTime = (now.getHours() << 11) | (now.getMinutes() << 5) | Math.floor(now.getSeconds() / 2);
  const dosDate = ((now.getFullYear() - 1980) << 9) | ((now.getMonth() + 1) << 5) | now.getDate();
  view.setUint16(offset, dosTime, true);
  view.setUint16(offset + 2, dosDate, true);
}

function crc32(data: Uint8Array): number {
  let crc = 0xffffffff;
  for (const byte of data) {
    crc = (crc >>> 8) ^ crcTable[(crc ^ byte) & 0xff];
  }

  return (crc ^ 0xffffffff) >>> 0;
}

function createCrcTable(): Uint32Array {
  const table = new Uint32Array(256);
  for (let index = 0; index < 256; index += 1) {
    let value = index;
    for (let bit = 0; bit < 8; bit += 1) {
      value = value & 1 ? 0xedb88320 ^ (value >>> 1) : value >>> 1;
    }
    table[index] = value >>> 0;
  }

  return table;
}

function ensureZip32Size(value: number): void {
  if (value > 0xffffffff) {
    throw new Error("文件太大，当前浏览器 ZIP 打包不支持超过 4GB。");
  }
}
