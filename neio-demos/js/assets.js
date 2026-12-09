// Reader of the asset container that tools/neio_pack.py writes.
//
// Layout, little endian: "NEIO", uint32 version, uint32 header length L, L bytes of JSON, then the arrays.
// The JSON is {meta, arrays: {name: {dtype, shape, offset}}}; an offset counts from the first byte after the JSON.

const TYPES = { f32: Float32Array, u32: Uint32Array, i32: Int32Array, u16: Uint16Array, i16: Int16Array };

/** The contents of a container: `{meta, arrays}`; each array is a typed array view with a `shape` property. */
export function unpack(buffer) {
  const view = new DataView(buffer);
  const magic = String.fromCharCode(view.getUint8(0), view.getUint8(1), view.getUint8(2), view.getUint8(3));
  if (magic !== "NEIO") throw new Error(`Not a NeIO asset: the file starts with "${magic}"`);
  const version = view.getUint32(4, true);
  if (version !== 1) throw new Error(`NeIO asset version ${version} is not supported`);
  const headerLength = view.getUint32(8, true);
  const header = JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, 12, headerLength)));
  const base = 12 + headerLength;
  const arrays = {};
  for (const [name, entry] of Object.entries(header.arrays)) {
    const count = entry.shape.reduce((a, b) => a * b, 1);
    const array = new TYPES[entry.dtype](buffer, base + entry.offset, count);
    array.shape = entry.shape;
    arrays[name] = array;
  }
  return { meta: header.meta, arrays };
}

/** Fetch a container; a gzip file is decompressed in the browser. */
export async function loadPack(url, signal) {
  const response = await fetch(url, { signal });
  if (!response.ok) throw new Error(`Failed to fetch ${url}: HTTP ${response.status}`);
  let buffer = await response.arrayBuffer();
  const bytes = new Uint8Array(buffer);
  if (bytes.length >= 2 && bytes[0] === 31 && bytes[1] === 139) {
    if (typeof DecompressionStream === "undefined") throw new Error("This browser cannot decompress gzip assets");
    const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream("gzip"));
    buffer = await new Response(stream).arrayBuffer();
  }
  return unpack(buffer);
}
