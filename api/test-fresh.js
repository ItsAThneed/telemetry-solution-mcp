// Test with fresh require to bypass any caching
delete require.cache[require.resolve('@prisma/client')];

const { PrismaClient } = require('@prisma/client');

async function testFreshClient() {
  const prisma = new PrismaClient();
  
  console.log('Fresh client test...');
  console.log('Available properties:', Object.getOwnPropertyNames(prisma));
  
  // Check all variations
  console.log('Testing apiKey variations:');
  console.log('apiKey:', !!prisma.apiKey);
  console.log('ApiKey:', !!prisma.ApiKey);
  
  // Check if we can find it in a different way
  for (const prop in prisma) {
    if (prop.toLowerCase().includes('apikey') || prop.toLowerCase().includes('api_key')) {
      console.log(`Found API key related property: ${prop}`);
    }
  }
  
  await prisma.$disconnect();
}

testFreshClient();