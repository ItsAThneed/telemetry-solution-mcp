/**
 * Sample Data Generation Script
 * Generates realistic telemetry data for testing and development
 */

const { PrismaClient } = require('@prisma/client');
const { faker } = require('@faker-js/faker');
const crypto = require('crypto');

const prisma = new PrismaClient();

// Helper function to generate API key
function generateApiKey() {
  return `tsa_${crypto.randomBytes(32).toString('hex')}`;
}

// Helper function to generate device fingerprint
function generateDeviceFingerprint() {
  return {
    browser: faker.helpers.arrayElement(['Chrome', 'Firefox', 'Safari', 'Edge']),
    os: faker.helpers.arrayElement(['Windows', 'macOS', 'Linux', 'iOS', 'Android']),
    device: faker.helpers.arrayElement(['Desktop', 'Mobile', 'Tablet']),
    screen: faker.helpers.arrayElement(['1920x1080', '1366x768', '2560x1440', '375x812']),
    timezone: faker.helpers.arrayElement(['America/New_York', 'Europe/London', 'Asia/Tokyo', 'America/Los_Angeles']),
    language: faker.helpers.arrayElement(['en-US', 'en-GB', 'es-ES', 'fr-FR', 'de-DE', 'ja-JP'])
  };
}

// Helper function to generate version string
function generateVersion() {
  return `${faker.number.int({ min: 1, max: 5 })}.${faker.number.int({ min: 0, max: 20 })}.${faker.number.int({ min: 0, max: 100 })}`;
}

async function clearExistingData() {
  console.log('🧹 Clearing existing data...');
  
  // Delete in correct order due to foreign key constraints
  await prisma.userFeedback.deleteMany();
  await prisma.applicationError.deleteMany();
  await prisma.action.deleteMany();
  await prisma.session.deleteMany();
  await prisma.iauCombination.deleteMany();
  await prisma.identity.deleteMany();
  await prisma.user.deleteMany();
  await prisma.app.deleteMany();
  
  console.log('✅ Existing data cleared');
}

