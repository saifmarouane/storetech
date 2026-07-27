const express = require("express");
const router = express.Router();
const { requireAdmin } = require("../middleware/adminAuth");

router.use(requireAdmin);

const {
  uploadCsvAndCreateBatch,
  listBatches,
  getBatchDetail,
  updateBatchItems,
  deleteBatch,
} = require("../controllers/bulkUpload");

router.route("/")
  .post(uploadCsvAndCreateBatch)
  .get(listBatches);

router.route("/:batchId")
  .get(getBatchDetail)
  .put(updateBatchItems)
  .delete(deleteBatch);

module.exports = router;
