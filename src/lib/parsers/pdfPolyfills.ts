/**
 * Standards-compliant polyfills for older iOS Safari / Chrome-on-iOS (iOS 15–17 WebKit).
 *
 * iOS WebKit < 18.0 lacks `ReadableStream.prototype[Symbol.asyncIterator]`, which causes
 * `for await (const x of stream)` inside pdfjs-dist v5 to throw:
 *   TypeError: undefined is not a function (near '...s of t...')
 *
 * Imported first in `src/main.tsx` before any PDF code executes.
 */

if (
  typeof ReadableStream !== 'undefined' &&
  typeof Symbol !== 'undefined' &&
  typeof Symbol.asyncIterator !== 'undefined' &&
  !(Symbol.asyncIterator in ReadableStream.prototype)
) {
  Object.defineProperty(ReadableStream.prototype, Symbol.asyncIterator, {
    configurable: true,
    writable: true,
    value: function asyncIterator(this: ReadableStream) {
      const reader = this.getReader();
      return {
        next() {
          return reader.read();
        },
        return() {
          reader.releaseLock();
          return Promise.resolve({ done: true, value: undefined });
        },
        [Symbol.asyncIterator]() {
          return this;
        },
      };
    },
  });
}

if (typeof Promise !== 'undefined' && typeof (Promise as unknown as { withResolvers?: unknown }).withResolvers !== 'function') {
  (Promise as unknown as { withResolvers: <T>() => { promise: Promise<T>; resolve: (v: T | PromiseLike<T>) => void; reject: (r?: unknown) => void } }).withResolvers = function withResolvers<T>() {
    let resolve!: (value: T | PromiseLike<T>) => void;
    let reject!: (reason?: unknown) => void;
    const promise = new Promise<T>((res, rej) => {
      resolve = res;
      reject = rej;
    });
    return { promise, resolve, reject };
  };
}
