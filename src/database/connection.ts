// ExpressJS database connection (replaces Supabase)
import { DatabaseService } from '../api/services/databaseServiceExpress';

export class DatabaseConnection {
  private service: DatabaseService;
  private static instance: DatabaseConnection;

  constructor() {
    this.service = new DatabaseService();
  }

  static getInstance(): DatabaseConnection {
    if (!DatabaseConnection.instance) {
      DatabaseConnection.instance = new DatabaseConnection();
    }
    return DatabaseConnection.instance;
  }

  getService(): DatabaseService {
    return this.service;
  }

  // Quick connection test
  async testConnection(): Promise<boolean> {
    try {
      const result = await this.service.healthCheck();
      return result.healthy;
    } catch (error) {
      console.error('Database connection test failed:', error);
      return false;
    }
  }
}

// Quick setup function for new projects
export async function setupDatabaseConnection(): Promise<{
  success: boolean;
  service?: DatabaseService;
  error?: string;
}> {
  try {
    const connection = DatabaseConnection.getInstance();
    const service = connection.getService();
    
    const isConnected = await connection.testConnection();
    
    if (!isConnected) {
      return {
        success: false,
        error: 'Failed to connect to database. Check your API configuration.'
      };
    }

    return {
      success: true,
      service
    };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Unknown database connection error'
    };
  }
}

// Environment variable helper (simplified - no longer needed for ExpressJS)
export function getRequiredEnvVars(): string[] {
  return [];
}

export function checkEnvVars(): {
  missing: string[];
  allSet: boolean;
} {
  return {
    missing: [],
    allSet: true
  };
}

// Simple migration runner (no longer needed for ExpressJS)
export async function runMigrations(): Promise<{
  success: boolean;
  error?: string;
}> {
  return { success: true };
}