import { useEffect, useRef, useState } from 'react';

type Detector = { detect(src: HTMLVideoElement): Promise<{ rawValue: string }[]> };
const FORMATS = ['ean_13', 'ean_8', 'upc_a', 'upc_e'];

/** Uses the browser's own barcode reader when it has one (Android Chrome), otherwise a bundled decoder (iPad, desktop). */
async function makeDetector(): Promise<Detector> {
  const Native = (window as any).BarcodeDetector;
  if (Native) {
    try {
      const supported: string[] = (await Native.getSupportedFormats?.()) ?? FORMATS;
      if (FORMATS.some((f) => supported.includes(f))) return new Native({ formats: FORMATS.filter((f) => supported.includes(f)) });
    } catch {
      /* fall through */
    }
  }
  const [{ BarcodeDetector, prepareZXingModule }, wasm] = await Promise.all([import('barcode-detector/ponyfill'), import('zxing-wasm/reader/zxing_reader.wasm?url')]);
  // Serve the decoder from this site instead of a public CDN.
  prepareZXingModule({ overrides: { locateFile: (path: string, prefix: string) => (path.endsWith('.wasm') ? wasm.default : prefix + path) } });
  return new BarcodeDetector({ formats: FORMATS as any }) as unknown as Detector;
}

export function Scanner({ onCode, onClose }: { onCode: (code: string) => void; onClose: () => void }) {
  const video = useRef<HTMLVideoElement>(null);
  const [err, setErr] = useState('');
  const [typed, setTyped] = useState('');
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let stream: MediaStream | null = null;
    let stop = false;
    let timer: ReturnType<typeof setTimeout>;
    (async () => {
      try {
        if (!navigator.mediaDevices?.getUserMedia) throw new Error('This browser can’t use the camera. Type the numbers under the barcode instead.');
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 } }, audio: false });
        if (stop) return;
        const v = video.current!;
        v.srcObject = stream;
        await v.play();
        const det = await makeDetector();
        setReady(true);
        const tick = async () => {
          if (stop) return;
          try {
            if (v.readyState >= 2) {
              const found = await det.detect(v);
              const code = found.find((b) => /^\d{6,14}$/.test(b.rawValue))?.rawValue;
              if (code && !stop) {
                navigator.vibrate?.(60);
                stop = true;
                onCode(code);
                return;
              }
            }
          } catch {
            /* keep trying */
          }
          timer = setTimeout(tick, 220);
        };
        tick();
      } catch (e: any) {
        const name = e?.name;
        setErr(
          name === 'NotAllowedError'
            ? 'Camera permission was blocked. Allow the camera for this site in the browser settings, or type the barcode numbers below.'
            : name === 'NotFoundError'
              ? 'No camera found. Type the barcode numbers below.'
              : e?.message ?? 'Couldn’t start the camera.',
        );
      }
    })();
    return () => {
      stop = true;
      clearTimeout(timer);
      stream?.getTracks().forEach((t) => t.stop());
    };
  }, [onCode]);

  return (
    <div className="scanner">
      {!err && (
        <div className="scan-view">
          <video ref={video} playsInline muted />
          <div className="scan-frame" />
          <div className="scan-hint">{ready ? 'Point at the barcode' : 'Starting camera…'}</div>
        </div>
      )}
      {err && <div className="callout warn">{err}</div>}
      <form
        className="row"
        style={{ flexWrap: 'nowrap', marginTop: 10 }}
        onSubmit={(e) => {
          e.preventDefault();
          if (typed.replace(/\D/g, '').length >= 6) onCode(typed.replace(/\D/g, ''));
        }}
      >
        <input type="text" inputMode="numeric" placeholder="…or type the barcode numbers" value={typed} onChange={(e) => setTyped(e.target.value)} />
        <button className="btn" disabled={typed.replace(/\D/g, '').length < 6}>
          Look up
        </button>
        <button type="button" className="btn ghost" onClick={onClose}>
          Cancel
        </button>
      </form>
    </div>
  );
}
