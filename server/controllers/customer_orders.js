const prisma = require("../utills/db");
const { validateOrderData, ValidationError } = require('../utills/validation');
const { createOrderUpdateNotification } = require('../utills/notificationHelpers');

async function createCustomerOrder(request, response) {
  try {
    if (!request.body || typeof request.body !== 'object') {
      return response.status(400).json({ 
        error: "Invalid request body",
        details: "Request body must be a valid JSON object"
      });
    }

    const items = request.body.items;
    if (!Array.isArray(items) || items.length === 0 || items.length > 100) {
      return response.status(400).json({
        error: "Invalid cart",
        details: "The order must contain between 1 and 100 products"
      });
    }

    const quantities = new Map();
    for (const item of items) {
      const productId = typeof item?.productId === "string" ? item.productId : "";
      const quantity = Number(item?.quantity);
      if (!productId || !Number.isInteger(quantity) || quantity < 1 || quantity > 1000) {
        return response.status(400).json({
          error: "Invalid cart",
          details: "Every product must have a valid ID and an integer quantity between 1 and 1000"
        });
      }
      quantities.set(productId, (quantities.get(productId) || 0) + quantity);
    }

    const normalizedItems = Array.from(quantities, ([productId, quantity]) => ({
      productId,
      quantity
    }));
    const products = await prisma.product.findMany({
      where: { id: { in: normalizedItems.map((item) => item.productId) } },
      select: { id: true, title: true, price: true, inStock: true }
    });

    if (products.length !== normalizedItems.length) {
      return response.status(400).json({
        error: "Invalid cart",
        details: "One or more products no longer exist"
      });
    }

    const productById = new Map(products.map((product) => [product.id, product]));
    let serverTotal = 0;
    for (const item of normalizedItems) {
      const product = productById.get(item.productId);
      if (!product || product.inStock < item.quantity) {
        return response.status(409).json({
          error: "Insufficient stock",
          details: `${product?.title || "Product"} only has ${product?.inStock || 0} item(s) available`
        });
      }
      serverTotal += product.price * item.quantity;
    }

    const validation = validateOrderData({
      ...request.body,
      status: "pending",
      total: serverTotal
    });
    
    if (!validation.isValid) {
      return response.status(400).json({
        error: "Validation failed",
        details: validation.errors
      });
    }

    const validatedData = validation.validatedData;

    const oneMinuteAgo = new Date(Date.now() - 1 * 60 * 1000);
    const duplicateOrder = await prisma.customer_order.findFirst({
      where: {
        email: validatedData.email,
        total: validatedData.total,
        dateTime: {
          gte: oneMinuteAgo
        }
      }
    });

    if (duplicateOrder) {
      return response.status(409).json({
        error: "Duplicate order detected",
        details: "An identical order was just created. Please wait a moment before creating another order with the same details."
      });
    }

    const corder = await prisma.$transaction(async (tx) => {
      for (const item of normalizedItems) {
        const updated = await tx.product.updateMany({
          where: {
            id: item.productId,
            inStock: { gte: item.quantity }
          },
          data: { inStock: { decrement: item.quantity } }
        });
        if (updated.count !== 1) {
          const error = new Error("Stock changed while placing the order");
          error.statusCode = 409;
          throw error;
        }
      }

      const order = await tx.customer_order.create({
        data: {
          name: validatedData.name,
          lastname: validatedData.lastname,
          phone: validatedData.phone,
          email: validatedData.email,
          company: validatedData.company,
          adress: validatedData.adress,
          apartment: validatedData.apartment,
          postalCode: validatedData.postalCode,
          status: "pending",
          city: validatedData.city,
          country: validatedData.country,
          orderNotice: validatedData.orderNotice,
          total: serverTotal,
          dateTime: new Date()
        },
      });

      await Promise.all(normalizedItems.map((item) =>
        tx.customer_order_product.create({
          data: {
            customerOrderId: order.id,
            productId: item.productId,
            quantity: item.quantity
          }
        })
      ));

      return order;
    });

    try {
      const user = await prisma.user.findUnique({
        where: { email: validatedData.email }
      });
      if (user) {
        await createOrderUpdateNotification(
          user.id,
          'confirmed',
          corder.id,
          validatedData.total
        );
      }
    } catch (notificationError) {
      console.error('Failed to create order notification:', notificationError);
    }

    return response.status(201).json({
      id: corder.id,
      message: "Order created successfully",
      orderNumber: corder.id,
      subtotal: serverTotal
    });

  } catch (error) {
    console.error("Error creating order:", error);
    if (error.statusCode === 409) {
      return response.status(409).json({
        error: "Insufficient stock",
        details: "Stock changed while placing the order. Please refresh your cart."
      });
    }
    
    // Handle specific Prisma errors
    if (error.code === 'P2002') {
      return response.status(409).json({ 
        error: "Order conflict",
        details: "An order with this information already exists"
      });
    }

    // Handle validation errors
    if (error instanceof ValidationError) {
      return response.status(400).json({
        error: "Validation failed",
        details: [{ field: error.field, message: error.message }]
      });
    }

    // Generic error response
    return response.status(500).json({ 
      error: "Internal server error",
      details: "Failed to create order. Please try again later."
    });
  }
}

