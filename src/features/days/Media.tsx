import { useEffect, useRef, useState } from "react";
import { Mic, ImagePlus, Square } from "lucide-react";
import type { Attachment } from "./model";

async function pack(blob: Blob): Promise<Attachment> {
  if (blob.size > 196608 || blob.size < 16) throw Error();
  const mime = blob.type.split(";")[0].toLowerCase();
  if (!["image/jpeg", "audio/ogg", "audio/webm", "audio/mp4"].includes(mime))
    throw Error();
  const data = new Uint8Array(await blob.arrayBuffer());
  let raw = "";
  for (let pos = 0; pos < data.length; pos += 8192)
    raw += String.fromCharCode(...data.subarray(pos, pos + 8192));
  return { mime, bytes: btoa(raw) };
}
async function photo(file: File) {
  if (
    !["image/jpeg", "image/png", "image/webp"].includes(file.type) ||
    file.size > 10 * 1024 * 1024
  )
    throw Error();
  const bmp = await createImageBitmap(file);
  try {
    for (const side of [1050, 750, 480]) {
      const ratio = Math.min(1, side / Math.max(bmp.width, bmp.height));
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round(bmp.width * ratio));
      canvas.height = Math.max(1, Math.round(bmp.height * ratio));
      const context = canvas.getContext("2d")!;
      context.fillStyle = "#fff";
      context.fillRect(0, 0, canvas.width, canvas.height);
      context.drawImage(bmp, 0, 0, canvas.width, canvas.height);
      const jpg = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob(resolve, "image/jpeg", 0.78),
      );
      if (jpg && jpg.size <= 196608) return await pack(jpg);
    }
    throw Error();
  } finally {
    bmp.close();
  }
}
export function Preview({
  file,
  title,
  hi,
}: {
  file: Attachment;
  title: string;
  hi: boolean;
}) {
  const [url, show] = useState("");
  const [error, fail] = useState(false);
  useEffect(() => {
    const buffer = Uint8Array.from(atob(file.bytes), (s) => s.charCodeAt(0));
    const path = URL.createObjectURL(new Blob([buffer], { type: file.mime }));
    show(path);
    return () => URL.revokeObjectURL(path);
  }, [file]);
  if (error)
    return (
      <p role="alert">
        {hi
          ? "इस ब्राउज़र में नहीं खुल सका।"
          : "This browser couldn’t play or display this file."}
      </p>
    );
  if (!url) return null;
  return file.mime === "image/jpeg" ? (
    <img
      className="dayPhoto"
      alt={title || (hi ? "तस्वीर की झलक" : "Photo preview")}
      src={url}
      onError={() => fail(true)}
    />
  ) : (
    <audio
      controls
      controlsList="nodownload"
      aria-label={title || (hi ? "आवाज़ सुनें" : "Voice preview")}
      src={url}
      onError={() => fail(true)}
    />
  );
}
export function Capture({
  hi,
  kind,
  ready,
}: {
  hi: boolean;
  kind: "voice" | "photo";
  ready: (file: Attachment) => void;
}) {
  const [status, change] = useState<"idle" | "wait" | "record" | "error">(
    "idle",
  );
  const [seconds, time] = useState(15);
  const alive = useRef(true);
  const rec = useRef<MediaRecorder | null>(null);
  const timer = useRef<number>(0);
  const limit = useRef<number>(0);
  function stop() {
    clearTimeout(limit.current);
    clearInterval(timer.current);
    const r = rec.current;
    rec.current = null;
    if (r && r.state !== "inactive") r.stop();
    r?.stream.getTracks().forEach((t) => t.stop());
  }
  useEffect(() => {
    alive.current = true;
    function hide() {
      if (document.hidden) stop();
    }
    document.addEventListener("visibilitychange", hide);
    return () => {
      alive.current = false;
      document.removeEventListener("visibilitychange", hide);
      stop();
    };
  }, []);
  async function start() {
    change("wait");
    let stream: MediaStream | undefined;
    try {
      if (!window.MediaRecorder || !navigator.mediaDevices?.getUserMedia)
        throw Error();
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (!alive.current || document.hidden) throw Error();
      const mimeType = [
        "audio/mp4",
        "audio/webm;codecs=opus",
        "audio/ogg;codecs=opus",
      ].find((m) => MediaRecorder.isTypeSupported(m));
      if (!mimeType) throw Error();
      const recorder = new MediaRecorder(stream, {
        audioBitsPerSecond: 32000,
        mimeType,
      });
      rec.current = recorder;
      const parts: Blob[] = [];
      recorder.ondataavailable = (e) => {
        if (e.data.size) parts.push(e.data);
      };
      recorder.onstop = async () => {
        stream?.getTracks().forEach((t) => t.stop());
        clearTimeout(limit.current);
        clearInterval(timer.current);
        if (!alive.current) return;
        try {
          const file = await pack(
            new Blob(parts, { type: recorder.mimeType || mimeType }),
          );
          if (alive.current) ready(file);
        } catch {
          change("error");
        }
      };
      recorder.onerror = () => {
        stop();
        change("error");
      };
      recorder.start();
      change("record");
      time(15);
      timer.current = window.setInterval(
        () => time((n) => Math.max(0, n - 1)),
        1000,
      );
      limit.current = window.setTimeout(stop, 15000);
    } catch {
      stream?.getTracks().forEach((t) => t.stop());
      if (alive.current) change("error");
    }
  }
  return (
    <div className="dayCapture">
      {kind === "photo" ? (
        <label>
          <ImagePlus size={22} /> {hi ? "तस्वीर चुनें" : "Choose a photo"}
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp"
            disabled={status === "wait"}
            onChange={async (e) => {
              const file = e.target.files?.[0];
              if (!file) return;
              e.target.value = "";
              change("wait");
              try {
                const picture = await photo(file);
                if (alive.current) ready(picture);
              } catch {
                change("error");
              }
            }}
          />
          <small>JPEG · PNG · WebP · 10 MB</small>
        </label>
      ) : (
        <>
          <p>
            {hi
              ? "१५ सेकंड तक रिकॉर्ड करें। पहले सुनें, फिर साझा करें।"
              : "Up to 15 seconds. Listen before sharing."}
          </p>
          {status === "record" ? (
            <button type="button" className="outline" onClick={stop}>
              <Square size={16} />
              {hi ? "रोकें" : "Stop recording"} · {seconds}
            </button>
          ) : (
            <button
              type="button"
              className="primary"
              disabled={status === "wait"}
              onClick={start}
            >
              <Mic size={18} />
              {hi ? "आवाज़ रिकॉर्ड करें" : "Start recording"}
            </button>
          )}
        </>
      )}
      {status === "wait" && (
        <p role="status">{hi ? "एक पल…" : "One moment…"}</p>
      )}
      {status === "error" && (
        <p role="alert">
          {kind === "photo"
            ? hi
              ? "छोटी तस्वीर चुनें।"
              : "Try a smaller JPEG, PNG or WebP."
            : hi
              ? "माइक की अनुमति जाँचें या छोटा संदेश बोलें।"
              : "Check microphone access, try a shorter recording or use another browser."}
        </p>
      )}
    </div>
  );
}
