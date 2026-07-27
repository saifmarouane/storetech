const express = require('express');

const router = express.Router();
const { requireAdmin } = require("../middleware/adminAuth");

const {
    getCustomerOrder,
    createCustomerOrder,
    updateCustomerOrder,
    deleteCustomerOrder,
    getAllOrders 
  } = require('../controllers/customer_orders');

  router.route('/')
  .get(requireAdmin, getAllOrders)
  .post(createCustomerOrder);

  router.route('/:id')
  .get(requireAdmin, getCustomerOrder)
  .put(requireAdmin, updateCustomerOrder) 
  .delete(requireAdmin, deleteCustomerOrder); 


  module.exports = router;
