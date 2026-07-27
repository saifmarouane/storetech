"use client";

import { useWishlistStore } from "@/app/_zustand/wishlistStore";
import Image from "next/image";
import Link from "next/link";

type WishItemProps = {
  id: string;
  title: string;
  price: number;
  image: string;
  slug: string;
  stockAvailabillity: number;
};

export default function WishItem({
  id,
  title,
  price,
  image,
  slug,
  stockAvailabillity,
}: WishItemProps) {
  const removeFromWishlist = useWishlistStore(
    (state) => state.removeFromWishlist
  );

  return (
    <tr>
      <td>
        <button
          type="button"
          className="btn btn-error btn-sm"
          onClick={() => removeFromWishlist(id)}
          aria-label={`Remove ${title} from wishlist`}
        >
          ×
        </button>
      </td>
      <td>
        <Image
          src={image ? `/${image}` : "/product_placeholder.jpg"}
          alt={title}
          width={80}
          height={80}
          className="h-20 w-20 object-contain"
        />
      </td>
      <td>
        <Link href={`/product/${slug}`} className="link">
          {title}
        </Link>
        <div>${price}</div>
      </td>
      <td>{stockAvailabillity > 0 ? "In stock" : "Out of stock"}</td>
      <td>
        <Link href={`/product/${slug}`} className="btn btn-primary btn-sm">
          View product
        </Link>
      </td>
    </tr>
  );
}
