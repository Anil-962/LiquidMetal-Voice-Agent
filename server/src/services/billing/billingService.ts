
import { smartSql } from '../../utils/smartSql';

export class BillingService {
  private STRIPE_KEY = process.env.STRIPE_SECRET_KEY || 'mock_key';

  async processUsage(userId: string, sessionId: string, type: 'STT'|'TTS'|'INFERENCE', units: number) {
    // 1. Calculate Cost
    const rates = {
      STT: 0.006, // per minute
      TTS: 0.015, // per 1k chars
      INFERENCE: 0.002 // per 1k tokens
    };

    let cost = 0;
    if (type === 'STT') cost = (units / 60) * rates.STT; // units = seconds
    if (type === 'TTS') cost = (units / 1000) * rates.TTS; // units = chars
    if (type === 'INFERENCE') cost = (units / 1000) * rates.INFERENCE; // units = tokens

    // 2. Deduct from Credits (Prepaid Model)
    // const userBalance = await smartSql.getBalance(userId);
    // if (userBalance < cost) throw new Error("Insufficient Funds");

    // 3. Log Transaction
    await smartSql.logUsage(sessionId, userId, type, units, cost);
    
    // 4. Trigger Auto-Reload if low (Mock)
    if (cost > 0.5) {
      console.log(`[Billing] Auto-reloading user ${userId} via Stripe...`);
    }

    return cost;
  }

  async generateInvoice(userId: string) {
    const stats = await smartSql.getUserStats(userId);
    return {
      userId,
      totalSpend: stats.totalCost,
      period: 'Current Month',
      status: 'Paid',
      url: `https://invoices.raindrop.io/${userId}/latest.pdf`
    };
  }
}

export const billingService = new BillingService();
