import { createClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

if (!supabaseUrl || !supabaseAnonKey) {
  throw new Error('Missing Supabase environment variables');
}

export const supabase = createClient(supabaseUrl, supabaseAnonKey);

export interface TradingConfig {
  id: string;
  user_id: string;
  mt5_account: string;
  mt5_server: string;
  mt5_api_key: string;
  symbol: string;
  timeframe: string;
  supertrend_period: number;
  supertrend_multiplier: number;
  lot_size: number;
  max_positions: number;
  stop_loss_pips: number;
  take_profit_pips: number;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface Trade {
  id: string;
  user_id: string;
  config_id: string;
  mt5_order_id: string | null;
  symbol: string;
  type: string;
  entry_price: number;
  exit_price: number | null;
  lot_size: number;
  stop_loss: number | null;
  take_profit: number | null;
  profit_loss: number;
  status: string;
  open_time: string;
  close_time: string | null;
  created_at: string;
}

export interface Signal {
  id: string;
  user_id: string;
  config_id: string;
  symbol: string;
  timeframe: string;
  signal_type: string;
  supertrend_value: number;
  supertrend_direction: string;
  price: number;
  confidence: number;
  executed: boolean;
  created_at: string;
}

export interface PerformanceMetrics {
  id: string;
  user_id: string;
  config_id: string;
  total_trades: number;
  winning_trades: number;
  losing_trades: number;
  total_profit: number;
  total_loss: number;
  win_rate: number;
  profit_factor: number;
  max_drawdown: number;
  sharpe_ratio: number;
  date: string;
  created_at: string;
}
