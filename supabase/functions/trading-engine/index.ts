import { createClient } from 'npm:@supabase/supabase-js@2';

interface MarketData {
  timestamp: string;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}

interface SuperTrendResult {
  supertrend: number;
  direction: 'UP' | 'DOWN';
  signal: 'BUY' | 'SELL' | 'NEUTRAL';
}

class SuperTrendIndicator {
  private period: number;
  private multiplier: number;

  constructor(period: number = 10, multiplier: number = 3.0) {
    this.period = period;
    this.multiplier = multiplier;
  }

  private calculateATR(data: MarketData[]): number[] {
    const atr: number[] = [];

    for (let i = 0; i < data.length; i++) {
      if (i === 0) {
        atr.push(data[i].high - data[i].low);
        continue;
      }

      const tr1 = data[i].high - data[i].low;
      const tr2 = Math.abs(data[i].high - data[i - 1].close);
      const tr3 = Math.abs(data[i].low - data[i - 1].close);
      const tr = Math.max(tr1, tr2, tr3);

      if (i < this.period) {
        const sum = atr.reduce((a, b) => a + b, 0) + tr;
        atr.push(sum / (i + 1));
      } else {
        const prevATR = atr[i - 1];
        atr.push((prevATR * (this.period - 1) + tr) / this.period);
      }
    }

    return atr;
  }

  calculate(data: MarketData[]): SuperTrendResult {
    if (data.length < this.period + 1) {
      return { supertrend: 0, direction: 'UP', signal: 'NEUTRAL' };
    }

    const atr = this.calculateATR(data);
    const hl2 = data.map(d => (d.high + d.low) / 2);

    let basicUpperBand = hl2.map((val, i) => val + this.multiplier * atr[i]);
    let basicLowerBand = hl2.map((val, i) => val - this.multiplier * atr[i]);

    const finalUpperBand: number[] = [];
    const finalLowerBand: number[] = [];
    const supertrend: number[] = [];
    const direction: string[] = [];

    for (let i = 0; i < data.length; i++) {
      if (i === 0) {
        finalUpperBand.push(basicUpperBand[i]);
        finalLowerBand.push(basicLowerBand[i]);
        supertrend.push(basicUpperBand[i]);
        direction.push('DOWN');
        continue;
      }

      finalUpperBand.push(
        basicUpperBand[i] < finalUpperBand[i - 1] || data[i - 1].close > finalUpperBand[i - 1]
          ? basicUpperBand[i]
          : finalUpperBand[i - 1]
      );

      finalLowerBand.push(
        basicLowerBand[i] > finalLowerBand[i - 1] || data[i - 1].close < finalLowerBand[i - 1]
          ? basicLowerBand[i]
          : finalLowerBand[i - 1]
      );

      if (direction[i - 1] === 'UP') {
        if (data[i].close <= finalLowerBand[i]) {
          supertrend.push(finalLowerBand[i]);
          direction.push('DOWN');
        } else {
          supertrend.push(finalLowerBand[i]);
          direction.push('UP');
        }
      } else {
        if (data[i].close >= finalUpperBand[i]) {
          supertrend.push(finalUpperBand[i]);
          direction.push('UP');
        } else {
          supertrend.push(finalUpperBand[i]);
          direction.push('DOWN');
        }
      }
    }

    const lastIndex = data.length - 1;
    const currentDirection = direction[lastIndex] as 'UP' | 'DOWN';
    const prevDirection = lastIndex > 0 ? direction[lastIndex - 1] : direction[lastIndex];

    let signal: 'BUY' | 'SELL' | 'NEUTRAL' = 'NEUTRAL';
    if (currentDirection === 'UP' && prevDirection === 'DOWN') {
      signal = 'BUY';
    } else if (currentDirection === 'DOWN' && prevDirection === 'UP') {
      signal = 'SELL';
    }

    return {
      supertrend: supertrend[lastIndex],
      direction: currentDirection,
      signal
    };
  }
}

class TradingEngine {
  private supabase;
  private userId: string;
  private configId: string;

  constructor(supabaseUrl: string, supabaseKey: string, userId: string, configId: string) {
    this.supabase = createClient(supabaseUrl, supabaseKey);
    this.userId = userId;
    this.configId = configId;
  }

  async getConfig() {
    const { data, error } = await this.supabase
      .from('trading_config')
      .select('*')
      .eq('id', this.configId)
      .maybeSingle();

    if (error) throw error;
    return data;
  }

  async getMarketData(symbol: string, limit: number = 100) {
    const { data, error } = await this.supabase
      .from('market_data')
      .select('*')
      .eq('symbol', symbol)
      .order('timestamp', { ascending: true })
      .limit(limit);

    if (error) throw error;
    return data || [];
  }

  async getOpenPositions() {
    const { data, error } = await this.supabase
      .from('trades')
      .select('*')
      .eq('user_id', this.userId)
      .eq('config_id', this.configId)
      .eq('status', 'OPEN');

    if (error) throw error;
    return data || [];
  }

