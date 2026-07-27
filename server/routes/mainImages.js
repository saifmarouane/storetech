const express = require("express");
const router = express.Router();
const {
  uploadMainImage,
  removeMainImage,
} = require("../controllers/mainImages");
const { requireAdmin } = require("../middleware/adminAuth");

router
  .route("/")
  .post(requireAdmin, uploadMainImage)
  .delete(requireAdmin, removeMainImage);

module.exports = router;
