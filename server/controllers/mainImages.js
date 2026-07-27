const {
  storeProductImage,
  deleteProductImage,
} = require("../services/imageStorage");

async function uploadMainImage(req, res) {
  try {
    const uploadedFile = req.files?.uploadedFile;
    const storedImage = await storeProductImage(uploadedFile);

    return res.status(201).json(storedImage);
  } catch (error) {
    return res
      .status(error.statusCode || 500)
      .json({ error: error.message || "Image upload failed" });
  }
}

async function removeMainImage(req, res) {
  try {
    const deleted = await deleteProductImage(req.body?.path);
    return res.status(deleted ? 204 : 404).send();
  } catch (error) {
    return res.status(500).json({ error: "Image deletion failed" });
  }
}

module.exports = {
  uploadMainImage,
  removeMainImage,
};
