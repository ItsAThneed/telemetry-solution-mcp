const { PrismaClient } = require('@prisma/client');

async function testPrismaClient() {
  const prisma = new PrismaClient();
  
  console.log('Available Prisma models:', Object.keys(prisma));
  console.log('Testing basic connection...');
  
  try {
    const apps = await prisma.app.findMany();
    console.log('✅ Can access app table. Found', apps.length, 'apps');
    
    // Try to access ApiKey model
    if (prisma.apiKey) {
      console.log('✅ ApiKey model exists');
      const apiKeys = await prisma.apiKey.findMany();
      console.log('✅ Can access api_keys table. Found', apiKeys.length, 'keys');
    } else {
      console.log('❌ ApiKey model not found');
    }
  } catch (error) {
    console.error('❌ Error:', error.message);
  } finally {
    await prisma.$disconnect();
  }
}

testPrismaClient();