"use client";
import { useEffect, useRef, useState } from "react";

export function PhotoPicker({
  hasPhoto,
  disabled,
  onPhoto,
  onProcessing,
}: {
  hasPhoto: boolean;
  disabled: boolean;
  onPhoto: (jpeg: string | null) => void;
  onProcessing: (busy: boolean) => void;
}) {
  const [error, setError] = useState("");
  const serial = useRef(0);
  useEffect(
    () => () => {
      serial.current++;
      onProcessing(false);
    },
    [onProcessing],
  );
  async function pick(file?: File) {
    if (!file) return;
    const n = ++serial.current;
    setError("");
    onProcessing(true);
    const url = URL.createObjectURL(file);
    try {
      if (
        !["image/jpeg", "image/png", "image/webp"].includes(file.type) ||
        file.size > 12 * 1024 * 1024
      )
        throw Error("Choose a JPG, PNG or WebP under 12 MB.");
      const img = new Image();
      img.src = url;
      await img.decode();
      const factor = Math.min(
        1,
        960 / Math.max(img.naturalWidth, img.naturalHeight),
      );
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round(img.naturalWidth * factor));
      canvas.height = Math.max(1, Math.round(img.naturalHeight * factor));
      const ctx = canvas.getContext("2d")!;
      ctx.fillStyle = "#fffaf1";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      let jpeg = canvas.toDataURL("image/jpeg", 0.81);
      if (jpeg.length > 480000) jpeg = canvas.toDataURL("image/jpeg", 0.55);
      if (jpeg.length > 480000) throw Error("Choose a smaller photo.");
      if (n === serial.current) onPhoto(jpeg.split(",")[1]);
    } catch (e) {
      if (n === serial.current)
        setError(
          e instanceof Error && e.name === "Error"
            ? e.message
            : "This photo could not be opened. Try another image.",
        );
    } finally {
      URL.revokeObjectURL(url);
      if (n === serial.current) onProcessing(false);
    }
  }
  return (
    <div className="photo-picker">
      <label>
        Group photo (optional)
        <input
          type="file"
          accept="image/jpeg,image/png,image/webp"
          disabled={disabled}
          onChange={(e) => {
            void pick(e.target.files?.[0]);
            e.target.value = "";
          }}
        />
      </label>
      <small>Shown to members on the cover and opening recap card.</small>
      {hasPhoto && (
        <button
          type="button"
          className="link"
          disabled={disabled}
          onClick={() => onPhoto(null)}
        >
          Remove group photo
        </button>
      )}
      {error && <small role="alert">{error}</small>}
    </div>
  );
}
