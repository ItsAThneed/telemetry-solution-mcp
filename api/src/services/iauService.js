/**
 * IAU (Identity-App-User) Business Logic Service
 * 
 * Implements the complex business rules for Identity × App × User combinations
 * as specified in REQUIREMENTS.md:
 * 
 * 1. For any Identity × App × User combination, we only store the LATEST version
 * 2. If Identity + App exists without user, later user updates should UPDATE the record
 * 3. If Identity + App + User exists (IAU1), then new Identity + App with no user 
 *    creates NEW record (IAU2)
 * 4. Subsequent users on IAU2 should UPDATE that record
 */

const { PrismaClient } = require('@prisma/client');
const { createError } = require('../middleware/errorHandler');

// Use existing Prisma instance or create new one
const prisma = global.prisma || new PrismaClient({
  log: process.env.NODE_ENV === 'development' ? ['query', 'info', 'warn', 'error'] : ['warn', 'error'],
});

if (process.env.NODE_ENV !== 'production') {
  global.prisma = prisma;
}

/**
 * IAU Service Class
 * 
 * Handles all Identity-App-User combination logic with proper
 * transaction support and error handling.
 */
class IAUService {
  
  /**
   * Finds or creates an IAU combination based on business rules
   * 
   * This is the core method that implements all IAU business logic:
   * - Creates identities, apps, and users as needed
   * - Handles complex user association scenarios
   * - Updates version information
   * - Returns the IAU combination ID for use in other operations
   * 
   * @param {string} hardwareSignature - Unique hardware signature
   * @param {string} appName - Application name
   * @param {string} appVersion - Application version
   * @param {string|null} userId - Optional user identifier from app
   * @returns {Promise<object>} - IAU combination with related data
   */
  async findOrCreateIAU(hardwareSignature, appName, appVersion, userId = null) {
    try {
      return await prisma.$transaction(async (tx) => {
        
        // Step 1: Find or create Identity
        let identity = await tx.identity.findUnique({
          where: { hardwareSignature }
        });
        
        if (!identity) {
          identity = await tx.identity.create({
            data: { hardwareSignature }
          });
          if (process.env.NODE_ENV === 'development') {
            console.log(`📱 Created new identity: ${identity.id}`);
          }
        }
        
        // Step 2: Find or create App
        let app = await tx.app.findFirst({
          where: { appName }
        });
        
        if (!app) {
          app = await tx.app.create({
            data: { appName }
          });
          if (process.env.NODE_ENV === 'development') {
            console.log(`📲 Created new app: ${app.appName} (${app.id})`);
          }
        }
        
        // Step 3: Handle User if provided
        let user = null;
        if (userId) {
          user = await tx.user.findUnique({
            where: { externalId: userId }
          });
          
          if (!user) {
            user = await tx.user.create({
              data: { externalId: userId }
            });
            if (process.env.NODE_ENV === 'development') {
              console.log(`👤 Created new user: ${user.externalId} (${user.id})`);
            }
          }
        }
        
        // Step 4: Implement IAU Business Logic
        const iauResult = await this._handleIAULogic(
          tx, 
          identity.id, 
          app.id, 
          user?.id || null, 
          appVersion
        );
        
        return {
          iauCombination: iauResult,
          identity,
          app,
          user
        };
      });
      
    } catch (error) {
      console.error('❌ IAU Service Error:', error);
      throw createError(
        'Failed to process Identity-App-User combination',
        500,
        'IAU_PROCESSING_ERROR',
        { hardwareSignature, appName, userId, error: error.message }
      );
    }
  }
  
  /**
   * Core IAU business logic implementation
   * 
   * Handles the complex scenarios for IAU combinations:
   * 1. Identity + App (no user) - create or find
   * 2. Identity + App + User - complex logic based on existing records
   * 3. Version updates for existing combinations
   * 
   * @private
   * @param {object} tx - Prisma transaction object
   * @param {string} identityId - Identity UUID
   * @param {string} appId - App UUID
   * @param {string|null} userId - User UUID (optional)
   * @param {string} appVersion - App version
   * @returns {Promise<object>} - IAU combination record
   */
  async _handleIAULogic(tx, identityId, appId, userId, appVersion) {
    
    // Scenario 1: No user provided (Identity + App only)
    if (!userId) {
      return await this._handleIdentityAppOnly(tx, identityId, appId, appVersion);
    }
    
    // Scenario 2: User provided (Identity + App + User)
    return await this._handleIdentityAppUser(tx, identityId, appId, userId, appVersion);
  }
  
