const express = require('express');

const router = express.Router();
const { requireAdmin } = require("../middleware/adminAuth");

const {
    createOrderProduct,
     updateProductOrder,
      deleteProductOrder,
       getProductOrder,
       getAllProductOrders
  } = require('../controllers/customer_order_product');

  router.route('/')
  .get(requireAdmin, getAllProductOrders)
  .post(requireAdmin, createOrderProduct);

  router.route('/:id')
  .get(requireAdmin, getProductOrder)
  .put(requireAdmin, updateProductOrder) 
  .delete(requireAdmin, deleteProductOrder); 


  module.exports = router;
