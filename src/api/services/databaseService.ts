// Database service for song tracking and cross-referencing using ExpressJS API endpoints
import { DatabaseService as ExpressDatabaseService } from './databaseServiceExpress';

// Re-export everything from the ExpressJS version
export { DatabaseService as DatabaseService } from './databaseServiceExpress';
export * from './databaseServiceExpress';

// Create and export singleton instance
export const databaseService = new ExpressDatabaseService();
export default databaseService;