/**
 * Session Manager - Maintains browser sessions and state
 */

import { Browser, BrowserContext, Page } from 'playwright';
import { SessionData } from './types.js';

export class SessionManager {
  private sessions: Map<string, SessionData> = new Map();
  private browserContexts: Map<string, {
    browser: Browser;
    context: BrowserContext;
    walmartPage?: Page;
    cryptorefillsPage?: Page;
  }> = new Map();

  createSession(sessionId: string, sessionData: SessionData): void {
    this.sessions.set(sessionId, sessionData);
  }

  getSession(sessionId: string): SessionData | undefined {
    return this.sessions.get(sessionId);
  }

  updateSession(sessionId: string, updates: Partial<SessionData>): void {
    const session = this.sessions.get(sessionId);
    if (session) {
      this.sessions.set(sessionId, {
        ...session,
        ...updates,
        updatedAt: new Date()
      });
    }
  }

  setBrowserContext(
    sessionId: string,
    browser: Browser,
    context: BrowserContext
  ): void {
    this.browserContexts.set(sessionId, {
      browser,
      context
    });
  }

  getBrowserContext(sessionId: string) {
    return this.browserContexts.get(sessionId);
  }

  setWalmartPage(sessionId: string, page: Page): void {
    const context = this.browserContexts.get(sessionId);
    if (context) {
      context.walmartPage = page;
    }
  }

  setCryptorefillsPage(sessionId: string, page: Page): void {
    const context = this.browserContexts.get(sessionId);
    if (context) {
      context.cryptorefillsPage = page;
    }
  }

  async cleanup(sessionId: string): Promise<void> {
    const context = this.browserContexts.get(sessionId);
    if (context) {
      try {
        await context.context.close();
        await context.browser.close();
      } catch (error) {
        console.error(`Error closing browser for session ${sessionId}:`, error);
      }
      this.browserContexts.delete(sessionId);
    }
    this.sessions.delete(sessionId);
  }

  async cleanupAll(): Promise<void> {
    const sessionIds = Array.from(this.browserContexts.keys());
    await Promise.all(sessionIds.map(id => this.cleanup(id)));
  }
}
