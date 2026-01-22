/*
  # Trading System Database Schema

  1. New Tables
    - `trading_config`
      - `id` (uuid, primary key)
      - `user_id` (uuid, references auth.users)
      - `mt5_account` (text) - MT5 account number
      - `mt5_server` (text) - MT5 server address
      - `mt5_api_key` (text) - API key for MT5 bridge
      - `symbol` (text) - Trading pair (e.g., EURUSD)
      - `timeframe` (text) - Chart timeframe (e.g., M1, M5)
      - `supertrend_period` (integer) - SuperTrend ATR period
      - `supertrend_multiplier` (decimal) - SuperTrend multiplier
      - `lot_size` (decimal) - Position size
      - `max_positions` (integer) - Maximum concurrent positions
      - `stop_loss_pips` (decimal) - Stop loss in pips
      - `take_profit_pips` (decimal) - Take profit in pips
      - `is_active` (boolean) - Bot running status
      - `created_at` (timestamptz)
      - `updated_at` (timestamptz)

    - `trades`
      - `id` (uuid, primary key)
      - `user_id` (uuid, references auth.users)
      - `config_id` (uuid, references trading_config)
      - `mt5_order_id` (text) - MT5 order ticket number
      - `symbol` (text)
      - `type` (text) - BUY or SELL
      - `entry_price` (decimal)
      - `exit_price` (decimal)
      - `lot_size` (decimal)
      - `stop_loss` (decimal)
      - `take_profit` (decimal)
      - `profit_loss` (decimal)
      - `status` (text) - OPEN, CLOSED, PENDING
      - `open_time` (timestamptz)
      - `close_time` (timestamptz)
      - `created_at` (timestamptz)

    - `signals`
      - `id` (uuid, primary key)
      - `user_id` (uuid, references auth.users)
      - `config_id` (uuid, references trading_config)
      - `symbol` (text)
      - `timeframe` (text)
      - `signal_type` (text) - BUY, SELL, NEUTRAL
      - `supertrend_value` (decimal)
      - `supertrend_direction` (text) - UP, DOWN
      - `price` (decimal)
      - `confidence` (decimal) - AI confidence score
      - `executed` (boolean)
      - `created_at` (timestamptz)

    - `market_data`
      - `id` (uuid, primary key)
      - `symbol` (text)
      - `timeframe` (text)
      - `open` (decimal)
      - `high` (decimal)
      - `low` (decimal)
      - `close` (decimal)
      - `volume` (bigint)
      - `timestamp` (timestamptz)
      - `created_at` (timestamptz)

    - `performance_metrics`
      - `id` (uuid, primary key)
      - `user_id` (uuid, references auth.users)
      - `config_id` (uuid, references trading_config)
      - `total_trades` (integer)
      - `winning_trades` (integer)
      - `losing_trades` (integer)
      - `total_profit` (decimal)
      - `total_loss` (decimal)
      - `win_rate` (decimal)
      - `profit_factor` (decimal)
      - `max_drawdown` (decimal)
      - `sharpe_ratio` (decimal)
      - `date` (date)
      - `created_at` (timestamptz)

  2. Security
    - Enable RLS on all tables
    - Add policies for authenticated users to manage their own data
*/

-- Create trading_config table
CREATE TABLE IF NOT EXISTS trading_config (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  mt5_account text NOT NULL,
  mt5_server text NOT NULL,
  mt5_api_key text NOT NULL,
  symbol text DEFAULT 'EURUSD' NOT NULL,
  timeframe text DEFAULT 'M1' NOT NULL,
  supertrend_period integer DEFAULT 10 NOT NULL,
  supertrend_multiplier decimal DEFAULT 3.0 NOT NULL,
  lot_size decimal DEFAULT 0.01 NOT NULL,
  max_positions integer DEFAULT 3 NOT NULL,
  stop_loss_pips decimal DEFAULT 10.0 NOT NULL,
  take_profit_pips decimal DEFAULT 20.0 NOT NULL,
  is_active boolean DEFAULT false NOT NULL,
  created_at timestamptz DEFAULT now() NOT NULL,
  updated_at timestamptz DEFAULT now() NOT NULL
);