  async createSignal(signal: any) {
    const { error } = await this.supabase
      .from('signals')
      .insert({
        user_id: this.userId,
        config_id: this.configId,
        ...signal
      });

    if (error) throw error;
  }

  async createTrade(trade: any) {
    const { data, error } = await this.supabase
      .from('trades')
      .insert({
        user_id: this.userId,
        config_id: this.configId,
        ...trade
      })
      .select()
      .single();

    if (error) throw error;
    return data;
  }

  async updateTrade(tradeId: string, updates: any) {
    const { error } = await this.supabase
      .from('trades')
      .update(updates)
      .eq('id', tradeId);

    if (error) throw error;
  }

  calculatePositionSize(config: any, accountBalance: number = 10000): number {
    const riskPercentage = 0.01;
    const riskAmount = accountBalance * riskPercentage;
    const stopLossInPrice = config.stop_loss_pips * 0.0001;
    const positionSize = riskAmount / stopLossInPrice;
    return Math.min(positionSize, config.lot_size);
  }

  async processSignal(config: any, signal: SuperTrendResult, currentPrice: number) {
    const openPositions = await this.getOpenPositions();

    if (signal.signal === 'NEUTRAL' || !config.is_active) {
      return null;
    }

    if (openPositions.length >= config.max_positions) {
      console.log('Max positions reached');
      return null;
    }

    const existingPosition = openPositions.find(p => p.type === signal.signal);
    if (existingPosition) {
      console.log('Position already open for this direction');
      return null;
    }

    await this.createSignal({
      symbol: config.symbol,
      timeframe: config.timeframe,
      signal_type: signal.signal,
      supertrend_value: signal.supertrend,
      supertrend_direction: signal.direction,
      price: currentPrice,
      confidence: 0.75,
      executed: true
    });

    const pipValue = 0.0001;
    const stopLoss = signal.signal === 'BUY'
      ? currentPrice - (config.stop_loss_pips * pipValue)
      : currentPrice + (config.stop_loss_pips * pipValue);

    const takeProfit = signal.signal === 'BUY'
      ? currentPrice + (config.take_profit_pips * pipValue)
      : currentPrice - (config.take_profit_pips * pipValue);

    const trade = await this.createTrade({
      symbol: config.symbol,
      type: signal.signal,
      entry_price: currentPrice,
      lot_size: config.lot_size,
      stop_loss: stopLoss,
      take_profit: takeProfit,
      status: 'OPEN',
      open_time: new Date().toISOString()
    });

    return trade;
  }

  async checkOpenPositions(config: any, currentPrice: number) {
    const openPositions = await this.getOpenPositions();

    for (const position of openPositions) {
      let shouldClose = false;
      let profitLoss = 0;

      if (position.type === 'BUY') {
        if (currentPrice <= position.stop_loss || currentPrice >= position.take_profit) {
          shouldClose = true;
          profitLoss = (currentPrice - position.entry_price) * position.lot_size * 100000;
        }
      } else {
        if (currentPrice >= position.stop_loss || currentPrice <= position.take_profit) {
          shouldClose = true;
          profitLoss = (position.entry_price - currentPrice) * position.lot_size * 100000;
        }
      }

      if (shouldClose) {
        await this.updateTrade(position.id, {
          status: 'CLOSED',
          exit_price: currentPrice,
          profit_loss: profitLoss,
          close_time: new Date().toISOString()
        });
      }
    }
  }

  async run() {
    const config = await this.getConfig();
    if (!config || !config.is_active) {
      return { success: false, message: 'Bot is not active' };
    }

    const marketData = await this.getMarketData(config.symbol, 100);
    if (marketData.length < config.supertrend_period + 1) {
      return { success: false, message: 'Insufficient market data' };
    }

    const formattedData: MarketData[] = marketData.map(d => ({
      timestamp: d.timestamp,
      open: parseFloat(d.open),
      high: parseFloat(d.high),
      low: parseFloat(d.low),
      close: parseFloat(d.close),
      volume: parseInt(d.volume)
    }));

    const indicator = new SuperTrendIndicator(config.supertrend_period, parseFloat(config.supertrend_multiplier));
    const result = indicator.calculate(formattedData);

    const currentPrice = formattedData[formattedData.length - 1].close;

    await this.checkOpenPositions(config, currentPrice);

    const trade = await this.processSignal(config, result, currentPrice);

    return {
      success: true,
      signal: result,
      currentPrice,
      trade,
      openPositions: await this.getOpenPositions()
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
    const authHeader = req.headers.get('Authorization');
    if (!authHeader) {
      throw new Error('Missing authorization header');
    }

    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const supabase = createClient(supabaseUrl, supabaseKey);

    const token = authHeader.replace('Bearer ', '');
    const { data: { user }, error: authError } = await supabase.auth.getUser(token);

    if (authError || !user) {
      throw new Error('Unauthorized');
    }

    const { configId } = await req.json();

    if (!configId) {
      throw new Error('Missing configId');
    }

    const engine = new TradingEngine(supabaseUrl, supabaseKey, user.id, configId);
    const result = await engine.run();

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
