const { PrismaClient } = require('@prisma/client');

async function testNewClient() {
  // Create completely fresh client
  const prisma = new PrismaClient();
  
  console.log('All properties on prisma client:');
  const props = Object.getOwnPropertyNames(prisma).filter(p => !p.startsWith('_') && !p.startsWith('$'));
  console.log(props);
  
  // Test if apiKey works now
  if (prisma.apiKey) {
    console.log('✅ Found apiKey model');
    try {
      const count = await prisma.apiKey.count();
      console.log(`✅ ApiKey table has ${count} records`);
    } catch (error) {
      console.log('❌ Error accessing apiKey table:', error.message);
    }
  } else {
    console.log('❌ Still no apiKey model');
  }
  
  await prisma.$disconnect();
}

testNewClient();