const prisma = require("../utills/db");
const { deleteProductImage } = require("../services/imageStorage");

async function getSingleProductImages(request, response) {
  const { id } = request.params;
  const images = await prisma.image.findMany({
    where: { productID: id },
  });
  if (!images) {
    return response.json({ error: "Images not found" }, { status: 404 });
  }
  return response.json(images);
}

async function createImage(request, response) {
  try {
    const { productID, image } = request.body;
    if (!productID || !image) {
      return response.status(400).json({ error: "productID and image are required" });
    }

    const product = await prisma.product.findUnique({ where: { id: productID } });
    if (!product) {
      return response.status(404).json({ error: "Product not found" });
    }

    const createImage = await prisma.image.create({
      data: {
        productID,
        image,
      },
    });
    return response.status(201).json(createImage);
  } catch (error) {
    console.error("Error creating image:", error);
    return response.status(500).json({ error: "Error creating image" });
  }
}

async function updateImage(request, response) {
  try {
    const { id } = request.params; // Getting product id from params
    const { productID, image } = request.body;

    // Checking whether photo exists for the given product id
    const existingImage = await prisma.image.findFirst({
      where: {
        productID: id, // Finding photo with a product id
      },
    });

    // if photo doesn't exist, return coresponding status code
    if (!existingImage) {
      return response
        .status(404)
        .json({ error: "Image not found for the provided productID" });
    }

    // Updating photo using coresponding imageID
    const updatedImage = await prisma.image.update({
      where: {
        imageID: existingImage.imageID, // Using imageID of the found existing image
      },
      data: {
        productID: productID,
        image: image,
      },
    });

    return response.json(updatedImage);
  } catch (error) {
    console.error("Error updating image:", error);
    return response.status(500).json({ error: "Error updating image" });
  }
}

async function deleteImage(request, response) {
  try {
    const { id } = request.params;
    const images = await prisma.image.findMany({
      where: { productID: String(id) },
    });
    await prisma.image.deleteMany({
      where: {
        productID: String(id), // Converting id to string
      },
    });
    await Promise.all(images.map((item) => deleteProductImage(item.image)));
    return response.status(204).send();
  } catch (error) {
    console.error("Error deleting image:", error);
    return response.status(500).json({ error: "Error deleting image" });
  }
}

async function deleteSingleImage(request, response) {
  try {
    const { imageID } = request.params;
    const image = await prisma.image.findUnique({ where: { imageID } });
    if (!image) {
      return response.status(404).json({ error: "Image not found" });
    }

    await prisma.image.delete({ where: { imageID } });
    await deleteProductImage(image.image);
    return response.status(204).send();
  } catch (error) {
    console.error("Error deleting image:", error);
    return response.status(500).json({ error: "Error deleting image" });
  }
}


module.exports = {
  getSingleProductImages,
  createImage,
  updateImage,
  deleteImage,
  deleteSingleImage,
};
