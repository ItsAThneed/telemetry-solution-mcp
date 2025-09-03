const { PrismaClient } = require('@prisma/client');

async function testApiKeyAccess() {
  const prisma = new PrismaClient();
  
  console.log('Testing different case variations...');
  
  // Test different variations
  const variations = ['apiKey', 'apikey', 'ApiKey', 'api_key', 'API_KEY'];
  
  for (const variation of variations) {
    if (prisma[variation]) {
      console.log(`✅ Found model: ${variation}`);
      try {
        const count = await prisma[variation].count();
        console.log(`✅ ${variation} table accessible, has ${count} records`);
      } catch (error) {
        console.log(`❌ ${variation} model exists but table error:`, error.message);
      }
    } else {
      console.log(`❌ No model: ${variation}`);
    }
  }
  
  await prisma.$disconnect();
}

testApiKeyAccess();