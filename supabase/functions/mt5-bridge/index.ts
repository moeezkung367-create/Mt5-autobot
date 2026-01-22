import { createClient } from 'npm:@supabase/supabase-js@2';

interface MarketTick {
  symbol: string;
  bid: number;
  ask: number;
  timestamp: string;
}

class MT5Bridge {
  private supabase;
  private symbols: Map<string, { basePrice: number; volatility: number }>;

  constructor(supabaseUrl: string, supabaseKey: string) {
    this.supabase = createClient(supabaseUrl, supabaseKey);
    this.symbols = new Map([
      ['EURUSD', { basePrice: 1.0850, volatility: 0.0001 }],
      ['GBPUSD', { basePrice: 1.2650, volatility: 0.0002 }],
      ['USDJPY', { basePrice: 148.50, volatility: 0.05 }],
      ['AUDUSD', { basePrice: 0.6580, volatility: 0.0001 }],
      ['USDCAD', { basePrice: 1.3450, volatility: 0.0001 }],
    ]);
  }

  generateRealisticPrice(symbol: string, previousPrice?: number): number {
    const symbolData = this.symbols.get(symbol) || { basePrice: 1.0, volatility: 0.0001 };
    const base = previousPrice || symbolData.basePrice;

    const trend = (Math.random() - 0.5) * symbolData.volatility * 2;
    const noise = (Math.random() - 0.5) * symbolData.volatility;
    const meanReversion = (symbolData.basePrice - base) * 0.001;

    return base + trend + noise + meanReversion;
  }

  async generateOHLC(symbol: string, timeframe: string = 'M1', bars: number = 1) {
    const { data: lastCandle } = await this.supabase
      .from('market_data')
      .select('close, timestamp')
      .eq('symbol', symbol)
      .order('timestamp', { ascending: false })
      .limit(1)
      .maybeSingle();

    const candles = [];
    let currentPrice = lastCandle ? parseFloat(lastCandle.close) : this.generateRealisticPrice(symbol);
    let lastTimestamp = lastCandle ? new Date(lastCandle.timestamp) : new Date();

    const timeframeMinutes = timeframe === 'M1' ? 1 : timeframe === 'M5' ? 5 : timeframe === 'M15' ? 15 : 60;

    for (let i = 0; i < bars; i++) {
      const timestamp = new Date(lastTimestamp.getTime() + (i + 1) * timeframeMinutes * 60 * 1000);
      const open = currentPrice;

      const ticks = 20;
      let high = open;
      let low = open;
      let close = open;

      for (let j = 0; j < ticks; j++) {
        const price = this.generateRealisticPrice(symbol, close);
        high = Math.max(high, price);
        low = Math.min(low, price);
        close = price;
      }

      candles.push({
        symbol,
        timeframe,
        open: open.toFixed(5),
        high: high.toFixed(5),
        low: low.toFixed(5),
        close: close.toFixed(5),
        volume: Math.floor(Math.random() * 1000) + 100,
        timestamp: timestamp.toISOString()
      });

      currentPrice = close;
    }

    return candles;
  }

  async saveMarketData(candles: any[]) {
    for (const candle of candles) {
      const { error } = await this.supabase
        .from('market_data')
        .insert(candle);

      if (error && !error.message.includes('duplicate')) {
        console.error('Error saving market data:', error);
      }
    }
  }

  async getCurrentPrice(symbol: string): Promise<MarketTick> {
    const { data } = await this.supabase
      .from('market_data')
      .select('close, timestamp')
      .eq('symbol', symbol)
      .order('timestamp', { ascending: false })
      .limit(1)
      .maybeSingle();

    const price = data ? parseFloat(data.close) : this.generateRealisticPrice(symbol);
    const spread = 0.00002;

    return {
      symbol,
      bid: parseFloat((price - spread).toFixed(5)),
      ask: parseFloat((price + spread).toFixed(5)),
      timestamp: new Date().toISOString()
    };
  }

  async placeOrder(order: {
    symbol: string;
    type: 'BUY' | 'SELL';
    volume: number;
    price: number;
    stopLoss?: number;
    takeProfit?: number;
  }) {
    const orderId = `MT5_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;

    return {
      success: true,
      orderId,
      order: {
        ...order,
        openTime: new Date().toISOString(),
        status: 'OPEN'
      }
    };
  }

  async closeOrder(orderId: string, closePrice: number) {
    return {
      success: true,
      orderId,
      closePrice,
      closeTime: new Date().toISOString()
    };
  }

  async getAccountInfo() {
    return {
      balance: 10000,
      equity: 10000,
      margin: 0,
      freeMargin: 10000,
      marginLevel: 0,
      profit: 0
    };
  }
}

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-Client-Info, Apikey',
};

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, {
      status: 200,
      headers: corsHeaders,
    });
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;

    const bridge = new MT5Bridge(supabaseUrl, supabaseKey);
    const url = new URL(req.url);
    const action = url.searchParams.get('action') || 'tick';

    let result;

    switch (action) {
      case 'tick': {
        const symbol = url.searchParams.get('symbol') || 'EURUSD';
        result = await bridge.getCurrentPrice(symbol);
        break;
      }

      case 'generate': {
        const symbol = url.searchParams.get('symbol') || 'EURUSD';
        const timeframe = url.searchParams.get('timeframe') || 'M1';
        const bars = parseInt(url.searchParams.get('bars') || '100');

        const candles = await bridge.generateOHLC(symbol, timeframe, bars);
        await bridge.saveMarketData(candles);

        result = { success: true, candles: candles.length };
        break;
      }

      case 'order': {
        const body = await req.json();
        result = await bridge.placeOrder(body);
        break;
      }

      case 'close': {
        const body = await req.json();
        result = await bridge.closeOrder(body.orderId, body.closePrice);
        break;
      }

      case 'account': {
        result = await bridge.getAccountInfo();
        break;
      }

      default:
        result = { error: 'Unknown action' };
    }

    return new Response(JSON.stringify(result), {
      headers: {
        ...corsHeaders,
        'Content-Type': 'application/json',
      },
    });
  } catch (error) {
    return new Response(JSON.stringify({ error: error.message }), {
      status: 400,
      headers: {
        ...corsHeaders,
        'Content-Type': 'application/json',
      },
    });
  }
});
