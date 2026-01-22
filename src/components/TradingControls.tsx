import { useState, useEffect } from 'react';
import { Play, Pause, Settings } from 'lucide-react';
import { supabase, TradingConfig } from '../lib/supabase';

interface Props {
  config: TradingConfig | null;
  onConfigUpdate: (config: TradingConfig) => void;
  userId: string;
}

export default function TradingControls({ config, onConfigUpdate, userId }: Props) {
  const [showSettings, setShowSettings] = useState(false);
  const [isRunning, setIsRunning] = useState(false);
  const [intervalId, setIntervalId] = useState<number | null>(null);
  const [formData, setFormData] = useState({
    symbol: 'EURUSD',
    timeframe: 'M1',
    supertrend_period: 10,
    supertrend_multiplier: 3.0,
    lot_size: 0.01,
    max_positions: 3,
    stop_loss_pips: 10,
    take_profit_pips: 20,
    mt5_account: 'DEMO123456',
    mt5_server: 'MetaQuotes-Demo',
    mt5_api_key: 'demo-key-123',
  });

  useEffect(() => {
    if (config) {
      setFormData({
        symbol: config.symbol,
        timeframe: config.timeframe,
        supertrend_period: config.supertrend_period,
        supertrend_multiplier: config.supertrend_multiplier,
        lot_size: config.lot_size,
        max_positions: config.max_positions,
        stop_loss_pips: config.stop_loss_pips,
        take_profit_pips: config.take_profit_pips,
        mt5_account: config.mt5_account,
        mt5_server: config.mt5_server,
        mt5_api_key: config.mt5_api_key,
      });
      setIsRunning(config.is_active);
    }
  }, [config]);

  async function saveConfig() {
    if (config) {
      const { data, error } = await supabase
        .from('trading_config')
        .update(formData)
        .eq('id', config.id)
        .select()
        .single();

      if (!error && data) {
        onConfigUpdate(data);
        setShowSettings(false);
      }
    } else {
      const { data, error } = await supabase
        .from('trading_config')
        .insert({
          ...formData,
          user_id: userId,
          is_active: false,
        })
        .select()
        .single();

      if (!error && data) {
        onConfigUpdate(data);
        setShowSettings(false);
      }
    }
  }

  async function toggleBot() {
    if (!config) {
      await saveConfig();
      return;
    }

    const newState = !isRunning;
    setIsRunning(newState);

    const { data, error } = await supabase
      .from('trading_config')
      .update({ is_active: newState })
      .eq('id', config.id)
      .select()
      .single();

    if (!error && data) {
      onConfigUpdate(data);

      if (newState) {
        await generateInitialData();
        startTradingLoop(config.id);
      } else {
        stopTradingLoop();
      }
    }
  }

  async function generateInitialData() {
    const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
    await fetch(`${supabaseUrl}/functions/v1/mt5-bridge?action=generate&symbol=${formData.symbol}&timeframe=${formData.timeframe}&bars=100`, {
      headers: {
        'Authorization': `Bearer ${import.meta.env.VITE_SUPABASE_ANON_KEY}`,
      },
    });
  }

  function startTradingLoop(configId: string) {
    const id = window.setInterval(async () => {
      try {
        const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
        const { data: { session } } = await supabase.auth.getSession();

        if (!session) return;

        await fetch(`${supabaseUrl}/functions/v1/mt5-bridge?action=generate&symbol=${formData.symbol}&timeframe=${formData.timeframe}&bars=1`, {
          headers: {
            'Authorization': `Bearer ${import.meta.env.VITE_SUPABASE_ANON_KEY}`,
          },
        });

        await fetch(`${supabaseUrl}/functions/v1/trading-engine`, {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${session.access_token}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ configId }),
        });
      } catch (error) {
        console.error('Trading loop error:', error);
      }
    }, 5000);

    setIntervalId(id);
  }

  function stopTradingLoop() {
    if (intervalId) {
      clearInterval(intervalId);
      setIntervalId(null);
    }
  }

  return (
    <div className="bg-slate-800 rounded-lg p-6 h-full">
      <div className="flex items-center justify-between mb-6">
        <h2 className="text-xl font-bold text-white">Trading Control</h2>
        <button
          onClick={() => setShowSettings(!showSettings)}
          className="p-2 hover:bg-slate-700 rounded-lg transition"
        >
          <Settings className="w-5 h-5 text-slate-400" />
        </button>
      </div>

      {showSettings ? (
        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-slate-300 mb-2">Symbol</label>
            <input
              type="text"
              value={formData.symbol}
              onChange={(e) => setFormData({ ...formData, symbol: e.target.value })}
              className="w-full bg-slate-700 text-white px-4 py-2 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-300 mb-2">Timeframe</label>
            <select
              value={formData.timeframe}
              onChange={(e) => setFormData({ ...formData, timeframe: e.target.value })}
              className="w-full bg-slate-700 text-white px-4 py-2 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="M1">M1</option>
              <option value="M5">M5</option>
              <option value="M15">M15</option>
              <option value="H1">H1</option>
            </select>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-slate-300 mb-2">ST Period</label>
              <input
                type="number"
                value={formData.supertrend_period}
                onChange={(e) => setFormData({ ...formData, supertrend_period: parseInt(e.target.value) })}
                className="w-full bg-slate-700 text-white px-4 py-2 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-300 mb-2">ST Multiplier</label>
              <input
                type="number"
                step="0.1"
                value={formData.supertrend_multiplier}
                onChange={(e) => setFormData({ ...formData, supertrend_multiplier: parseFloat(e.target.value) })}
                className="w-full bg-slate-700 text-white px-4 py-2 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-slate-300 mb-2">Lot Size</label>
              <input
                type="number"
                step="0.01"
                value={formData.lot_size}
                onChange={(e) => setFormData({ ...formData, lot_size: parseFloat(e.target.value) })}
                className="w-full bg-slate-700 text-white px-4 py-2 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-300 mb-2">Max Positions</label>
              <input
                type="number"
                value={formData.max_positions}
                onChange={(e) => setFormData({ ...formData, max_positions: parseInt(e.target.value) })}
                className="w-full bg-slate-700 text-white px-4 py-2 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-slate-300 mb-2">Stop Loss (pips)</label>
              <input
                type="number"
                value={formData.stop_loss_pips}
                onChange={(e) => setFormData({ ...formData, stop_loss_pips: parseFloat(e.target.value) })}
                className="w-full bg-slate-700 text-white px-4 py-2 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-300 mb-2">Take Profit (pips)</label>
              <input
                type="number"
                value={formData.take_profit_pips}
                onChange={(e) => setFormData({ ...formData, take_profit_pips: parseFloat(e.target.value) })}
                className="w-full bg-slate-700 text-white px-4 py-2 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
          </div>

          <button
            onClick={saveConfig}
            className="w-full bg-blue-600 hover:bg-blue-700 text-white font-semibold py-3 px-4 rounded-lg transition"
          >
            Save Configuration
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="bg-slate-700 rounded-lg p-4 space-y-2">
            <div className="flex justify-between text-sm">
              <span className="text-slate-400">Symbol:</span>
              <span className="text-white font-medium">{formData.symbol}</span>
            </div>
            <div className="flex justify-between text-sm">
              <span className="text-slate-400">Timeframe:</span>
              <span className="text-white font-medium">{formData.timeframe}</span>
            </div>
            <div className="flex justify-between text-sm">
              <span className="text-slate-400">Lot Size:</span>
              <span className="text-white font-medium">{formData.lot_size}</span>
            </div>
            <div className="flex justify-between text-sm">
              <span className="text-slate-400">Max Positions:</span>
              <span className="text-white font-medium">{formData.max_positions}</span>
            </div>
          </div>

          <button
            onClick={toggleBot}
            className={`w-full ${
              isRunning
                ? 'bg-red-600 hover:bg-red-700'
                : 'bg-green-600 hover:bg-green-700'
            } text-white font-semibold py-4 px-4 rounded-lg transition flex items-center justify-center gap-2`}
          >
            {isRunning ? (
              <>
                <Pause className="w-5 h-5" />
                Stop Trading
              </>
            ) : (
              <>
                <Play className="w-5 h-5" />
                Start Trading
              </>
            )}
          </button>

          {isRunning && (
            <div className="bg-green-500/10 border border-green-500/20 rounded-lg p-4">
              <div className="flex items-center gap-2">
                <div className="w-2 h-2 bg-green-500 rounded-full animate-pulse"></div>
                <span className="text-green-400 text-sm font-medium">Bot is running</span>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
