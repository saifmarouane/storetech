"use client";

import apiClient from "@/lib/api";
import Image from "next/image";
import toast from "react-hot-toast";
import ProductImageUploader from "./ProductImageUploader";

type GalleryImage = {
  imageID: string;
  productID: string;
  image: string;
};

type ProductImageGalleryManagerProps = {
  productId: string;
  images: GalleryImage[];
  onChange: (images: GalleryImage[]) => void;
};

export default function ProductImageGalleryManager({
  productId,
  images,
  onChange,
}: ProductImageGalleryManagerProps) {
  const addImage = async (image: string) => {
    const response = await apiClient.post("/api/images", {
      productID: productId,
      image,
    });
    const result = await response.json();

    if (!response.ok) {
      await apiClient.delete("/api/main-image", {
        body: JSON.stringify({ path: image }),
      });
      toast.error(result.error || "Could not add gallery image");
      return;
    }

    onChange([...images, result]);
    toast.success("Gallery image added");
  };

  const removeImage = async (imageID: string) => {
    const response = await apiClient.delete(`/api/images/item/${imageID}`);
    if (!response.ok) {
      toast.error("Could not delete gallery image");
      return;
    }
    onChange(images.filter((image) => image.imageID !== imageID));
    toast.success("Gallery image deleted");
  };

  return (
    <div className="flex flex-col gap-4">
      <h2 className="text-xl font-semibold">Gallery images</h2>
      <ProductImageUploader
        alt="New gallery image"
        onUploaded={addImage}
      />
      <div className="flex flex-wrap gap-3">
        {images.map((image) => (
          <div key={image.imageID} className="rounded border p-2">
            <Image
              src={`/${image.image}`}
              alt="Product gallery image"
              width={140}
              height={140}
              className="h-36 w-36 object-contain"
            />
            <button
              type="button"
              className="btn btn-error btn-xs mt-2 w-full"
              onClick={() => removeImage(image.imageID)}
            >
              Delete
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