async function generateSampleData() {
  console.log('🚀 Starting sample data generation...');
  
  // Clear existing data first
  await clearExistingData();
  
  // 1. Create sample apps
  console.log('\n📱 Creating sample apps...');
  const apps = [];
  const appConfigs = [
    { name: 'E-Commerce Platform', description: 'Online shopping platform with real-time inventory' },
    { name: 'Task Manager Pro', description: 'Collaborative task management application' },
    { name: 'Analytics Dashboard', description: 'Business intelligence and analytics tool' },
    { name: 'Mobile Banking App', description: 'Secure mobile banking application' },
    { name: 'Social Media App', description: 'Social networking platform' },
    { name: 'Weather Tracker', description: 'Real-time weather monitoring app' },
    { name: 'Fitness Tracker', description: 'Health and fitness monitoring application' },
    { name: 'Learning Platform', description: 'Online education and course management' }
  ];
  
  for (const config of appConfigs) {
    const app = await prisma.app.create({
      data: {
        appName: config.name
      }
    });
    
    // Store the API key for reference (since there's no ApiKey table)
    app.apiKey = generateApiKey();
    
    apps.push(app);
    console.log(`  ✓ Created app: ${app.appName}`);
  }
  
  // 2. Generate identities and IAU records
  console.log('\n👤 Creating identities and users...');
  const identities = [];
  const iauRecords = [];
  
  // Generate 200 unique identities
  for (let i = 0; i < 200; i++) {
    const fingerprint = generateDeviceFingerprint();
    const identityId = crypto.createHash('sha256')
      .update(JSON.stringify(fingerprint))
      .digest('hex');
    
    identities.push({
      id: identityId,
      fingerprint: fingerprint
    });
  }
  
  // Create IAU records (some with users, some without)
  for (const app of apps) {
    // Each app gets 20-50 identities
    const numIdentities = faker.number.int({ min: 20, max: 50 });
    const selectedIdentities = faker.helpers.arrayElements(identities, numIdentities);
    
    for (const identity of selectedIdentities) {
      // 70% chance of having a user associated
      const hasUser = faker.datatype.boolean({ probability: 0.7 });
      const userId = hasUser ? faker.string.uuid() : null;
      const userEmail = hasUser ? faker.internet.email().toLowerCase() : null;
      
      // First create the user if needed
      let user = null;
      if (hasUser) {
        user = await prisma.user.upsert({
          where: { externalId: userId },
          update: {},
          create: {
            externalId: userId
          }
        });
      }
      
      // Create the identity
      const identityRecord = await prisma.identity.upsert({
        where: { hardwareSignature: identity.id },
        update: {},
        create: {
          hardwareSignature: identity.id
        }
      });
      
      const iau = await prisma.iauCombination.create({
        data: {
          identityId: identityRecord.id,
          appId: app.id,
          userId: user?.id || null,
          currentVersion: generateVersion()
        }
      });
      
      iauRecords.push(iau);
    }
  }
  console.log(`  ✓ Created ${iauRecords.length} identity-app-user records`);
  
  // 3. Generate sessions with realistic patterns
  console.log('\n📊 Creating sessions...');
  const sessions = [];
  const now = new Date();
  const thirtyDaysAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
  
  for (const iau of iauRecords) {
    // Each IAU gets 5-20 sessions over the past 30 days
    const numSessions = faker.number.int({ min: 5, max: 20 });
    
    for (let i = 0; i < numSessions; i++) {
      const startTime = faker.date.between({ from: thirtyDaysAgo, to: now });
      const duration = faker.number.int({ min: 30, max: 3600 }); // 30 seconds to 1 hour
      const endTime = new Date(startTime.getTime() + duration * 1000);
      
      // Generate session security tokens
      const tokenSalt = crypto.randomBytes(16).toString('hex');
      const sessionToken = crypto.createHash('sha256')
        .update(`${iau.id}-${tokenSalt}-${Date.now()}`)
        .digest('hex');
      const identityHash = crypto.createHash('sha256')
        .update(iau.identityId)
        .digest('hex');
      
      const session = await prisma.session.create({
        data: {
          iauId: iau.id,
          sessionStart: startTime,
          sessionEnd: endTime,
          lastActivity: endTime,
          endReason: faker.helpers.arrayElement(['user_logout', 'timeout', 'app_close', null]),
          appVersion: iau.currentVersion,
          sessionToken: sessionToken,
          tokenSalt: tokenSalt,
          identityHash: identityHash
        }
      });
      
      sessions.push(session);
    }
  }
  console.log(`  ✓ Created ${sessions.length} sessions`);
  
  // 4. Generate actions
  console.log('\n🎯 Creating actions...');
  let actionCount = 0;
  const actionCategories = [
    { category: 'navigation', subcategories: ['page_view', 'tab_switch', 'back_button'], weight: 0.4 },
    { category: 'interaction', subcategories: ['button_click', 'form_submit', 'dropdown_select'], weight: 0.3 },
    { category: 'data', subcategories: ['search', 'filter', 'sort', 'export'], weight: 0.2 },
    { category: 'system', subcategories: ['login', 'logout', 'settings_change'], weight: 0.1 }
  ];
  
  for (const session of sessions) {
    // Each session gets 10-50 actions
    const numActions = faker.number.int({ min: 10, max: 50 });
    
    for (let i = 0; i < numActions; i++) {
      // Simple weighted random selection
      const randomNum = Math.random();
      let cumWeight = 0;
      let actionType;
      
      for (const cat of actionCategories) {
        cumWeight += cat.weight;
        if (randomNum <= cumWeight) {
          actionType = cat;
          break;
        }
      }
      
      if (!actionType) actionType = actionCategories[actionCategories.length - 1];
      
      const subcategory = faker.helpers.arrayElement(actionType.subcategories);
      
      // Generate appropriate data based on category
      let dataType, dataValue, dataDescription;
      
      if (actionType.category === 'navigation') {
        dataType = 'text';
        dataValue = faker.helpers.arrayElement(['/dashboard', '/profile', '/settings', '/products', '/cart']);
        dataDescription = `Navigated to ${dataValue}`;
      } else if (actionType.category === 'interaction') {
        dataType = faker.helpers.arrayElement(['text', 'integer', 'boolean']);
        if (dataType === 'integer') {
          dataValue = faker.number.int({ min: 1, max: 100 }).toString();
          dataDescription = `Count: ${dataValue}`;
        } else if (dataType === 'boolean') {
          dataValue = faker.datatype.boolean().toString();
          dataDescription = `Toggle: ${dataValue}`;
        } else {
          dataValue = faker.lorem.words(3);
          dataDescription = `User input: ${dataValue}`;
        }
      } else if (actionType.category === 'data') {
        dataType = 'text';
        dataValue = faker.lorem.word();
        dataDescription = `Query: ${dataValue}`;
      } else {
        dataType = 'text';
        dataValue = faker.helpers.arrayElement(['success', 'pending', 'failed']);
        dataDescription = `Status: ${dataValue}`;
      }
      
      // Get the IAU for this session
      const sessionIau = iauRecords.find(i => i.id === session.iauId);
      
      // Generate a timestamp within the session duration
      const sessionStart = new Date(session.sessionStart);
      const sessionEnd = new Date(session.sessionEnd || session.sessionStart);
      const actionTimestamp = faker.date.between({ from: sessionStart, to: sessionEnd });
      
      await prisma.action.create({
        data: {
          iauId: session.iauId,
          sessionId: session.id,
          category: actionType.category,
          subcategory: subcategory,
          dataType: dataType,
          dataValue: dataValue,
          dataDescription: dataDescription,
          timestamp: actionTimestamp
        }
      });
      
      actionCount++;
    }
  }
  console.log(`  ✓ Created ${actionCount} actions`);
  
  // 5. Generate application errors
  console.log('\n❌ Creating application errors...');
  let errorCount = 0;
  const errorTypes = [
    { type: 'NetworkError', messages: ['Failed to fetch data', 'Connection timeout', 'Network unreachable'] },
    { type: 'ValidationError', messages: ['Invalid input', 'Required field missing', 'Format incorrect'] },
    { type: 'AuthenticationError', messages: ['Invalid credentials', 'Session expired', 'Unauthorized access'] },
    { type: 'ServerError', messages: ['Internal server error', 'Service unavailable', 'Database connection failed'] },
    { type: 'ClientError', messages: ['Undefined is not a function', 'Cannot read property of null', 'Maximum call stack exceeded'] }
  ];
  
  // Generate errors for 30% of sessions
  const sessionsWithErrors = faker.helpers.arrayElements(sessions, Math.floor(sessions.length * 0.3));
  
  for (const session of sessionsWithErrors) {
    // Each problematic session gets 1-5 errors
    const numErrors = faker.number.int({ min: 1, max: 5 });
    
    for (let i = 0; i < numErrors; i++) {
      const errorType = faker.helpers.arrayElement(errorTypes);
      const message = faker.helpers.arrayElement(errorType.messages);
      
      // Generate a timestamp within the session duration
      const sessionStart = new Date(session.sessionStart);
      const sessionEnd = new Date(session.sessionEnd || session.sessionStart);
      const errorTimestamp = faker.date.between({ from: sessionStart, to: sessionEnd });
      
      await prisma.applicationError.create({
        data: {
          iauId: session.iauId,
          sessionId: session.id,
          errorDescription: `${errorType.type}: ${message}`,
          supportingData: faker.datatype.boolean({ probability: 0.7 }) ? 
            `Error: ${message}\n    at ${faker.system.filePath()}: ${faker.number.int({ min: 1, max: 500 })}:${faker.number.int({ min: 1, max: 100 })}\nBrowser: ${faker.helpers.arrayElement(['Chrome 120', 'Firefox 119', 'Safari 17'])}\nURL: ${faker.internet.url()}` : 
            null,
          timestamp: errorTimestamp
        }
      });
      
      errorCount++;
    }
  }
  console.log(`  ✓ Created ${errorCount} application errors`);
  
  // 6. Generate user feedback
  console.log('\n💬 Creating user feedback...');
  let feedbackCount = 0;
  const feedbackTypes = ['bug', 'feature_request', 'complaint', 'praise', 'question'];
  
  // Generate feedback for 10% of sessions with users  
  const sessionsWithFeedback = faker.helpers.arrayElements(sessions, Math.floor(sessions.length * 0.1));
  
  for (const session of sessionsWithFeedback) {
    const isError = faker.datatype.boolean({ probability: 0.3 });
    const category = isError ? 'Error' : 'Feedback';
    let description;
    
    if (isError) {
      description = `User reported error: ${faker.hacker.noun()} is not working. ${faker.lorem.sentence()}`;
    } else {
      const feedbackType = faker.helpers.arrayElement(['feature_request', 'complaint', 'praise', 'question']);
      switch (feedbackType) {
        case 'feature_request':
          description = `Feature request: It would be great if you could add ${faker.hacker.phrase()}.`;
          break;
        case 'complaint':
          description = `Issue report: I'm frustrated with ${faker.hacker.noun()}. ${faker.lorem.sentence()}`;
          break;
        case 'praise':
          description = `Positive feedback: Love the new ${faker.hacker.adjective()} feature! ${faker.company.catchPhrase()}.`;
          break;
        default:
          description = `General feedback: ${faker.lorem.sentences(2)}`;
      }
    }
    
    // Generate a timestamp within the session duration
    const sessionStart = new Date(session.sessionStart);
    const sessionEnd = new Date(session.sessionEnd || session.sessionStart);
    const feedbackTimestamp = faker.date.between({ from: sessionStart, to: sessionEnd });
    
    await prisma.userFeedback.create({
      data: {
        iauId: session.iauId,
        sessionId: session.id,
        category: category,
        description: description,
        timestamp: feedbackTimestamp
      }
    });
    
    feedbackCount++;
  }
  console.log(`  ✓ Created ${feedbackCount} user feedback entries`);
  
  // Summary
  console.log('\n📈 Sample Data Generation Complete!');
  console.log('================================');
  console.log(`✅ Apps: ${apps.length}`);
  console.log(`✅ Identities: ${identities.length}`);
  console.log(`✅ IAU Records: ${iauRecords.length}`);
  console.log(`✅ Sessions: ${sessions.length}`);
  console.log(`✅ Actions: ${actionCount}`);
  console.log(`✅ Errors: ${errorCount}`);
  console.log(`✅ Feedback: ${feedbackCount}`);
  console.log('================================\n');
  
  // Print one sample API key for testing
  const sampleApp = apps[0];
  console.log('🔑 Sample API Key for testing:');
  console.log(`   App: ${sampleApp.appName}`);
  console.log(`   Key: ${sampleApp.apiKey}`);
}

// Main execution
generateSampleData()
  .then(async () => {
    await prisma.$disconnect();
    console.log('\n✨ Database populated successfully!');
    process.exit(0);
  })
  .catch(async (error) => {
    console.error('\n❌ Error generating sample data:', error);
    await prisma.$disconnect();
    process.exit(1);
  });