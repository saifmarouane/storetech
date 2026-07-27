"use client";

import apiClient from "@/lib/api";
import Image from "next/image";
import { useEffect, useState } from "react";
import Cropper, { Area } from "react-easy-crop";
import toast from "react-hot-toast";

type ProductImageUploaderProps = {
  value?: string;
  alt: string;
  onUploaded: (path: string) => void;
  onRemove?: () => void | Promise<void>;
};

async function createCroppedBlob(imageSource: string, crop: Area) {
  const image = document.createElement("img");
  image.src = imageSource;
  await image.decode();

  const canvas = document.createElement("canvas");
  canvas.width = crop.width;
  canvas.height = crop.height;

  const context = canvas.getContext("2d");
  if (!context) throw new Error("Image crop is unavailable");

  context.drawImage(
    image,
    crop.x,
    crop.y,
    crop.width,
    crop.height,
    0,
    0,
    crop.width,
    crop.height
  );

  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error("Crop failed"))),
      "image/webp",
      0.9
    );
  });
}

export default function ProductImageUploader({
  value,
  alt,
  onUploaded,
  onRemove,
}: ProductImageUploaderProps) {
  const [source, setSource] = useState<string>();
  const [filename, setFilename] = useState("product-image.webp");
  const [crop, setCrop] = useState({ x: 0, y: 0 });
  const [zoom, setZoom] = useState(1);
  const [croppedArea, setCroppedArea] = useState<Area>();
  const [uploading, setUploading] = useState(false);

  useEffect(
    () => () => {
      if (source) URL.revokeObjectURL(source);
    },
    [source]
  );

  const selectFile = (file?: File) => {
    if (!file) return;
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      toast.error("Only JPEG, PNG and WebP images are allowed");
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      toast.error("Image must not exceed 10 MB");
      return;
    }

    if (source) URL.revokeObjectURL(source);
    setSource(URL.createObjectURL(file));
    setFilename(file.name.replace(/\.[^.]+$/, "") + ".webp");
  };

  const upload = async () => {
    if (!source || !croppedArea) return;
    setUploading(true);

    try {
      const blob = await createCroppedBlob(source, croppedArea);
      const formData = new FormData();
      formData.append("uploadedFile", blob, filename);
      const response = await apiClient.upload("/api/main-image", formData);
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Image upload failed");

      onUploaded(result.path);
      URL.revokeObjectURL(source);
      setSource(undefined);
      toast.success("Image uploaded and optimized");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Image upload failed");
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="flex max-w-xl flex-col gap-3">
      <input
        type="file"
        accept="image/jpeg,image/png,image/webp"
        className="file-input file-input-bordered w-full"
        onChange={(event) => selectFile(event.target.files?.[0])}
      />

      {source && (
        <div className="rounded-lg border bg-gray-950 p-3">
          <div className="relative h-80 w-full overflow-hidden rounded">
            <Cropper
              image={source}
              crop={crop}
              zoom={zoom}
              aspect={1}
              onCropChange={setCrop}
              onZoomChange={setZoom}
              onCropComplete={(_, pixels) => setCroppedArea(pixels)}
            />
          </div>
          <input
            className="range range-primary mt-3"
            type="range"
            min={1}
            max={3}
            step={0.1}
            value={zoom}
            onChange={(event) => setZoom(Number(event.target.value))}
            aria-label="Image zoom"
          />
          <div className="mt-3 flex gap-2">
            <button
              type="button"
              className="btn btn-primary"
              disabled={uploading}
              onClick={upload}
            >
              {uploading ? "Uploading..." : "Crop and upload"}
            </button>
            <button
              type="button"
              className="btn"
              disabled={uploading}
              onClick={() => setSource(undefined)}
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      {!source && value && (
        <div className="flex items-end gap-3">
          <Image
            src={`/${value}`}
            alt={alt || "Product image"}
            width={240}
            height={240}
            className="h-60 w-60 rounded object-contain"
          />
          {onRemove && (
            <button
              type="button"
              className="btn btn-error btn-sm"
              onClick={onRemove}
            >
              Remove image
            </button>
          )}
        </div>
      )}
    </div>
  );
}
