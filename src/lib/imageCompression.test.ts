import test from "node:test";
import assert from "node:assert/strict";
import { compressImageFile } from "./imageCompression";

type MockOptions = {
  blobSize?: number;
  blobType?: string;
  contextAvailable?: boolean;
  bitmapWidth?: number;
  bitmapHeight?: number;
};

function installImageEnvironment(options: MockOptions = {}) {
  const originalBitmap = Object.getOwnPropertyDescriptor(globalThis, "createImageBitmap");
  const originalDocument = Object.getOwnPropertyDescriptor(globalThis, "document");
  let closed = false;
  let bitmapCalls = 0;
  let blobCalls = 0;
  let drawn: number[] | null = null;

  const canvas = {
    width: 0,
    height: 0,
    getContext: () => options.contextAvailable === false ? null : ({
      drawImage: (_bitmap: unknown, _x: number, _y: number, width: number, height: number) => {
        drawn = [width, height];
      },
    }),
    toBlob: (callback: BlobCallback, type?: string) => {
      blobCalls += 1;
      assert.equal(type, "image/webp");
      callback(new Blob([new Uint8Array(options.blobSize ?? 400)], {
        type: options.blobType ?? "image/webp",
      }));
    },
  } as unknown as HTMLCanvasElement;

  Object.defineProperty(globalThis, "createImageBitmap", {
    configurable: true,
    value: async (_source: ImageBitmapSource) => {
      bitmapCalls += 1;
      return {
        width: options.bitmapWidth ?? 4000,
        height: options.bitmapHeight ?? 2000,
        close: () => { closed = true; },
      } as ImageBitmap;
    },
  });
  Object.defineProperty(globalThis, "document", {
    configurable: true,
    value: { createElement: (tag: string) => {
      assert.equal(tag, "canvas");
      return canvas;
    } } as unknown as Document,
  });

  return {
    get closed() { return closed; },
    get bitmapCalls() { return bitmapCalls; },
    get blobCalls() { return blobCalls; },
    get drawn() { return drawn; },
    restore() {
      if (originalBitmap) Object.defineProperty(globalThis, "createImageBitmap", originalBitmap);
      else Reflect.deleteProperty(globalThis, "createImageBitmap");
      if (originalDocument) Object.defineProperty(globalThis, "document", originalDocument);
      else Reflect.deleteProperty(globalThis, "document");
    },
  };
}

function imageFile(size = 1_000, type = "image/png") {
  return new File([new Uint8Array(size)], "payment-proof.png", { type });
}

test("re-encodes an accepted image to a smaller WebP and closes the bitmap", async () => {
  const env = installImageEnvironment({ blobSize: 400 });
  try {
    const result = await compressImageFile(imageFile(), {
      maxDimension: 1600,
      maxInputBytes: 2_000,
      maxOutputBytes: 800,
    });
    assert.equal(result.file.type, "image/webp");
    assert.equal(result.file.name, "payment-proof-compressed.webp");
    assert.equal(result.originalBytes, 1_000);
    assert.equal(result.compressedBytes, 400);
    assert.deepEqual([result.width, result.height], [1600, 800]);
    assert.deepEqual(env.drawn, [1600, 800]);
    assert.equal(env.bitmapCalls, 1);
    assert.equal(env.closed, true);
  } finally {
    env.restore();
  }
});

test("blocks an image when every WebP attempt is not smaller than the source", async () => {
  const env = installImageEnvironment({ blobSize: 1_000 });
  try {
    await assert.rejects(
      compressImageFile(imageFile(), { maxInputBytes: 2_000, maxOutputBytes: 1_500 }),
      /Image ka size kam nahi ho saka/,
    );
    assert.equal(env.blobCalls, 12);
    assert.equal(env.closed, true);
  } finally {
    env.restore();
  }
});

test("rejects unsupported types and oversized originals before decoding", async () => {
  const env = installImageEnvironment();
  try {
    await assert.rejects(compressImageFile(imageFile(1_000, "image/gif")), /JPG, PNG, WebP ya AVIF/);
    await assert.rejects(compressImageFile(imageFile(2_001), { maxInputBytes: 2_000 }), /allowed size limit/);
    assert.equal(env.bitmapCalls, 0);
  } finally {
    env.restore();
  }
});

test("fails closed when the browser cannot create a canvas context and closes the bitmap", async () => {
  const env = installImageEnvironment({ contextAvailable: false });
  try {
    await assert.rejects(compressImageFile(imageFile()), /Image compression start nahi ho saki/);
    assert.equal(env.closed, true);
  } finally {
    env.restore();
  }
});

test("fails closed when createImageBitmap is unavailable", async () => {
  const env = installImageEnvironment();
  Object.defineProperty(globalThis, "createImageBitmap", { configurable: true, value: undefined });
  try {
    await assert.rejects(compressImageFile(imageFile()), /image compression supported nahi/);
  } finally {
    env.restore();
  }
});
