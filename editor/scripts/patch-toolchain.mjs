// Keep local runtime fixes reproducible when repacking the pinned YoWASP bundle.
export function patchToolchain(bundle) {
  const replace = (before, after) => {
    if (!bundle.includes(before)) throw new Error('Upstream runtime changed: review toolchain patch');
    bundle = bundle.replace(before, after);
  };
  replace('var fetch_default = fetch2;', 'var fetch_default = (...args) => globalThis.fetch(...args);');
  replace(`    const newData = new Uint8Array(Math.max(this.file.data.length, offset + contents.length));
    newData.set(this.file.data);
    newData.subarray(offset).set(contents);
    this.file.data = newData;`, `    const size = Math.max(this.file.data.length, offset + contents.length);
    let buffer = this.file.writeBuffer;
    // Own the writable storage; never mutate input arrays shared across runs.
    if (!buffer || this.file.data.buffer !== buffer.buffer || size > buffer.length) {
      buffer = new Uint8Array(Math.max(size, (buffer?.length ?? 0) * 2, 4096));
      buffer.set(this.file.data);
      this.file.writeBuffer = buffer;
    }
    // A truncate followed by a sparse write must not expose old bytes.
    if (offset > this.file.data.length) buffer.fill(0, this.file.data.length, offset);
    buffer.set(contents, offset);
    this.file.data = buffer.subarray(0, size);`);
  return '// Modified by mobile++: global fetch adapter and reusable virtual-file write buffers.\n' +
    '// See ../NOTICE.md for changes and retained third-party licenses.\n' + bundle;
}
