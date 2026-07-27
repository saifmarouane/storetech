const express = require('express');

const router = express.Router();
const {
  requireAdmin,
  requireAuthenticated,
} = require("../middleware/adminAuth");

const {
    getUser,
    createUser,
    updateUser,
    deleteUser,
    getAllUsers, 
    getUserByEmail
  } = require('../controllers/users');

  router.route('/')
  .get(requireAdmin, getAllUsers)
  .post(requireAdmin, createUser);

  router.route('/:id')
  .get(requireAdmin, getUser)
  .put(requireAdmin, updateUser) 
  .delete(requireAdmin, deleteUser);

  router.route('/email/:email')
  .get(
    requireAuthenticated,
    (request, response, next) => {
      if (
        request.auth.role === "admin" ||
        request.auth.email === request.params.email
      ) {
        return next();
      }
      return response.status(403).json({ error: "Access denied" });
    },
    getUserByEmail
  );


  module.exports = router;
