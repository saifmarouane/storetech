const express = require("express");

const router = express.Router();
const { requireAdmin } = require("../middleware/adminAuth");

const {
  getCategory,
  createCategory,
  updateCategory,
  deleteCategory,
  getAllCategories,
} = require("../controllers/category");

router.route("/").get(getAllCategories).post(requireAdmin, createCategory);

router
  .route("/:id")
  .get(getCategory)
  .put(requireAdmin, updateCategory)
  .delete(requireAdmin, deleteCategory);

module.exports = router;
