const express = require("express");

const router = express.Router();
const { requireAdmin } = require("../middleware/adminAuth");
const {
  getAllProducts,
  createProduct,
  updateProduct,
  deleteProduct,
  searchProducts,
  getProductById,
} = require("../controllers/products");

router.route("/").get(getAllProducts).post(requireAdmin, createProduct);


router
  .route("/:id")
  .get(getProductById)
  .put(requireAdmin, updateProduct)
  .delete(requireAdmin, deleteProduct);

module.exports = router;