async function updateCustomerOrder(request, response) {
  try {
    const { id } = request.params;
    
    // Validate ID format
    if (!id || typeof id !== 'string') {
      return response.status(400).json({
        error: "Invalid order ID",
        details: "Order ID must be provided"
      });
    }

    // Validate request body
    if (!request.body || typeof request.body !== 'object') {
      return response.status(400).json({ 
        error: "Invalid request body",
        details: "Request body must be a valid JSON object"
      });
    }

    // Server-side validation for update data
    const validation = validateOrderData(request.body);
    
    if (!validation.isValid) {
      return response.status(400).json({
        error: "Validation failed",
        details: validation.errors
      });
    }

    const validatedData = validation.validatedData;

    const existingOrder = await prisma.customer_order.findUnique({
      where: {
        id: id,
      },
    });

    if (!existingOrder) {
      return response.status(404).json({ 
        error: "Order not found",
        details: "The specified order does not exist"
      });
    }

    const updatedOrder = await prisma.customer_order.update({
      where: {
        id: existingOrder.id,
      },
      data: {
        name: validatedData.name,
        lastname: validatedData.lastname,
        phone: validatedData.phone,
        email: validatedData.email,
        company: validatedData.company,
        adress: validatedData.adress,
        apartment: validatedData.apartment,
        postalCode: validatedData.postalCode,
        status: validatedData.status,
        city: validatedData.city,
        country: validatedData.country,
        orderNotice: validatedData.orderNotice,
        total: validatedData.total,
      },
    });

    // Create notification for status update if status changed
    if (existingOrder.status !== validatedData.status) {
      try {
        const user = await prisma.user.findUnique({
          where: { email: validatedData.email }
        });
        
        if (user) {
          await createOrderUpdateNotification(
            user.id,
            validatedData.status,
            updatedOrder.id,
            validatedData.total
          );
          console.log(`📧 Status update notification sent to user: ${user.email} - Status: ${validatedData.status}`);
        }
      } catch (notificationError) {
        console.error('❌ Failed to create status update notification:', notificationError);
      }
    }

    console.log(`Order updated successfully: ID ${updatedOrder.id}`);

    return response.status(200).json(updatedOrder);
  } catch (error) {
    console.error("Error updating order:", error);
    
    if (error.code === 'P2025') {
      return response.status(404).json({ 
        error: "Order not found",
        details: "The specified order does not exist"
      });
    }

    if (error instanceof ValidationError) {
      return response.status(400).json({
        error: "Validation failed",
        details: [{ field: error.field, message: error.message }]
      });
    }

    return response.status(500).json({ 
      error: "Internal server error",
      details: "Failed to update order. Please try again later."
    });
  }
}

async function deleteCustomerOrder(request, response) {
  try {
    const { id } = request.params;
    
    if (!id || typeof id !== 'string') {
      return response.status(400).json({
        error: "Invalid order ID",
        details: "Order ID must be provided"
      });
    }

    const existingOrder = await prisma.customer_order.findUnique({
      where: { id: id },
    });

    if (!existingOrder) {
      return response.status(404).json({ 
        error: "Order not found",
        details: "The specified order does not exist"
      });
    }

    const orderItems = await prisma.customer_order_product.findMany({
      where: { customerOrderId: id },
      select: { productId: true, quantity: true }
    });

    await prisma.$transaction(async (tx) => {
      if (existingOrder.status !== "cancelled") {
        for (const item of orderItems) {
          await tx.product.update({
            where: { id: item.productId },
            data: { inStock: { increment: item.quantity } }
          });
        }
      }
      await tx.customer_order_product.deleteMany({
        where: { customerOrderId: id }
      });
      await tx.customer_order.delete({ where: { id } });
    });

    console.log(`Order deleted successfully: ID ${id}`);
    return response.status(204).send();
  } catch (error) {
    console.error("Error deleting order:", error);
    
    if (error.code === 'P2025') {
      return response.status(404).json({ 
        error: "Order not found",
        details: "The specified order does not exist"
      });
    }

    return response.status(500).json({ 
      error: "Internal server error",
      details: "Failed to delete order. Please try again later."
    });
  }
}

async function getCustomerOrder(request, response) {
  try {
    const { id } = request.params;
    
    if (!id || typeof id !== 'string') {
      return response.status(400).json({
        error: "Invalid order ID",
        details: "Order ID must be provided"
      });
    }

    const order = await prisma.customer_order.findUnique({
      where: {
        id: id,
      },
    });
    
    if (!order) {
      return response.status(404).json({ 
        error: "Order not found",
        details: "The specified order does not exist"
      });
    }
    
    return response.status(200).json(order);
  } catch (error) {
    console.error("Error fetching order:", error);
    return response.status(500).json({ 
      error: "Internal server error",
      details: "Failed to fetch order. Please try again later."
    });
  }
}

async function getAllOrders(request, response) {
  try {
    // Add pagination and filtering for better performance
    const page = parseInt(request.query.page) || 1;
    const limit = parseInt(request.query.limit) || 50;
    const offset = (page - 1) * limit;
    
    // Validate pagination parameters
    if (page < 1 || limit < 1 || limit > 100) {
      return response.status(400).json({
        error: "Invalid pagination parameters",
        details: "Page must be >= 1, limit must be between 1 and 100"
      });
    }

    const [orders, totalCount] = await Promise.all([
      prisma.customer_order.findMany({
        skip: offset,
        take: limit,
        orderBy: {
          dateTime: 'desc'
        }
      }),
      prisma.customer_order.count()
    ]);

    return response.json({
      orders,
      pagination: {
        page,
        limit,
        total: totalCount,
        totalPages: Math.ceil(totalCount / limit)
      }
    });
  } catch (error) {
    console.error("Error fetching orders:", error);
    return response.status(500).json({ 
      error: "Internal server error",
      details: "Failed to fetch orders. Please try again later."
    });
  }
}

module.exports = {
  createCustomerOrder,
  updateCustomerOrder,
  deleteCustomerOrder,
  getCustomerOrder,
  getAllOrders,
};
