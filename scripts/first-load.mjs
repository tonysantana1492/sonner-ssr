import { relative } from 'node:path';
import { gzipSync } from 'node:zlib';
/**
 * Split what esbuild wrote with `splitting` and `metafile` into the first download, which is the entry with every file
 * it imports at once, and the files that load on demand.
 */
export function firstLoad({ outputFiles, metafile }) {
  const { inputs, outputs } = metafile;
  // esbuild also writes a file for an import whose result nobody uses, so look in the sources.
  const lazily = new Set(
    Object.values(inputs).flatMap(({ imports }) =>
      imports.filter(({ kind }) => kind === 'dynamic-import').map(({ path }) => path),
    ),
  );
  const first = new Set(
    Object.keys(outputs).filter((path) => outputs[path].entryPoint && !lazily.has(outputs[path].entryPoint)),
  );
  const follow = (paths) => {
    for (const path of paths)
      for (const next of outputs[path].imports)
        if (next.kind === 'import-statement' && outputs[next.path]) paths.add(next.path);
    return paths;
  };
  follow(first);
  const measure = (files) => ({
    files: files.map(({ path }) => relative(process.cwd(), path)),
    bytes: files.reduce((sum, { contents }) => sum + contents.length, 0),
    gzip: files.reduce((sum, { contents }) => sum + gzipSync(contents).length, 0),
  });
  const early = ({ path }) => first.has(relative(process.cwd(), path));
  return {
    initial: measure(outputFiles.filter(early)),
    lazy: measure(outputFiles.filter((file) => !early(file))),
    /** What importing one source file on demand adds to the first download. */
    added(source) {
      const files = follow(new Set(Object.keys(outputs).filter((path) => outputs[path].entryPoint === source)));
      return measure(outputFiles.filter((file) => !early(file) && files.has(relative(process.cwd(), file.path))));
    },
    /** The source files in the first download. */
    sources: [...first].flatMap((path) => Object.keys(outputs[path].inputs)),
  };
}