  /**
   * Handles Identity + App (no user) scenarios
   * 
   * Business Rules:
   * - If Identity + App exists (with or without user), update version
   * - If new, create new IAU record without user
   * 
   * @private
   */
  async _handleIdentityAppOnly(tx, identityId, appId, appVersion) {
    
    // Look for existing Identity + App combination (any user or no user)
    const existingIAU = await tx.iauCombination.findFirst({
      where: {
        identityId,
        appId
      },
      orderBy: { createdAt: 'desc' } // Get most recent
    });
    
    if (existingIAU) {
      // Update version if provided
      const updatedIAU = await tx.iauCombination.update({
        where: { id: existingIAU.id },
        data: { 
          currentVersion: appVersion,
          updatedAt: new Date()
        }
      });
      
      if (process.env.NODE_ENV === 'development') {
        console.log(`🔄 Updated IAU version: ${existingIAU.id} -> ${appVersion}`);
      }
      return updatedIAU;
    }
    
    // Create new IAU combination without user
    const newIAU = await tx.iauCombination.create({
      data: {
        identityId,
        appId,
        userId: null,
        currentVersion: appVersion
      }
    });
    
    console.log(`✨ Created new IAU (no user): ${newIAU.id}`);
    return newIAU;
  }
  
  /**
   * Handles Identity + App + User scenarios
   * 
   * Complex Business Rules:
   * 1. If Identity + App exists WITHOUT user -> UPDATE with user
   * 2. If Identity + App + User already exists -> UPDATE version
   * 3. If Identity + App exists WITH different user -> CREATE new IAU
   * 
   * @private
   */
  async _handleIdentityAppUser(tx, identityId, appId, userId, appVersion) {
    
    // Check for existing Identity + App combinations
    const existingIAUs = await tx.iauCombination.findMany({
      where: {
        identityId,
        appId
      },
      orderBy: { createdAt: 'asc' }
    });
    
    if (existingIAUs.length === 0) {
      // No existing combination - create new one with user
      const newIAU = await tx.iauCombination.create({
        data: {
          identityId,
          appId,
          userId,
          currentVersion: appVersion
        }
      });
      
      console.log(`✨ Created new IAU with user: ${newIAU.id}`);
      return newIAU;
    }
    
    // Check if exact combination (Identity + App + User) exists
    const exactMatch = existingIAUs.find(iau => iau.userId === userId);
    if (exactMatch) {
      // Update existing exact match with new version
      const updatedIAU = await tx.iauCombination.update({
        where: { id: exactMatch.id },
        data: { 
          currentVersion: appVersion,
          updatedAt: new Date()
        }
      });
      
      console.log(`🔄 Updated existing IAU: ${exactMatch.id} -> ${appVersion}`);
      return updatedIAU;
    }
    
    // Check if there's an Identity + App without user (should be updated)
    const noUserMatch = existingIAUs.find(iau => iau.userId === null);
    if (noUserMatch) {
      // Update the record without user to include this user
      const updatedIAU = await tx.iauCombination.update({
        where: { id: noUserMatch.id },
        data: { 
          userId,
          currentVersion: appVersion,
          updatedAt: new Date()
        }
      });
      
      console.log(`👤 Added user to existing IAU: ${noUserMatch.id} -> User ${userId}`);
      return updatedIAU;
    }
    
    // All existing combinations have different users - create new one
    const newIAU = await tx.iauCombination.create({
      data: {
        identityId,
        appId,
        userId,
        currentVersion: appVersion
      }
    });
    
    console.log(`✨ Created additional IAU for different user: ${newIAU.id}`);
    return newIAU;
  }
  
  /**
   * Gets IAU combination by ID with related data
   * 
   * @param {string} iauId - IAU combination UUID
   * @returns {Promise<object|null>} - IAU combination with relations
   */
  async getIAUById(iauId) {
    try {
      return await prisma.iauCombination.findUnique({
        where: { id: iauId },
        include: {
          identity: true,
          app: true,
          user: true
        }
      });
    } catch (error) {
      console.error('❌ Get IAU Error:', error);
      throw createError('Failed to retrieve IAU combination', 500, 'IAU_RETRIEVAL_ERROR');
    }
  }
  
  /**
   * Validates IAU combination exists and returns it
   * 
   * @param {string} iauId - IAU combination UUID
   * @returns {Promise<object>} - IAU combination record
   * @throws {Error} - If IAU combination not found
   */
  async validateIAUExists(iauId) {
    const iau = await this.getIAUById(iauId);
    
    if (!iau) {
      throw createError(
        'IAU combination not found',
        404,
        'IAU_NOT_FOUND',
        { iauId }
      );
    }
    
    return iau;
  }
  
  /**
   * Gets all IAU combinations for analytics
   * 
   * @param {object} filters - Optional filters
   * @returns {Promise<Array>} - Array of IAU combinations
   */
  async getIAUCombinations(filters = {}) {
    try {
      const where = {};
      
      if (filters.appId) where.appId = filters.appId;
      if (filters.identityId) where.identityId = filters.identityId;
      if (filters.userId) where.userId = filters.userId;
      
      return await prisma.iauCombination.findMany({
        where,
        include: {
          identity: true,
          app: true,
          user: true
        },
        orderBy: { createdAt: 'desc' }
      });
    } catch (error) {
      console.error('❌ Get IAU Combinations Error:', error);
      throw createError('Failed to retrieve IAU combinations', 500, 'IAU_LIST_ERROR');
    }
  }
}

// Export singleton instance
const iauService = new IAUService();

module.exports = {
  iauService,
  IAUService
};