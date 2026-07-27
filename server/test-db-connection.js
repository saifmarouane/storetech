require("dotenv").config({ path: require("path").join(__dirname, "..", ".env") });
const prisma = require("./utills/db");

async function testConnection() {
  try {
    await prisma.$connect();

    const [products, users, categories] = await Promise.all([
      prisma.product.count(),
      prisma.user.count(),
      prisma.category.count(),
    ]);

    console.log("MongoDB connection successful");
    console.log({ products, users, categories });
  } catch (error) {
    console.error("MongoDB connection failed:", error.message);
    process.exitCode = 1;
  } finally {
    await prisma.$disconnect();
  }
}

testConnection();
