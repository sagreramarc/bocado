// Lector de códigos de barras: usa BarcodeDetector nativo (Chrome/Android) y,
// si no existe (Safari, Firefox), carga ZXing desde CDN solo cuando hace falta.

const FORMATS = ["ean_13", "ean_8", "upc_a", "upc_e", "code_128"];
const ZXING_URL = "https://cdn.jsdelivr.net/npm/@zxing/library@0.21.3/umd/index.min.js";

function loadScript(src) {
  return new Promise((res, rej) => {
    if (window.ZXing) return res();
    const s = document.createElement("script");
    s.src = src;
    s.onload = res;
    s.onerror = () => rej(new Error("No se pudo cargar el lector de códigos"));
    document.head.appendChild(s);
  });
}

/**
 * Inicia el escaneo sobre un <video>. Devuelve una función stop().
 * onCode(code) se llama una sola vez con el primer código válido.
 */
export async function startScanner(video, onCode, onError) {
  let stopped = false;
  let stream = null;
  let zxReader = null;
  let raf = 0;

  const stop = () => {
    stopped = true;
    cancelAnimationFrame(raf);
    if (zxReader) try { zxReader.reset(); } catch {}
    if (stream) stream.getTracks().forEach((t) => t.stop());
    video.srcObject = null;
  };
  const found = (code) => { if (!stopped) { stop(); navigator.vibrate?.(60); onCode(code); } };

  try {
    let native = null;
    if ("BarcodeDetector" in window) {
      const supported = await BarcodeDetector.getSupportedFormats().catch(() => []);
      const fmts = FORMATS.filter((f) => supported.includes(f));
      if (fmts.length) native = new BarcodeDetector({ formats: fmts });
    }

    if (native) {
      stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: "environment" }, width: { ideal: 1280 }, height: { ideal: 720 } },
        audio: false,
      });
      video.srcObject = stream;
      await video.play();
      let busy = false;
      const tick = async () => {
        if (stopped) return;
        if (!busy && video.readyState >= 2) {
          busy = true;
          try {
            const codes = await native.detect(video);
            if (codes.length) return found(codes[0].rawValue);
          } catch {}
          busy = false;
        }
        raf = requestAnimationFrame(tick);
      };
      tick();
    } else {
      await loadScript(ZXING_URL);
      if (stopped) return stop;
      const hints = new Map();
      hints.set(ZXing.DecodeHintType.POSSIBLE_FORMATS, [
        ZXing.BarcodeFormat.EAN_13, ZXing.BarcodeFormat.EAN_8,
        ZXing.BarcodeFormat.UPC_A, ZXing.BarcodeFormat.UPC_E, ZXing.BarcodeFormat.CODE_128,
      ]);
      zxReader = new ZXing.BrowserMultiFormatReader(hints);
      await zxReader.decodeFromConstraints(
        { video: { facingMode: { ideal: "environment" } } },
        video,
        (res) => { if (res) found(res.getText()); }
      );
    }
  } catch (e) {
    stop();
    const msg = e?.name === "NotAllowedError"
      ? "Permiso de cámara denegado. Puedes escribir el código a mano."
      : e?.name === "NotFoundError" ? "No se encontró ninguna cámara." : (e?.message || "No se pudo abrir la cámara");
    onError?.(msg);
  }
  return stop;
}
