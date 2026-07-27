const express = require("express");
const router = express.Router();
const { requireAdmin } = require("../middleware/adminAuth");
const {
  getAllMerchants,
  getMerchantById,
  createMerchant,
  updateMerchant,
  deleteMerchant,
} = require("../controllers/merchant");

// Get all merchants
router.get("/", getAllMerchants);

// Get a specific merchant by ID
router.get("/:id", getMerchantById);

// Create a new merchant
router.post("/", requireAdmin, createMerchant);

// Update a merchant
router.put("/:id", requireAdmin, updateMerchant);

// Delete a merchant
router.delete("/:id", requireAdmin, deleteMerchant);

module.exports = router;
