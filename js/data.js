// The bytes of a gzipped file. Some servers let the browser unpack it on the way; then nothing is left to do.
export async function unzip(url) {
  const answer = await fetch(url); if (!answer.ok) throw new Error(`${url}: ${answer.status}`);
  const file = await answer.arrayBuffer(), [a, b] = new Uint8Array(file, 0, 2);
  return a === 0x1f && b === 0x8b ? new Response(new Response(file).body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer() : file;
}

// Reads the tables that tools/pack.py writes: a gzipped file with a JSON header and arrays of rounded differences.
export async function table(url) {
  const bytes = new Uint8Array(await unzip(url));
  const size = new DataView(bytes.buffer).getUint32(0, true), { meta, arrays } = JSON.parse(new TextDecoder().decode(bytes.subarray(4, 4 + size))), out = { ...meta };
  let at = 4 + size;
  for (const [name, { shape, step }] of Object.entries(arrays)) {
    const n = shape.reduce((a, b) => a * b), length = shape.at(-1), values = new Float32Array(n);
    for (let i = 0, sum = 0; i < n; i++) { if (i % length === 0) sum = 0; sum = (sum + bytes[at + i] + 256 * bytes[at + n + i]) << 16 >> 16; values[i] = sum * step; }
    at += 2 * n; out[name] = values; out[name].shape = shape;
  }
  return out;
}