ALTER TABLE trading_config ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own trading config"
  ON trading_config FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "Users can insert own trading config"
  ON trading_config FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update own trading config"
  ON trading_config FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can delete own trading config"
  ON trading_config FOR DELETE
  TO authenticated
  USING (auth.uid() = user_id);

-- Create trades table
CREATE TABLE IF NOT EXISTS trades (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  config_id uuid REFERENCES trading_config(id) ON DELETE CASCADE NOT NULL,
  mt5_order_id text,
  symbol text NOT NULL,
  type text NOT NULL,
  entry_price decimal NOT NULL,
  exit_price decimal,
  lot_size decimal NOT NULL,
  stop_loss decimal,
  take_profit decimal,
  profit_loss decimal DEFAULT 0,
  status text DEFAULT 'PENDING' NOT NULL,
  open_time timestamptz DEFAULT now() NOT NULL,
  close_time timestamptz,
  created_at timestamptz DEFAULT now() NOT NULL
);

ALTER TABLE trades ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own trades"
  ON trades FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "Users can insert own trades"
  ON trades FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update own trades"
  ON trades FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- Create signals table
CREATE TABLE IF NOT EXISTS signals (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  config_id uuid REFERENCES trading_config(id) ON DELETE CASCADE NOT NULL,
  symbol text NOT NULL,
  timeframe text NOT NULL,
  signal_type text NOT NULL,
  supertrend_value decimal NOT NULL,
  supertrend_direction text NOT NULL,
  price decimal NOT NULL,
  confidence decimal DEFAULT 0.5 NOT NULL,
  executed boolean DEFAULT false NOT NULL,
  created_at timestamptz DEFAULT now() NOT NULL
);

ALTER TABLE signals ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own signals"
  ON signals FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "Users can insert own signals"
  ON signals FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update own signals"
  ON signals FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- Create market_data table
CREATE TABLE IF NOT EXISTS market_data (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  symbol text NOT NULL,
  timeframe text NOT NULL,
  open decimal NOT NULL,
  high decimal NOT NULL,
  low decimal NOT NULL,
  close decimal NOT NULL,
  volume bigint DEFAULT 0 NOT NULL,
  timestamp timestamptz NOT NULL,
  created_at timestamptz DEFAULT now() NOT NULL
);

ALTER TABLE market_data ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view market data"
  ON market_data FOR SELECT
  TO authenticated
  USING (true);

-- Create performance_metrics table
CREATE TABLE IF NOT EXISTS performance_metrics (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  config_id uuid REFERENCES trading_config(id) ON DELETE CASCADE NOT NULL,
  total_trades integer DEFAULT 0 NOT NULL,
  winning_trades integer DEFAULT 0 NOT NULL,
  losing_trades integer DEFAULT 0 NOT NULL,
  total_profit decimal DEFAULT 0 NOT NULL,
  total_loss decimal DEFAULT 0 NOT NULL,
  win_rate decimal DEFAULT 0 NOT NULL,
  profit_factor decimal DEFAULT 0 NOT NULL,
  max_drawdown decimal DEFAULT 0 NOT NULL,
  sharpe_ratio decimal DEFAULT 0 NOT NULL,
  date date DEFAULT CURRENT_DATE NOT NULL,
  created_at timestamptz DEFAULT now() NOT NULL
);

ALTER TABLE performance_metrics ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own performance metrics"
  ON performance_metrics FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "Users can insert own performance metrics"
  ON performance_metrics FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

-- Create indexes for better query performance
CREATE INDEX IF NOT EXISTS idx_trades_user_id ON trades(user_id);
CREATE INDEX IF NOT EXISTS idx_trades_status ON trades(status);
CREATE INDEX IF NOT EXISTS idx_trades_created_at ON trades(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_signals_user_id ON signals(user_id);
CREATE INDEX IF NOT EXISTS idx_signals_created_at ON signals(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_market_data_symbol_timestamp ON market_data(symbol, timestamp DESC);