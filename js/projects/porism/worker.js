// The prover: porism's engine, written in C and compiled to WebAssembly, solves one problem at a time off the main thread.
let engine;
const clock = { clock_time_get: (id, precision, at) => { new DataView(engine.memory.buffer).setBigUint64(at, BigInt(Math.round(performance.now() * 1e6)), true); return 0; } };
const ready = fetch(new URL('../../../assets/porism/porism.wasm', import.meta.url)).then(r => { if (!r.ok) throw new Error(`porism.wasm: ${r.status}`); return r.arrayBuffer(); })
  .then(bytes => WebAssembly.instantiate(bytes, { wasi_snapshot_preview1: clock })).then(({ instance }) => { engine = instance.exports; engine._initialize(); });

const write = string => { const bytes = new TextEncoder().encode(string + '\0'), at = engine.alloc(bytes.length); new Uint8Array(engine.memory.buffer, at, bytes.length).set(bytes); return at; };
const read = at => { const memory = new Uint8Array(engine.memory.buffer), end = memory.indexOf(0, at); return new TextDecoder().decode(memory.slice(at, end)); };

onmessage = async ({ data: { id, name, text } }) => {
  try {
    await ready;
    const label = write(name), problem = write(text), start = performance.now();
    const answer = engine.solve(label, problem, 20000, 4, 4, 1), time = performance.now() - start, result = JSON.parse(read(answer));
    [label, problem, answer].forEach(engine.release);
    postMessage({ id, time, ...result });
  } catch (error) { postMessage({ id, status: 'error', message: String(error) }); }
};
